package com.brickmaster.game;

import java.nio.charset.Charset;
import java.security.PublicKey;
import java.security.Signature;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;

/**
 * The game page as the app ships it, brickmaster-android/game.html, ends with a signature line,
 * <!--bmsig BASE64-->, made by brickmaster/build.js (release.js) with the app's own signing key:
 * RSA, SHA-256, over the UTF-8 bytes of everything before that line. A downloaded game is played
 * only if it checks out against the certificate built into the app (BuildConfig.GAME_CERT), so
 * neither the file host nor anyone between can hand the app a changed game.
 *
 * Plain Java on purpose (no Android classes), so tools/SignedTest.java checks it on a desktop JVM.
 */
final class Signed {
    static final String MARK = "<!--bmsig ";
    private static final Charset UTF8 = Charset.forName("UTF-8");

    private Signed() {
    }

    /** The page without its signature line, or null when it is unsigned or the signature fails. */
    static String body(String signed, PublicKey key) {
        if (signed == null || key == null) return null;
        int at = signed.lastIndexOf(MARK);
        if (at < 0) return null;
        int end = signed.indexOf("-->", at);
        if (end < 0 || signed.substring(end + 3).trim().length() > 0) return null; // nothing may follow it
        try {
            String body = signed.substring(0, at);
            byte[] sig = base64(signed.substring(at + MARK.length(), end));
            Signature v = Signature.getInstance("SHA256withRSA");
            v.initVerify(key);
            v.update(body.getBytes(UTF8));
            return v.verify(sig) ? body : null;
        } catch (Exception e) {
            return null;
        }
    }

    /** The public key of a DER certificate given in Base64 (BuildConfig.GAME_CERT). */
    static PublicKey key(String certBase64) {
        try {
            X509Certificate c = (X509Certificate) CertificateFactory.getInstance("X.509")
                    .generateCertificate(new java.io.ByteArrayInputStream(base64(certBase64)));
            return c.getPublicKey();
        } catch (Exception e) {
            return null;
        }
    }

    // java.util.Base64 only arrived in Android 8 (API 26); the app supports 7.0 (API 24)
    static byte[] base64(String s) {
        int[] v = new int[128];
        java.util.Arrays.fill(v, -1);
        String abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        for (int i = 0; i < 64; i++) v[abc.charAt(i)] = i;
        java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream(s.length() * 3 / 4);
        int buf = 0, bits = 0;
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '=') break;
            if (c >= 128 || v[c] < 0) {
                if (Character.isWhitespace(c)) continue;
                throw new IllegalArgumentException("not base64");
            }
            buf = (buf << 6) | v[c];
            bits += 6;
            if (bits >= 8) {
                bits -= 8;
                out.write((buf >> bits) & 0xff);
            }
        }
        return out.toByteArray();
    }
}
