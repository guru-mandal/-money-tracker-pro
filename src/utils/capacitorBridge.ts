import { Capacitor, PluginListenerHandle, registerPlugin } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export async function configureNativeStatusBar(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setBackgroundColor({ color: '#0b110e' });
    await StatusBar.setStyle({ style: Style.Light });
  } catch {
    // Ignore on platforms where StatusBar API is unavailable
  }
}

export function subscribeAndroidBackButton(
  onBackPress: () => boolean,
): () => void {
  if (!Capacitor.isNativePlatform()) {
    return () => {};
  }

  let handle: PluginListenerHandle | null = null;
  let active = true;

  CapApp.addListener('backButton', () => {
    const handled = onBackPress();
    if (!handled) {
      CapApp.exitApp();
    }
  }).then((listener) => {
    if (active) {
      handle = listener;
    } else {
      listener.remove();
    }
  });

  return () => {
    active = false;
    if (handle) {
      handle.remove();
    }
  };
}

export async function exportJsonBackupNativeOrWeb(
  jsonString: string,
  filename: string,
): Promise<{ success: boolean; message: string }> {
  if (Capacitor.isNativePlatform()) {
    try {
      const writeResult = await Filesystem.writeFile({
        path: filename,
        data: jsonString,
        directory: Directory.Cache,
        encoding: Encoding.UTF8,
      });
      await Share.share({
        title: 'Money Tracker Backup',
        text: 'Money Tracker offline JSON backup',
        files: [writeResult.uri],
        dialogTitle: 'Save or Share Backup',
      });
      return { success: true, message: 'Backup ready to share or save.' };
    } catch (err) {
      // Fallback to Documents folder if Share cancelled/unavailable
      try {
        await Filesystem.writeFile({
          path: filename,
          data: jsonString,
          directory: Directory.Documents,
          encoding: Encoding.UTF8,
        });
        return { success: true, message: `Saved to Documents/${filename}` };
      } catch {
        return {
          success: false,
          message: err instanceof Error ? err.message : 'Failed to export backup.',
        };
      }
    }
  }

  try {
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    return { success: true, message: `Downloaded ${filename}` };
  } catch {
    return { success: false, message: 'Failed to export backup file.' };
  }
}

interface AppLockSecureStorage {
  encryptFinanceData(options: { plaintext: string }): Promise<{ ciphertext: string }>;
  decryptFinanceData(options: { ciphertext: string }): Promise<{ plaintext: string }>;
  getSecureValue(options: { key: string }): Promise<{ value: string }>;
  setSecureValue(options: { key: string; value: string }): Promise<void>;
  removeSecureValue(options: { key: string }): Promise<void>;
}

const AppLockSecure = registerPlugin<AppLockSecureStorage>('AppLock');

export async function getBackupSecureValue(key: string): Promise<string> {
  if (Capacitor.isNativePlatform()) {
    const result = await AppLockSecure.getSecureValue({ key });
    return result.value || '';
  }
  return localStorage.getItem(`money_tracker_${key}`) || '';
}

export async function setBackupSecureValue(key: string, value: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await AppLockSecure.setSecureValue({ key, value });
    return;
  }
  localStorage.setItem(`money_tracker_${key}`, value);
}

export async function removeBackupSecureValue(key: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await AppLockSecure.removeSecureValue({ key });
    return;
  }
  localStorage.removeItem(`money_tracker_${key}`);
}

export function isNativeFinanceStorage(): boolean {
  return Capacitor.isNativePlatform();
}

export async function encryptFinanceData(plaintext: string): Promise<string> {
  const result = await AppLockSecure.encryptFinanceData({ plaintext });
  return result.ciphertext;
}

export async function decryptFinanceData(ciphertext: string): Promise<string> {
  const result = await AppLockSecure.decryptFinanceData({ ciphertext });
  return result.plaintext;
}
