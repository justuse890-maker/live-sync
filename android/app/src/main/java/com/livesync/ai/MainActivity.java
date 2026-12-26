package com.livesync.ai;

import android.content.Intent;
import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ShareTargetPlugin.class);
        registerPlugin(CsvExportPlugin.class);
        registerPlugin(StatementPickerPlugin.class);
        registerPlugin(FinancialPrintPlugin.class);
        super.onCreate(savedInstanceState);
        ShareTargetPlugin.capture(this, getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        ShareTargetPlugin.capture(this, intent);
    }
}
