package com.mandal.moneytracker;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotEquals;
import static org.junit.Assert.assertNotNull;

import android.content.Context;
import android.content.Intent;

import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;

import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public class FinanceDataSecurityTest {
    @Test
    public void encryptedFinanceDataRoundTripsThroughAndroidKeystore() throws Exception {
        String original = "{\"transactions\":[{\"amount\":12345.67}],\"loans\":[]}";
        String encrypted = FinanceDataCrypto.encrypt(original);
        assertNotEquals(original, encrypted);
        assertEquals(original, FinanceDataCrypto.decrypt(encrypted));
    }

    @Test
    public void tamperedFinanceDataIsRejected() throws Exception {
        String encrypted = FinanceDataCrypto.encrypt("sensitive-ledger");
        char last = encrypted.charAt(encrypted.length() - 1);
        String tampered = encrypted.substring(0, encrypted.length() - 1) + (last == 'A' ? 'B' : 'A');
        boolean rejected = false;
        try {
            FinanceDataCrypto.decrypt(tampered);
        } catch (Exception expected) {
            rejected = true;
        }
        assertEquals("AES-GCM must reject modified ciphertext", true, rejected);
    }

    @Test
    public void mainActivityCanLaunchOnAndroidRuntime() {
        Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        Intent intent = new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        android.app.Activity activity = InstrumentationRegistry.getInstrumentation().startActivitySync(intent);
        assertNotNull(activity);
        assertNotNull(activity.getWindow());
        activity.finish();
    }
}
