import React, { useMemo } from 'react';
import { CreditCard, Wallet } from 'lucide-react';
import { CategoryItem, FinanceAccount, LoanRecord, Transaction } from '../types/finance';
import { formatINR } from '../utils/format';
import { TransactionCard } from './TransactionCard';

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
  const availableCredit = creditSummary.limit - creditSummary.used;
  const overallUtilization = creditSummary.limit > 0 ? Math.max(0, (creditSummary.used / creditSummary.limit) * 100) : 0;

  return (
    <div className="space-y-5 pb-2">
      <section className="hero-card overflow-hidden rounded-[28px] p-4 sm:p-5">
        <div className="grid grid-cols-2 items-start gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-extrabold tracking-[.16em] text-emerald-200/75 uppercase">Total Balance</p>
            <p className="mt-1.5 truncate text-[27px] sm:text-[32px] leading-none font-extrabold tracking-tight text-[#4ade80] tabular-nums">{formatINR(totalBalance, masked)}</p>
            <p className="mt-1.5 text-[10px] font-medium text-slate-500">Cash · Banks · Wallets</p>
          </div>
          <div className="min-w-0 text-right">
            <p className="text-[10px] font-extrabold tracking-[.16em] text-slate-400 uppercase">This Month</p>
            <p className={"mt-1.5 truncate text-[21px] sm:text-[25px] leading-none font-bold tabular-nums " + (currentMonthNet >= 0 ? 'text-slate-100' : 'text-[#f87171]')}>{formatINR(currentMonthNet, masked, true)}</p>
            <p className="mt-1.5 text-[10px] font-medium text-slate-500">Net cashflow</p>
          </div>
        </div>

        <div className="my-4 h-px bg-gradient-to-r from-transparent via-emerald-300/20 to-transparent" />
        <div className="rounded-2xl border border-violet-300/15 bg-gradient-to-br from-[#21164a] via-[#151b3a] to-[#101b25] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,.06)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2"><CreditCard className="h-4 w-4 text-violet-200" /><h2 className="text-[11px] font-extrabold tracking-[.12em] text-violet-100 uppercase">Credit Card Usage</h2></div>
            <span className="rounded-full border border-white/10 bg-black/20 px-2 py-1 text-[9px] font-bold text-violet-100">{creditCards.length} cards</span>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <div className="min-w-0"><p className="text-[9px] font-semibold uppercase tracking-wide text-slate-400">Total Limit</p><p className="mt-1 truncate text-[13px] font-extrabold tabular-nums text-white">{formatINR(creditSummary.limit, masked)}</p></div>
            <div className="min-w-0"><p className="text-[9px] font-semibold uppercase tracking-wide text-slate-400">Used Credit</p><p className="mt-1 truncate text-[13px] font-extrabold tabular-nums text-amber-200">{formatINR(creditSummary.used, masked)}</p></div>
            <div className="min-w-0"><p className="text-[9px] font-semibold uppercase tracking-wide text-slate-400">Available</p><p className="mt-1 truncate text-[13px] font-extrabold tabular-nums text-emerald-300">{formatINR(availableCredit, masked)}</p></div>
          </div>
          <div className="mt-3 flex items-center justify-between text-[10px] font-semibold text-slate-300"><span>Overall utilization</span><span className="tabular-nums">{masked ? '••%' : Math.round(overallUtilization) + '%'}</span></div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-black/30"><div className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-cyan-400 to-violet-400 transition-[width] duration-300" style={{ width: Math.min(100, overallUtilization) + '%' }} /></div>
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
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[.07]"><div className="h-full rounded-full transition-[width] duration-300" style={{ width: Math.min(100, utilization) + '%', backgroundColor: barColor }} /></div>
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
          <button type="button" onClick={onViewAllHistory} className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full px-2.5 text-[11px] font-bold text-[#4ade80] hover:bg-emerald-400/10">View All <span aria-hidden="true">→</span></button>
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
