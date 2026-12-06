package com.mandal.moneytracker;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import android.util.Base64;

import androidx.biometric.BiometricPrompt;
import androidx.security.crypto.EncryptedSharedPreferences;
import androidx.security.crypto.MasterKey;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.KeyStore;
import java.nio.ByteBuffer;
import java.security.SecureRandom;
import java.util.Locale;
import java.util.concurrent.Executor;

import javax.crypto.SecretKeyFactory;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import javax.crypto.spec.PBEKeySpec;

@CapacitorPlugin(name = "AppLock")
public class AppLockPlugin extends Plugin {
    private static final String PREFS = "money_tracker_app_lock";
    private static final int ITERATIONS = 160000;
    private static final int SALT_BYTES = 16;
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

    private String hash(String value, String saltValue) throws Exception {
        byte[] salt = Base64.decode(saltValue, Base64.NO_WRAP);
        PBEKeySpec spec = new PBEKeySpec(value.toCharArray(), salt, ITERATIONS, 256);
        byte[] result = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
        spec.clearPassword();
        return Base64.encodeToString(result, Base64.NO_WRAP);
    }

    private String newSalt() {
        byte[] salt = new byte[SALT_BYTES];
        new SecureRandom().nextBytes(salt);
        return Base64.encodeToString(salt, Base64.NO_WRAP);
    }

    private boolean matches(String value, String salt, String expected) throws Exception {
        if (salt == null || expected == null) return false;
        byte[] actual = Base64.decode(hash(value, salt), Base64.NO_WRAP);
        byte[] wanted = Base64.decode(expected, Base64.NO_WRAP);
        return MessageDigest.isEqual(actual, wanted);
    }

    private boolean isValidPin(String pin) {
        return pin != null && pin.matches("[0-9]{6}");
    }

    private long remainingLockoutMs() {
        long until = prefs().getLong("lockout_until", 0L);
        return Math.max(0L, until - System.currentTimeMillis());
    }

    private void recordFailure() {
        int failures = prefs().getInt("failed_attempts", 0) + 1;
        SharedPreferences.Editor edit = prefs().edit().putInt("failed_attempts", failures);
        if (failures >= 5) {
            long lockMs = Math.min(5 * 60 * 1000L, 30 * 1000L * (1L << Math.min(4, failures - 5)));
            edit.putLong("lockout_until", System.currentTimeMillis() + lockMs);
        }
        edit.apply();
    }

    private void clearFailures() {
        prefs().edit().putInt("failed_attempts", 0).putLong("lockout_until", 0L).apply();
    }

    @PluginMethod
    public void getLockStatus(PluginCall call) {
        JSObject result = new JSObject();
        result.put("hasPin", prefs().contains("pin_hash"));
        result.put("question", prefs().getString("recovery_question", ""));
        call.resolve(result);
    }

    @PluginMethod
    public void setupPin(PluginCall call) {
        String pin = call.getString("pin");
        String recoveryKey = call.getString("recoveryKey");
        String question = call.getString("question");
        String answer = call.getString("answer");
        if (prefs().contains("pin_hash")) { call.reject("A PIN is already configured. Verify identity before resetting it."); return; }
        if (!isValidPin(pin) || recoveryKey == null || recoveryKey.length() < 12 ||
            question == null || question.trim().isEmpty() || answer == null || answer.trim().length() < 2) {
            call.reject("PIN, recovery key, security question and answer are required.");
            return;
        }
        try {
            String pinSalt = newSalt();
            String keySalt = newSalt();
            String answerSalt = newSalt();
            prefs().edit()
                .putString("pin_salt", pinSalt).putString("pin_hash", hash(pin, pinSalt))
                .putString("key_salt", keySalt).putString("key_hash", hash(recoveryKey.replaceAll("[^A-Za-z0-9]", "").toUpperCase(Locale.ROOT), keySalt))
                .putString("answer_salt", answerSalt).putString("answer_hash", hash(answer.trim().toLowerCase(Locale.ROOT), answerSalt))
                .putString("recovery_question", question.trim())
                .putInt("failed_attempts", 0).putLong("lockout_until", 0L).commit();
            call.resolve();
        } catch (Exception e) {
            call.reject("Could not securely save the PIN.", e);
        }
    }

    @PluginMethod
    public void verifyPin(PluginCall call) {
        String pin = call.getString("pin");
        if (!isValidPin(pin)) { call.reject("Enter a 6-digit PIN."); return; }
        long wait = remainingLockoutMs();
        if (wait > 0) {
            JSObject out = new JSObject(); out.put("ok", false); out.put("lockedForMs", wait); call.resolve(out); return;
        }
        try {
            boolean ok = matches(pin, prefs().getString("pin_salt", null), prefs().getString("pin_hash", null));
            if (ok) { clearFailures(); prefs().edit().putLong("identity_verified_until", System.currentTimeMillis() + 120000L).commit(); } else recordFailure();
            JSObject out = new JSObject(); out.put("ok", ok); out.put("lockedForMs", remainingLockoutMs()); call.resolve(out);
        } catch (Exception e) { call.reject("PIN verification failed.", e); }
    }

    @PluginMethod
    public void verifyRecovery(PluginCall call) {
        String key = call.getString("recoveryKey", "");
        String answer = call.getString("answer", "");
        long wait = remainingLockoutMs();
        if (wait > 0) { JSObject out = new JSObject(); out.put("ok", false); out.put("lockedForMs", wait); call.resolve(out); return; }
        try {
            boolean keyOk = !key.isEmpty() && matches(key.replaceAll("[^A-Za-z0-9]", "").toUpperCase(Locale.ROOT),
                prefs().getString("key_salt", null), prefs().getString("key_hash", null));
            boolean answerOk = !answer.trim().isEmpty() && matches(answer.trim().toLowerCase(Locale.ROOT),
                prefs().getString("answer_salt", null), prefs().getString("answer_hash", null));
            boolean ok = keyOk && answerOk;
            if (ok) { clearFailures(); prefs().edit().putLong("identity_verified_until", System.currentTimeMillis() + 120000L).commit(); } else recordFailure();
            JSObject out = new JSObject(); out.put("ok", ok); out.put("lockedForMs", remainingLockoutMs()); call.resolve(out);
        } catch (Exception e) { call.reject("Recovery verification failed.", e); }
    }

    @PluginMethod
    public void resetPin(PluginCall call) {
        String pin = call.getString("pin");
        if (!isValidPin(pin)) { call.reject("Enter a 6-digit PIN."); return; }
        long verifiedUntil = prefs().getLong("identity_verified_until", 0L);
        if (verifiedUntil < System.currentTimeMillis()) { call.reject("Identity verification is required before resetting the PIN."); return; }
        try {
            String salt = newSalt();
            prefs().edit().putString("pin_salt", salt).putString("pin_hash", hash(pin, salt))
                .putInt("failed_attempts", 0).putLong("lockout_until", 0L).remove("identity_verified_until").commit();
            call.resolve();
        } catch (Exception e) { call.reject("Could not reset PIN.", e); }
    }

    @PluginMethod
    public void authenticateBiometric(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) { call.reject("Device authentication is not supported."); return; }
        Executor executor = ContextCompat.getMainExecutor(getContext());
        BiometricPrompt prompt = new BiometricPrompt(getActivity(), executor, new BiometricPrompt.AuthenticationCallback() {
            @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                prefs().edit().putLong("identity_verified_until", System.currentTimeMillis() + 120000L).commit();
                JSObject out = new JSObject(); out.put("ok", true); call.resolve(out);
            }
            @Override public void onAuthenticationError(int code, CharSequence message) {
                call.reject(message == null ? "Authentication cancelled." : message.toString());
            }
            @Override public void onAuthenticationFailed() {
                // Keep the native prompt active so another fingerprint can be tried.
            }
        });
        BiometricPrompt.PromptInfo info = new BiometricPrompt.PromptInfo.Builder()
            .setTitle("Unlock Money Tracker")
            .setSubtitle("Verify with fingerprint or your device screen lock")
            .setAllowedAuthenticators(BiometricPrompt.Authenticators.BIOMETRIC_STRONG |
                BiometricPrompt.Authenticators.DEVICE_CREDENTIAL)
            .build();
        prompt.authenticate(info);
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


    private static final String FINANCE_KEY_ALIAS = "money_tracker_finance_data_v1";

    private SecretKey financeKey() throws Exception {
        KeyStore keyStore = KeyStore.getInstance("AndroidKeyStore");
        keyStore.load(null);
        if (keyStore.containsAlias(FINANCE_KEY_ALIAS)) {
            return (SecretKey) keyStore.getKey(FINANCE_KEY_ALIAS, null);
        }
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(FINANCE_KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setRandomizedEncryptionRequired(true)
            .setKeySize(256)
            .build());
        return generator.generateKey();
    }

    @PluginMethod
    public void encryptFinanceData(PluginCall call) {
        String plaintext = call.getString("plaintext");
        if (plaintext == null) { call.reject("Finance data is missing."); return; }
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, financeKey());
            cipher.updateAAD("com.mandal.moneytracker.finance.v1".getBytes(StandardCharsets.UTF_8));
            byte[] encrypted = cipher.doFinal(plaintext.getBytes(StandardCharsets.UTF_8));
            byte[] iv = cipher.getIV();
            ByteBuffer payload = ByteBuffer.allocate(1 + iv.length + encrypted.length);
            payload.put((byte) iv.length);
            payload.put(iv);
            payload.put(encrypted);
            JSObject out = new JSObject();
            out.put("ciphertext", "v1:" + Base64.encodeToString(payload.array(), Base64.NO_WRAP));
            call.resolve(out);
        } catch (Exception e) {
            call.reject("Could not encrypt finance data with Android Keystore.", e);
        }
    }

    @PluginMethod
    public void decryptFinanceData(PluginCall call) {
        String encoded = call.getString("ciphertext");
        if (encoded == null || !encoded.startsWith("v1:")) {
            call.reject("Encrypted finance data has an unsupported format."); return;
        }
        try {
            byte[] payload = Base64.decode(encoded.substring(3), Base64.NO_WRAP);
            ByteBuffer buffer = ByteBuffer.wrap(payload);
            int ivLength = buffer.get() & 0xff;
            if (ivLength != 12 || buffer.remaining() <= ivLength + 16) {
                call.reject("Encrypted finance data is incomplete."); return;
            }
            byte[] iv = new byte[ivLength];
            buffer.get(iv);
            byte[] encrypted = new byte[buffer.remaining()];
            buffer.get(encrypted);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, financeKey(), new GCMParameterSpec(128, iv));
            cipher.updateAAD("com.mandal.moneytracker.finance.v1".getBytes(StandardCharsets.UTF_8));
            byte[] plaintext = cipher.doFinal(encrypted);
            JSObject out = new JSObject();
            out.put("plaintext", new String(plaintext, StandardCharsets.UTF_8));
            call.resolve(out);
        } catch (Exception e) {
            call.reject("Could not decrypt finance data. The secure key may be unavailable or the data may be damaged.", e);
        }
    }


}
