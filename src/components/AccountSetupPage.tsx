import React, { useState } from 'react';
import { ArrowLeft, Banknote, Building2, Check, CreditCard, Plus, Wallet } from 'lucide-react';
import { FinanceAccount, FinanceAccountType } from '../types/finance';
import { formatINR } from '../utils/format';

interface Props {
  accounts: FinanceAccount[];
  balances: { banks: Record<string, number>; wallets: Record<string, number>; creditCards: Record<string, number>; cashBalance: number };
  onUpdate: (id: string, input: Omit<FinanceAccount, 'id' | 'isDefault'>) => { ok: boolean; message: string };
  onAdd: (input: Omit<FinanceAccount, 'id' | 'isDefault'>) => { ok: boolean; message: string };
  onBack: () => void;
}

export const AccountSetupPage: React.FC<Props> = ({ accounts, balances, onUpdate, onAdd, onBack }) => {
  const [values, setValues] = useState<Record<string, { opening: string; limit: string }>>(() =>
    Object.fromEntries(accounts.map(a => [a.id, { opening: String(a.openingBalance), limit: String(a.creditLimit ?? 0) }]))
  );
  const [saved, setSaved] = useState<Record<string, boolean>>({});
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<FinanceAccountType>('bank');
  const [newOpening, setNewOpening] = useState('0');
  const [newLimit, setNewLimit] = useState('');
  const [message, setMessage] = useState('');

  const save = (account: FinanceAccount) => {
    const value = values[account.id];
    const opening = Number(value?.opening);
    const limit = Number(value?.limit);
    if (!Number.isFinite(opening) || opening < 0 || (account.type === 'credit_card' && (!Number.isFinite(limit) || limit < 0))) {
      setMessage('Please enter valid amounts.'); return;
    }
    const result = onUpdate(account.id, { name: account.name, type: account.type, openingBalance: opening, ...(account.type === 'credit_card' ? { creditLimit: limit } : {}) });
    setMessage(result.message);
    if (result.ok) setSaved(prev => ({ ...prev, [account.id]: true }));
  };

  const add = () => {
    const opening = Number(newOpening);
    const limit = Number(newLimit);
    if (!newName.trim() || !Number.isFinite(opening) || opening < 0 || (newType === 'credit_card' && (!Number.isFinite(limit) || limit <= 0))) {
      setMessage('Enter a name and valid balance / credit limit.'); return;
    }
    const result = onAdd({ name: newName.trim(), type: newType, openingBalance: opening, ...(newType === 'credit_card' ? { creditLimit: limit } : {}) });
    setMessage(result.message);
    if (result.ok) { setNewName(''); setNewOpening('0'); setNewLimit(''); }
  };

  const groups: { type: FinanceAccountType; title: string; icon: React.ReactNode }[] = [
    { type: 'bank', title: 'Bank accounts', icon: <Building2 className="w-4 h-4" /> },
    { type: 'wallet', title: 'Wallets', icon: <Wallet className="w-4 h-4" /> },
    { type: 'credit_card', title: 'Credit cards', icon: <CreditCard className="w-4 h-4" /> },
  ];

  return <div className="fixed inset-0 z-[70] overflow-y-auto bg-[#0b110e] text-slate-100 safe-top safe-bottom">
    <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-white/10 bg-[#0b110e]/95 px-4 py-3 backdrop-blur">
      <button type="button" onClick={onBack} aria-label="Back" className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.06]"><ArrowLeft className="h-5 w-5" /></button>
      <div><h1 className="text-base font-bold text-white">Account Setup</h1><p className="text-[11px] text-slate-400">Set your real balances and card limits</p></div>
    </header>
    <main className="mx-auto max-w-xl space-y-5 px-4 py-5 pb-10">
      <section className="rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.06] p-4">
        <p className="text-sm font-semibold text-emerald-300">Start with your current account position</p>
        <p className="mt-1 text-xs leading-5 text-slate-300">Enter the balance shown in each bank / wallet today. For a credit card, enter the already-used amount and the full sanctioned limit. These are opening values; don't re-enter old transactions.</p>
        <div className="mt-3 flex items-center justify-between rounded-xl bg-black/20 p-3"><span className="flex items-center gap-2 text-xs text-slate-300"><Banknote className="h-4 w-4" /> Cash in hand</span><strong className="text-sm text-emerald-300">{formatINR(balances.cashBalance, false)}</strong></div>
      </section>
      {groups.map(group => <section key={group.type} className="space-y-2">
        <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-300">{group.icon}{group.title}</h2>
        {accounts.filter(a => a.type === group.type).map(account => {
          const value = values[account.id] ?? { opening: String(account.openingBalance), limit: String(account.creditLimit ?? 0) };
          const current = group.type === 'bank' ? balances.banks[account.name] ?? 0 : group.type === 'wallet' ? balances.wallets[account.name] ?? 0 : balances.creditCards[account.name] ?? 0;
          const available = Math.max(0, Number(value.limit || 0) - current);
          return <div key={account.id} className="rounded-2xl border border-white/10 bg-[#111b16] p-3">
            <div className="mb-3 flex items-center justify-between gap-2"><div><p className="text-sm font-semibold text-white">{account.name}</p><p className="text-[10px] text-slate-500">{account.isDefault ? 'Default account' : 'Custom account'}</p></div><span className="text-[10px] text-slate-400">Current: {formatINR(current, false)}</span></div>
            <label className="block text-[11px] text-slate-400">{group.type === 'credit_card' ? 'Already used / outstanding (₹)' : 'Current opening balance (₹)'}
              <input type="number" min="0" step="0.01" inputMode="decimal" value={value.opening} onChange={e => { setValues(prev => ({ ...prev, [account.id]: { ...value, opening: e.target.value } })); setSaved(prev => ({ ...prev, [account.id]: false })); }} className="mt-1 min-h-11 w-full rounded-xl border border-white/10 bg-[#0b110e] px-3 text-sm text-white" />
            </label>
            {group.type === 'credit_card' ? <>
              <label className="mt-3 block text-[11px] text-slate-400">Total credit limit (₹)
                <input type="number" min="0" step="0.01" inputMode="decimal" value={value.limit} onChange={e => { setValues(prev => ({ ...prev, [account.id]: { ...value, limit: e.target.value } })); setSaved(prev => ({ ...prev, [account.id]: false })); }} className="mt-1 min-h-11 w-full rounded-xl border border-white/10 bg-[#0b110e] px-3 text-sm text-white" />
              </label>
              <p className="mt-2 text-xs text-amber-300">Estimated available credit: {formatINR(available, false)}</p>
            </> : null}
            <button type="button" onClick={() => save(account)} className="mt-3 flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-emerald-400 text-xs font-bold text-[#0b110e]"><Check className="h-4 w-4" />{saved[account.id] ? 'Saved' : 'Save balance'}</button>
          </div>;
        })}
      </section>)}
      <section className="space-y-3 rounded-2xl border border-dashed border-emerald-400/30 bg-[#111b16] p-4">
        <h2 className="flex items-center gap-2 text-sm font-bold text-white"><Plus className="h-4 w-4 text-emerald-300" /> Add another account</h2>
        <select value={newType} onChange={e => setNewType(e.target.value as FinanceAccountType)} className="min-h-11 w-full rounded-xl border border-white/10 bg-[#0b110e] px-3 text-sm"><option value="bank">Bank account</option><option value="wallet">Wallet</option><option value="credit_card">Credit card</option></select>
        <input value={newName} onChange={e => setNewName(e.target.value)} placeholder="Account / card name" className="min-h-11 w-full rounded-xl border border-white/10 bg-[#0b110e] px-3 text-sm" />
        <label className="block text-[11px] text-slate-400">{newType === 'credit_card' ? 'Already used / outstanding (₹)' : 'Current balance (₹)'}<input type="number" min="0" step="0.01" value={newOpening} onChange={e => setNewOpening(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-white/10 bg-[#0b110e] px-3 text-sm text-white" /></label>
        {newType === 'credit_card' ? <label className="block text-[11px] text-slate-400">Total credit limit (₹)<input type="number" min="0" step="0.01" value={newLimit} onChange={e => setNewLimit(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-white/10 bg-[#0b110e] px-3 text-sm text-white" /></label> : null}
        <button type="button" onClick={add} className="min-h-11 w-full rounded-xl border border-emerald-400/30 bg-emerald-400/10 text-xs font-bold text-emerald-300">Add account</button>
      </section>
      {message ? <p role="status" className="rounded-xl bg-white/[0.06] p-3 text-xs text-slate-300">{message}</p> : null}
      <button type="button" onClick={onBack} className="min-h-12 w-full rounded-xl bg-emerald-400 text-sm font-bold text-[#0b110e]">Done</button>
    </main>
  </div>;
};
