package com.mandal.moneytracker;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {\n    @Override\n    public void onCreate(android.os.Bundle savedInstanceState) {\n        registerPlugin(AppLockPlugin.class);\n        super.onCreate(savedInstanceState);\n    }\n}
