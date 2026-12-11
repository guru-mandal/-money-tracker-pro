import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, ChevronRight, ChevronDown, Plus, Wallet, Landmark } from 'lucide-react';
import { FinanceAccount, FinanceAccountType, Transaction } from '../types/finance';
import { formatINR, formatDisplayDate } from '../utils/format';

interface Props {
  accounts: FinanceAccount[];
  transactions: Transaction[];
  balances: { banks: Record<string, number>; wallets: Record<string, number>; creditCards: Record<string, number>; cashBalance: number };
  masked?: boolean;
  onUpdate: (id: string, input: Omit<FinanceAccount, 'id' | 'isDefault'>) => { ok: boolean; message: string };
  onAdd: (input: Omit<FinanceAccount, 'id' | 'isDefault'>) => { ok: boolean; message: string };
  onBack: () => void;
}

type Filter = 'all' | FinanceAccountType;
type AccountValue = { current: string; limit: string };

// Bundled brand symbols work offline; unknown institutions use a neutral bank icon.
const bankLogos: Record<string,string> = {
  'airtel payments bank':'airp','bank of india':'bkid','canara bank':'cnrb',
  'hdfc bank':'hdfc','jio payments bank':'jiop','punjab national bank':'punb','state bank of india':'sbin',
};

const monogram = (name: string) => {
  const normalized = name.trim().toLowerCase();
  if (normalized.includes('amazon')) return 'AMZ';
  if (normalized.includes('sbm')) return 'SBM';
  if (normalized.includes('utkarsh')) return 'UTK';
  if (normalized.startsWith('canara')) return 'CB';
  if (normalized.startsWith('bank of india')) return 'BOI';
  if (normalized.startsWith('hdfc')) return 'HDFC';
  if (normalized.startsWith('state bank')) return 'SBI';
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 4).toUpperCase();
  return words.slice(0, 3).map(word => word[0]).join('').toUpperCase().slice(0, 4);
};

export const AccountSetupPage: React.FC<Props> = ({ accounts, transactions, balances, masked = false, onUpdate, onAdd, onBack }) => {
  const [values, setValues] = useState<Record<string, AccountValue>>(() => Object.fromEntries(accounts.map(account => {
    const current = account.type === 'bank' ? balances.banks[account.name] ?? account.openingBalance : account.type === 'wallet' ? balances.wallets[account.name] ?? account.openingBalance : balances.creditCards[account.name] ?? account.openingBalance;
    return [account.id, { current: String(current), limit: String(account.creditLimit ?? 0) }];
  })));
  const [filter, setFilter] = useState<Filter>('all');
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<FinanceAccountType>('bank');
  const [newCurrent, setNewCurrent] = useState('0');
  const [newLimit, setNewLimit] = useState('');
  const [message, setMessage] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [mode, setMode] = useState<'balance' | 'history' | 'edit'>('balance');
  const displayName = (account: FinanceAccount) => account.type === 'bank' ? account.name.replace(/\s*[-–—]\s*\d{4}\s*$/, '') : account.name;


  const currentFor = (account: FinanceAccount) => account.type === 'bank'
    ? balances.banks[account.name] ?? account.openingBalance
    : account.type === 'wallet' ? balances.wallets[account.name] ?? account.openingBalance
      : balances.creditCards[account.name] ?? account.openingBalance;

  const valueFor = (account: FinanceAccount): AccountValue => values[account.id] ?? { current: String(currentFor(account)), limit: String(account.creditLimit ?? 0) };

  const totals = useMemo(() => ({
    liquidity: balances.cashBalance + Object.values(balances.banks).reduce((sum, n) => sum + n, 0) + Object.values(balances.wallets).reduce((sum, n) => sum + n, 0),
    used: Object.values(balances.creditCards).reduce((sum, n) => sum + n, 0),
  }), [balances]);

  const counts = {
    all: accounts.length,
    bank: accounts.filter(a => a.type === 'bank').length,
    wallet: accounts.filter(a => a.type === 'wallet').length,
    credit_card: accounts.filter(a => a.type === 'credit_card').length,
  };
  const visible = accounts.filter(account => filter === 'all' || account.type === filter);

  const save = (account: FinanceAccount) => {
    const value = valueFor(account);
    const current = Number(value?.current);
    const limit = Number(value?.limit);
    if (!Number.isFinite(current) || current < 0 || (account.type === 'credit_card' && (!Number.isFinite(limit) || limit < 0))) {
      setMessage('Please enter valid amounts.'); return false;
    }
    // Keep transaction history intact: adjust only the opening amount by the requested current-balance delta.
    const openingBalance = account.openingBalance + (current - currentFor(account));
    const result = onUpdate(account.id, {
      name: account.name, type: account.type, openingBalance,
      ...(account.type === 'credit_card' ? { creditLimit: limit } : {}),
      isPrimary: account.isPrimary,
    });
    if (!result.ok) { setMessage(result.message); return false; }
    setMessage(result.message);
    return true;
  };

  const saveAll = () => {
    const pending = accounts.filter(account => {
      const value = valueFor(account);
      return Number(value.current) !== currentFor(account) ||
        (account.type === 'credit_card' && Number(value.limit) !== Number(account.creditLimit ?? 0));
    });
    if (pending.length === 0) { setMessage('No unsaved account changes.'); return; }
    for (const account of pending) {
      const value = valueFor(account);
      const current = Number(value?.current);
      const limit = Number(value?.limit);
      if (!Number.isFinite(current) || current < 0 || (account.type === 'credit_card' && (!Number.isFinite(limit) || limit < 0))) {
        setMessage('Save All stopped: check the highlighted balance and card limit values.'); return;
      }
    }
    let failed = '';
    for (const account of pending) {
      const value = valueFor(account);
      const current = Number(value.current);
      const openingBalance = account.openingBalance + (current - currentFor(account));
      const result = onUpdate(account.id, {
        name: account.name, type: account.type, openingBalance,
        ...(account.type === 'credit_card' ? { creditLimit: Number(value.limit) } : {}),
        isPrimary: account.isPrimary,
      });
      if (!result.ok) { failed = result.message; break; }
    }
    setMessage(failed || 'All account balances saved successfully.');
  };

  const add = () => {
    const current = Number(newCurrent), limit = Number(newLimit);
    if (!newName.trim() || !Number.isFinite(current) || current < 0 || (newType === 'credit_card' && (!Number.isFinite(limit) || limit <= 0))) {
      setMessage('Enter a name and valid balance / sanctioned limit.'); return;
    }
    const result = onAdd({ name: newName.trim(), type: newType, openingBalance: current, ...(newType === 'credit_card' ? { creditLimit: limit } : {}) });
    setMessage(result.message);
    if (result.ok) { setNewName(''); setNewCurrent('0'); setNewLimit(''); }
  };

  const filters: { id: Filter; label: string }[] = [
    { id: 'all', label: `All (${counts.all})` },
    { id: 'bank', label: `Banks (${counts.bank})` },
    { id: 'wallet', label: `Wallets (${counts.wallet})` },
    { id: 'credit_card', label: `Credit Cards (${counts.credit_card})` },
  ];

  return <div className="premium-overlay fixed inset-0 z-[70] overflow-y-auto bg-[#0d151a] text-slate-100 safe-bottom">
    <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-white/[0.07] bg-[#0d151a]/95 px-4 pb-3 pt-[calc(env(safe-area-inset-top,0px)+10px)] backdrop-blur-xl">
      <button type="button" onClick={onBack} aria-label="Back" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/10 bg-[#19262b]"><ArrowLeft className="h-5 w-5" /></button>
      <div className="min-w-0 flex-1"><h1 className="text-[15px] font-bold text-white">Accounts</h1><p className="text-[10px] text-slate-400">Manage bank accounts, wallets and cards</p></div>
      <button type="button" onClick={saveAll} className="min-h-9 shrink-0 rounded-full bg-[#4ade80] px-4 text-xs font-extrabold text-[#07110b] shadow-[0_0_20px_rgba(74,222,128,.16)]">Save All</button>
    </header>

    <main className="mx-auto max-w-xl space-y-3 px-3 pb-10 pt-3">
      <section className="overflow-hidden rounded-2xl border border-emerald-400/20 bg-[radial-gradient(ellipse_at_top_right,rgba(74,222,128,.12),transparent_58%),#111b16] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,.045)]">
        <div className="grid grid-cols-2 gap-3">
          <div><p className="text-[9px] font-bold tracking-[.13em] text-slate-400">TOTAL LIQUIDITY</p><p className="mt-1 text-[17px] font-extrabold tabular-nums text-[#4ade80]">{formatINR(totals.liquidity, masked)}</p></div>
          <div className="text-right"><p className="text-[9px] font-bold tracking-[.13em] text-slate-400">CARD CREDIT USED</p><p className="mt-1 text-[17px] font-extrabold tabular-nums text-white">{formatINR(totals.used, masked)}</p></div>
        </div>
        <div className="mt-3 flex items-center justify-between border-t border-white/[0.07] pt-3">
          <span className="flex items-center gap-2 text-xs font-semibold text-slate-300"><Wallet className="h-4 w-4 text-emerald-300" /> Cash in hand</span>
          <span className="rounded-lg border border-white/10 bg-[#0d151a]/80 px-3 py-2 text-right text-xs font-bold tabular-nums text-white">{formatINR(balances.cashBalance, masked)}</span>
        </div>
        <p className="mt-1 text-[9px] text-slate-500">Cash is calculated from your existing cash transactions.</p>
      </section>

      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {filters.map(item => <button key={item.id} type="button" onClick={() => { setFilter(item.id); setExpanded(null); setMode('balance'); }} className={`min-h-9 shrink-0 rounded-full border px-3.5 text-[11px] font-bold transition-colors ${filter === item.id ? 'border-emerald-300/50 bg-emerald-400 text-[#07110b]' : 'border-white/10 bg-[#19262b] text-slate-300'}`}>{item.label}</button>)}
      </div>

      <section className="space-y-2">
        {visible.map(account => {
          const value = valueFor(account);
          const current = currentFor(account);
          const isCard = account.type === 'credit_card';
          const used = Number(value.current || 0);
          const limit = Number(value.limit || 0);
          const available = Math.max(0, limit - used);
          const utilization = limit > 0 ? Math.min(100, Math.max(0, used / limit * 100)) : 0;
          const tint = utilization > 80 ? '#f87171' : utilization >= 50 ? '#fbbf24' : '#4ade80';
          const dirty = Number(value.current) !== current || (isCard && Number(value.limit) !== Number(account.creditLimit ?? 0));
          return <article key={account.id} className={`rounded-2xl border bg-[#19262b] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,.035)] ${current > 0 ? 'border-emerald-400/30 shadow-[0_0_18px_rgba(74,222,128,.045)]' : 'border-white/[0.08]'}`}>
            {isCard ? <>
              <div className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-emerald-400/20 bg-emerald-400/10 text-[10px] font-extrabold text-emerald-300">{monogram(account.name)}</span>
                <div className="min-w-0 flex-1"><p className="truncate text-xs font-bold text-white">{account.name}</p><p className="text-[10px] text-slate-500">Credit card · Used {formatINR(current, masked)}</p></div>
                <span className="shrink-0 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2 py-1 text-[9px] font-bold text-emerald-300">Available {formatINR(available, masked)}</span>
              </div>
              <div className="mt-3 grid grid-cols-[1fr_1fr_36px] items-end gap-2">
                <label className="min-w-0 text-[9px] font-semibold text-slate-500">Already Used (₹)<input type="number" min="0" step="0.01" inputMode="decimal" value={value.current} onChange={e => setValues(prev => ({ ...prev, [account.id]: { ...value, current: e.target.value } }))} className="mt-1 h-9 w-full min-w-0 rounded-lg border border-white/10 bg-[#0d151a] px-2 text-right text-xs font-bold tabular-nums text-white outline-none focus:border-emerald-400/50" /></label>
                <label className="min-w-0 text-[9px] font-semibold text-slate-500">Sanctioned Limit (₹)<input type="number" min="0" step="0.01" inputMode="decimal" value={value.limit} onChange={e => setValues(prev => ({ ...prev, [account.id]: { ...value, limit: e.target.value } }))} className="mt-1 h-9 w-full min-w-0 rounded-lg border border-white/10 bg-[#0d151a] px-2 text-right text-xs font-bold tabular-nums text-white outline-none focus:border-emerald-400/50" /></label>
                <button type="button" onClick={() => save(account)} aria-label={`Save ${account.name}`} className={`grid h-9 w-9 place-items-center rounded-lg border ${dirty ? 'border-emerald-300 bg-[#4ade80] text-[#07110b]' : 'border-white/10 bg-white/[0.04] text-slate-500'}`}><Check className="h-4 w-4" /></button>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.07]"><div className="h-full rounded-full transition-all" style={{ width: `${utilization}%`, backgroundColor: tint }} /></div>
            </> : <>
              <button type="button" aria-expanded={expanded === account.id} aria-label={`View ${displayName(account)} balance`} onClick={()=>{setExpanded(expanded===account.id?null:account.id);setMode('balance');setMessage('');}} className="flex min-h-12 w-full items-center gap-3 text-left">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-emerald-400/20 bg-emerald-400/10 text-[11px] font-extrabold text-emerald-300">
                  {account.type==='bank' ? (bankLogos[displayName(account).trim().toLowerCase()] ? <img className="h-7 w-7 object-contain" src={`/bank-logos/${bankLogos[displayName(account).trim().toLowerCase()]}.svg`} alt="" aria-hidden="true"/> : <Landmark size={22} aria-hidden="true"/>) : monogram(account.name)}
                </span>
                <div className="min-w-0 flex-1"><p className="text-sm font-bold text-white">{displayName(account)}</p><p className="text-[10px] text-slate-400">{account.type==='bank'?'Bank account':'Wallet'}</p></div>
                {expanded===account.id?<ChevronDown size={19}/>:<ChevronRight size={19}/>}
              </button>
              {expanded===account.id && <div className="mt-3 space-y-3 border-t border-white/10 pt-3">
                <div className="rounded-xl bg-[#0d151a] p-3"><p className="text-xs text-slate-400">Current balance</p><p className="mt-1 text-xl font-bold tabular-nums text-emerald-300">{formatINR(current,masked)}</p></div>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={()=>setMode(mode==='history'?'balance':'history')} className="min-h-10 rounded-xl border border-white/10 bg-white/5 text-xs font-bold">View transactions</button>
                  <button type="button" onClick={()=>{setMode('edit');setValues(prev=>({...prev,[account.id]:{...value,current:String(current)}}));}} className="min-h-10 rounded-xl bg-emerald-400/10 text-xs font-bold text-emerald-300">Update balance</button>
                </div>
                {mode==='edit' && <div className="flex items-end gap-2">
                  <label className="min-w-0 flex-1 text-xs text-slate-400">New current balance<input aria-label={`${account.name} current balance`} type="number" min="0" step="0.01" inputMode="decimal" value={value.current} onChange={e=>setValues(prev=>({...prev,[account.id]:{...value,current:e.target.value}}))} className="mt-1 h-10 w-full rounded-lg border border-white/10 bg-[#0d151a] px-3 text-white"/></label>
                  <button type="button" onClick={()=>{if(save(account))setMode('balance');}} aria-label={`Save ${account.name}`} className="h-10 rounded-lg bg-emerald-400 px-4 text-xs font-extrabold text-[#07110b]">Save</button>
                </div>}
                {mode==='history' && <div className="space-y-2"><h3 className="text-xs font-bold text-slate-400">Account transactions</h3>{(()=>{
                  const rows=transactions.filter(tx=>account.type==='bank'
                    ? tx.bankAccount===account.name && tx.paymentMethod!=='Cash' && tx.paymentMethod!=='Wallet' && tx.paymentMethod!=='Credit Card'
                    : tx.paymentMethod==='Wallet' && tx.walletName===account.name);
                  return rows.length?rows.map(tx=><div key={tx.id} className="flex items-center justify-between gap-2 rounded-xl bg-[#0d151a] p-3"><div className="min-w-0"><p className="text-xs font-bold break-words">{tx.categoryName}</p><p className="text-[10px] text-slate-400">{formatDisplayDate(tx.date)}{tx.notes?' · '+tx.notes:''}</p></div><span className={`shrink-0 text-xs font-bold ${tx.type==='expense'?'text-rose-400':'text-emerald-300'}`}>{formatINR(tx.type==='expense'?-tx.amount:tx.amount,masked,true)}</span></div>):<p className="py-3 text-center text-xs text-slate-400">No transactions for this account yet.</p>;
                })()}</div>}
                {message && <p role="status" className="text-xs text-emerald-200">{message}</p>}
              </div>}
            </>}
          </article>;
        })}
      </section>

      <section className="space-y-2 rounded-2xl border border-dashed border-emerald-400/25 bg-[#19262b] p-3.5">
        <h2 className="flex items-center gap-2 text-xs font-bold text-white"><Plus className="h-4 w-4 text-emerald-300" /> Add account</h2>
        <div className="grid grid-cols-[1fr_1fr] gap-2">
          <input value={newName} onChange={e => setNewName(e.target.value)} placeholder="Account name" className="h-10 min-w-0 rounded-lg border border-white/10 bg-[#0d151a] px-3 text-xs text-white" />
          <select value={newType} onChange={e => setNewType(e.target.value as FinanceAccountType)} className="h-10 min-w-0 rounded-lg border border-white/10 bg-[#0d151a] px-2 text-xs text-white"><option value="bank">Bank</option><option value="wallet">Wallet</option><option value="credit_card">Credit Card</option></select>
          <input type="number" min="0" step="0.01" inputMode="decimal" value={newCurrent} onChange={e => setNewCurrent(e.target.value)} placeholder="Current balance / used ₹" className="h-10 min-w-0 rounded-lg border border-white/10 bg-[#0d151a] px-3 text-xs tabular-nums text-white" />
          {newType === 'credit_card' ? <input type="number" min="0" step="0.01" inputMode="decimal" value={newLimit} onChange={e => setNewLimit(e.target.value)} placeholder="Sanctioned limit ₹" className="h-10 min-w-0 rounded-lg border border-white/10 bg-[#0d151a] px-3 text-xs tabular-nums text-white" /> : <span />}
        </div>
        <button type="button" onClick={add} className="min-h-10 w-full rounded-xl border border-emerald-400/25 bg-emerald-400/10 text-xs font-bold text-emerald-300">Add account</button>
      </section>
      {message && !expanded ? <p role="status" className="rounded-xl border border-emerald-400/15 bg-emerald-400/[0.08] px-3 py-2.5 text-xs text-emerald-200">{message}</p> : null}
    </main>
  </div>;
};
