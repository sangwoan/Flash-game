package com.brickmaster.game;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.os.Build;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Locale;

/**
 * Updates of the app itself: the APK, which holds the launcher icon and the native code. The game
 * (brickmaster/index.html) updates separately on every launch, see MainActivity.
 *
 * build.sh writes version.json next to brickmaster.apk: versionCode, versionName, size, sha256 and
 * an optional note. On launch the app reads it; when it names a newer versionCode, the APK is
 * downloaded into the cache and checked (size, SHA-256, package name, version code), and
 * install() hands it to PackageInstaller.
 *
 * Android 12+ installs an app's update of itself without asking when the app is allowed to install
 * apps ("Allow from this source"), declares UPDATE_PACKAGES_WITHOUT_USER_ACTION and the new APK
 * targets a recent enough SDK (34+ on Android 16, 35+ on Android 17). MainActivity does that when
 * the user leaves the app from the game's home screen. Otherwise Android shows its confirmation:
 * in front, Done opens it; after a background attempt, Done drops the session and remembers the
 * version, so the home screen asks next time. The new version replaces the app, so the app closes;
 * data and save stay, because the signature is the same.
 */
public final class AppUpdate {
    static final String BASE = "https://raw.githubusercontent.com/sangwoan/Flash-game/ccr-7eb1737f-i1lcyc/brickmaster-android/";

    static final class Release {
        long code;
        String name = "";
        String note = "";
        File apk;
    }

    private AppUpdate() {
    }

    /** Background thread only. A downloaded, verified newer APK, or null. */
    static Release findNewer(Context c, boolean korean) {
        try {
            long mine = installedCode(c);
            JSONObject v = new JSONObject(new String(get(BASE + "version.json?t=" + System.currentTimeMillis(), 65536), "UTF-8"));
            long code = v.getLong("versionCode");
            if (code <= mine) {
                clearDownloads(c, -1);
                return null;
            }
            String sha = v.getString("sha256").toLowerCase(Locale.ROOT);
            long size = v.getLong("size");
            File f = new File(c.getCacheDir(), "update-" + code + ".apk");
            if (!(f.exists() && f.length() == size && sha.equals(sha256(f)))) {
                clearDownloads(c, code);
                download(BASE + "brickmaster.apk?t=" + System.currentTimeMillis(), f, size);
                if (!sha.equals(sha256(f))) {
                    f.delete();
                    return null;
                }
            }
            PackageInfo p = c.getPackageManager().getPackageArchiveInfo(f.getPath(), 0);
            if (p == null || !c.getPackageName().equals(p.packageName) || codeOf(p) != code) {
                f.delete();
                return null;
            }
            Release r = new Release();
            r.code = code;
            r.name = v.optString("versionName", "");
            JSONObject note = v.optJSONObject("note");
            if (note != null) r.note = note.optString(korean ? "ko" : "en", "");
            r.apk = f;
            return r;
        } catch (Exception e) {
            return null;
        }
    }

    /** Whether install() is expected to go through without a confirmation. */
    static boolean canInstallSilently(Context c, long code) {
        return Build.VERSION.SDK_INT >= 31 && c.getPackageManager().canRequestPackageInstalls()
                && c.getSharedPreferences("brickmaster", Context.MODE_PRIVATE).getLong("confirmFor", -1) != code;
    }

    /** Background thread only. Starts the install; the outcome arrives at Done. */
    static void install(Context c, File apk, long code) throws Exception {
        PackageInstaller installer = c.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(c.getPackageName());
        params.setSize(apk.length());
        if (Build.VERSION.SDK_INT >= 31) params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        int id = installer.createSession(params);
        PackageInstaller.Session session = installer.openSession(id);
        boolean committed = false;
        try {
            OutputStream out = session.openWrite("base.apk", 0, apk.length());
            InputStream in = new FileInputStream(apk);
            try {
                byte[] buf = new byte[65536];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                session.fsync(out);
            } finally {
                in.close();
                out.close();
            }
            Intent done = new Intent(c, Done.class).putExtra("code", code); // explicit, not exported: only this app reaches it
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            session.commit(PendingIntent.getBroadcast(c, id, done, flags).getIntentSender());
            committed = true;
        } finally {
            if (committed) session.close();
            else try {
                session.abandon();
            } catch (Exception ignored) {
            }
        }
    }

    /** PackageInstaller's answer: show Android's confirmation, or say why it failed. */
    public static final class Done extends BroadcastReceiver {
        @SuppressWarnings("deprecation")
        @Override
        public void onReceive(Context c, Intent i) {
            int status = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
            long code = i.getLongExtra("code", -1);
            boolean ko = "ko".equals(Locale.getDefault().getLanguage());
            if (status == PackageInstaller.STATUS_SUCCESS) return; // this process ends as the new version takes over
            if (!MainActivity.foreground) {
                // a silent attempt from the background that Android will not finish on its own: drop it,
                // and let the home screen ask next time (MainActivity.offerAppUpdate)
                c.getSharedPreferences("brickmaster", Context.MODE_PRIVATE).edit().putLong("confirmFor", code).apply();
                if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) try {
                    c.getPackageManager().getPackageInstaller().abandonSession(i.getIntExtra(PackageInstaller.EXTRA_SESSION_ID, -1));
                } catch (Exception ignored) {
                }
                return;
            }
            if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                Intent confirm = i.getParcelableExtra(Intent.EXTRA_INTENT);
                if (confirm == null) return;
                confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                try {
                    c.startActivity(confirm);
                } catch (Exception e) {
                    Toast.makeText(c, ko ? "업데이트 창을 열지 못했어요" : "Could not open the update screen", Toast.LENGTH_LONG).show();
                }
            } else if (status != PackageInstaller.STATUS_FAILURE_ABORTED) {
                String msg = i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE);
                Toast.makeText(c, (ko ? "업데이트 실패" : "Update failed") + (msg != null && msg.length() > 0 ? ": " + msg : ""), Toast.LENGTH_LONG).show();
            }
        }
    }

    // ---------- helpers ----------

    @SuppressWarnings("deprecation")
    private static long codeOf(PackageInfo p) {
        return Build.VERSION.SDK_INT >= 28 ? p.getLongVersionCode() : p.versionCode;
    }

    private static long installedCode(Context c) throws Exception {
        return codeOf(c.getPackageManager().getPackageInfo(c.getPackageName(), 0));
    }

    private static HttpURLConnection open(String url) throws Exception {
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        h.setConnectTimeout(8000);
        h.setReadTimeout(20000);
        h.setUseCaches(false);
        h.setRequestProperty("Cache-Control", "no-cache");
        if (h.getResponseCode() != 200) {
            h.disconnect();
            throw new java.io.IOException("HTTP " + h.getResponseCode());
        }
        return h;
    }

    private static byte[] get(String url, int max) throws Exception {
        HttpURLConnection h = open(url);
        try {
            InputStream in = h.getInputStream();
            java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) {
                out.write(buf, 0, n);
                if (out.size() > max) throw new java.io.IOException("too big");
            }
            in.close();
            return out.toByteArray();
        } finally {
            h.disconnect();
        }
    }

    private static void download(String url, File to, long size) throws Exception {
        File part = new File(to.getPath() + ".part");
        HttpURLConnection h = open(url);
        long got = 0;
        try {
            InputStream in = h.getInputStream();
            OutputStream out = new FileOutputStream(part);
            try {
                byte[] buf = new byte[65536];
                int n;
                while ((n = in.read(buf)) > 0) {
                    got += n;
                    if (got > size) throw new java.io.IOException("too big");
                    out.write(buf, 0, n);
                }
            } finally {
                out.close();
                in.close();
            }
        } finally {
            h.disconnect();
        }
        if (got != size || !part.renameTo(to)) {
            part.delete();
            throw new java.io.IOException("incomplete");
        }
    }

    private static String sha256(File f) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        InputStream in = new FileInputStream(f);
        try {
            byte[] buf = new byte[65536];
            int n;
            while ((n = in.read(buf)) > 0) md.update(buf, 0, n);
        } finally {
            in.close();
        }
        StringBuilder s = new StringBuilder();
        for (byte b : md.digest()) s.append(String.format(Locale.ROOT, "%02x", b));
        return s.toString();
    }

    /** Delete downloaded APKs other than the one for keep (-1: all). */
    private static void clearDownloads(Context c, long keep) {
        File[] fs = c.getCacheDir().listFiles();
        if (fs == null) return;
        for (File f : fs) {
            String n = f.getName();
            if (n.startsWith("update-") && (keep < 0 || !n.equals("update-" + keep + ".apk"))) f.delete();
        }
    }
}
