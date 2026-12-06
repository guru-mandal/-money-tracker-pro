import { Capacitor, PluginListenerHandle } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export async function configureNativeStatusBar(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setBackgroundColor({ color: '#0b110e' });
    await StatusBar.setStyle({ style: Style.Dark });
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
        url: writeResult.uri,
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
    URL.revokeObjectURL(url);
    return { success: true, message: `Downloaded ${filename}` };
  } catch {
    return { success: false, message: 'Failed to export backup file.' };
  }
}
