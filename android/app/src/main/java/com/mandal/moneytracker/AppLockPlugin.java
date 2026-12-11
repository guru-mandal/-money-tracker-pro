package com.mandal.moneytracker;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import androidx.activity.result.ActivityResult;
import androidx.security.crypto.EncryptedSharedPreferences;
import androidx.security.crypto.MasterKey;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "AppLock")
public class AppLockPlugin extends Plugin {
    private static final String PREFS = "money_tracker_app_lock";
    private SharedPreferences prefs;

    private SharedPreferences prefs() {
        if (prefs == null) {
            try {
                MasterKey masterKey = new MasterKey.Builder(getContext())
                    .setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build();
                prefs = EncryptedSharedPreferences.create(getContext(), PREFS, masterKey,
                    EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                    EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM);
            } catch (Exception e) {
                throw new IllegalStateException("Secure app-lock storage is unavailable.", e);
            }
        }
        return prefs;
    }

    // Android owns the credential prompt and verifies the existing device PIN,
    // password or pattern. The app never receives or stores the credential.
    private KeyguardManager keyguard() {
        return (KeyguardManager) getContext().getSystemService(Context.KEYGUARD_SERVICE);
    }

    @PluginMethod
    public void getDeviceLockAvailability(PluginCall call) {
        KeyguardManager manager = keyguard();
        JSObject result = new JSObject();
        result.put("available", manager != null && manager.isDeviceSecure());
        call.resolve(result);
    }

    @PluginMethod
    public void authenticateDeviceLock(PluginCall call) {
        try {
            KeyguardManager manager = keyguard();
            if (manager == null || !manager.isDeviceSecure()) {
                call.reject("Set a secure screen lock in Android Settings first.");
                return;
            }
            Intent intent = manager.createConfirmDeviceCredentialIntent(
                "Unlock Money Tracker", "Confirm your phone screen lock");
            if (intent == null) {
                call.reject("Android screen lock is unavailable.");
                return;
            }
            getActivity().runOnUiThread(() -> {
                try {
                    startActivityForResult(call, intent, "deviceLockResult");
                } catch (Exception e) {
                    call.reject("Could not launch Android screen lock.", e);
                }
            });
        } catch (Exception e) {
            call.reject("Could not open Android screen lock.", e);
        }
    }

    @ActivityCallback
    private void deviceLockResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject out = new JSObject();
        out.put("ok", result.getResultCode() == Activity.RESULT_OK);
        call.resolve(out);
    }

    @PluginMethod
    public void getSecureValue(PluginCall call) {
        String key = call.getString("key", "");
        if (!key.startsWith("backup_")) { call.reject("Invalid secure setting key."); return; }
        JSObject out = new JSObject();
        out.put("value", prefs().getString(key, ""));
        call.resolve(out);
    }

    @PluginMethod
    public void setSecureValue(PluginCall call) {
        String key = call.getString("key", "");
        String value = call.getString("value", "");
        if (!key.startsWith("backup_") || value.length() > 20000) {
            call.reject("Invalid secure setting."); return;
        }
        if (!prefs().edit().putString(key, value).commit()) {
            call.reject("Could not securely save setting."); return;
        }
        call.resolve();
    }

    @PluginMethod
    public void removeSecureValue(PluginCall call) {
        String key = call.getString("key", "");
        if (!key.startsWith("backup_")) { call.reject("Invalid secure setting key."); return; }
        prefs().edit().remove(key).commit();
        call.resolve();
    }



    @PluginMethod
    public void encryptFinanceData(PluginCall call) {
        String plaintext = call.getString("plaintext");
        if (plaintext == null) { call.reject("Finance data is missing."); return; }
        new Thread(() -> {
            try {
                JSObject out = new JSObject();
                out.put("ciphertext", FinanceDataCrypto.encrypt(plaintext));
                getActivity().runOnUiThread(() -> call.resolve(out));
            } catch (Exception e) {
                getActivity().runOnUiThread(() -> call.reject("Could not encrypt finance data with Android Keystore.", e));
            }
        }, "finance-encrypt").start();
    }

    @PluginMethod
    public void decryptFinanceData(PluginCall call) {
        String ciphertext = call.getString("ciphertext");
        new Thread(() -> {
            try {
                JSObject out = new JSObject();
                out.put("plaintext", FinanceDataCrypto.decrypt(ciphertext));
                getActivity().runOnUiThread(() -> call.resolve(out));
            } catch (Exception e) {
                getActivity().runOnUiThread(() -> call.reject("Could not decrypt finance data. The secure key may be unavailable or the data may be damaged.", e));
            }
        }, "finance-decrypt").start();
    }

}
