package app.solorpg.table;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Checks this app's GitHub releases for a newer build and installs it over the top.
 * Each release is tagged build-N and has versionCode N, so a higher N is newer.
 */
class Updater {
    private static final String LATEST = "https://api.github.com/repos/Shane572/Solo-TTRPG-s/releases/latest";

    interface Listener {
        /** state: checking, latest, available, downloading, waiting, failed or idle. */
        void onUpdate(String state, int build, long size, int percent, String message);
    }

    private final Context context;
    private final Listener listener;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private volatile boolean busy;
    private int build;
    private long size;
    private String apk;

    Updater(Context context, Listener listener) {
        this.context = context;
        this.listener = listener;
    }

    int current() {
        try {
            return context.getPackageManager().getPackageInfo(context.getPackageName(), 0).versionCode;
        } catch (Exception e) {
            return 0;
        }
    }

    /** quiet: being offline is normal for this app, so the check at launch never complains. */
    void check(final boolean quiet) {
        if (busy) return;
        busy = true;
        if (!quiet) say("checking", 0, "");
        worker.execute(new Runnable() {
            @Override
            public void run() {
                try {
                    find();
                    if (apk != null && build > current()) say("available", 0, "");
                    else if (!quiet) say("latest", 0, "");
                } catch (Exception e) {
                    if (!quiet) say("failed", 0, "Could not check for updates. Are you online?");
                } finally {
                    busy = false;
                }
            }
        });
    }

    private void find() throws Exception {
        HttpURLConnection c = open(LATEST);
        try {
            if (c.getResponseCode() != 200) throw new IOException("GitHub replied " + c.getResponseCode());
            ByteArrayOutputStream text = new ByteArrayOutputStream();
            try (InputStream in = c.getInputStream()) {
                byte[] b = new byte[8192];
                for (int n; (n = in.read(b)) > 0; ) text.write(b, 0, n);
            }
            JSONObject release = new JSONObject(text.toString("UTF-8"));
            String tag = release.getString("tag_name");
            JSONArray files = release.getJSONArray("assets");
            build = 0;
            apk = null;
            for (int i = 0; i < files.length(); i++) {
                JSONObject f = files.getJSONObject(i);
                if (!tag.startsWith("build-") || !f.getString("name").endsWith(".apk")) continue;
                build = Integer.parseInt(tag.substring(6));
                apk = f.getString("browser_download_url");
                size = f.optLong("size");
            }
        } finally {
            c.disconnect();
        }
    }

    /** Streams the new version into Android's installer, which then asks the user to confirm. */
    void install() {
        if (busy || apk == null) return;
        busy = true;
        say("downloading", 0, "");
        worker.execute(new Runnable() {
            @Override
            public void run() {
                try {
                    download();
                    say("waiting", 100, "");
                } catch (Exception e) {
                    say("failed", 0, "The download did not finish. Check your connection and try again.");
                } finally {
                    busy = false;
                }
            }
        });
    }

    private void download() throws Exception {
        PackageInstaller installer = context.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(context.getPackageName());
        int id = installer.createSession(params);
        try (PackageInstaller.Session session = installer.openSession(id)) {
            try {
                HttpURLConnection c = open(apk);
                try {
                    if (c.getResponseCode() != 200) throw new IOException("Download failed " + c.getResponseCode());
                    long total = c.getContentLengthLong() > 0 ? c.getContentLengthLong() : size;
                    try (InputStream in = c.getInputStream(); OutputStream out = session.openWrite("app.apk", 0, total > 0 ? total : -1)) {
                        byte[] b = new byte[65536];
                        long done = 0;
                        int shown = 0;
                        for (int n; (n = in.read(b)) > 0; ) {
                            out.write(b, 0, n);
                            done += n;
                            int p = total > 0 ? (int) Math.min(99, done * 100 / total) : 0;
                            if (p >= shown + 5) say("downloading", shown = p, "");
                        }
                        session.fsync(out);
                    }
                } finally {
                    c.disconnect();
                }
                // Android fills in the result, so this has to be mutable where that is a choice.
                int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
                Intent result = new Intent(context, InstallResult.class);
                session.commit(PendingIntent.getBroadcast(context, id, result, flags).getIntentSender());
            } catch (Exception e) {
                session.abandon();
                throw e;
            }
        }
    }

    private static HttpURLConnection open(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(12000);
        c.setReadTimeout(30000);
        return c;
    }

    private void say(String state, int percent, String message) {
        listener.onUpdate(state, build, size, percent, message);
    }
}
