import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { registerPlugin, Capacitor } from '@capacitor/core';
import { configureNativeStatusBar } from '../utils/capacitorBridge';
import { LockKeyhole, ShieldCheck } from 'lucide-react';

type DeviceLockNative = {
  getDeviceLockAvailability(): Promise<{ available: boolean }>;
  authenticateDeviceLock(): Promise<{ ok: boolean }>;
};
const AppLock = registerPlugin<DeviceLockNative>('AppLock');

export function AppLockScreen({ onUnlock }: { onUnlock: () => void }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const inFlight = useRef(false);
  const mounted = useRef(true);
  const autoStarted = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  const authenticate = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setMessage('');
    try {
      const status = await AppLock.getDeviceLockAvailability();
      if (!status.available) {
        setMessage('Set a PIN, password or pattern in Android Settings → Security → Screen lock, then return here.');
        return;
      }
      const result = await AppLock.authenticateDeviceLock();
      if (!mounted.current) return;
      if (result.ok === true) onUnlock();
      else setMessage('Authentication canceled. Tap Unlock to try again.');
    } catch {
      if (mounted.current) setMessage('Could not verify your phone screen lock. Tap Unlock to retry.');
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  }, [onUnlock]);

  useEffect(() => {
    const startWhenVisible = () => {
      if (autoStarted.current || document.visibilityState !== 'visible') return;
      autoStarted.current = true;
      void authenticate();
    };
    startWhenVisible();
    document.addEventListener('visibilitychange', startWhenVisible);
    return () => document.removeEventListener('visibilitychange', startWhenVisible);
  }, [authenticate]);

  return <main className="app-lock-screen">
    <div className="app-lock-glow"/>
    <header className="app-lock-header"><span className="app-lock-brand">Money Tracker</span><span className="app-lock-secure"><ShieldCheck size={14}/> Encrypted · Offline</span></header>
    <section className="app-lock-content">
      <div className="app-lock-emblem"><LockKeyhole size={34}/></div>
      <h1>Unlock Money Tracker</h1>
      <p className="app-lock-subtitle">Use your phone's existing screen lock to continue.</p>
      <button type="button" className="app-unlock-button" disabled={busy} onClick={()=>void authenticate()}>{busy?'Waiting for Android…':'Unlock with phone screen lock'}</button>
      {message?<p className="app-lock-message" role="alert">{message}</p>:null}
    </section>
  </main>;
}

export function AppLockGate({ children }: { children: ReactNode }) {
  const native = Capacitor.isNativePlatform();
  const [unlocked,setUnlocked] = useState(!native);
  const unlock = useCallback(()=>setUnlocked(true),[]);
  useEffect(()=>{void configureNativeStatusBar();},[]);
  useEffect(()=>{
    if (!native) return;
    const onVisibility = () => {
      const pickerOpen = (window as Window & { __isSystemFilePickerOpen?: boolean }).__isSystemFilePickerOpen === true;
      if (!pickerOpen && document.visibilityState==='hidden') setUnlocked(false);
    };
    document.addEventListener('visibilitychange',onVisibility);
    return ()=>document.removeEventListener('visibilitychange',onVisibility);
  },[native]);
  return unlocked ? <>{children}</> : <AppLockScreen onUnlock={unlock}/>;
}
