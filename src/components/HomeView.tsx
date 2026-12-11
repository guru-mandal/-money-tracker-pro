import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, CreditCard, Wallet, Plus, TrendingUp, ChevronRight } from 'lucide-react';
import { CategoryItem, FinanceAccount, LoanRecord, Transaction } from '../types/finance';
import { formatINR, formatMonthLabel, getCurrentMonthKey, shiftMonthKey } from '../utils/format';
import { calculateMonthlyTotals } from '../utils/financeMath';
import { TransactionCard } from './TransactionCard';

// Animate only visible values; a privacy toggle immediately removes the numeric text.
function AnimatedBalance({ amount, masked }: { amount: number; masked: boolean }) {
  const [display, setDisplay] = useState(0);
  const lastDisplay = useRef(0);
  useEffect(() => {
    if (masked || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      lastDisplay.current = amount;
      setDisplay(amount);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const from = lastDisplay.current;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / 650);
      lastDisplay.current = from + (amount - from) * (1 - Math.pow(1 - progress, 3));
      setDisplay(lastDisplay.current);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [amount, masked]);
  return <span aria-label={formatINR(amount, masked)}>{formatINR(display, masked)}</span>;
}

interface HomeViewProps {
  totalBalance: number;
  currentMonthNet: number;
  transactions: Transaction[];
  categories: CategoryItem[];
  loans: LoanRecord[];
  accounts: FinanceAccount[];
  accountBalances: {
    cashBalance: number;
    banks: Record<string, number>;
    wallets: Record<string, number>;
    creditCards: Record<string, number>;
  };
  masked: boolean;
  onSelectTransaction: (tx: Transaction) => void;
  onOpenQuickAdd: () => void;
  onViewAllHistory: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  totalBalance, currentMonthNet, transactions, categories, loans, accounts,
  accountBalances, masked, onSelectTransaction, onOpenQuickAdd, onViewAllHistory,
}) => {
  const creditCards = useMemo(() => accounts.filter((account) => account.type === 'credit_card'), [accounts]);
  const recentTransactions = useMemo(() => transactions.slice(0, 6), [transactions]);
  const creditSummary = useMemo(() => creditCards.reduce((summary, card) => {
    const used = accountBalances.creditCards[card.name] ?? card.openingBalance ?? 0;
    const limit = card.creditLimit ?? 0;
    return { limit: summary.limit + limit, used: summary.used + used };
  }, { limit: 0, used: 0 }), [creditCards, accountBalances.creditCards]);
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthKey);
  const months = useMemo(() => Array.from({ length: 4 }, (_, i) => {
    const key = shiftMonthKey(getCurrentMonthKey(), i - 3);
    return { key, ...calculateMonthlyTotals(transactions, key) };
  }), [transactions]);
  const month = months.find(item => item.key === selectedMonth) ?? months[months.length - 1];
  const maxFlow = Math.max(1, ...months.flatMap(item => [item.credit, item.debit]));
  const availableCredit = creditSummary.limit - creditSummary.used;
  const overallUtilization = creditSummary.limit > 0 ? Math.max(0, (creditSummary.used / creditSummary.limit) * 100) : 0;

  return (
    <div className="space-y-5 pb-2">
      <section className="premium-overview">
        <div className="flex items-center justify-between gap-3 mb-3 px-0.5">
          <div><p className="premium-eyebrow">PERSONAL FINANCE</p><h2 className="text-2xl font-extrabold tracking-tight text-white">Overview</h2></div>
          <span className="premium-date">{formatMonthLabel(getCurrentMonthKey())}</span>
        </div>
        <div className="hero-card premium-hero rounded-[28px] p-5 relative overflow-hidden">
          <div className="hero-orbit" aria-hidden="true" />
          <div className="relative">
            <div className="flex items-center justify-between">
              <p className="premium-eyebrow text-emerald-200">TOTAL BALANCE</p>
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-emerald-400/10 border border-emerald-300/20 text-emerald-200"><Wallet size={19}/></span>
            </div>
            <p className="mt-2 break-words text-[clamp(1.8rem,7.6vw,2.9rem)] leading-tight font-extrabold tracking-[-.055em] text-white tabular-nums"><AnimatedBalance amount={totalBalance} masked={masked}/></p>
            <p className="mt-1 text-xs text-emerald-100/65">Cash · Banks · Wallets</p>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-emerald-200/15 pt-4">
              <div><p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-100/60">This month · Net cashflow</p><p className={`mt-1 text-lg font-bold tabular-nums ${masked || currentMonthNet >= 0 ? 'text-emerald-200' : 'text-rose-300'}`}>{formatINR(currentMonthNet, masked, true)}</p></div>
              <button className="premium-action" type="button" onClick={onOpenQuickAdd}><Plus size={17}/> Add entry</button>
            </div>
          </div>
        </div>
      </section>

      <section className="glass-card rounded-[26px] p-4">
        <div className="flex items-start justify-between gap-3"><div><p className="premium-eyebrow">YOUR CASHFLOW</p><h2 className="mt-1 text-lg font-bold">Monthly activity</h2></div><TrendingUp className="h-5 w-5 text-emerald-300"/></div>
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <div className="premium-stat"><ArrowDownLeft className="h-4 w-4 text-emerald-300"/><p className="text-xs text-slate-400">Money in</p><p className="break-words font-bold tabular-nums text-emerald-200">{formatINR(month.credit, masked)}</p></div>
          <div className="premium-stat"><ArrowUpRight className="h-4 w-4 text-rose-300"/><p className="text-xs text-slate-400">Money out</p><p className="break-words font-bold tabular-nums text-rose-200">{formatINR(month.debit, masked)}</p></div>
        </div>
        {masked ? <p className="mt-4 py-5 text-center text-xs text-slate-400">Cashflow chart hidden by privacy mode.</p> : <div className="mt-5 grid grid-cols-4 gap-2" aria-label="Monthly money in and money out">
          {months.map(item => <button key={item.key} type="button" aria-pressed={item.key === month.key} aria-label={`${formatMonthLabel(item.key)}: money in ${formatINR(item.credit)}, money out ${formatINR(item.debit)}`} onClick={() => setSelectedMonth(item.key)} className={`premium-chart-column ${item.key === month.key ? 'selected' : ''}`}>
            <div className="flex h-24 items-end justify-center gap-1.5"><span className="premium-bar bg-emerald-400" style={{height: `${item.credit / maxFlow * 100}%`}}/><span className="premium-bar bg-rose-400/80" style={{height: `${item.debit / maxFlow * 100}%`}}/></div>
            <p className="mt-2 text-[11px] font-semibold">{formatMonthLabel(item.key).split(' ')[0]}</p>
          </button>)}
        </div>}
        <p className="mt-3 text-[10px] leading-relaxed text-slate-400">{formatMonthLabel(month.key)} · Includes loan receipts; excludes credit card repayments to avoid double counting.</p>
      </section>

      <section className="glass-card overflow-hidden rounded-[26px] p-4">
        <div className="rounded-2xl border border-emerald-300/15 bg-gradient-to-br from-[#16382d] via-[#12251f] to-[#101b25] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,.06)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2"><CreditCard className="h-4 w-4 text-emerald-200" /><h2 className="text-[11px] font-extrabold tracking-[.12em] text-emerald-100 uppercase">Credit Card Usage</h2></div>
            <span className="rounded-full border border-white/10 bg-black/20 px-2 py-1 text-[9px] font-bold text-emerald-100">{creditCards.length} cards</span>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <div className="min-w-0"><p className="text-[9px] font-semibold uppercase tracking-wide text-slate-400">Total Limit</p><p className="mt-1 truncate text-[13px] font-extrabold tabular-nums text-white">{formatINR(creditSummary.limit, masked)}</p></div>
            <div className="min-w-0"><p className="text-[9px] font-semibold uppercase tracking-wide text-slate-400">Used Credit</p><p className="mt-1 truncate text-[13px] font-extrabold tabular-nums text-amber-200">{formatINR(creditSummary.used, masked)}</p></div>
            <div className="min-w-0"><p className="text-[9px] font-semibold uppercase tracking-wide text-slate-400">Available</p><p className="mt-1 truncate text-[13px] font-extrabold tabular-nums text-emerald-300">{formatINR(availableCredit, masked)}</p></div>
          </div>
          <div className="mt-3 flex items-center justify-between text-[10px] font-semibold text-slate-300"><span>Overall utilization</span><span className="tabular-nums">{masked ? '••%' : Math.round(overallUtilization) + '%'}</span></div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-black/30"><div className={`h-full rounded-full bg-gradient-to-r from-emerald-400 via-emerald-300 to-teal-400 ${masked ? "" : "transition-[width] duration-300"}`} style={{ width: (masked ? 0 : Math.min(100, overallUtilization)) + '%' }} /></div>
        </div>
        {creditCards.length === 0 ? (
          <div className="mt-2 rounded-2xl border border-dashed border-emerald-300/15 bg-black/10 px-3 py-4 text-center"><p className="text-xs text-slate-400">No credit cards configured</p><p className="mt-1 text-[10px] text-slate-500">Add a card from Account Setup to track its limit and usage.</p></div>
        ) : (
          <div className="mt-2 grid grid-cols-2 gap-2.5">
            {creditCards.map((card) => {
              const used = accountBalances.creditCards[card.name] ?? card.openingBalance ?? 0;
              const limit = card.creditLimit ?? 0;
              const available = limit - used;
              const utilization = limit > 0 ? Math.max(0, (used / limit) * 100) : (used > 0 ? 100 : 0);
              const barColor = utilization < 50 ? '#4ade80' : utilization <= 80 ? '#fbbf24' : '#f87171';
              return (
                <div key={card.id} className="min-w-0 rounded-2xl border border-white/[.07] bg-[#111b16]/90 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,.035)]">
                  <p className="truncate text-[11px] font-bold text-slate-100" title={card.name}>{card.name}</p>
                  <div className="mt-2 flex items-baseline justify-between gap-2"><span className="text-[9px] font-semibold uppercase tracking-wide text-slate-500">Available</span><span className="truncate text-[12px] font-extrabold tabular-nums text-[#4ade80]">{masked ? '₹••••••' : formatINR(available, false)}</span></div>
                  <div className="mt-0.5 flex items-baseline justify-between gap-2"><span className="text-[9px] font-semibold uppercase tracking-wide text-slate-500">Used</span><span className="truncate text-[11px] font-bold tabular-nums text-amber-200">{formatINR(used, masked)}</span></div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[.07]"><div className={`h-full rounded-full ${masked ? "" : "transition-[width] duration-300"}`} style={{ width: (masked ? 0 : Math.min(100, utilization)) + '%', backgroundColor: masked ? "transparent" : barColor }} /></div>
                  <div className="mt-1 flex justify-between text-[9px] font-medium tabular-nums text-slate-500"><span>{masked ? '••% used' : Math.round(utilization) + '% used'}</span><span>{masked ? 'Limit hidden' : formatINR(limit, false)}</span></div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3 px-0.5">
          <div><h2 className="text-[16px] font-extrabold tracking-tight text-white">Recent Transactions</h2><p className="mt-0.5 text-[10px] text-slate-500">Your latest activity</p></div>
          <button type="button" onClick={onViewAllHistory} className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full px-2.5 text-[11px] font-bold text-[#4ade80] hover:bg-emerald-400/10">View All <ChevronRight size={15}/></button>
        </div>
        {recentTransactions.length === 0 ? (
          <div className="glass-card rounded-3xl p-7 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-400/20 bg-emerald-400/10 text-emerald-300"><Wallet className="h-6 w-6" /></div>
            <p className="text-sm font-bold text-slate-100">No transactions yet</p><p className="mt-1 text-xs text-slate-500">Your recent income and expenses will appear here.</p>
            <button type="button" onClick={onOpenQuickAdd} className="mt-4 min-h-10 rounded-xl bg-[#4ade80] px-5 text-xs font-extrabold text-[#07110b]">Add Entry</button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5">
            {recentTransactions.map((tx) => <TransactionCard key={tx.id} transaction={tx} categories={categories} loans={loans} masked={masked} onSelect={onSelectTransaction} compact />)}
          </div>
        )}
      </section>
    </div>
  );
};
