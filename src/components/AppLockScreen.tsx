import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { registerPlugin, Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Fingerprint, LockKeyhole, ShieldCheck, Delete, ChevronLeft, Copy, Check } from 'lucide-react';

type LockStatus = { hasPin: boolean; question?: string };
type VerifyResult = { ok: boolean; lockedForMs?: number };
type AppLockNative = {
  getLockStatus(): Promise<LockStatus>;
  setupPin(options: { pin: string; recoveryKey: string; question: string; answer: string }): Promise<void>;
  verifyPin(options: { pin: string }): Promise<VerifyResult>;
  verifyRecovery(options: { recoveryKey: string; answer: string }): Promise<VerifyResult>;
  resetPin(options: { pin: string }): Promise<void>;
  getBiometricAvailability(): Promise<{ available: boolean; reason?: string }>;
  authenticateBiometric(): Promise<{ ok: boolean }>;
};
const AppLock = registerPlugin<AppLockNative>('AppLock');

function makeRecoveryKey() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const raw = Array.from(bytes, (v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
  return raw.match(/.{1,4}/g)?.join('-') || raw;
}

interface AppLockScreenProps { onUnlock: () => void }

export function AppLockScreen({ onUnlock }: AppLockScreenProps) {
  const [mode, setMode] = useState<'checking' | 'setup' | 'locked'>('checking');
  const [question, setQuestion] = useState('');
  const [pin, setPin] = useState('');
  const [setupPin, setSetupPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [answer, setAnswer] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmNewPin, setConfirmNewPin] = useState('');
  const [recoveryKey, setRecoveryKey] = useState(makeRecoveryKey);
  const [showRecoveryKey, setShowRecoveryKey] = useState(false);
  const [copied, setCopied] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [verified, setVerified] = useState(false);
  const [recoveryKeyInput, setRecoveryKeyInput] = useState('');
  const [recoveryAnswerInput, setRecoveryAnswerInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);
  const [message, setMessage] = useState('');
  const [keypadLockedUntil, setKeypadLockedUntil] = useState(0);
  const [tick, setTick] = useState(0);
  const autoVerifyRef = useRef(false);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) { setMode('locked'); return; }
    AppLock.getLockStatus()
      .then((status) => { setQuestion(status.question || ''); setMode(status.hasPin ? 'locked' : 'setup'); })
      .catch(() => { setMessage('Secure Android lock storage is unavailable. Please reinstall or update the app.'); setMode('locked'); });
  }, []);

  useEffect(() => {
    if (!keypadLockedUntil) return;
    const id = window.setInterval(() => {
      if (Date.now() >= keypadLockedUntil) setKeypadLockedUntil(0);
      setTick((v) => v + 1);
    }, 500);
    return () => window.clearInterval(id);
  }, [keypadLockedUntil]);

  const remainingSeconds = Math.ceil(Math.max(0, keypadLockedUntil - Date.now()) / 1000);
  const shakeError = useCallback((text: string) => {
    setMessage(text);
    setPin('');
    setShake(true);
    window.setTimeout(() => setShake(false), 520);
  }, []);

  const verifyEnteredPin = useCallback(async (value: string) => {
    if (value.length !== 6 || busy || mode !== 'locked') return;
    setBusy(true);
    setMessage('');
    try {
      const result = await AppLock.verifyPin({ pin: value });
      if (result.ok) onUnlock();
      else if (result.lockedForMs && result.lockedForMs > 0) {
        setKeypadLockedUntil(Date.now() + result.lockedForMs);
        shakeError(`Too many attempts. Try again in ${Math.ceil(result.lockedForMs / 1000)} seconds.`);
      } else shakeError('Incorrect PIN. Please try again.');
    } catch {
      shakeError('Could not verify PIN. Please try again.');
    } finally {
      setBusy(false);
      autoVerifyRef.current = false;
    }
  }, [busy, mode, onUnlock, shakeError]);

  useEffect(() => {
    if (pin.length === 6 && !autoVerifyRef.current && mode === 'locked') {
      autoVerifyRef.current = true;
      void verifyEnteredPin(pin);
    }
  }, [pin, mode, verifyEnteredPin]);

  const enterDigit = (digit: string) => {
    if (busy || remainingSeconds > 0 || pin.length >= 6) return;
    setMessage('');
    setPin((current) => current + digit);
  };

  const triggerBiometricAuth = async () => {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      const bridgeAvailable =
        Capacitor.isNativePlatform() &&
        Capacitor.isPluginAvailable('AppLock') &&
        typeof AppLock.getBiometricAvailability === 'function' &&
        typeof AppLock.authenticateBiometric === 'function';
      if (!bridgeAvailable) {
        setMessage('Fingerprint unavailable on this build — enter your 6-digit PIN');
        return;
      }
      const capability = await AppLock.getBiometricAvailability();
      if (capability?.available !== true) {
        setMessage('Fingerprint unavailable on this build — enter your 6-digit PIN');
        return;
      }
      const result = await AppLock.authenticateBiometric();
      if (result?.ok === true) onUnlock();
      else setMessage('Biometric canceled or failed — enter 6-digit PIN');
    } catch {
      setMessage('Biometric canceled or failed — enter 6-digit PIN');
    } finally {
      setBusy(false);
    }
  };

  const handleCreatePin = async () => {
    if (!/^\d{6}$/.test(setupPin) || setupPin !== confirmPin) {
      setMessage('Enter matching 6-digit PINs.');
      return;
    }
    if (!answer.trim() || answer.trim().length < 2 || !question.trim()) {
      setMessage('Add a security question and answer for offline recovery.');
      return;
    }
    setBusy(true);
    try {
      await AppLock.setupPin({ pin: setupPin, recoveryKey, question, answer: answer.trim() });
      setShowRecoveryKey(true);
      setMessage('');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save your PIN securely.');
    } finally { setBusy(false); }
  };

  const copyRecoveryKey = async () => {
    try { await navigator.clipboard.writeText(recoveryKey); setCopied(true); }
    catch { setMessage('Select and copy the recovery key manually.'); }
  };

  const verifyRecovery = async () => {
    if (!recoveryKeyInput.trim() || !recoveryAnswerInput.trim() || busy) return;
    setBusy(true);
    try {
      const result = await AppLock.verifyRecovery({ recoveryKey: recoveryKeyInput.trim(), answer: recoveryAnswerInput.trim() });
      if (result.ok) { setVerified(true); setMessage('Identity verified. You may now set a new PIN.'); }
      else if (result.lockedForMs && result.lockedForMs > 0) setMessage(`Too many attempts. Try again in ${Math.ceil(result.lockedForMs / 1000)} seconds.`);
      else setMessage('That answer or recovery key did not match.');
    } catch { setMessage('Recovery verification failed.'); }
    finally { setBusy(false); }
  };

  const saveNewPin = async () => {
    if (!/^\d{6}$/.test(newPin) || newPin !== confirmNewPin) { setMessage('Enter matching 6-digit PINs.'); return; }
    setBusy(true);
    try {
      await AppLock.resetPin({ pin: newPin });
      setForgotOpen(false);
      setVerified(false);
      setRecoveryKeyInput('');
      setRecoveryAnswerInput('');
      setNewPin('');
      setConfirmNewPin('');
      setPin('');
      onUnlock();
    } catch { setMessage('Could not securely reset the PIN.'); }
    finally { setBusy(false); }
  };

  const keypad = useMemo(() => ['1','2','3','4','5','6','7','8','9'], []);
  if (mode === 'checking') return <div className="app-lock-screen" />;

  return (
    <main className="app-lock-screen">
      <div className="app-lock-glow" />
      <header className="app-lock-header">
        <span className="app-lock-brand">Money Tracker</span>
        <span className="app-lock-secure"><ShieldCheck size={14} /> Encrypted <i>•</i> Offline</span>
      </header>

      <section className="app-lock-content">
        <div className="app-lock-emblem"><LockKeyhole size={34} strokeWidth={1.8} /></div>
        <h1>{mode === 'setup' ? 'Create Your PIN' : 'Enter PIN'}</h1>
        <p className="app-lock-subtitle">{mode === 'setup' ? 'Set a 6-digit PIN to protect your finances' : 'Enter your 6-digit security PIN'}</p>

        {mode === 'locked' ? (
          <>
            <div className={`app-pin-dots ${shake ? 'app-pin-shake' : ''}`} aria-label={`${pin.length} of 6 digits entered`}>
              {Array.from({ length: 6 }, (_, i) => <span key={i} className={i < pin.length ? 'filled' : ''} />)}
            </div>
            <div className="app-keypad">
              {keypad.map((digit) => <button key={digit} type="button" className="app-key" onClick={() => enterDigit(digit)} disabled={busy || remainingSeconds > 0}>{digit}</button>)}
              <button type="button" className="app-key app-biometric-key" aria-label="Unlock with fingerprint or device lock" onClick={() => void triggerBiometricAuth()} disabled={busy}><Fingerprint size={28} /></button>
              <button type="button" className="app-key" onClick={() => enterDigit('0')} disabled={busy || remainingSeconds > 0}>0</button>
              <button type="button" className="app-key app-delete-key" aria-label="Backspace" onClick={() => { setPin((v) => v.slice(0, -1)); setMessage(''); }} disabled={busy || pin.length === 0}><Delete size={23} /></button>
            </div>
            <button type="button" className="app-unlock-button" disabled={pin.length !== 6 || busy || remainingSeconds > 0} onClick={() => void verifyEnteredPin(pin)}>{busy ? 'Verifying…' : 'Unlock'}</button>
            <button type="button" className="app-forgot-link" onClick={() => { setForgotOpen(true); setVerified(false); setRecoveryKeyInput(''); setRecoveryAnswerInput(''); setMessage(''); }}>Forgot PIN?</button>
            {remainingSeconds > 0 ? <p className="app-lock-message">Try again in {remainingSeconds}s</p> : null}
          </>
        ) : (
          <div className="app-setup-panel">
            {!showRecoveryKey ? (
              <>
                <label>New 6-digit PIN<input inputMode="numeric" type="password" maxLength={6} value={setupPin} onChange={(e) => setSetupPin(e.target.value.replace(/\D/g, '').slice(0,6))} placeholder="••••••" /></label>
                <label>Confirm PIN<input inputMode="numeric" type="password" maxLength={6} value={confirmPin} onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0,6))} placeholder="••••••" /></label>
                <label>Security question<input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Example: What was my first school?" /></label>
                <label>Security answer<input value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Your private answer" /></label>
                <button type="button" className="app-unlock-button" disabled={busy} onClick={() => void handleCreatePin()}>{busy ? 'Securing…' : 'Create Secure PIN'}</button>
              </>
            ) : (
              <div className="app-recovery-card">
                <ShieldCheck size={28} />
                <h2>Save your recovery key</h2>
                <p>Keep this key somewhere private. It is stored only as a secure hash on this device and cannot be displayed again.</p>
                <strong>{recoveryKey}</strong>
                <button type="button" className="app-copy-key" onClick={() => void copyRecoveryKey()}>{copied ? <Check size={17}/> : <Copy size={17}/>} {copied ? 'Copied' : 'Copy recovery key'}</button>
                <button type="button" className="app-unlock-button" onClick={onUnlock}>I saved my key — Continue</button>
              </div>
            )}
          </div>
        )}
        {message && !forgotOpen ? <p className="app-lock-message" role="alert">{message}</p> : null}
      </section>

      {forgotOpen ? (
        <div className="app-sheet-backdrop" onClick={() => setForgotOpen(false)}>
          <section className="app-recovery-sheet" role="dialog" aria-modal="true" aria-labelledby="recovery-title" onClick={(e) => e.stopPropagation()}>
            <div className="app-sheet-handle" />
            <button className="app-sheet-back" type="button" onClick={() => setForgotOpen(false)}><ChevronLeft size={18}/> Back</button>
            <div className="app-sheet-icon"><ShieldCheck size={24}/></div>
            <h2 id="recovery-title">Verify Identity to Reset PIN</h2>
            {!verified ? (
              <>
                <p>Verify with your device biometrics, or enter both your saved recovery key and security answer. Your finance data cannot be reset from this screen.</p>
                <button type="button" className="app-unlock-button" disabled={busy} onClick={() => void (async () => { setBusy(true); try { const bridgeAvailable = Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('AppLock') && typeof AppLock.getBiometricAvailability === 'function' && typeof AppLock.authenticateBiometric === 'function'; if (!bridgeAvailable) throw new Error('unavailable'); const capability = await AppLock.getBiometricAvailability(); if (capability?.available !== true) throw new Error('unavailable'); const result = await AppLock.authenticateBiometric(); if (result?.ok !== true) throw new Error('failed'); setVerified(true); setMessage('Identity verified. Set your new PIN below.'); } catch { setMessage('Biometric canceled or failed — use your recovery key or security answer below.'); } finally { setBusy(false); } })()}><Fingerprint size={19}/> Verify with fingerprint / device lock</button>
                <div className="app-sheet-divider"><span>OR USE OFFLINE RECOVERY</span></div>
                <p className="app-recovery-question">{question || 'Your saved security question'}</p>
                <input className="app-recovery-input" value={recoveryKeyInput} onChange={(e) => setRecoveryKeyInput(e.target.value)} placeholder="Saved master recovery key (XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX)" autoComplete="off" />
                <input className="app-recovery-input" value={recoveryAnswerInput} onChange={(e) => setRecoveryAnswerInput(e.target.value)} placeholder="Answer to your security question" autoComplete="off" />
                <button type="button" className="app-secondary-button" disabled={busy || !recoveryKeyInput.trim() || !recoveryAnswerInput.trim()} onClick={() => void verifyRecovery()}>{busy ? 'Verifying…' : 'Verify both recovery factors'}</button>
              </>
            ) : (
              <>
                <p className="app-verified-note"><Check size={16}/> Identity verified. Set a new 6-digit PIN.</p>
                <input className="app-recovery-input" type="password" inputMode="numeric" maxLength={6} value={newPin} onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0,6))} placeholder="New 6-digit PIN" />
                <input className="app-recovery-input" type="password" inputMode="numeric" maxLength={6} value={confirmNewPin} onChange={(e) => setConfirmNewPin(e.target.value.replace(/\D/g, '').slice(0,6))} placeholder="Confirm new PIN" />
                <button type="button" className="app-unlock-button" disabled={busy} onClick={() => void saveNewPin()}>{busy ? 'Saving…' : 'Save New PIN'}</button>
              </>
            )}
            {message ? <p className="app-lock-message" role="alert">{message}</p> : null}
          </section>
        </div>
      ) : null}
    </main>
  );
}

export function AppLockGate({ children }: { children: ReactNode }) {
  const [unlocked, setUnlocked] = useState(false);
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) { setUnlocked(true); setChecked(true); return; }
    void StatusBar.setOverlaysWebView({ overlay: false }).catch(() => undefined);
    void StatusBar.setBackgroundColor({ color: '#0b110e' }).catch(() => undefined);
    void StatusBar.setStyle({ style: Style.Light }).catch(() => undefined);
    AppLock.getLockStatus().then(() => { setUnlocked(false); setChecked(true); }).catch(() => setChecked(true));
  }, []);
  useEffect(() => {
    const onVisibility = () => {
      const pickerOpen = (window as Window & { __isSystemFilePickerOpen?: boolean }).__isSystemFilePickerOpen === true;
      if (pickerOpen) return;
      if (document.visibilityState === 'hidden' && checked && Capacitor.isNativePlatform()) setUnlocked(false);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [checked]);
  if (!checked) return <div className="app-lock-screen" />;
  return unlocked ? <>{children}</> : <AppLockScreen onUnlock={() => setUnlocked(true)} />;
}
