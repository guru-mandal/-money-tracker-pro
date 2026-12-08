import React, { useEffect, useRef, useState } from 'react';
import { Cloud, Download, FileJson, ShieldCheck, Upload } from 'lucide-react';
import { exportJsonBackupNativeOrWeb, getBackupSecureValue, setBackupSecureValue } from '../utils/capacitorBridge';

interface BackupPanelProps {
  onExportJson: () => string;
  onImportJson: (raw: string) => Promise<{ ok: boolean; message: string }>;
  section?: 'cloud' | 'local' | 'all';
  onBackupComplete?: (timestamp: string) => void;
}

interface BackupShape {
  transactions: unknown[];
  loans: Array<{ installments?: Array<{ status?: string }> }>;
  customCategories?: unknown[];
  accounts?: unknown[];
}
function inspectBackup(raw: string): { data: BackupShape; summary: string } {
  if (!raw.trim()) throw new Error('The selected backup file is empty.');
  const parsed: unknown = JSON.parse(raw.replace(/^\\uFEFF/, '').trim());
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Invalid backup file. Expected a JSON object.');
  }
  const root = parsed as Record<string, unknown>;
  const storage = root.storage && typeof root.storage === 'object' ? root.storage as Record<string, unknown> : {};
  const data = root.data && typeof root.data === 'object' ? root.data as Record<string, unknown> : root;
  const read = (key: string): unknown => {
    const direct = data[key] ?? root[key] ?? storage[key] ?? storage[`money_tracker_${key}`];
    if (typeof direct === 'string') { try { return JSON.parse(direct); } catch { return direct; } }
    return direct;
  };
  const transactions = read('transactions');
  const loans = read('loans');
  const accounts = read('accounts');
  const creditCards = read('creditCards');
  const categories = read('customCategories') ?? read('categories');
  const snapshot = storage.money_tracker_v1_data ?? root.money_tracker_v1_data;
  let fallback: Record<string, unknown> = {};
  if (typeof snapshot === 'string') { try { fallback = JSON.parse(snapshot) as Record<string, unknown>; } catch { /* invalid legacy key */ } }
  const txs = Array.isArray(transactions) ? transactions : Array.isArray(fallback.transactions) ? fallback.transactions : null;
  const loanRows = Array.isArray(loans) ? loans : Array.isArray(fallback.loans) ? fallback.loans : null;
  const accountRows = Array.isArray(accounts) ? accounts : Array.isArray(creditCards) ? creditCards : Array.isArray(fallback.accounts) ? fallback.accounts : [];
  const categoryRows = Array.isArray(categories) ? categories : Array.isArray(fallback.customCategories) ? fallback.customCategories : [];
  if (!txs || !loanRows) throw new Error('This JSON does not contain recognizable Money Tracker transactions and loans.');
  if (txs.length > 100000 || loanRows.length > 10000 || categoryRows.length > 1000 || accountRows.length > 1000) {
    throw new Error('Backup contains an unexpected amount of data.');
  }
  const activeLoans = loanRows.filter((loan) => {
    const items = loan && typeof loan === 'object' ? (loan as { installments?: unknown }).installments : null;
    return Array.isArray(items) && items.some((item) => (item as { status?: string }).status !== 'paid');
  }).length;
  const result: BackupShape = {
    transactions: txs,
    loans: loanRows as BackupShape['loans'],
    accounts: accountRows,
    customCategories: categoryRows,
  };
  return { data: result, summary: `Found ${txs.length} Transactions · ${activeLoans} Active Loans · ${categoryRows.length} Categories · ${accountRows.length} Accounts` };
}

function formatBackupDate(value: string): string {
  return new Date(value).toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: true,
  });
}

export const CloudBackupPanel: React.FC<BackupPanelProps> = ({ onExportJson, onImportJson, section = 'all', onBackupComplete }) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [token, setToken] = useState('');
  const [gistId, setGistId] = useState('');
  const [lastBackedUp, setLastBackedUp] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<{ raw: string; summary: string } | null>(null);

  useEffect(() => {
    let active = true;
    void Promise.all([
      getBackupSecureValue('backup_github_token'),
      getBackupSecureValue('backup_gist_id'),
    ]).then(([savedToken, savedGist]) => {
      if (!active) return;
      setToken(savedToken);
      setGistId(savedGist);
      setLastBackedUp(localStorage.getItem('money_tracker_last_cloud_backup') || '');
    }).catch(() => {
      if (active) { setError(true); setMessage('Could not read encrypted backup settings on this device.'); }
    });
    return () => { active = false; };
  }, []);

  const notify = (text: string, isError = false) => { setMessage(text); setError(isError); };

  const saveCredentials = async () => {
    if (!token.trim()) throw new Error('Enter a GitHub Personal Access Token with gist scope.');
    await setBackupSecureValue('backup_github_token', token.trim());
    await setBackupSecureValue('backup_gist_id', gistId.trim());
  };

  const githubRequest = async (url: string, init: RequestInit = {}) => {
    const response = await fetch(url, {
      ...init,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token.trim()}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(init.headers || {}),
      },
    });
    if (!response.ok) {
      const detail = await response.text();
      if (response.status === 401 || response.status === 403) throw new Error('GitHub token invalid, expired, or missing gist permission.');
      if (response.status === 404) throw new Error('Secret Gist not found or token has no access.');
      throw new Error(`GitHub error (${response.status}): ${detail.slice(0, 220)}`);
    }
    return response.json();
  };

  const backupToCloud = async () => {
    setBusy(true); notify('');
    try {
      await saveCredentials();
      const raw = onExportJson();
      inspectBackup(raw);
      const body = JSON.stringify({
        description: 'Money Tracker unlisted Secret Gist backup',
        public: false,
        files: { 'money-tracker-backup.json': { content: raw } },
      });
      let result: { id: string; public: boolean };
      if (gistId.trim()) {
        const existing = await githubRequest(`https://api.github.com/gists/${encodeURIComponent(gistId.trim())}`) as { public: boolean };
        if (existing.public) throw new Error('This Gist is public. Use a Secret Gist ID to protect your financial data.');
        result = await githubRequest(`https://api.github.com/gists/${encodeURIComponent(gistId.trim())}`, {
          method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body,
        }) as { id: string; public: boolean };
      } else {
        result = await githubRequest('https://api.github.com/gists', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body,
        }) as { id: string; public: boolean };
      }
      if (result.public) throw new Error('GitHub returned a public Gist. Backup cancelled for your privacy.');
      setGistId(result.id);
      await setBackupSecureValue('backup_gist_id', result.id);
      const now = new Date().toISOString();
      setLastBackedUp(now);
      onBackupComplete?.(now);
      localStorage.setItem('money_tracker_last_cloud_backup', now);
      notify(`Cloud backup successful · Last Backed Up: ${formatBackupDate(now)}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Cloud backup failed.', true);
    } finally { setBusy(false); }
  };

  const fetchCloudBackup = async () => {
    setBusy(true); notify('');
    try {
      await saveCredentials();
      if (!gistId.trim()) throw new Error('Enter your Secret Gist ID or create the first backup.');
      const gist = await githubRequest(`https://api.github.com/gists/${encodeURIComponent(gistId.trim())}`) as {
        public: boolean;
        files: Record<string, { content?: string; raw_url?: string; truncated?: boolean }>;
      };
      if (gist.public) throw new Error('This Gist is public. Restore is blocked to protect your financial data.');
      const file = gist.files['money-tracker-backup.json'] || Object.values(gist.files).find((item) => item.raw_url);
      if (!file) throw new Error('No Money Tracker JSON backup found in this Gist.');
      let raw = file.content || '';
      if (file.truncated && file.raw_url) {
        const response = await fetch(file.raw_url, { headers: { Authorization: `Bearer ${token.trim()}` } });
        if (!response.ok) throw new Error('Could not download the complete Gist backup.');
        raw = await response.text();
      }
      const inspected = inspectBackup(raw);
      setPendingRestore({ raw, summary: inspected.summary });
      notify('Review the backup preview below, then confirm restore.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not restore cloud backup.', true);
    } finally { setBusy(false); }
  };

  const confirmRestore = async () => {
    if (!pendingRestore || busy) return;
    setBusy(true);
    notify('Restoring backup and saving it securely…');
    try {
      const result = await onImportJson(pendingRestore.raw);
      notify(result.message, !result.ok);
      if (result.ok) setPendingRestore(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Backup restore failed. Your existing data was not intentionally replaced.', true);
    } finally {
      setBusy(false);
    }
  };

  const handleExport = async () => {
    const date = new Date().toISOString().slice(0, 10);
    const filename = `money-tracker-backup-${date}.json`;
    const result = await exportJsonBackupNativeOrWeb(onExportJson(), filename);
    notify(result.message, !result.success);
  };

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.json')) {
      notify('Please choose a Money Tracker .json backup file.', true); return;
    }
    if (file.size === 0) { notify('The selected backup file is empty.', true); return; }
    if (file.size > 25 * 1024 * 1024) { notify('Backup file is too large. Maximum supported size is 25 MB.', true); return; }
    setBusy(true);
    notify('Reading backup file…');
    try {
      let raw = '';
      if (typeof file.text === 'function') {
        raw = await file.text();
      } else {
        raw = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
          reader.onerror = () => reject(new Error('Android could not read the selected file. Try choosing it from Downloads or Files.'));
          reader.readAsText(file);
        });
      }
      raw = raw.replace(/^\uFEFF/, '').trim();
      const inspected = inspectBackup(raw);
      setPendingRestore({ raw, summary: inspected.summary });
      notify('Backup file read successfully. Review the preview, then tap Confirm Restore.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not read this backup file. Check that it is a valid Money Tracker JSON backup.', true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {section !== 'local' ? <section className="glass-card rounded-3xl p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Cloud className="w-4 h-4 text-emerald-400" />
          <h3 className="text-xs font-semibold tracking-wider text-emerald-300 uppercase">Cloud Backup (GitHub Gist)</h3>
        </div>
        <p className="text-xs leading-relaxed text-slate-400">Create an unlisted Secret Gist for your complete Money Tracker snapshot. Your token stays on this device and is encrypted on Android.</p>
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-300">GitHub Personal Access Token (gist scope)</span>
          <input type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} placeholder="ghp_••••••••••••••••" className="w-full rounded-xl border border-emerald-400/20 bg-[#0b110e] px-3 py-3 text-sm text-white outline-none focus:border-emerald-400/60" />
        </label>
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-300">Secret Gist ID</span>
          <input value={gistId} onChange={(e) => setGistId(e.target.value)} placeholder="Auto-created on first backup" className="w-full rounded-xl border border-emerald-400/20 bg-[#0b110e] px-3 py-3 text-sm text-white outline-none focus:border-emerald-400/60" />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" disabled={busy || !token.trim()} onClick={() => void backupToCloud()} className="min-h-[46px] rounded-xl bg-emerald-400 px-2 text-xs font-bold text-[#0b110e] disabled:opacity-40">Backup Now to Cloud</button>
          <button type="button" disabled={busy || !token.trim() || !gistId.trim()} onClick={() => void fetchCloudBackup()} className="min-h-[46px] rounded-xl border border-emerald-400/25 bg-white/[0.06] px-2 text-xs font-semibold text-white disabled:opacity-40">Restore from Cloud</button>
        </div>
        {lastBackedUp ? <p className="text-[11px] text-emerald-300">Last Backed Up: {formatBackupDate(lastBackedUp)}</p> : null}
        <p className="text-[10px] text-slate-500">Use a classic GitHub Personal Access Token with only the gist scope. Secret Gists are unlisted, not end-to-end encrypted; anyone with the Gist URL and access may view their contents. On Android the token is encrypted with Android Keystore; browser preview uses browser storage.</p>
      </section> : null}

      {section !== 'cloud' ? <section className="glass-card rounded-3xl p-4 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <h3 className="text-xs font-semibold tracking-wider text-emerald-300 uppercase">Offline JSON Backup</h3>
        </div>
        <p className="text-xs text-slate-400">Export all transactions, loans, EMI payment history and custom categories, or import a backup from your device. Bank, wallet and card balances are recalculated from the restored ledger. PIN credentials remain protected on this device and must be set up again on a new device.</p>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => void handleExport()} className="min-h-[46px] rounded-xl bg-emerald-400 text-xs font-bold text-[#0b110e] flex items-center justify-center gap-2"><Download size={16}/> Export Backup File (.json)</button>
          <button type="button" onClick={() => { if (fileRef.current) { fileRef.current.value = ''; fileRef.current.click(); } }} className="min-h-[46px] rounded-xl border border-emerald-400/25 bg-white/[0.06] text-xs font-semibold text-white flex items-center justify-center gap-2"><Upload size={16}/> Import Backup File (.json)</button>
          <input ref={fileRef} type="file" accept=".json,application/json,text/json,*/*" onChange={handleFile} className="absolute h-px w-px opacity-0 pointer-events-none" />
        </div>
      </section> : null}

      {message ? <div role="status" className={`rounded-2xl border p-3 text-xs ${error ? 'border-rose-400/25 bg-rose-500/10 text-rose-300' : 'border-emerald-400/25 bg-emerald-500/10 text-emerald-300'}`}>{message}</div> : null}

      {pendingRestore ? (
        <section className="glass-card rounded-3xl border border-amber-300/25 p-4 space-y-3">
          <div className="flex items-center gap-2 text-amber-200"><FileJson size={18}/><h3 className="text-sm font-bold">Confirm Backup Restore</h3></div>
          <p className="text-xs text-slate-200">{pendingRestore.summary}</p>
          <p className="text-[11px] text-slate-400">Restoring replaces the current transactions, loans, EMI schedules and custom categories on this device. Export your current data first if you may need it.</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setPendingRestore(null)} className="min-h-[44px] rounded-xl bg-white/[0.07] text-xs font-semibold text-slate-200">Cancel</button>
            <button type="button" onClick={() => void confirmRestore()} disabled={busy} className="min-h-[44px] rounded-xl bg-amber-300 text-xs font-bold text-[#17130a] disabled:opacity-50">{busy ? "Restoring…" : "Confirm Restore"}</button>
          </div>
        </section>
      ) : null}
    </div>
  );
};
