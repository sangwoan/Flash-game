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
import android.view.ViewGroup;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.security.PublicKey;
import java.util.Locale;

/**
 * Brickmaster for Android: one full-screen WebView running the game.
 *
 * Two builds from this source (build.sh FLAVOR): "play" for Google Play plays the game inside the app
 * bundle and has no network at all; "direct" (the APK installed from the repository) also updates.
 *
 * Game updates (direct): every launch asks for the latest signed game (brickmaster-android/game.html,
 * see Signed), sending the cached copy's ETag. Unchanged: the cached copy starts at once. A new one
 * that arrives within WAIT_MS is played at once; otherwise the last downloaded copy (or the copy
 * inside the APK) starts, and a download that lands within LATE_MS replaces it the moment the game
 * shows its home screen. Later than that it is kept for the next launch. Unsigned: never played.
 *
 * Security (v3.36): the WebView loads nothing from outside the app (fonts come from the APK's assets,
 * every other request is refused), opens only http(s) links, and only in the browser; no file or
 * content access, no inspector. Saves are sealed against editing and the app checks its own signature
 * (Guard). A crashed WebView renderer restarts the screen instead of closing the app.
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
    // the game's phase ("title" = home screen): window.__bmPhase since 3.36, window.__bm.state.phase before
    static final String PHASE_JS = "(function(){try{return window.__bmPhase?window.__bmPhase():window.__bm.state.phase}catch(e){return ''}})()";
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
    private PublicKey gameKey;                 // the key game.html must be signed with (BuildConfig.GAME_CERT)
    private Guard.Opened opened;               // the save to start with, and what the check found (Guard)
    private String appState = "ok";            // Guard.appState: "modified" for a re-signed or debuggable app
    private String bundledHtml = null;         // the game inside the APK

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        prefs = getSharedPreferences("brickmaster", MODE_PRIVATE);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        WebView.setWebContentsDebuggingEnabled(false); // also for a copy someone made debuggable
        gameKey = Signed.key(BuildConfig.GAME_CERT);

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
        // the page needs none of these: files, content providers, location, new windows, mixed content
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setGeolocationEnabled(false);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setSupportMultipleWindows(false); // a target=_blank link comes to shouldOverrideUrlLoading
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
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

            // Everything the page loads: the bundled fonts from the APK, nothing from anywhere else.
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                String scheme = u.getScheme();
                if (!"http".equals(scheme) && !"https".equals(scheme)) return null; // data:, blob: stay in the page
                String path = u.getPath();
                if ("brickmaster.local".equals(u.getHost()) && path != null && path.matches("/fonts/[a-z0-9-]+\\.woff2")) {
                    try {
                        WebResourceResponse r = new WebResourceResponse("font/woff2", null, getAssets().open(path.substring(1)));
                        java.util.Map<String, String> h = new java.util.HashMap<>();
                        h.put("Cache-Control", "max-age=31536000");
                        r.setResponseHeaders(h);
                        return r;
                    } catch (Exception ignored) {
                    }
                }
                WebResourceResponse no = new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0]));
                no.setStatusCodeAndReasonPhrase(403, "Blocked");
                return no;
            }

            // The WebView's renderer died (low memory, a WebView bug): start the screen again rather
            // than let Android close the app. The save is already on disk.
            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                if (view == web) {
                    ViewGroup parent = (ViewGroup) view.getParent();
                    if (parent != null) parent.removeView(view);
                    view.destroy();
                    web = null;
                }
                ui.post(new Runnable() {
                    @Override
                    public void run() {
                        if (!isFinishing()) recreate();
                    }
                });
                return true;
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
                if (Build.VERSION.SDK_INT >= 30) {
                    // edge to edge (Android 15+ always): keep the HUD clear of the cutout and of any bars
                    // that stay visible (split screen, windows); hidden or swiped-in bars count as 0
                    android.graphics.Insets in = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                    float d = getResources().getDisplayMetrics().density;
                    safeTop = in.top / d;
                    safeBottom = in.bottom / d;
                    pushSafeArea();
                } else if (Build.VERSION.SDK_INT >= 28) {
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
        if (Build.VERSION.SDK_INT >= 33) registerBack();
        load();
    }

    // ---------- loading and updating the game ----------

    // Files, the Keystore and the network stay off the main thread; the screen starts when the save
    // check is done (normally a few milliseconds), with what is there by WAIT_MS at the latest.
    private void load() {
        startedAt = SystemClock.uptimeMillis();
        status.setText(AppUpdate.ENABLED ? (korean() ? "최신 버전 확인 중…" : "Checking for updates…") : (korean() ? "불러오는 중…" : "Loading…"));
        new Thread(new Runnable() {
            @Override
            public void run() {
                final Guard.Opened o = Guard.open(prefs);
                final String app = Guard.appState(MainActivity.this);
                final String bundled = readBundled(), cached = AppUpdate.ENABLED ? readCache() : null;
                ui.post(new Runnable() {
                    @Override
                    public void run() {
                        opened = o;
                        appState = app;
                        bundledHtml = bundled;
                        if (!AppUpdate.ENABLED) {
                            show(bundled); // Google Play build: the game inside the bundle, nothing else
                            return;
                        }
                        // slow or no network: start with what we have
                        ui.postDelayed(new Runnable() {
                            @Override
                            public void run() {
                                if (!shown) show(cached != null ? cached : bundledHtml);
                            }
                        }, Math.max(0, WAIT_MS - (SystemClock.uptimeMillis() - startedAt)));
                    }
                });
                if (!AppUpdate.ENABLED) return;
                AppUpdate.Game g = AppUpdate.fetchGame(MainActivity.this, gameKey, cached != null ? prefs.getString("gameEtag", "") : "");
                if (g.signed != null) writeCache(g.signed);
                final String fresh = g.signed != null ? Signed.body(g.signed, gameKey) : null;
                final boolean unchanged = g.unchanged && cached != null;
                ui.post(new Runnable() {
                    @Override
                    public void run() {
                        if (opened == null) {
                            ui.post(this); // the save check posted first, so this is only a safety net
                            return;
                        }
                        if (fresh != null) {
                            if (!shown) show(fresh);
                            // started with an older copy: swap the new one in on the home screen (see onPhase)
                            else if (!fresh.equals(shownHtml) && SystemClock.uptimeMillis() - startedAt < LATE_MS) pendingHtml = fresh;
                        } else if (unchanged && !shown) show(cached);
                    }
                });
            }
        }).start();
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

    // The last downloaded game, only if its signature still checks out (an edited file is not played).
    private String readCache() {
        try {
            File f = cacheFile();
            return f.exists() ? Signed.body(readAll(new FileInputStream(f)), gameKey) : null;
        } catch (Exception e) {
            return null;
        }
    }

    // The game inside the APK (covered by the APK's own signature), without its signature line.
    private String readBundled() {
        try {
            String html = readAll(getAssets().open("game.html"));
            int at = html.lastIndexOf(Signed.MARK);
            return at > 0 ? html.substring(0, at) : html;
        } catch (Exception e) {
            return "<body style='background:#04050a;color:#fff;font-family:sans-serif'>Brickmaster could not start.</body>";
        }
    }

    private void show(String html) {
        if (shown) return;
        shown = true;
        shownHtml = html;
        status.setText(korean() ? "불러오는 중…" : "Loading…");
        // JSONObject.quote also writes "</" as "<\/", so no save can end this script early
        String head = "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no\">"
                + "<script>window.ReactNativeWebView={postMessage:function(m){BMNative.post(String(m))}};"
                + "window.__BM_SAVE=" + JSONObject.quote(opened.save) + ";"
                + (opened.suspect.length() > 0 ? "window.__BM_SAVE_SUSPECT=" + JSONObject.quote(opened.suspect) + ";" : "")
                + "window.__BM_GUARD={save:" + JSONObject.quote(opened.state) + ",app:" + JSONObject.quote(appState) + "};"
                + "window.__BM_APP=1;window.__BM_APPVER=" + JSONObject.quote(appVersion()) + ";"
                + "window.__BM_SAFE={top:" + safeTop + ",bottom:" + safeBottom + "};</script>";
        web.loadDataWithBaseURL(BASE_URL, head + html, "text/html", "utf-8", null);
    }

    // A newer game arrived after an older copy started: reload with it, behind the splash.
    private void reloadWith(String html) {
        pendingHtml = null;
        // the page has been saving all along: its latest save is the one to carry over, already sealed
        Guard.Opened o = new Guard.Opened();
        o.save = prefs.getString("save", "");
        o.state = opened.state;
        opened = o;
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
        if (!AppUpdate.ENABLED || dialogShown) return; // at most one question per launch
        if (shouldAskForAutoUpdate()) askForAutoUpdate();
        else if (ready != null && !AppUpdate.canInstallSilently(this, ready.code)) offerAppUpdate(ready);
    }

    // ---------- updating the app itself (see AppUpdate) ----------

    private void checkAppUpdate() {
        if (!AppUpdate.ENABLED || appUpdateChecked) return;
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
        if (!AppUpdate.ENABLED || r == null || installing || !"title".equals(phase) || !AppUpdate.canInstallSilently(this, r.code)) return;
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
        if (!AppUpdate.ENABLED || Build.VERSION.SDK_INT < 31) return false;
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
                    String data = o.optString("data");
                    if (data.length() > 0 && data.length() < 4_000_000) Guard.store(prefs, data);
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

    // Links (the privacy policy) open in the browser; only http(s), nothing else leaves the page
    // (no intent:, file:, content: or market: tricks), and the page itself never navigates away.
    private boolean openOutside(Uri uri) {
        if (uri == null) return true;
        String scheme = uri.getScheme(), host = uri.getHost();
        if ("about".equals(scheme) || "data".equals(scheme) || "brickmaster.local".equals(host)) return false;
        if ("https".equals(scheme) || "http".equals(scheme)) try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE));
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

    // Back (button or gesture): the game decides: close a menu, pause, or (from the home screen) ask
    // to exit, which comes back as the "exit" message. Android 13+ (and always when targeting 16):
    // OnBackInvokedCallback; before, onBackPressed.
    private void onBack() {
        if (web != null && shown) web.evaluateJavascript("window.__bmBack && window.__bmBack(); true;", null);
        else finish();
    }

    @android.annotation.TargetApi(33)
    private void registerBack() {
        getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, new OnBackInvokedCallback() {
            @Override
            public void onBackInvoked() {
                onBack();
            }
        });
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        onBack();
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
