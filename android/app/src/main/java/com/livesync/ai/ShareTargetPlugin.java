package com.livesync.ai;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

/**
 * Receives what the user chooses to hand to LiveSync from another app:
 *  - text shared from any app (for example a bank alert) → the review screen. LiveSync never reads the SMS inbox.
 *  - a family view file tapped or shared in WhatsApp, Files or email → Family sharing, which asks for its code.
 *
 * Both are held in memory until the web layer collects them. Nothing is saved without the user's say-so.
 */
@CapacitorPlugin(name = "ShareTarget")
public class ShareTargetPlugin extends Plugin {
    /** Shared text is untrusted input: cap its size. */
    private static final int MAX_CHARS = 20000;
    /** A family view file is small; refuse anything bigger than this. */
    private static final int MAX_FILE_BYTES = 20 * 1024 * 1024;
    private static final String FAMILY_MARKER = "\"livesync-family-view\"";

    private static String pending = null;
    private static String pendingFile = null;
    private static ShareTargetPlugin instance = null;

    @Override
    public void load() {
        instance = this;
    }

    /** Called from MainActivity for the launch intent and for every later intent into the running app. */
    static void capture(Context context, Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        String type = intent.getType();

        Uri fileUri = null;
        if (Intent.ACTION_VIEW.equals(action)) {
            Uri data = intent.getData();
            if (data != null && ("content".equals(data.getScheme()) || "file".equals(data.getScheme()))) fileUri = data;
        } else if (Intent.ACTION_SEND.equals(action) && (type == null || !type.startsWith("text/") || intent.getParcelableExtra(Intent.EXTRA_STREAM) != null)) {
            fileUri = intent.getParcelableExtra(Intent.EXTRA_STREAM);
        }
        if (fileUri != null) {
            String text = readSmallText(context, fileUri);
            if (text != null && text.contains(FAMILY_MARKER)) {
                pendingFile = text;
                intent.setAction(Intent.ACTION_MAIN);
                intent.setData(null);
                if (instance != null) instance.notifyListeners("familyFileReceived", new JSObject(), true);
            }
            return;
        }

        if (!Intent.ACTION_SEND.equals(action) || type == null || !type.startsWith("text/")) return;
        CharSequence text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
        if (text == null || text.toString().trim().isEmpty()) return;
        String value = text.toString();
        pending = value.length() > MAX_CHARS ? value.substring(0, MAX_CHARS) : value;
        // Handle each share once, even if the activity is re-delivered the same intent.
        intent.setAction(Intent.ACTION_MAIN);
        if (instance != null) {
            instance.notifyListeners("shareReceived", new JSObject(), true);
        }
    }

    private static String readSmallText(Context context, Uri uri) {
        if (context == null) return null;
        try (InputStream in = context.getContentResolver().openInputStream(uri)) {
            if (in == null) return null;
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n, total = 0;
            while ((n = in.read(buf)) != -1) {
                total += n;
                if (total > MAX_FILE_BYTES) return null;
                out.write(buf, 0, n);
            }
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        } catch (Exception e) {
            return null;
        }
    }

    @PluginMethod
    public void getPending(PluginCall call) {
        JSObject result = new JSObject();
        result.put("text", pending);
        pending = null;
        call.resolve(result);
    }

    @PluginMethod
    public void getPendingFile(PluginCall call) {
        JSObject result = new JSObject();
        result.put("text", pendingFile);
        pendingFile = null;
        call.resolve(result);
    }
}
