package com.brickmaster.game;

import android.content.Context;

import java.io.File;

/**
 * The Google Play build (FLAVOR=play): no updates from anywhere but Google Play, so none of the
 * directly installed app's updater (src-direct/.../AppUpdate.java) is built in. This stub has the same
 * shape so MainActivity compiles unchanged; ENABLED is a constant, so the compiler drops every use.
 * The Play build plays the game inside the app bundle and has no INTERNET permission at all.
 */
public final class AppUpdate {
    static final boolean ENABLED = false;

    static final class Release {
        long code;
        String name = "";
        String note = "";
        File apk;
    }

    static final class Game {
        String signed;
        boolean unchanged;
    }

    private AppUpdate() {
    }

    static Game fetchGame(Context c, java.security.PublicKey key, String etag) {
        return new Game();
    }

    static Release findNewer(Context c, boolean korean) {
        return null;
    }

    static boolean canInstallSilently(Context c, long code) {
        return false;
    }

    static void install(Context c, File apk, long code) throws Exception {
        throw new UnsupportedOperationException("updates come from Google Play");
    }
}
