package app.solorpg.table;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Shows the app in /assets full screen, and lends it the things a web page cannot do itself. */
public class MainActivity extends Activity implements Updater.Listener {
    // Saved stories belong to this address. Changing it would make them disappear.
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/index.html";
    private static final int PICK = 1, SAVE = 2;
    private static final long CHECK_EVERY = 6 * 60 * 60 * 1000L;

    private WebView web;
    private Updater updater;
    private long checked;
    private ValueCallback<Uri[]> picking;
    private byte[] saving;
    // A file sent here from another app, waiting for the page to collect it.
    private volatile Uri incoming, handing;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        updater = new Updater(getApplicationContext(), this);
        if (state == null) receive(getIntent());

        web = new WebView(this);
        web.setBackgroundColor(0xFF1A1E19);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);

        web.addJavascriptInterface(new Bridge(), "Native");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        web.loadUrl(HOME);
    }

    // ---------- files sent from other apps (Share, or Open with) ----------

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        receive(i);
        if (incoming != null) js("window.onIncoming && window.onIncoming()");
    }

    @SuppressWarnings("deprecation")
    private void receive(Intent i) {
        if (i == null || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        Uri u = Intent.ACTION_SEND.equals(i.getAction()) ? (Uri) i.getParcelableExtra(Intent.EXTRA_STREAM)
                : Intent.ACTION_VIEW.equals(i.getAction()) ? i.getData() : null;
        // Only real shared content: never a path into this app's own private files.
        if (u != null && "content".equals(u.getScheme())) incoming = u;
    }

    private String nameOf(Uri u) {
        try (Cursor c = getContentResolver().query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (c != null && c.moveToFirst() && c.getString(0) != null) return c.getString(0);
        } catch (Exception e) {
            // Some apps do not give a name.
        }
        String last = u.getLastPathSegment();
        return last == null ? "Rulebook" : last.substring(last.lastIndexOf('/') + 1);
    }

    // ---------- the page ----------

    private class Client extends WebViewClient {
        // Everything the page asks for is answered here, so the page itself never goes online.
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            String path = r.getUrl().getPath();
            if (path == null || path.length() < 2) path = "/index.html";
            try {
                if (!HOST.equals(r.getUrl().getHost())) throw new IOException("outside");
                if (path.equals("/incoming")) {
                    if (handing == null) throw new IOException("nothing waiting");
                    return new WebResourceResponse("application/octet-stream", null, getContentResolver().openInputStream(handing));
                }
                return new WebResourceResponse(mime(path), text(path) ? "utf-8" : null, getAssets().open(path.substring(1)));
            } catch (Exception e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", null, new ByteArrayInputStream(new byte[0]));
            }
        }

        // Links in the credits open in the real browser.
        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            if (HOST.equals(r.getUrl().getHost())) return false;
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl()));
            } catch (ActivityNotFoundException e) {
                toast("No browser found to open that link.");
            }
            return true;
        }

        // If the web engine runs out of memory, start again. Everything is already saved.
        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            recreate();
            return true;
        }
    }

    private class Chrome extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
            if (picking != null) picking.onReceiveValue(null);
            picking = cb;
            String[] want = p.getAcceptTypes();
            boolean pdf = want != null && want.length > 0 && want[0].contains("pdf");
            // GET_CONTENT, not OPEN_DOCUMENT: some tablets leave out Android's own picker, but their
            // Files app answers this one. Backups are often an unknown type, so those allow any file.
            Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(pdf ? "application/pdf" : "*/*");
            try {
                startActivityForResult(i, PICK);
            } catch (ActivityNotFoundException | SecurityException e) {
                picking = null;
                cb.onReceiveValue(null);
                js("window.noPicker && window.noPicker(" + pdf + ")");
            }
            return true;
        }
    }

    private class Bridge {
        @JavascriptInterface
        public int build() {
            return updater.current();
        }

        /** The page has loaded and can show a result, so look for a newer version. */
        @JavascriptInterface
        public void ready() {
            quietCheck();
        }

        @JavascriptInterface
        public void checkUpdate() {
            updater.check(false);
        }

        @JavascriptInterface
        public void installUpdate() {
            updater.install();
        }

        /** The name of a file sent from another app, once; the page then fetches /incoming. */
        @JavascriptInterface
        public String incoming() {
            Uri u = incoming;
            incoming = null;
            handing = u;
            return u == null ? "" : nameOf(u);
        }

        @JavascriptInterface
        public void saveFile(String name, String type, String text) {
            save(name, type, text.getBytes(StandardCharsets.UTF_8));
        }

        /** For files that are not text, such as a filled-in sheet. */
        @JavascriptInterface
        public void saveBytes(String name, String type, String base64) {
            save(name, type, Base64.decode(base64, Base64.DEFAULT));
        }

        private void save(final String name, final String type, final byte[] data) {
            if (Build.VERSION.SDK_INT >= 29) {
                saveToDownloads(name, type, data);
                return;
            }
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    saving = data;
                    Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE, name);
                    try {
                        startActivityForResult(i, SAVE);
                    } catch (ActivityNotFoundException e) {
                        saving = null;
                        toast("This device has no place to save files.");
                    }
                }
            });
        }
    }

    // ---------- saving ----------

    private void saveToDownloads(String name, String type, byte[] data) {
        ContentValues v = new ContentValues();
        v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
        v.put(MediaStore.MediaColumns.MIME_TYPE, name.endsWith(".json") || name.endsWith(".pdf") ? type : "application/octet-stream");
        v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Solo RPG");
        Uri u = null;
        try {
            u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
            try (OutputStream out = getContentResolver().openOutputStream(u)) {
                out.write(data);
            }
            toast("Saved in Downloads, in the Solo RPG folder.");
        } catch (Exception e) {
            if (u != null) getContentResolver().delete(u, null, null);
            toast("That did not save. The device may be full.");
        }
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (code == PICK && picking != null) {
            picking.onReceiveValue(uri == null ? null : new Uri[]{uri});
            picking = null;
        } else if (code == SAVE) {
            byte[] bytes = saving;
            saving = null;
            if (uri == null) return;
            if (bytes == null) {
                toast("That did not save. Please try again.");
                return;
            }
            try (OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
                out.write(bytes);
                toast("Saved.");
            } catch (Exception e) {
                toast("That did not save. Try a different folder.");
            }
        }
    }

    // ---------- updates ----------

    @Override
    public void onUpdate(String state, int build, long size, int percent, String message) {
        try {
            js("window.onUpdate && window.onUpdate(" + new JSONObject().put("s", state).put("build", build).put("size", size).put("p", percent).put("msg", message) + ")");
        } catch (Exception e) {
            // Cannot happen: these are all plain values.
        }
    }

    // ---------- coming and going ----------

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.onBack ? window.onBack() : false", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String handled) {
                if (!"true".equals(handled)) moveTaskToBack(true);
            }
        });
    }

    @Override
    protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        // The very first check waits for the page, which asks for it once it is ready.
        if (checked != 0 && System.currentTimeMillis() - checked > CHECK_EVERY) quietCheck();
    }

    private void quietCheck() {
        checked = System.currentTimeMillis();
        updater.check(true);
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        web = null;
        super.onDestroy();
    }

    private void js(final String code) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (web != null) web.evaluateJavascript(code, null);
            }
        });
    }

    private void toast(final String t) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                Toast.makeText(MainActivity.this, t, Toast.LENGTH_LONG).show();
            }
        });
    }

    private static boolean text(String p) {
        return p.endsWith("html") || p.endsWith("js") || p.endsWith("css") || p.endsWith("svg") || p.endsWith("webmanifest") || p.endsWith("txt");
    }

    private static String mime(String p) {
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith("js")) return "text/javascript"; // .js and .mjs
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".jpg")) return "image/jpeg";
        if (p.endsWith(".webmanifest")) return "application/manifest+json";
        if (p.endsWith(".txt")) return "text/plain";
        return "application/octet-stream";
    }
}
