package com.brickmaster.game;

import java.nio.file.Files;
import java.nio.file.Paths;
import java.security.PublicKey;

/**
 * Desktop check of Signed (the app's game signature check) against the real game.html:
 *   javac -d /tmp/st src/com/brickmaster/game/Signed.java tools/SignedTest.java
 *   java -cp /tmp/st com.brickmaster.game.SignedTest game.html ../brickmaster/tools/qa/app-cert.pem
 */
public class SignedTest {
    static int fails = 0;

    static void ok(boolean c, String m) {
        System.out.println((c ? "ok   " : "FAIL ") + m);
        if (!c) fails++;
    }

    public static void main(String[] a) throws Exception {
        String html = new String(Files.readAllBytes(Paths.get(a[0])), "UTF-8");
        String pem = new String(Files.readAllBytes(Paths.get(a[1])), "UTF-8");
        String b64 = pem.replaceAll("-----[A-Z ]+-----", "").replaceAll("\\s", "");
        PublicKey key = Signed.key(b64);
        ok(key != null, "certificate -> public key");
        String body = Signed.body(html, key);
        ok(body != null && body.length() > 300000 && html.startsWith(body), "game.html verifies, body " + (body == null ? 0 : body.length()) + " chars");
        int i = html.length() / 3;
        String changed = html.substring(0, i) + (html.charAt(i) == 'x' ? 'y' : 'x') + html.substring(i + 1);
        ok(Signed.body(changed, key) == null, "one changed character fails");
        ok(Signed.body(body, key) == null, "unsigned fails");
        ok(Signed.body(html + "<script>alert(1)</script>", key) == null, "anything after the signature fails");
        ok(Signed.body(html.replace("<!--bmsig ", "<!--bmsig AAAA"), key) == null, "a changed signature fails");
        String[] other = { "MIIB", "" };
        ok(Signed.key(other[0]) == null && Signed.body(html, null) == null, "no key, no game");
        System.out.println(fails == 0 ? "all passed" : fails + " failed");
        System.exit(fails == 0 ? 0 : 1);
    }
}
