package com.livesync.ai;

import android.content.Context;
import android.print.PrintManager;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "FinancialPrint")
public class FinancialPrintPlugin extends Plugin {
    private WebView printView;

    @PluginMethod
    public void print(PluginCall call) {
        String html = call.getString("html");
        String title = call.getString("title", "Financial Summary");
        if (html == null) { call.reject("Report is missing"); return; }
        getActivity().runOnUiThread(() -> {
            try {
                printView = new WebView(getContext());
                printView.setWebViewClient(new WebViewClient() {
                    @Override public void onPageFinished(WebView view, String url) {
                        try {
                            PrintManager manager = (PrintManager) getContext().getSystemService(Context.PRINT_SERVICE);
                            if (manager == null) { call.reject("Android printing is unavailable"); return; }
                            manager.print(title, view.createPrintDocumentAdapter(title), null);
                            call.resolve();
                        } catch (Exception error) { call.reject("Could not open Android printing", error); }
                    }
                });
                printView.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null);
            } catch (Exception error) { call.reject("Could not create report", error); }
        });
    }
}
