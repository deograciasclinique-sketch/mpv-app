package org.lifewordmission.app;

import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;

/**
 * Partage de l'application Life Word Mission :
 *  - shareApk  : envoie le fichier d'installation (APK) de l'application elle-même (fonctionne hors ligne)
 *  - shareText : envoie un message (lien de téléchargement)
 *  - getVersion: version installée
 * Ouvre directement WhatsApp (ou WhatsApp Business) ; sinon, la liste des applications de partage.
 */
@CapacitorPlugin(name = "AppShare")
public class AppSharePlugin extends Plugin {

    @PluginMethod
    public void shareApk(PluginCall call) {
        try {
            Context ctx = getContext();
            File src = new File(ctx.getApplicationInfo().sourceDir);
            File dir = new File(ctx.getCacheDir(), "partage");
            if (!dir.exists()) dir.mkdirs();
            File out = new File(dir, "Plans-2027-Bobo.apk");
            copy(src, out);
            Uri uri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", out);

            Intent i = new Intent(Intent.ACTION_SEND);
            i.setType("application/vnd.android.package-archive");
            i.putExtra(Intent.EXTRA_STREAM, uri);
            String text = call.getString("text", "");
            if (text != null && !text.isEmpty()) i.putExtra(Intent.EXTRA_TEXT, text);
            i.setClipData(ClipData.newRawUri("Plans-2027-Bobo.apk", uri));
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            launch(i, call, "Envoyer l'application");
        } catch (Exception e) {
            call.reject("Impossible de préparer le fichier : " + e.getMessage());
        }
    }

    @PluginMethod
    public void shareText(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_SEND);
        i.setType("text/plain");
        i.putExtra(Intent.EXTRA_TEXT, call.getString("text", ""));
        launch(i, call, "Envoyer le lien");
    }

    /** Partage une image PNG (affiche d'un programme). Paramètres : data (base64, sans « data:… »), filename, text, whatsapp. */
    @PluginMethod
    public void shareImage(PluginCall call) {
        try {
            File out = writeImage(call, new File(getContext().getCacheDir(), "partage"));
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", out);
            Intent i = new Intent(Intent.ACTION_SEND);
            i.setType("image/png");
            i.putExtra(Intent.EXTRA_STREAM, uri);
            String text = call.getString("text", "");
            if (text != null && !text.isEmpty()) i.putExtra(Intent.EXTRA_TEXT, text);
            i.setClipData(ClipData.newRawUri(out.getName(), uri));
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            launch(i, call, "Partager l'affiche");
        } catch (Exception e) {
            call.reject("Impossible de préparer l'affiche : " + e.getMessage());
        }
    }

    /** Enregistre l'affiche dans la Galerie (dossier Images/Life Word Mission). */
    @PluginMethod
    public void saveImage(PluginCall call) {
        try {
            String name = safeName(call.getString("filename", "Affiche.png"));
            byte[] bytes = android.util.Base64.decode(call.getString("data", ""), android.util.Base64.DEFAULT);
            JSObject r = new JSObject();
            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.Q) {
                android.content.ContentValues v = new android.content.ContentValues();
                v.put(android.provider.MediaStore.Images.Media.DISPLAY_NAME, name);
                v.put(android.provider.MediaStore.Images.Media.MIME_TYPE, "image/png");
                v.put(android.provider.MediaStore.Images.Media.RELATIVE_PATH, android.os.Environment.DIRECTORY_PICTURES + "/Life Word Mission");
                Uri uri = getContext().getContentResolver().insert(android.provider.MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
                if (uri == null) throw new Exception("galerie indisponible");
                try (OutputStream os = getContext().getContentResolver().openOutputStream(uri)) { os.write(bytes); }
                r.put("place", "Galerie › Images › Life Word Mission");
            } else {
                File dir = new File(getContext().getExternalFilesDir(android.os.Environment.DIRECTORY_PICTURES), "Life Word Mission");
                if (!dir.exists()) dir.mkdirs();
                File out = new File(dir, name);
                try (OutputStream os = new FileOutputStream(out)) { os.write(bytes); }
                r.put("place", out.getAbsolutePath());
            }
            call.resolve(r);
        } catch (Exception e) {
            call.reject("Impossible d'enregistrer l'affiche : " + e.getMessage());
        }
    }

    /** Partage un fichier quelconque (affiche en PDF). Paramètres : data (base64), filename, mime, text, whatsapp. */
    @PluginMethod
    public void shareFile(PluginCall call) {
        try {
            String name = safeFile(call.getString("filename", "Affiche.pdf"));
            File dir = new File(getContext().getCacheDir(), "partage");
            if (!dir.exists()) dir.mkdirs();
            File out = new File(dir, name);
            byte[] bytes = android.util.Base64.decode(call.getString("data", ""), android.util.Base64.DEFAULT);
            try (OutputStream os = new FileOutputStream(out)) { os.write(bytes); }
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", out);
            Intent i = new Intent(Intent.ACTION_SEND);
            i.setType(call.getString("mime", "application/pdf"));
            i.putExtra(Intent.EXTRA_STREAM, uri);
            String text = call.getString("text", "");
            if (text != null && !text.isEmpty()) i.putExtra(Intent.EXTRA_TEXT, text);
            i.setClipData(ClipData.newRawUri(out.getName(), uri));
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            launch(i, call, "Partager l'affiche");
        } catch (Exception e) {
            call.reject("Impossible de préparer le PDF : " + e.getMessage());
        }
    }

    /** Enregistre un fichier (affiche en PDF) dans Téléchargements/Life Word Mission. */
    @PluginMethod
    public void saveFile(PluginCall call) {
        try {
            String name = safeFile(call.getString("filename", "Affiche.pdf"));
            String mime = call.getString("mime", "application/pdf");
            byte[] bytes = android.util.Base64.decode(call.getString("data", ""), android.util.Base64.DEFAULT);
            JSObject r = new JSObject();
            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.Q) {
                android.content.ContentValues v = new android.content.ContentValues();
                v.put(android.provider.MediaStore.Downloads.DISPLAY_NAME, name);
                v.put(android.provider.MediaStore.Downloads.MIME_TYPE, mime);
                v.put(android.provider.MediaStore.Downloads.RELATIVE_PATH, android.os.Environment.DIRECTORY_DOWNLOADS + "/Life Word Mission");
                Uri uri = getContext().getContentResolver().insert(android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (uri == null) throw new Exception("dossier Téléchargements indisponible");
                try (OutputStream os = getContext().getContentResolver().openOutputStream(uri)) { os.write(bytes); }
                r.put("place", "Téléchargements › Life Word Mission");
            } else {
                File dir = new File(getContext().getExternalFilesDir(android.os.Environment.DIRECTORY_DOWNLOADS), "Life Word Mission");
                if (!dir.exists()) dir.mkdirs();
                File out = new File(dir, name);
                try (OutputStream os = new FileOutputStream(out)) { os.write(bytes); }
                r.put("place", out.getAbsolutePath());
            }
            call.resolve(r);
        } catch (Exception e) {
            call.reject("Impossible d'enregistrer le PDF : " + e.getMessage());
        }
    }

    private static String safeFile(String n) {
        String s = (n == null ? "" : n).replaceAll("[^A-Za-z0-9 ._-]", "").trim();
        return s.isEmpty() ? "Affiche.pdf" : s;
    }

    private File writeImage(PluginCall call, File dir) throws Exception {
        if (!dir.exists()) dir.mkdirs();
        File out = new File(dir, safeName(call.getString("filename", "Affiche.png")));
        byte[] bytes = android.util.Base64.decode(call.getString("data", ""), android.util.Base64.DEFAULT);
        try (OutputStream os = new FileOutputStream(out)) { os.write(bytes); }
        return out;
    }

    private static String safeName(String n) {
        String s = (n == null ? "" : n).replaceAll("[^A-Za-z0-9 ._-]", "").trim();
        if (s.isEmpty()) s = "Affiche";
        if (!s.toLowerCase().endsWith(".png")) s += ".png";
        return s;
    }

    /**
     * Mise à jour dans l'application : télécharge l'APK (url) dans le cache puis ouvre l'installateur Android.
     * Si l'autorisation « installer des applications inconnues » manque, ouvre le réglage correspondant.
     */
    @PluginMethod
    public void installUpdate(final PluginCall call) {
        final String url = call.getString("url", "");
        final Context ctx = getContext();
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O
                && !ctx.getPackageManager().canRequestPackageInstalls()) {
            try {
                Intent s = new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + ctx.getPackageName()));
                s.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getActivity().startActivity(s);
            } catch (Exception ignored) { }
            call.reject("AUTORISATION");
            return;
        }
        new Thread(() -> {
            try {
                File dir = new File(ctx.getCacheDir(), "partage");
                if (!dir.exists()) dir.mkdirs();
                File out = new File(dir, "Plans-2027-Bobo-maj.apk");
                java.net.HttpURLConnection c = null;
                String u = url;
                for (int i = 0; i < 6; i++) { // suit les redirections (GitHub -> stockage)
                    c = (java.net.HttpURLConnection) new java.net.URL(u).openConnection();
                    c.setInstanceFollowRedirects(false);
                    c.setConnectTimeout(20000);
                    c.setReadTimeout(60000);
                    int code = c.getResponseCode();
                    if (code >= 300 && code < 400) { u = c.getHeaderField("Location"); c.disconnect(); continue; }
                    if (code != 200) throw new Exception("réponse " + code);
                    break;
                }
                try (InputStream in = c.getInputStream(); OutputStream os = new FileOutputStream(out)) {
                    byte[] buf = new byte[65536];
                    int n;
                    while ((n = in.read(buf)) > 0) os.write(buf, 0, n);
                }
                c.disconnect();
                Uri uri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", out);
                Intent i = new Intent(Intent.ACTION_VIEW);
                i.setDataAndType(uri, "application/vnd.android.package-archive");
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                getActivity().startActivity(i);
                call.resolve();
            } catch (Exception e) {
                call.reject("Téléchargement impossible : " + e.getMessage());
            }
        }).start();
    }

    @PluginMethod
    public void getVersion(PluginCall call) {
        JSObject r = new JSObject();
        try {
            PackageInfo p = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            r.put("version", p.versionName);
            r.put("build", p.versionCode);
        } catch (Exception e) {
            r.put("version", "?");
        }
        call.resolve(r);
    }

    @PluginMethod
    public void openUrl(PluginCall call) {
        try {
            Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(call.getString("url", "")));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getActivity().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("Impossible d'ouvrir le lien : " + e.getMessage());
        }
    }

    private void launch(Intent i, PluginCall call, String title) {
        boolean whatsapp = Boolean.TRUE.equals(call.getBoolean("whatsapp", true));
        if (whatsapp) {
            for (String pkg : new String[]{"com.whatsapp", "com.whatsapp.w4b"}) {
                try {
                    Intent w = new Intent(i);
                    w.setPackage(pkg);
                    getActivity().startActivity(w);
                    JSObject r = new JSObject();
                    r.put("app", pkg);
                    call.resolve(r);
                    return;
                } catch (ActivityNotFoundException ignored) {
                    // WhatsApp absent : on essaie le suivant
                }
            }
        }
        try {
            Intent chooser = Intent.createChooser(i, title);
            chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(chooser);
            JSObject r = new JSObject();
            r.put("app", "chooser");
            call.resolve(r);
        } catch (Exception e) {
            call.reject("Aucune application pour partager : " + e.getMessage());
        }
    }

    private static void copy(File src, File dst) throws Exception {
        if (dst.exists() && dst.length() == src.length() && dst.lastModified() >= src.lastModified()) return;
        try (InputStream in = new FileInputStream(src); OutputStream out = new FileOutputStream(dst)) {
            byte[] buf = new byte[1 << 16];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
        }
    }
}
