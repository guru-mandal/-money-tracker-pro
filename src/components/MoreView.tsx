import React, { useMemo, useState } from 'react';
import { Banknote, Building2, CreditCard, Plus, RotateCcw, Wallet, Pencil, Trash2, X, Check } from 'lucide-react';
import { CategoryIconName, CategoryItem, FinanceAccount, FinanceAccountType } from '../types/finance';
import { CustomCategoryManager } from './CustomCategoryManager';
import { formatINR } from '../utils/format';
import { exportJsonBackupNativeOrWeb } from '../utils/capacitorBridge';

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
  onImportJson: (raw: string) => { ok: boolean; message: string };
  onResetAll: () => void;
}

export const MoreView: React.FC<MoreViewProps> = (props) => {
  const { accountBalances, accounts, onAddFinanceAccount, onUpdateFinanceAccount, onDeleteFinanceAccount, transactionCount, customCategories, onUpdateCustomCategory, onDeleteCustomCategory, loanCount, masked, onExportJson, onImportJson, onResetAll } = props;
  const [confirmResetStep, setConfirmResetStep] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState<FinanceAccountType>('bank');
  const [openingBalance, setOpeningBalance] = useState('0');
  const [creditLimit, setCreditLimit] = useState('');
  const [formMessage, setFormMessage] = useState('');
  const [backupMessage, setBackupMessage] = useState('');
  const [backupError, setBackupError] = useState(false);
  const grouped = useMemo(() => ({
    bank: accounts.filter((account) => account.type === 'bank'),
    wallet: accounts.filter((account) => account.type === 'wallet'),
    credit_card: accounts.filter((account) => account.type === 'credit_card'),
  }), [accounts]);
  const resetForm = () => { setShowForm(false); setEditingId(null); setName(''); setType('bank'); setOpeningBalance('0'); setCreditLimit(''); setFormMessage(''); };
  const startEdit = (account: FinanceAccount) => { setEditingId(account.id); setShowForm(true); setName(account.name); setType(account.type); setOpeningBalance(String(account.openingBalance)); setCreditLimit(String(account.creditLimit ?? '')); setFormMessage(''); };
  const submitAccount = () => {
    const opening = Number(openingBalance);
    const limit = Number(creditLimit);
    if (!name.trim() || !Number.isFinite(opening) || (type === 'credit_card' && (!Number.isFinite(limit) || limit < 0))) { setFormMessage('Please enter valid account details.'); return; }
    const input = { name: name.trim(), type, openingBalance: opening, ...(type === 'credit_card' ? { creditLimit: limit } : {}) };
    const result = editingId ? onUpdateFinanceAccount(editingId, input) : onAddFinanceAccount(input);
    setFormMessage(result.message);
    if (result.ok) resetForm();
  };
  const renderAccount = (account: FinanceAccount) => {
    const balance = account.type === 'bank' ? accountBalances.banks[account.name] || 0 : account.type === 'wallet' ? accountBalances.wallets[account.name] || 0 : accountBalances.creditCards[account.name] || 0;
    const used = Math.max(0, balance);
    const available = Math.max(0, (account.creditLimit || 0) - used);
    const hasLimit = account.type === 'credit_card' && (account.creditLimit || 0) > 0;
    return <div key={account.id} className="rounded-xl bg-[#0b110e] border border-white/[0.06] p-3 space-y-2">
      <div className="flex items-center justify-between gap-2"><div className="min-w-0"><p className="text-sm font-medium text-slate-200 truncate">{account.name}</p><p className="text-[10px] text-slate-500">{account.isDefault ? 'Default account' : 'Custom account'}</p></div><div className="flex items-center gap-1"><button type="button" aria-label={`Edit ${account.name}`} onClick={() => startEdit(account)} className="w-9 h-9 rounded-lg text-slate-400 hover:text-emerald-300 flex items-center justify-center"><Pencil className="w-4 h-4" /></button>{!account.isDefault ? <button type="button" aria-label={`Delete ${account.name}`} onClick={() => onDeleteFinanceAccount(account.id)} className="w-9 h-9 rounded-lg text-slate-500 hover:text-rose-300 flex items-center justify-center"><Trash2 className="w-4 h-4" /></button> : null}</div></div>
      <div className="flex items-center justify-between text-xs"><span className="text-slate-500">{account.type === 'credit_card' ? 'Used credit' : 'Balance'}</span><strong className={account.type === 'credit_card' ? 'text-amber-300' : balance < 0 ? 'text-rose-400' : 'text-emerald-400'}>{formatINR(balance, masked)}</strong></div>
      {account.type === 'credit_card' ? <div className="space-y-1"><div className="flex justify-between text-[11px] text-slate-400"><span>Limit: {account.creditLimit ? formatINR(account.creditLimit, masked) : 'Not set'}</span><span>Available: {hasLimit ? formatINR(available, masked) : '—'}</span></div>{hasLimit ? <div className="h-1.5 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-amber-400" style={{ width: `${Math.min(100, (used / account.creditLimit!) * 100)}%` }} /></div> : null}</div> : null}
    </div>;
  };
  return <div className="space-y-4">
    <div><h2 className="text-lg font-bold text-white">Accounts & Backup</h2><p className="text-xs text-slate-400 mt-0.5">100% offline local storage · {transactionCount} transactions · {loanCount} loans</p></div>
    <section className="glass-card rounded-3xl p-4 space-y-3"><div className="flex items-center justify-between gap-2"><h3 className="text-xs font-semibold tracking-wider text-emerald-300 uppercase flex items-center gap-2"><Building2 className="w-4 h-4" /> Manage Accounts</h3><button type="button" onClick={() => { resetForm(); setShowForm(true); }} className="min-h-[38px] px-3 rounded-xl bg-emerald-400 text-[#0b110e] text-xs font-bold inline-flex items-center gap-1"><Plus className="w-4 h-4" /> Add Account</button></div>
      <div className="rounded-xl bg-[#0b110e] border border-emerald-400/15 p-3 flex items-center justify-between"><span className="text-sm font-medium text-slate-200 flex items-center gap-2"><Banknote className="w-4 h-4 text-emerald-400" /> Cash in Hand</span><strong className="text-sm text-emerald-400">{formatINR(accountBalances.cashBalance, masked)}</strong></div>
      {showForm ? <div className="rounded-2xl border border-emerald-400/25 bg-[#0b110e] p-3 space-y-3"><div className="flex items-center justify-between"><p className="text-sm font-bold text-white">{editingId ? 'Edit Account' : 'New Account'}</p><button type="button" onClick={resetForm} aria-label="Close" className="w-9 h-9 rounded-lg text-slate-400"><X className="w-4 h-4" /></button></div><label className="block text-[11px] text-slate-400">Account type<select value={type} onChange={(e) => setType(e.target.value as FinanceAccountType)} className="mt-1 w-full min-h-[44px] rounded-xl bg-[#111b16] border border-white/10 px-3 text-sm text-white"><option value="bank">Bank account</option><option value="wallet">Wallet</option><option value="credit_card">Credit card</option></select></label><label className="block text-[11px] text-slate-400">Account / card name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. My Savings Account" className="mt-1 w-full min-h-[44px] rounded-xl bg-[#111b16] border border-white/10 px-3 text-sm text-white" /></label><label className="block text-[11px] text-slate-400">Opening balance (₹)<input type="number" step="0.01" value={openingBalance} onChange={(e) => setOpeningBalance(e.target.value)} className="mt-1 w-full min-h-[44px] rounded-xl bg-[#111b16] border border-white/10 px-3 text-sm text-white" /></label>{type === 'credit_card' ? <label className="block text-[11px] text-slate-400">Total credit limit (₹)<input type="number" min="0" step="0.01" value={creditLimit} onChange={(e) => setCreditLimit(e.target.value)} placeholder="e.g. 30000" className="mt-1 w-full min-h-[44px] rounded-xl bg-[#111b16] border border-white/10 px-3 text-sm text-white" /></label> : null}{formMessage ? <p className="text-xs text-amber-300">{formMessage}</p> : null}<button type="button" onClick={submitAccount} className="w-full min-h-[44px] rounded-xl bg-emerald-400 text-[#0b110e] text-xs font-bold flex items-center justify-center gap-2"><Check className="w-4 h-4" /> Save Account</button></div> : null}
      <div className="space-y-2"><p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Bank accounts</p>{grouped.bank.map(renderAccount)}</div><div className="space-y-2"><p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1"><Wallet className="w-3.5 h-3.5" /> Wallets</p>{grouped.wallet.map(renderAccount)}</div><div className="space-y-2"><p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1"><CreditCard className="w-3.5 h-3.5" /> Credit cards</p>{grouped.credit_card.map(renderAccount)}</div>
    </section>
    <CustomCategoryManager categories={customCategories} onUpdate={onUpdateCustomCategory} onDelete={onDeleteCustomCategory} />
    <section className="glass-card rounded-3xl p-4 space-y-2"><h3 className="text-xs font-semibold text-emerald-300 uppercase">Offline Backup & Restore</h3><p className="text-xs text-slate-400">Export all transactions, loans, EMI history, custom categories and accounts to a JSON file. Restore replaces the current ledger on this device.</p><button type="button" onClick={async () => { try { const result = await exportJsonBackupNativeOrWeb(onExportJson(), 'money-tracker-backup.json'); setBackupMessage(result.message); setBackupError(!result.success); } catch { setBackupMessage('Could not export backup. Please try again.'); setBackupError(true); } }} className="w-full min-h-[44px] rounded-xl bg-emerald-400 text-[#0b110e] text-xs font-bold">Export JSON Backup</button><label className="block text-xs text-slate-300">Import JSON Backup<input type="file" accept=".json,application/json" onChange={(e) => { const input = e.currentTarget; const file = input.files?.[0]; if (!file) return; if (file.size > 25 * 1024 * 1024) { setBackupMessage('Backup file is too large. Maximum supported size is 25 MB.'); setBackupError(true); input.value = ''; return; } const reader = new FileReader(); reader.onload = () => { try { const raw = typeof reader.result === 'string' ? reader.result : ''; const result = onImportJson(raw); setBackupMessage(result.message); setBackupError(!result.ok); } catch { setBackupMessage('Could not read this backup file. Your current data was not changed.'); setBackupError(true); } input.value = ''; }; reader.onerror = () => { setBackupMessage('Could not read the selected file.'); setBackupError(true); input.value = ''; }; reader.readAsText(file); }} className="mt-2 block w-full text-xs text-slate-400" /></label>{backupMessage ? <p role="status" className={`rounded-xl border p-3 text-xs ${backupError ? 'border-rose-400/25 bg-rose-500/10 text-rose-300' : 'border-emerald-400/25 bg-emerald-500/10 text-emerald-300'}`}>{backupMessage}</p> : null}</section>
    <section className="glass-card rounded-3xl p-4">{!confirmResetStep ? <button type="button" onClick={() => setConfirmResetStep(true)} className="w-full min-h-[46px] rounded-2xl bg-rose-500/12 border border-rose-500/25 text-rose-300 font-semibold text-xs flex items-center justify-center gap-2"><RotateCcw className="w-4 h-4" /> Reset All Data</button> : <div className="space-y-3"><p className="text-xs text-rose-200">This permanently wipes transactions, loans, custom categories and custom accounts from this device.</p><div className="grid grid-cols-2 gap-2.5"><button type="button" onClick={() => setConfirmResetStep(false)} className="min-h-[44px] rounded-xl bg-white/[0.07] text-slate-200 text-xs font-semibold">Cancel</button><button type="button" onClick={() => { onResetAll(); setConfirmResetStep(false); }} className="min-h-[44px] rounded-xl bg-rose-600 text-white text-xs font-bold">Confirm Reset</button></div></div>}</section>
  </div>;
};
