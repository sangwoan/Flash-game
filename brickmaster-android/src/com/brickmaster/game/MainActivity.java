package com.brickmaster.game;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.util.TypedValue;
import android.view.DisplayCutout;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Locale;

/**
 * Brickmaster for Android: one full-screen WebView running the game.
 *
 * Game updates: every launch fetches the latest build of the game (brickmaster/index.html) from the
 * repository. If it arrives within WAIT_MS it is played at once; otherwise the last downloaded copy
 * (or the copy inside the APK) starts, and a download that lands within LATE_MS replaces it the
 * moment the game shows its home screen. Later than that it is kept for the next launch.
 *
 * App updates (APK: launcher icon, this code), see AppUpdate: a newer APK is downloaded and checked
 * in the background. Where Android allows it (12+, installs from this app allowed) it is installed
 * without asking when the user leaves the app from the game's home screen, so nothing in progress is
 * lost and nobody watches the app restart. Otherwise the home screen offers it. Once, the app asks
 * the user to allow installs from it, which is what makes the silent updates possible.
 *
 * The page talks to the app the way it talked to the Expo shell: window.ReactNativeWebView.postMessage
 * carries saves, vibrations and "exit"; window.__BM_SAVE hands the native copy of the save back in;
 * the back button and pausing call window.__bmBack and window.__bmPause.
 */
public class MainActivity extends Activity {
    // where the game comes from: AppUpdate.gameUrl (stored; version.json can move it), else AppUpdate.DEFAULT_GAME
    static final String BASE_URL = "https://brickmaster.local/";
    static final long WAIT_MS = 3500, LATE_MS = 30000;
    static final long ASK_AGAIN_MS = 7L * 24 * 3600 * 1000;
    static final int NIGHT = Color.rgb(4, 5, 10);
    static final String PHASE_JS = "(function(){try{return window.__bm.state.phase}catch(e){return ''}})()";
    static volatile boolean foreground = false; // read by AppUpdate.Done

    private final Handler ui = new Handler(Looper.getMainLooper());
    private SharedPreferences prefs;
    private WebView web;
    private View splash;
    private TextView status;
    private boolean shown = false;
    private String shownHtml = null, pendingHtml = null;
    private long startedAt = 0;
    private float safeTop = 0, safeBottom = 0; // camera cutout, in CSS px
    private boolean resumed = false, appUpdateChecked = false, dialogShown = false, installing = false, sentToSettings = false;
    private String phase = "";                 // the game's phase, read every 2 s while in front ("title" = home screen)
    private AppUpdate.Release ready = null;    // a verified newer APK waiting for its moment

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        prefs = getSharedPreferences("brickmaster", MODE_PRIVATE);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(NIGHT);
        web = new WebView(this);
        web.setBackgroundColor(NIGHT);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.addJavascriptInterface(new Bridge(), "BMNative");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                hideSplash();
                pushSafeArea();
                checkAppUpdate();
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return openOutside(request.getUrl());
            }

            @SuppressWarnings("deprecation")
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return openOutside(Uri.parse(url));
            }
        });
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        splash = buildSplash();
        root.addView(splash, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        // draw under the camera cutout too; the game keeps its HUD below it (see pushSafeArea)
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }
        root.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override
            public WindowInsets onApplyWindowInsets(View v, WindowInsets insets) {
                if (Build.VERSION.SDK_INT >= 28) {
                    DisplayCutout cut = insets.getDisplayCutout();
                    float d = getResources().getDisplayMetrics().density;
                    safeTop = cut == null ? 0 : cut.getSafeInsetTop() / d;
                    safeBottom = cut == null ? 0 : cut.getSafeInsetBottom() / d;
                    pushSafeArea();
                }
                return insets;
            }
        });
        immersive();
        load();
    }

    // ---------- loading and updating the game ----------

    private void load() {
        startedAt = SystemClock.uptimeMillis();
        status.setText(korean() ? "최신 버전 확인 중…" : "Checking for updates…");
        new Thread(new Runnable() {
            @Override
            public void run() {
                final String fresh = fetch();
                if (fresh != null) writeCache(fresh);
                ui.post(new Runnable() {
                    @Override
                    public void run() {
                        if (fresh == null) return;
                        if (!shown) show(fresh);
                        // started with an older copy: swap the new one in on the home screen (see onPhase)
                        else if (!fresh.equals(shownHtml) && SystemClock.uptimeMillis() - startedAt < LATE_MS) pendingHtml = fresh;
                    }
                });
            }
        }).start();
        // slow or no network: start with what we have
        ui.postDelayed(new Runnable() {
            @Override
            public void run() {
                if (!shown) show(cachedOrBundled());
            }
        }, WAIT_MS);
    }

    // The stored place first; if it does not answer, the built-in one (see AppUpdate.follow).
    private String fetch() {
        String url = AppUpdate.gameUrl(this), html = fetchFrom(url);
        if (html == null && !url.equals(AppUpdate.DEFAULT_GAME)) html = fetchFrom(AppUpdate.DEFAULT_GAME);
        return html;
    }

    private static String fetchFrom(String url) {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(url + "?t=" + System.currentTimeMillis()).openConnection();
            c.setConnectTimeout(8000);
            c.setReadTimeout(15000);
            c.setUseCaches(false);
            c.setRequestProperty("Cache-Control", "no-cache");
            if (c.getResponseCode() != 200) return null;
            String html = readAll(c.getInputStream());
            return looksLikeGame(html) ? html : null;
        } catch (Exception e) {
            return null;
        } finally {
            if (c != null) c.disconnect();
        }
    }

    static boolean looksLikeGame(String html) {
        return html != null && html.length() > 50000 && html.contains("window.__bm") && html.contains("</script>");
    }

    private File cacheFile() {
        return new File(getFilesDir(), "game.html");
    }

    private void writeCache(String html) {
        try {
            File tmp = new File(getFilesDir(), "game.html.part");
            FileOutputStream out = new FileOutputStream(tmp);
            out.write(html.getBytes("UTF-8"));
            out.close();
            if (!tmp.renameTo(cacheFile())) tmp.delete();
        } catch (Exception ignored) {
        }
    }

    private String cachedOrBundled() {
        try {
            File f = cacheFile();
            if (f.exists()) {
                String html = readAll(new FileInputStream(f));
                if (looksLikeGame(html)) return html;
            }
        } catch (Exception ignored) {
        }
        try {
            return readAll(getAssets().open("game.html"));
        } catch (Exception e) {
            return "<body style='background:#04050a;color:#fff;font-family:sans-serif'>Brickmaster could not start.</body>";
        }
    }

    private void show(String html) {
        if (shown) return;
        shown = true;
        shownHtml = html;
        status.setText(korean() ? "불러오는 중…" : "Loading…");
        String save = prefs.getString("save", "");
        String head = "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no\">"
                + "<script>window.ReactNativeWebView={postMessage:function(m){BMNative.post(String(m))}};"
                + "window.__BM_SAVE=" + JSONObject.quote(save) + ";window.__BM_APP=1;window.__BM_APPVER=" + JSONObject.quote(appVersion()) + ";"
                + "window.__BM_SAFE={top:" + safeTop + ",bottom:" + safeBottom + "};</script>";
        web.loadDataWithBaseURL(BASE_URL, head + html, "text/html", "utf-8", null);
    }

    // A newer game arrived after an older copy started: reload with it, behind the splash.
    private void reloadWith(String html) {
        pendingHtml = null;
        shown = false;
        splash.animate().cancel();
        splash.setAlpha(1f);
        splash.setVisibility(View.VISIBLE);
        show(html);
        status.setText(gameKorean() ? "새 버전 적용 중…" : "Applying the update…");
    }

    // The cutout size can arrive after the page: hand it over and let the game re-fit.
    private void pushSafeArea() {
        if (web == null || !shown) return;
        web.evaluateJavascript("window.__BM_SAFE={top:" + safeTop + ",bottom:" + safeBottom + "};window.__bmResize&&window.__bmResize();", null);
    }

    private static String readAll(InputStream in) throws java.io.IOException {
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return out.toString("UTF-8");
        } finally {
            in.close();
        }
    }

    // ---------- watching the game: the home screen is where updates may happen ----------

    private final Runnable poll = new Runnable() {
        @Override
        public void run() {
            ui.removeCallbacks(this);
            if (!resumed || web == null) return;
            if (shown) web.evaluateJavascript(PHASE_JS, new ValueCallback<String>() {
                @Override
                public void onReceiveValue(String v) {
                    phase = v == null ? "" : v.replace("\"", "");
                    onPhase();
                }
            });
            ui.postDelayed(this, 2000);
        }
    };

    private void onPhase() {
        if (!resumed || web == null || isFinishing() || !"title".equals(phase)) return;
        if (pendingHtml != null) {
            reloadWith(pendingHtml);
            return;
        }
        if (dialogShown) return; // at most one question per launch
        if (shouldAskForAutoUpdate()) askForAutoUpdate();
        else if (ready != null && !AppUpdate.canInstallSilently(this, ready.code)) offerAppUpdate(ready);
    }

    // ---------- updating the app itself (see AppUpdate) ----------

    private void checkAppUpdate() {
        if (appUpdateChecked) return;
        appUpdateChecked = true;
        final boolean ko = gameKorean();
        ui.postDelayed(new Runnable() {
            @Override
            public void run() {
                new Thread(new Runnable() {
                    @Override
                    public void run() {
                        final AppUpdate.Release r = AppUpdate.findNewer(MainActivity.this, ko);
                        if (r != null) ui.post(new Runnable() {
                            @Override
                            public void run() {
                                ready = r;
                            }
                        });
                    }
                }).start();
            }
        }, 2500);
    }

    // Leaving the app from its home screen: install a waiting update now, silently. Nothing in progress
    // is lost when the new version replaces this one, and the user is looking at something else.
    private void installInBackground() {
        final AppUpdate.Release r = ready;
        if (r == null || installing || !"title".equals(phase) || !AppUpdate.canInstallSilently(this, r.code)) return;
        installing = true;
        final android.content.Context app = getApplicationContext();
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    AppUpdate.install(app, r.apk, r.code);
                } catch (Exception e) {
                    installing = false;
                }
            }
        }).start();
    }

    // Android 12+ installs the app's own updates without asking once installs from it are allowed.
    // Ask for that once (again after a week if declined); on older Android the update prompt remains.
    private boolean shouldAskForAutoUpdate() {
        if (Build.VERSION.SDK_INT < 31) return false;
        if (getPackageManager().canRequestPackageInstalls()) return false;
        return System.currentTimeMillis() - prefs.getLong("askedAuto", 0) > ASK_AGAIN_MS;
    }

    private void askForAutoUpdate() {
        dialogShown = true;
        prefs.edit().putLong("askedAuto", System.currentTimeMillis()).apply();
        final boolean ko = gameKorean();
        try {
            new AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
                    .setTitle(ko ? "자동 업데이트 켜기" : "Turn on automatic updates")
                    .setMessage(ko
                            ? "새 버전이 나오면 앱이 알아서 설치하도록, 다음 화면에서 Brickmaster의 '이 출처 허용'을 켜 주세요. 한 번만 하면 앞으로 직접 설치할 필요가 없어요."
                            : "To let the app install new versions by itself, turn on \"Allow from this source\" for Brickmaster on the next screen. You only do this once.")
                    .setPositiveButton(ko ? "설정 열기" : "Open settings", new DialogInterface.OnClickListener() {
                        @Override
                        public void onClick(DialogInterface d, int which) {
                            try {
                                sentToSettings = true;
                                startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName())));
                            } catch (Exception e) {
                                sentToSettings = false;
                            }
                        }
                    })
                    .setNegativeButton(ko ? "나중에" : "Later", null)
                    .show();
        } catch (Exception ignored) {
        }
    }

    // Older Android, installs from this app not allowed, or Android asked to confirm last time.
    private void offerAppUpdate(final AppUpdate.Release r) {
        dialogShown = true;
        final boolean ko = gameKorean();
        String body = (r.note.length() > 0 ? r.note + "\n\n" : "") + (ko
                ? "설치하면 앱이 잠깐 닫혀요. 다시 열면 진행 상황은 그대로예요."
                : "The app closes while it installs; open it again and your progress is still there.");
        try {
            new AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
                    .setTitle((ko ? "앱 업데이트 " : "App update ") + r.name)
                    .setMessage(body)
                    .setPositiveButton(ko ? "업데이트" : "Update", new DialogInterface.OnClickListener() {
                        @Override
                        public void onClick(DialogInterface d, int which) {
                            installNow(r, ko);
                        }
                    })
                    .setNegativeButton(ko ? "나중에" : "Later", null)
                    .show();
        } catch (Exception ignored) {
        }
    }

    private void installNow(final AppUpdate.Release r, final boolean ko) {
        if (installing) return;
        installing = true;
        Toast.makeText(this, ko ? "업데이트 준비 중…" : "Preparing the update…", Toast.LENGTH_SHORT).show();
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    AppUpdate.install(MainActivity.this, r.apk, r.code);
                } catch (final Exception e) {
                    installing = false;
                    ui.post(new Runnable() {
                        @Override
                        public void run() {
                            Toast.makeText(MainActivity.this, (ko ? "업데이트 실패: " : "Update failed: ") + e.getMessage(), Toast.LENGTH_LONG).show();
                        }
                    });
                }
            }
        }).start();
    }

    private String appVersion() {
        try {
            return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
        } catch (Exception e) {
            return "";
        }
    }

    // The game's own language setting (from the mirrored save), else the phone's.
    private boolean gameKorean() {
        try {
            JSONObject set = new JSONObject(prefs.getString("save", "{}")).optJSONObject("settings");
            String l = set == null ? "" : set.optString("lang", "");
            if ("ko".equals(l) || "en".equals(l)) return "ko".equals(l);
        } catch (Exception ignored) {
        }
        return korean();
    }

    // ---------- the page's messages ----------

    class Bridge {
        @JavascriptInterface
        public void post(String msg) {
            try {
                JSONObject o = new JSONObject(msg);
                String t = o.optString("t");
                if ("save".equals(t)) {
                    prefs.edit().putString("save", o.optString("data")).apply();
                } else if ("haptic".equals(t)) {
                    String k = o.optString("s");
                    vibrate("heavy".equals(k) ? 40 : "medium".equals(k) ? 22 : 12);
                } else if ("exit".equals(t)) {
                    ui.post(new Runnable() {
                        @Override
                        public void run() {
                            phase = "title"; // exit is only offered on the home screen
                            finish();
                        }
                    });
                }
            } catch (Exception ignored) {
            }
        }
    }

    @SuppressWarnings("deprecation")
    private void vibrate(int ms) {
        try {
            Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE);
            if (v == null || !v.hasVibrator()) return;
            if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE));
            else v.vibrate(ms);
        } catch (Exception ignored) {
        }
    }

    private boolean openOutside(Uri uri) {
        if (uri == null) return false;
        String scheme = uri.getScheme(), host = uri.getHost();
        if ("about".equals(scheme) || "data".equals(scheme) || "brickmaster.local".equals(host)) return false;
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (Exception ignored) {
        }
        return true;
    }

    // ---------- screen ----------

    private View buildSplash() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setBackgroundColor(NIGHT);
        ImageView logo = new ImageView(this);
        logo.setImageResource(R.drawable.splash_logo);
        int size = dp(132);
        box.addView(logo, new LinearLayout.LayoutParams(size, size));
        TextView name = new TextView(this);
        name.setText("BRICKMASTER");
        name.setTextColor(Color.rgb(56, 242, 255));
        name.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20);
        name.setTypeface(Typeface.DEFAULT_BOLD);
        name.setLetterSpacing(0.3f);
        name.setShadowLayer(dp(10), 0, 0, Color.rgb(56, 242, 255));
        name.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-2, -2);
        lp.topMargin = dp(22);
        box.addView(name, lp);
        status = new TextView(this);
        status.setTextColor(Color.rgb(143, 150, 184));
        status.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        status.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams sp = new LinearLayout.LayoutParams(-2, -2);
        sp.topMargin = dp(10);
        box.addView(status, sp);
        TextView ver = new TextView(this);
        ver.setText("v" + appVersion());
        ver.setTextColor(Color.rgb(90, 96, 128));
        ver.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        ver.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams vp = new LinearLayout.LayoutParams(-2, -2);
        vp.topMargin = dp(6);
        box.addView(ver, vp);
        return box;
    }

    private void hideSplash() {
        if (splash == null || splash.getVisibility() != View.VISIBLE) return;
        splash.animate().alpha(0f).setDuration(260).withEndAction(new Runnable() {
            @Override
            public void run() {
                splash.setVisibility(View.GONE);
            }
        });
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private static boolean korean() {
        return "ko".equals(Locale.getDefault().getLanguage());
    }

    @SuppressWarnings("deprecation")
    private void immersive() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) immersive();
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        // the game decides: close a menu, pause, or (from the home screen) ask to exit
        if (web != null && shown) web.evaluateJavascript("window.__bmBack && window.__bmBack(); true;", null);
        else super.onBackPressed();
    }

    @Override
    protected void onPause() {
        resumed = false;
        foreground = false;
        if (web != null) {
            // one last look at where the game is, for installInBackground
            web.evaluateJavascript(PHASE_JS, new ValueCallback<String>() {
                @Override
                public void onReceiveValue(String v) {
                    if (v != null) phase = v.replace("\"", "");
                }
            });
            web.evaluateJavascript("window.__bmPause && window.__bmPause(); true;", null);
            web.onPause();
        }
        super.onPause();
    }

    @Override
    protected void onStop() {
        super.onStop();
        installInBackground();
    }

    @Override
    protected void onResume() {
        super.onResume();
        resumed = true;
        foreground = true;
        if (web != null) web.onResume();
        immersive();
        if (sentToSettings) {
            sentToSettings = false;
            if (Build.VERSION.SDK_INT >= 26 && getPackageManager().canRequestPackageInstalls())
                Toast.makeText(this, gameKorean() ? "자동 업데이트가 켜졌어요" : "Automatic updates are on", Toast.LENGTH_SHORT).show();
        }
        ui.postDelayed(poll, 1000);
    }

    @Override
    protected void onDestroy() {
        ui.removeCallbacks(poll);
        if (web != null) {
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
