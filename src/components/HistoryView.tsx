import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, X, Plus, CalendarDays } from 'lucide-react';
import { CategoryItem, LoanRecord, Transaction } from '../types/finance';
import { formatINR, formatDisplayDate, formatEmiCountdown, formatMonthLabel, getCurrentMonthKey, getMonthKeyFromISO, shiftMonthKey } from '../utils/format';
import { TransactionCard } from './TransactionCard';

interface HistoryViewProps {
  transactions: Transaction[];
  categories: CategoryItem[];
  loans: LoanRecord[];
  masked: boolean;
  onSelectTransaction: (tx: Transaction) => void;
  onAddEntry?: () => void;
  onSelectLoan: (loanId:string)=>void;
}

type HistoryTypeFilter = 'all' | 'income' | 'expense' | 'loans';

export const HistoryView: React.FC<HistoryViewProps> = ({ transactions, categories, loans, masked, onSelectTransaction, onAddEntry, onSelectLoan }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<HistoryTypeFilter>('all');
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthKey);
  const activeMonthRef = useRef<HTMLButtonElement | null>(null);

  const monthTransactions = useMemo(
    () => transactions.filter(tx => getMonthKeyFromISO(tx.date) === selectedMonth),
    [transactions, selectedMonth],
  );
  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return monthTransactions.filter(tx => {
      if (typeFilter === 'income' && tx.type !== 'income') return false;
      if (typeFilter === 'expense' && tx.type !== 'expense') return false;
      if (typeFilter === 'loans' && tx.type !== 'loan_received' && !tx.linkedLoanId) return false;
      if (!q) return true;
      return [
        tx.categoryName, tx.notes, tx.paymentMethod, tx.upiApp, tx.bankAccount,
        tx.walletName, tx.creditCardName, String(tx.amount),
      ].filter(Boolean).join(' ').toLowerCase().includes(q);
    });
  }, [monthTransactions, typeFilter, searchQuery]);

  const totals = useMemo(() => {
    let credit = 0, debit = 0;
    for (const tx of monthTransactions) {
      if (tx.type === 'income' || tx.type === 'loan_received') credit += tx.amount;
      else if (tx.categoryId !== 'exp_credit_card_bill') debit += tx.amount;
    }
    return { credit, debit, net: credit - debit };
  }, [monthTransactions]);

  const monthKeys = useMemo(() => {
    const current = getCurrentMonthKey();
    let start = shiftMonthKey(current, -4);
    let end = shiftMonthKey(current, 1);
    if (selectedMonth < start) start = selectedMonth;
    if (selectedMonth > end) end = selectedMonth;
    const keys: string[] = [];
    let cursor = start;
    for (let guard = 0; cursor <= end && guard < 36; guard += 1) {
      keys.push(cursor);
      cursor = shiftMonthKey(cursor, 1);
    }
    return keys;
  }, [selectedMonth]);

  const activeMonthRefCallback = (node: HTMLButtonElement | null) => { activeMonthRef.current = node; };
  useEffect(() => {
    activeMonthRef.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest', inline: 'center' });
  }, [selectedMonth]);

  const activityMonths = useMemo(() => new Set(transactions.map(tx => getMonthKeyFromISO(tx.date))), [transactions]);
  const grouped = useMemo(() => {
    const byDate = new Map<string, Transaction[]>();
    for (const tx of filtered) byDate.set(tx.date, [...(byDate.get(tx.date) || []), tx]);
    return [...byDate.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([date, items]) => {
      const net = items.reduce((sum, tx) => {
        if (tx.type === 'income' || tx.type === 'loan_received') return sum + tx.amount;
        return tx.categoryId === 'exp_credit_card_bill' ? sum : sum - tx.amount;
      }, 0);
      const dateObject = new Date(`${date}T12:00:00`);
      const heading = dateObject.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', weekday: 'long' }).toUpperCase();
      return { date, items, net, heading };
    });
  }, [filtered]);

  const changeMonth = (delta: number) => setSelectedMonth(month => shiftMonthKey(month, delta));
  const hasTransactions = monthTransactions.length > 0;
  const trackedLoans = typeFilter==='loans' ? loans.filter(loan=>getMonthKeyFromISO(loan.createdAt)===selectedMonth && loan.name.toLowerCase().includes(searchQuery.trim().toLowerCase())) : [];

  return <div className="space-y-3">
    <div className="flex items-center justify-between gap-2 pt-1">
      <div className="min-w-0"><p className="lux-secondary-kicker">YOUR LEDGER</p><h2 className="lux-secondary-heading font-extrabold text-white">History</h2><p className="text-xs text-slate-400">Monthly activity &amp; cashflow</p></div>
      <div className="flex shrink-0 items-center gap-0.5 rounded-full border border-emerald-400/15 bg-[#111b16] p-1 shadow-[inset_0_1px_0_rgba(255,255,255,.04)]">
        <button type="button" aria-label="Previous month" onClick={() => changeMonth(-1)} className="grid h-8 w-8 place-items-center rounded-full text-slate-300 active:bg-white/10"><ChevronLeft className="h-4 w-4" /></button>
        <span className="min-w-[72px] text-center text-[11px] font-bold tabular-nums text-emerald-300">{formatMonthLabel(selectedMonth)}</span>
        <button type="button" aria-label="Next month" onClick={() => changeMonth(1)} className="grid h-8 w-8 place-items-center rounded-full text-slate-300 active:bg-white/10"><ChevronRight className="h-4 w-4" /></button>
      </div>
    </div>

    <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
      {monthKeys.map(month => <button key={month} ref={month === selectedMonth ? activeMonthRefCallback : null} type="button" onClick={() => setSelectedMonth(month)} className={`flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[10px] font-bold transition-colors ${month === selectedMonth ? 'border-emerald-300/50 bg-emerald-400 text-[#07110b]' : 'border-white/10 bg-[#111b16] text-slate-300'}`}>
        {formatMonthLabel(month)}{activityMonths.has(month) ? <span className={`h-1.5 w-1.5 rounded-full ${month === selectedMonth ? 'bg-[#0b110e]' : 'bg-[#4ade80]'}`} /> : null}
      </button>)}
    </div>

    <section className="lux-secondary-panel grid grid-cols-2 sm:grid-cols-4 gap-4">
      <div className="min-w-0"><p className="text-[10px] font-bold tracking-[.1em] text-slate-500">ENTRIES</p><p className="mt-1 truncate text-[13px] font-extrabold tabular-nums text-white">{filtered.length}</p></div>
      <div className="min-w-0"><p className="text-[10px] font-bold tracking-[.1em] text-slate-500">CREDIT</p><p className="mt-1 break-words text-base font-extrabold tabular-nums text-[#4ade80]">{formatINR(totals.credit, masked)}</p></div>
      <div className="min-w-0"><p className="text-[10px] font-bold tracking-[.1em] text-slate-500">DEBIT</p><p className="mt-1 break-words text-base font-extrabold tabular-nums text-[#f87171]">{formatINR(totals.debit, masked)}</p></div>
      <div className="min-w-0"><p className="text-[10px] font-bold tracking-[.1em] text-slate-500">NET</p><p className={`mt-1 break-words text-base font-extrabold tabular-nums ${totals.net >= 0 ? 'text-[#4ade80]' : 'text-[#f87171]'}`}>{masked ? '₹••••••' : formatINR(totals.net, false, true)}</p></div>
    </section>

    <div className="relative">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
      <input type="text" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="Search notes, category, bank, UPI app, amount..." className="min-h-12 w-full rounded-2xl border border-white/[0.08] bg-[#172329] py-3 pl-10 pr-10 text-xs text-white placeholder:text-slate-600 outline-none focus:border-emerald-400/40" />
      {searchQuery ? <button type="button" aria-label="Clear search" onClick={() => setSearchQuery('')} className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center text-slate-400"><X className="h-4 w-4" /></button> : null}
    </div>

    <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
      {([{ id: 'all', label: 'All' }, { id: 'income', label: 'Income' }, { id: 'expense', label: 'Expense' }, { id: 'loans', label: 'Loans' }] as const).map(item => <button key={item.id} type="button" onClick={() => setTypeFilter(item.id)} className={`min-h-10 shrink-0 rounded-full border px-4 text-xs font-bold ${typeFilter === item.id ? 'border-emerald-300/50 bg-emerald-400 text-[#07110b]' : 'border-white/10 bg-[#111b16] text-slate-300'}`}>{item.label}</button>)}
    </div>

    {trackedLoans.length>0 && <section className="space-y-2" aria-label="Loan history"><h3 className="text-sm font-bold text-white">Loan history</h3>
      {trackedLoans.map(loan=>{const next=loan.installments.filter(i=>i.status==='pending').sort((a,b)=>a.dueDate.localeCompare(b.dueDate)||a.index-b.index)[0];return <button type="button" key={loan.id} onClick={()=>onSelectLoan(loan.id)} className="glass-card w-full text-left rounded-2xl p-3 space-y-1">
        <div className="flex justify-between gap-2"><strong className="text-sm text-white">{loan.name}</strong><ChevronRight size={18}/></div>
        <p className="text-xs text-slate-400">{loan.mode==='existing'?'Running loan · Schedule only':'Loan received'} · {loan.installments.length} EMIs</p>
        <p className="text-xs text-slate-400">Loan amount: {loan.loanAmount>0?formatINR(loan.loanAmount,masked):'Not provided'}</p>
        <p className="text-xs font-semibold text-emerald-300">{next?formatDisplayDate(next.dueDate)+' · '+formatEmiCountdown(next.dueDate)+' · '+formatINR(next.amount,masked):'All EMIs completed'}</p>
      </button>;})}
    </section>}
    {filtered.length === 0 && trackedLoans.length === 0 ? <section className="rounded-2xl border border-white/[0.08] bg-[#111b16] px-5 py-9 text-center shadow-[inset_0_1px_0_rgba(255,255,255,.035)]">
      <span className="mx-auto grid h-11 w-11 place-items-center rounded-full border border-emerald-400/20 bg-emerald-400/10 text-emerald-300"><CalendarDays className="h-5 w-5" /></span>
      <p className="mt-3 text-sm font-bold text-white">{hasTransactions ? 'No matching transactions' : `No transactions in ${formatMonthLabel(selectedMonth)}`}</p>
      <p className="mt-1 text-[11px] text-slate-500">{hasTransactions ? 'Try another filter or clear your search.' : 'Your entries for this month will appear here.'}</p>
      <button type="button" onClick={onAddEntry} className="mt-4 inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#4ade80] px-4 text-[11px] font-extrabold text-[#07110b]"><Plus className="h-3.5 w-3.5" /> Add Entry</button>
    </section> : <div className="space-y-4">
      {grouped.map(group => <section key={group.date} className="space-y-2">
        <div className="flex items-center justify-between gap-2 px-1">
          <h3 className="text-[9px] font-extrabold tracking-[.11em] text-slate-400">{group.heading}</h3>
          <span className={`shrink-0 text-[10px] font-bold tabular-nums ${group.net >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>{formatINR(group.net, masked, true)}</span>
        </div>
        <div className="grid grid-cols-1 gap-2">
          {group.items.map(tx => <TransactionCard key={tx.id} transaction={tx} categories={categories} loans={loans} masked={masked} onSelect={onSelectTransaction} hideDate />)}
        </div>
      </section>)}
    </div>}
  </div>;
};
