import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, CreditCard, Wallet, Plus, TrendingUp, ChevronRight, Landmark, Banknote, Layers3, CalendarClock, ShieldCheck } from 'lucide-react';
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
  onOpenIncome: () => void;
  onOpenExpense: () => void;
  onOpenLoan: () => void;
  onOpenAccounts: () => void;
  onViewAllHistory: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  totalBalance, currentMonthNet, transactions, categories, loans, accounts,
  accountBalances, masked, onSelectTransaction, onOpenQuickAdd, onViewAllHistory, onOpenIncome, onOpenExpense, onOpenLoan, onOpenAccounts,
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
    <div className="lux-dashboard">
      <section className="lux-intro">
        <div><span className="lux-kicker"><span className="lux-status-dot"/> FINANCIAL OVERVIEW</span><h2>Your money.</h2><p>One place. Complete clarity.</p></div>
        <button className="lux-month" type="button" onClick={onViewAllHistory}><CalendarClock size={14}/>{formatMonthLabel(getCurrentMonthKey())}<ChevronRight size={13}/></button>
      </section>
      <section className="lux-wallet-card" aria-label="Total liquid balance">
        <div className="lux-wallet-art" aria-hidden="true"><svg viewBox="0 0 300 230" fill="none"><circle cx="220" cy="108" r="91" stroke="currentColor"/><circle cx="220" cy="108" r="69" stroke="currentColor"/><circle cx="220" cy="108" r="48" stroke="currentColor"/><path d="M93 230 300 22M120 230 300 49M147 230 300 76M174 230 300 103" stroke="currentColor"/></svg></div>
        <div className="lux-wallet-top"><span><Wallet size={16}/> TOTAL BALANCE</span><Layers3 size={25}/></div>
        <p className="lux-balance tabular-nums"><AnimatedBalance amount={totalBalance} masked={masked}/></p>
        <p className="lux-wallet-note">Cash · Banks · Wallets</p>
        <div className="lux-wallet-bottom">
          <div><span>NET CASHFLOW THIS MONTH</span><strong>{formatINR(currentMonthNet, masked, true)}</strong></div>
          <button type="button" onClick={onOpenAccounts} className="lux-card-action" aria-label="Manage accounts"><ChevronRight size={22}/></button>
        </div>
      </section>
      <section className="lux-quick-actions" aria-label="Quick actions">
        {([{label:'Income',Icon:ArrowDownLeft,action:onOpenIncome,tone:'income'},{label:'Expense',Icon:ArrowUpRight,action:onOpenExpense,tone:'expense'},{label:'Loan',Icon:Landmark,action:onOpenLoan,tone:'loan'},{label:'Accounts',Icon:Wallet,action:onOpenAccounts,tone:'accounts'}]).map(({label,Icon,action,tone})=><button key={label} type="button" onClick={action} className="lux-quick"><span className={`lux-quick-icon ${tone}`}><Icon size={23}/></span><span>{label}</span></button>)}
      </section>
      <section className="lux-panel">
        <div className="lux-section-heading"><div><p className="lux-kicker">ACTIVITY ANALYTICS</p><h3>Cash flow</h3></div><button type="button" onClick={onViewAllHistory} className="lux-icon-button" aria-label="View transaction history"><TrendingUp size={20}/></button></div>
        <div className="lux-flow-stats">
          <div><span><i className="lux-legend-dot income"/> Money in</span><strong>{formatINR(month.credit, masked)}</strong></div>
          <div><span><i className="lux-legend-dot expense"/> Money out</span><strong>{formatINR(month.debit, masked)}</strong></div>
        </div>
        {masked ? <p className="lux-hidden-chart">Cashflow chart hidden by privacy mode.</p> : <div className="lux-chart" aria-label="Monthly money in and money out">
          {months.map(item => <button key={item.key} type="button" aria-pressed={item.key === month.key} aria-label={`${formatMonthLabel(item.key)}: money in ${formatINR(item.credit)}, money out ${formatINR(item.debit)}`} onClick={() => setSelectedMonth(item.key)} className={`lux-chart-month ${item.key === month.key ? 'selected' : ''}`}><div className="lux-chart-track"><span className="lux-chart-bar income" style={{height: `${item.credit / maxFlow * 100}%`}}/><span className="lux-chart-bar expense" style={{height: `${item.debit / maxFlow * 100}%`}}/></div><span>{formatMonthLabel(item.key).split(' ')[0]}</span></button>)}
        </div>}
        <p className="lux-chart-caption">{formatMonthLabel(month.key)} · Includes loan receipts; excludes credit card repayments.</p>
      </section>

      <section className="lux-panel">
        <div className="lux-section-heading"><div><p className="lux-kicker">LIQUID ASSETS</p><h3>Where your money is</h3></div><button type="button" className="lux-text-action" onClick={onOpenAccounts}>Manage <ChevronRight size={15}/></button></div>
        <div className="lux-assets">
          {([{label:'Cash',Icon:Banknote,value:accountBalances.cashBalance},{label:'Banks',Icon:Landmark,value:Object.values(accountBalances.banks).reduce((a,b)=>a+b,0)},{label:'Wallets',Icon:Wallet,value:Object.values(accountBalances.wallets).reduce((a,b)=>a+b,0)}]).map(({label,Icon,value})=><div className="lux-asset-row" key={label}><span className="lux-asset-icon"><Icon size={19}/></span><span>{label}</span><strong>{formatINR(value,masked)}</strong></div>)}
        </div>
      </section>

      <section className="lux-panel">
        <div className="lux-credit-summary">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2"><CreditCard className="h-4 w-4 text-emerald-200" /><h2 className="text-base font-bold text-white">Credit Card Usage</h2></div>
            <span className="rounded-full border border-white/10 bg-black/20 px-2 py-1 text-[9px] font-bold text-emerald-100">{creditCards.length} cards</span>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <div className="min-w-0"><p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Total Limit</p><p className="mt-1 break-words text-sm font-extrabold tabular-nums text-white">{formatINR(creditSummary.limit, masked)}</p></div>
            <div className="min-w-0"><p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Used Credit</p><p className="mt-1 break-words text-sm font-extrabold tabular-nums text-amber-200">{formatINR(creditSummary.used, masked)}</p></div>
            <div className="min-w-0"><p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Available</p><p className="mt-1 break-words text-sm font-extrabold tabular-nums text-emerald-300">{formatINR(availableCredit, masked)}</p></div>
          </div>
          <div className="mt-3 flex items-center justify-between text-[10px] font-semibold text-slate-300"><span>Overall utilization</span><span className="tabular-nums">{masked ? '••%' : Math.round(overallUtilization) + '%'}</span></div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-black/30"><div className={`h-full rounded-full bg-gradient-to-r from-emerald-400 via-emerald-300 to-teal-400 ${masked ? "" : "transition-[width] duration-300"}`} style={{ width: (masked ? 0 : Math.min(100, overallUtilization)) + '%' }} /></div>
        </div>
        {creditCards.length === 0 ? (
          <div className="mt-2 rounded-2xl border border-dashed border-emerald-300/15 bg-black/10 px-3 py-4 text-center"><p className="text-xs text-slate-400">No credit cards configured</p><p className="mt-1 text-[10px] text-slate-500">Add a card from Account Setup to track its limit and usage.</p></div>
        ) : (
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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

      <section className="lux-panel">
        <div className="lux-section-heading">
          <div><h2 className="text-xl font-bold tracking-tight text-white">Recent Transactions</h2><p className="mt-0.5 text-[10px] text-slate-500">Your latest activity</p></div>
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
