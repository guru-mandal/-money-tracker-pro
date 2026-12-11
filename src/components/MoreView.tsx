import React, { useMemo, useState } from 'react';
import { Plus, RotateCcw, Pencil, X, ShieldCheck, Cloud, FileJson, ChevronRight, LockKeyhole, Star } from 'lucide-react';
import { CategoryIconName, CategoryItem, FinanceAccount, FinanceAccountType } from '../types/finance';
import { CustomCategoryManager } from './CustomCategoryManager';
import { CloudBackupPanel } from './CloudBackupPanel';
import { formatINR } from '../utils/format';

interface MoreViewProps {
  accountBalances: { banks: Record<string, number>; wallets: Record<string, number>; creditCards: Record<string, number>; cashBalance: number };
  accounts: FinanceAccount[];
  onAddFinanceAccount: (input: Omit<FinanceAccount, 'id' | 'isDefault'>) => { ok: boolean; message: string };
  onUpdateFinanceAccount: (id: string, input: Omit<FinanceAccount, 'id' | 'isDefault'>) => { ok: boolean; message: string };
  onDeleteFinanceAccount: (id: string) => void;
  transactionCount: number;
  customCategories: CategoryItem[];
  onUpdateCustomCategory: (id: string, updates: { name: string; icon: CategoryIconName; color: string }) => void;
  onDeleteCustomCategory: (id: string) => void;
  loanCount: number;
  masked: boolean;
  onExportJson: () => string;
  onImportJson: (raw: string) => Promise<{ ok: boolean; message: string }>;
  onPickImportFile: () => void;
  onResetAll: () => void;
}

type FilterKey = 'all' | FinanceAccountType;
const money = (value: number, masked: boolean) => masked ? '₹••••••' : formatINR(value, false);
const monogram = (name: string, type: FinanceAccountType) => {
  const words = name.replace(/[^a-zA-Z0-9 ]/g, ' ').trim().split(/\s+/).filter(Boolean);
  if (name.toLowerCase().includes('sbm')) return 'SBM';
  if (name.toLowerCase().includes('hdfc')) return 'HDFC';
  if (name.toLowerCase().includes('canara')) return 'CB';
  if (name.toLowerCase().includes('amazon')) return 'AMZ';
  if (words.length > 1) return words.slice(0, 3).map(w => w[0]).join('').toUpperCase();
  return (words[0] || (type === 'wallet' ? 'WAL' : type === 'credit_card' ? 'CARD' : 'BANK')).slice(0, 4).toUpperCase();
};

export const MoreView: React.FC<MoreViewProps> = (props) => {
  const { accountBalances, accounts, onAddFinanceAccount, onUpdateFinanceAccount, onDeleteFinanceAccount, transactionCount, customCategories, onUpdateCustomCategory, onDeleteCustomCategory, loanCount, masked, onExportJson, onImportJson, onPickImportFile, onResetAll } = props;
  const [filter, setFilter] = useState<FilterKey>('all');
  const [sheet, setSheet] = useState<'account' | 'cloud' | 'local' | 'security' | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<FinanceAccountType>('bank');
  const [balanceInput, setBalanceInput] = useState('0');
  const [creditLimit, setCreditLimit] = useState('');
  const [formMessage, setFormMessage] = useState('');
  const [confirmResetStep, setConfirmResetStep] = useState(false);
  const [lastCloudBackup, setLastCloudBackup] = useState(() => {
    try { return localStorage.getItem('money_tracker_last_cloud_backup') || ''; } catch { return ''; }
  });

  const grouped = useMemo(() => ({
    bank: accounts.filter(a => a.type === 'bank'),
    wallet: accounts.filter(a => a.type === 'wallet'),
    credit_card: accounts.filter(a => a.type === 'credit_card'),
  }), [accounts]);
  const counts = { all: accounts.length, bank: grouped.bank.length, wallet: grouped.wallet.length, credit_card: grouped.credit_card.length };
  const visibleAccounts = filter === 'all' ? accounts : accounts.filter(a => a.type === filter);
  const fundedCount = accounts.filter(a => a.type !== 'credit_card' && accountBalances[a.type === 'bank' ? 'banks' : 'wallets'][a.name] > 0).length;
  const liquidity = accounts.reduce((sum, account) => {
    if (account.type === 'bank') return sum + (accountBalances.banks[account.name] || 0);
    if (account.type === 'wallet') return sum + (accountBalances.wallets[account.name] || 0);
    return sum;
  }, 0);

  const currentBalance = (account: FinanceAccount) => account.type === 'bank'
    ? accountBalances.banks[account.name] || 0
    : account.type === 'wallet' ? accountBalances.wallets[account.name] || 0
    : accountBalances.creditCards[account.name] || 0;

  const closeSheet = () => { setSheet(null); setEditingId(null); setFormMessage(''); };
  const openAdd = () => {
    setEditingId(null); setName(''); setType('bank'); setBalanceInput('0'); setCreditLimit(''); setFormMessage(''); setSheet('account');
  };
  const openEdit = (account: FinanceAccount) => {
    setEditingId(account.id); setName(account.name); setType(account.type);
    setBalanceInput(String(currentBalance(account))); setCreditLimit(String(account.creditLimit ?? '')); setFormMessage(''); setSheet('account');
  };
  const saveAccount = () => {
    const entered = Number(balanceInput);
    const limit = Number(creditLimit);
    if (!name.trim() || !Number.isFinite(entered) || entered < 0 || (type === 'credit_card' && (!Number.isFinite(limit) || limit <= 0))) {
      setFormMessage('Enter a valid name, balance and card limit.'); return;
    }
    if (editingId) {
      const existing = accounts.find(a => a.id === editingId);
      if (!existing) { setFormMessage('Account not found.'); return; }
      // Adjust the opening value by the difference so existing ledger entries remain intact.
      const adjustedOpening = existing.openingBalance + entered - currentBalance(existing);
      const result = onUpdateFinanceAccount(editingId, {
        name: existing.name, type: existing.type, openingBalance: adjustedOpening,
        ...(existing.type === 'credit_card' ? { creditLimit: limit } : {}),
        isPrimary: existing.isPrimary,
      });
      setFormMessage(result.message);
      if (result.ok) closeSheet();
      return;
    }
    const result = onAddFinanceAccount({
      name: name.trim(), type, openingBalance: entered,
      ...(type === 'credit_card' ? { creditLimit: limit } : {}),
    });
    setFormMessage(result.message);
    if (result.ok) closeSheet();
  };
  const setPrimary = (account: FinanceAccount) => {
    const result = onUpdateFinanceAccount(account.id, {
      name: account.name, type: account.type, openingBalance: account.openingBalance,
      ...(account.type === 'credit_card' ? { creditLimit: account.creditLimit || 0 } : {}),
      isPrimary: true,
    });
    setFormMessage(result.message);
    if (result.ok) closeSheet();
  };
  const accountCard = (account: FinanceAccount) => {
    const balance = currentBalance(account);
    const positive = balance > 0;
    const isPrimary = Boolean(account.isPrimary);
    return <button key={account.id} type="button" onClick={() => openEdit(account)}
      className={`relative min-w-0 rounded-2xl border p-3 text-left transition active:scale-[.985] bg-[linear-gradient(150deg,rgba(22,35,28,.96),rgba(14,23,18,.98))] ${positive || isPrimary ? 'border-emerald-400/35 shadow-[0_0_18px_rgba(74,222,128,.07)]' : 'border-white/[.07]'}`}>
      <div className="mb-3 flex items-center justify-between gap-1">
        <span className="flex h-9 min-w-9 items-center justify-center rounded-full border border-emerald-300/15 bg-emerald-400/10 px-2 text-[10px] font-extrabold tracking-wide text-emerald-200">{monogram(account.name, account.type)}</span>
        <span onClick={(event) => { event.stopPropagation(); openEdit(account); }} className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[.04] text-slate-300"><Pencil className="h-3.5 w-3.5"/></span>
      </div>
      <div className="flex min-h-[43px] items-start justify-between gap-1">
        <p className="line-clamp-2 break-words text-[13px] font-semibold leading-[1.35] text-slate-100">{account.name}</p>
        {isPrimary ? <span className="shrink-0 rounded-md bg-emerald-400/12 px-1.5 py-0.5 text-[8px] font-bold tracking-wide text-emerald-300">PRIMARY</span> : null}
      </div>
      <div className="mt-2 flex items-end justify-between gap-1">
        <strong className={`tabular-nums text-[14px] font-bold tracking-tight ${positive ? 'text-[#4ade80]' : 'text-slate-300'}`}>{money(balance, masked)}</strong>
        {account.type === 'credit_card' ? <span className="text-[9px] text-slate-500">USED</span> : null}
      </div>
      {account.type === 'credit_card' && account.creditLimit ? <p className="mt-1 text-[10px] text-slate-500">Available {money(Math.max(0, account.creditLimit - balance), masked)}</p> : null}
    </button>;
  };

  return <div className="space-y-5 pb-2">
    <div className="flex items-end justify-between">
      <div><p className="text-[10px] font-bold uppercase tracking-[.22em] text-emerald-300/80">YOUR CONTROL CENTRE</p><h2 className="mt-1 lux-secondary-heading font-extrabold text-white">More</h2></div>
      <span className="text-[10px] text-slate-500">{transactionCount} transactions · {loanCount} loans</span>
    </div>

    <section className="hero-card relative overflow-hidden rounded-[26px] p-4">
      <div className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full bg-emerald-400/10 blur-3xl"/>
      <div className="relative flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold tracking-[.2em] text-emerald-200/80">TOTAL LIQUIDITY</p>
          <p className="mt-2 tabular-nums text-[27px] font-extrabold leading-tight tracking-tight text-white">{money(liquidity, masked)}</p>
          <p className="mt-2 text-[11px] text-slate-400">Across {fundedCount} funded {fundedCount === 1 ? 'account' : 'accounts'}</p>
        </div>
        <button type="button" onClick={openAdd} className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border border-emerald-200/30 bg-emerald-300 px-3 text-[11px] font-extrabold text-[#0b110e] shadow-[0_5px_18px_rgba(74,222,128,.18)]"><Plus className="h-4 w-4"/> Add Account</button>
      </div>
      <div className="relative mt-4 flex items-center gap-2 border-t border-emerald-100/10 pt-3 text-[10px] text-slate-400">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#4ade80]"/> Banks + wallets only <span className="ml-auto">Cash in hand {money(accountBalances.cashBalance, masked)}</span>
      </div>
    </section>

    <section className="space-y-3">
      <div className="flex items-center justify-between"><h3 className="text-lg font-bold text-white">Your accounts</h3><button type="button" onClick={openAdd} className="text-[11px] font-semibold text-emerald-300">+ New</button></div>
      <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {([
          ['all', 'All', counts.all], ['bank', 'Banks', counts.bank], ['wallet', 'Wallets', counts.wallet], ['credit_card', 'Cards', counts.credit_card],
        ] as [FilterKey, string, number][]).map(([key, label, count]) => <button key={key} type="button" onClick={() => setFilter(key)} className={`shrink-0 rounded-full border px-3.5 py-2 text-[11px] font-semibold transition ${filter === key ? 'border-emerald-300/50 bg-emerald-400 text-[#0b110e]' : 'border-white/10 bg-[#111b16] text-slate-400'}`}>{label} <span className={filter === key ? 'opacity-70' : 'text-slate-500'}>({count})</span></button>)}
      </div>
      {visibleAccounts.length ? <div className="grid grid-cols-2 gap-2.5">{visibleAccounts.map(accountCard)}</div> : <div className="rounded-2xl border border-dashed border-white/10 p-6 text-center text-xs text-slate-500">No accounts in this category yet.</div>}
    </section>

    <section className="space-y-2.5">
      <div><h3 className="text-lg font-bold text-white">Security & Cloud Backup</h3><p className="mt-0.5 text-[10px] text-slate-500">Protect and move your finance data</p></div>
      <div className="overflow-hidden rounded-2xl border border-white/[.07] bg-[#111b16]/90 divide-y divide-white/[.06]">
        <button type="button" onClick={() => setSheet('security')} className="flex min-h-[68px] w-full items-center gap-3 px-3.5 py-3 text-left">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-400/10 text-emerald-300"><LockKeyhole className="h-5 w-5"/></span>
          <span className="min-w-0 flex-1"><strong className="block text-[12px] font-semibold text-slate-100">App Lock & 6-Digit PIN</strong><span className="mt-1 block text-[10px] text-emerald-300/80">Active • Biometric + Recovery Key</span></span><ChevronRight className="h-4 w-4 text-slate-500"/>
        </button>
        <button type="button" onClick={() => setSheet('cloud')} className="flex min-h-[68px] w-full items-center gap-3 px-3.5 py-3 text-left">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-400/10 text-sky-300"><Cloud className="h-5 w-5"/></span>
          <span className="min-w-0 flex-1"><strong className="block text-[12px] font-semibold text-slate-100">Cloud Backup (GitHub Gist)</strong><span className="mt-1 block text-[10px] text-slate-400">{lastCloudBackup ? `Last backup · ${new Date(lastCloudBackup).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}` : 'Secret Gist · Not backed up yet'}</span></span><ChevronRight className="h-4 w-4 text-slate-500"/>
        </button>
        <button type="button" onClick={() => setSheet('local')} className="flex min-h-[68px] w-full items-center gap-3 px-3.5 py-3 text-left">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-400/10 text-emerald-300"><FileJson className="h-5 w-5"/></span>
          <span className="min-w-0 flex-1"><strong className="block text-[12px] font-semibold text-slate-100">Export / Import Local Backup (.json)</strong><span className="mt-1 block text-[10px] text-slate-400">Transactions · Loans · EMIs · Accounts</span></span><ChevronRight className="h-4 w-4 text-slate-500"/>
        </button>
      </div>
    </section>

    <CustomCategoryManager categories={customCategories} onUpdate={onUpdateCustomCategory} onDelete={onDeleteCustomCategory}/>

    <section className="rounded-2xl border border-rose-400/15 bg-rose-500/[.035] p-3">
      {!confirmResetStep ? <button type="button" onClick={() => setConfirmResetStep(true)} className="flex min-h-10 w-full items-center justify-center gap-2 text-xs font-semibold text-rose-300"><RotateCcw className="h-4 w-4"/> Reset All Data</button> : <div className="space-y-3"><p className="text-xs text-rose-200">This permanently wipes transactions, loans, custom categories and custom accounts from this device.</p><div className="grid grid-cols-2 gap-2"><button type="button" onClick={() => setConfirmResetStep(false)} className="min-h-10 rounded-xl bg-white/[.07] text-xs text-slate-200">Cancel</button><button type="button" onClick={() => { onResetAll(); setConfirmResetStep(false); }} className="min-h-10 rounded-xl bg-rose-600 text-xs font-bold text-white">Confirm Reset</button></div></div>}
    </section>

    {sheet ? <div className="premium-backdrop fixed inset-0 z-[90] flex items-end justify-center bg-black/65 px-0 backdrop-blur-sm" onClick={closeSheet}>
      <section role="dialog" aria-modal="true" className="safe-bottom max-h-[88dvh] w-full max-w-xl overflow-y-auto rounded-t-[28px] border border-emerald-300/15 bg-[#0d1711] p-4 pb-6 shadow-[0_-18px_60px_rgba(0,0,0,.55)]" onClick={e => e.stopPropagation()}>
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/20"/>
        <div className="mb-4 flex items-center justify-between"><div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-emerald-300">{sheet === 'account' ? 'Accounts' : sheet === 'cloud' ? 'Cloud backup' : sheet === 'local' ? 'Local backup' : 'Device protection'}</p><h3 className="mt-1 text-lg font-bold text-white">{sheet === 'account' ? editingId ? 'Edit Account' : 'Add New Account' : sheet === 'cloud' ? 'GitHub Gist Backup' : sheet === 'local' ? 'Local JSON Backup' : 'App Lock & Security'}</h3></div><button type="button" onClick={closeSheet} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[.07] text-slate-300"><X className="h-4 w-4"/></button></div>
        {sheet === 'account' ? <div className="space-y-3">
          {!editingId ? <>
            <label className="block text-[11px] text-slate-400">Account Name<input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Canara Bank" className="mt-1 min-h-11 w-full rounded-xl border border-white/10 bg-[#111b16] px-3 text-sm text-white outline-none focus:border-emerald-400/50"/></label>
            <label className="block text-[11px] text-slate-400">Type<select value={type} onChange={e => setType(e.target.value as FinanceAccountType)} className="mt-1 min-h-11 w-full rounded-xl border border-white/10 bg-[#111b16] px-3 text-sm text-white"><option value="bank">Bank</option><option value="wallet">Wallet</option><option value="credit_card">Credit Card</option></select></label>
          </> : <div className="rounded-xl border border-white/10 bg-white/[.035] p-3"><p className="text-sm font-semibold text-white">{accounts.find(a => a.id === editingId)?.name}</p><p className="mt-1 text-[10px] text-slate-500">{type === 'credit_card' ? 'Current outstanding / used credit' : 'Current account balance'}</p></div>}
          <label className="block text-[11px] text-slate-400">{editingId ? type === 'credit_card' ? 'Current Used / Outstanding (₹)' : 'Current Balance (₹)' : 'Opening Balance (₹)'}<input type="number" min="0" step="0.01" inputMode="decimal" value={balanceInput} onChange={e => setBalanceInput(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-white/10 bg-[#111b16] px-3 text-sm tabular-nums text-white"/></label>
          {type === 'credit_card' ? <label className="block text-[11px] text-slate-400">Total Credit Limit (₹)<input type="number" min="0" step="0.01" inputMode="decimal" value={creditLimit} onChange={e => setCreditLimit(e.target.value)} placeholder="e.g. 30000" className="mt-1 min-h-11 w-full rounded-xl border border-white/10 bg-[#111b16] px-3 text-sm text-white"/></label> : null}
          {editingId ? <button type="button" onClick={() => { const account = accounts.find(a => a.id === editingId); if (account) setPrimary(account); }} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-emerald-300/20 bg-emerald-400/10 text-xs font-semibold text-emerald-200"><Star className="h-4 w-4"/> Set as Primary Account</button> : null}
          {formMessage ? <p role="status" className="text-xs text-amber-300">{formMessage}</p> : null}
          <button type="button" onClick={saveAccount} className="min-h-12 w-full rounded-xl bg-[#4ade80] text-xs font-extrabold text-[#0b110e]">{editingId ? 'Save Changes' : 'Create Account'}</button>
          {editingId && !accounts.find(a => a.id === editingId)?.isDefault ? <button type="button" onClick={() => { onDeleteFinanceAccount(editingId); closeSheet(); }} className="min-h-10 w-full text-xs font-semibold text-rose-300">Delete Account</button> : null}
        </div> : null}
        {sheet === 'cloud' || sheet === 'local' ? <CloudBackupPanel section={sheet === 'local' ? 'local' : 'cloud'} onBackupComplete={setLastCloudBackup} onPickImportFile={onPickImportFile} onExportJson={onExportJson} onImportJson={async raw => { const result = await onImportJson(raw); if (result.ok) { try { setLastCloudBackup(localStorage.getItem('money_tracker_last_cloud_backup') || ''); } catch { /* ignore */ } } return result; }} /> : null}
        {sheet === 'security' ? <div className="space-y-3">
          <div className="flex items-center gap-3 rounded-2xl border border-emerald-300/20 bg-emerald-400/[.07] p-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-400/10 text-emerald-300"><ShieldCheck className="h-5 w-5"/></span><div><p className="text-sm font-semibold text-white">PIN protection enabled</p><p className="mt-1 text-[10px] text-emerald-200">6-digit PIN · Android Keystore · Recovery key</p></div></div>
          <p className="text-xs leading-5 text-slate-400">Your PIN and recovery factors are managed by the secure Android App Lock. To change a forgotten PIN, use “Forgot PIN?” on the lock screen and verify with biometrics or your recovery key plus security answer. The PIN itself is never displayed here.</p>
          <div className="rounded-xl border border-white/10 bg-white/[.035] p-3"><p className="text-xs font-semibold text-slate-200">Security question & recovery</p><p className="mt-1 text-[10px] leading-4 text-slate-500">Your recovery answer and key are stored as secure verification data. Keep the recovery key offline and private.</p></div>
          <button type="button" onClick={closeSheet} className="min-h-11 w-full rounded-xl bg-emerald-400 text-xs font-bold text-[#0b110e]">Done</button>
        </div> : null}
      </section>
    </div> : null}
  </div>;
};
