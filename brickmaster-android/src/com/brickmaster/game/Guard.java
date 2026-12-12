package com.brickmaster.game;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.os.Build;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import java.security.KeyStore;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Locale;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.Mac;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/**
 * Tamper checks (v3.36). A single-player game with the save on the phone cannot stop a determined
 * cheater (root, a patched APK); these make the easy ways fail and never cost an honest player progress.
 *
 * The app itself: signed with one of BuildConfig.CERTS (a re-signed, modded APK is not) and not
 * debuggable (a modded APK made debuggable would open the game to the WebView inspector). A failed
 * check does not stop the game; the page says it is not the official app (window.__BM_GUARD.app).
 *
 * The save: every save the page sends is sealed with an HMAC. Its 256-bit key is random per install
 * and stored only wrapped (AES-GCM) by a key in the Android Keystore, which never leaves the device's
 * secure hardware, so a save edited in the app's files (root) no longer matches its seal. The last
 * two sealed saves are kept. On launch (open):
 *   - the newest that matches is used: "ok", or "restored" when only the older one matched;
 *   - no Keystore key yet (first launch, a reinstall, or a backup restored onto another phone, where
 *     the save arrives without the key): the save is trusted and sealed afresh: "new";
 *   - neither matches: "tampered". The page then prefers its own copy (WebView storage, which the
 *     edit usually missed) and falls back to the suspect save rather than lose progress.
 * Anything failing inside the Keystore (some phones have a broken one) turns the seal off ("off"):
 * never a reason to throw a save away.
 */
final class Guard {
    private static final String WRAP_ALIAS = "brickmaster.save.wrap";
    private static SecretKey hmacKey;   // unwrapped, in memory only
    private static boolean broken;      // the Keystore failed once: stop trying this run

    private Guard() {
    }

    // ---------- the app ----------

    /** "ok", or "modified" when the app is re-signed or debuggable. Any failure counts as ok. */
    static String appState(Context c) {
        try {
            if ((c.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) return "modified";
            for (String cert : signers(c)) for (String ok : BuildConfig.CERTS) if (ok.equalsIgnoreCase(cert)) return "ok";
            return "modified";
        } catch (Exception e) {
            return "ok";
        }
    }

    @SuppressWarnings("deprecation")
    private static String[] signers(Context c) throws Exception {
        PackageManager pm = c.getPackageManager();
        Signature[] sigs;
        if (Build.VERSION.SDK_INT >= 28) {
            PackageInfo p = pm.getPackageInfo(c.getPackageName(), PackageManager.GET_SIGNING_CERTIFICATES);
            sigs = p.signingInfo == null ? null
                    : p.signingInfo.hasMultipleSigners() ? p.signingInfo.getApkContentsSigners() : p.signingInfo.getSigningCertificateHistory();
        } else {
            sigs = pm.getPackageInfo(c.getPackageName(), PackageManager.GET_SIGNATURES).signatures;
        }
        if (sigs == null) return new String[0];
        String[] out = new String[sigs.length];
        for (int i = 0; i < sigs.length; i++) out[i] = hex(MessageDigest.getInstance("SHA-256").digest(sigs[i].toByteArray()));
        return out;
    }

    // ---------- the save ----------

    static final class Opened {
        String save = "";     // what the page gets as window.__BM_SAVE
        String suspect = "";  // "tampered" only: the unverified save, the page's last resort
        String state = "ok";  // ok | new | restored | tampered | off
    }

    /** Launch: the newest save that still matches its seal (see the class comment). */
    static Opened open(SharedPreferences p) {
        Opened o = new Opened();
        String cur = p.getString("save", ""), prev = p.getString("savePrev", "");
        boolean[] fresh = new boolean[1];
        SecretKey k = key(p, fresh);
        if (k == null) {
            o.save = cur;
            o.state = "off";
        } else if (fresh[0] || cur.length() == 0) {
            o.save = cur;
            o.state = "new";
            if (cur.length() > 0) seal(p, cur, false);
        } else if (matches(k, cur, p.getString("saveMac", ""))) {
            o.save = cur;
        } else if (prev.length() > 0 && matches(k, prev, p.getString("savePrevMac", ""))) {
            o.save = prev;
            o.state = "restored";
            seal(p, prev, false);
        } else {
            o.suspect = cur;
            o.state = "tampered";
        }
        return o;
    }

    /** A save from the page: store it sealed, keeping the one before it as the fallback. */
    static void store(SharedPreferences p, String data) {
        seal(p, data, true);
    }

    private static void seal(SharedPreferences p, String data, boolean rotate) {
        SharedPreferences.Editor e = p.edit();
        if (rotate && !data.equals(p.getString("save", ""))) {
            e.putString("savePrev", p.getString("save", "")).putString("savePrevMac", p.getString("saveMac", ""));
        }
        SecretKey k = key(p, new boolean[1]);
        e.putString("save", data).putString("saveMac", k == null ? "" : mac(k, data));
        e.apply();
    }

    private static boolean matches(SecretKey k, String data, String seal) {
        return seal.length() > 0 && MessageDigest.isEqual(seal.getBytes(), mac(k, data).getBytes());
    }

    private static String mac(SecretKey k, String data) {
        try {
            Mac m = Mac.getInstance("HmacSHA256");
            m.init(k);
            return hex(m.doFinal(data.getBytes("UTF-8")));
        } catch (Exception e) {
            return "";
        }
    }

    /**
     * The HMAC key, unwrapped once per run. fresh[0] is set when there was no Keystore key, so the key
     * is new and nothing sealed before can be checked. A Keystore key without a usable wrapped key
     * (the stored one deleted or changed) gets a new key too, but is not fresh: old seals then fail.
     */
    private static synchronized SecretKey key(SharedPreferences p, boolean[] fresh) {
        if (hmacKey != null) return hmacKey;
        if (broken) return null;
        try {
            KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
            ks.load(null);
            String wrapped = p.getString("saveKey", null);
            if (ks.containsAlias(WRAP_ALIAS)) {
                SecretKey wrap = (SecretKey) ks.getKey(WRAP_ALIAS, null);
                if (wrapped != null) try {
                    byte[] all = Base64.decode(wrapped, Base64.NO_WRAP);
                    Cipher ci = Cipher.getInstance("AES/GCM/NoPadding");
                    ci.init(Cipher.DECRYPT_MODE, wrap, new GCMParameterSpec(128, all, 0, 12));
                    return hmacKey = new SecretKeySpec(ci.doFinal(all, 12, all.length - 12), "HmacSHA256");
                } catch (Exception badWrap) {
                    // the stored key was changed: fall through to a new one (old seals will not match)
                }
                return hmacKey = newKey(p, wrap);
            }
            KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
            g.init(new KeyGenParameterSpec.Builder(WRAP_ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .setKeySize(256)
                    .build());
            fresh[0] = true;
            return hmacKey = newKey(p, g.generateKey());
        } catch (Throwable t) {
            broken = true;
            return null;
        }
    }

    private static SecretKey newKey(SharedPreferences p, SecretKey wrap) throws Exception {
        byte[] raw = new byte[32];
        new SecureRandom().nextBytes(raw);
        Cipher ci = Cipher.getInstance("AES/GCM/NoPadding");
        ci.init(Cipher.ENCRYPT_MODE, wrap); // the Keystore picks the IV
        byte[] iv = ci.getIV(), body = ci.doFinal(raw), all = new byte[iv.length + body.length];
        if (iv.length != 12) throw new IllegalStateException("unexpected IV");
        System.arraycopy(iv, 0, all, 0, 12);
        System.arraycopy(body, 0, all, 12, body.length);
        p.edit().putString("saveKey", Base64.encodeToString(all, Base64.NO_WRAP)).commit();
        return new SecretKeySpec(raw, "HmacSHA256");
    }

    static String hex(byte[] b) {
        StringBuilder s = new StringBuilder(b.length * 2);
        for (byte x : b) s.append(String.format(Locale.ROOT, "%02x", x));
        return s.toString();
    }
}
