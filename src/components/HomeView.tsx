import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, ArrowDownLeft, ArrowUpRight, Wallet } from 'lucide-react';
import { CategoryItem, LoanRecord, Transaction } from '../types/finance';
import {
  formatINR,
  formatMonthLabel,
  getCurrentMonthKey,
  shiftMonthKey,
} from '../utils/format';
import { TransactionCard } from './TransactionCard';

interface HomeViewProps {
  allTimeIncome: number;
  totalBalance: number;
  creditCardDue: number;
  availableCreditLimit: number;
  currentMonthNet: number;
  transactions: Transaction[];
  categories: CategoryItem[];
  loans: LoanRecord[];
  masked: boolean;
  getMonthlyOverview: (monthKey: string) => { credit: number; debit: number };
  onSelectTransaction: (tx: Transaction) => void;
  onOpenQuickAdd: () => void;
  onViewAllHistory: () => void;
}

type HomeFilter = 'all' | 'income' | 'expense' | 'loans';

export const HomeView: React.FC<HomeViewProps> = ({
  allTimeIncome,
  totalBalance,
  creditCardDue,
  availableCreditLimit,
  currentMonthNet,
  transactions,
  categories,
  loans,
  masked,
  getMonthlyOverview,
  onSelectTransaction,
  onOpenQuickAdd,
  onViewAllHistory,
}) => {
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthKey);
  const [filter, setFilter] = useState<HomeFilter>('all');

  const { credit, debit } = useMemo(
    () => getMonthlyOverview(selectedMonth),
    [getMonthlyOverview, selectedMonth],
  );

  const totalFlow = credit + debit;
  const creditPercent = totalFlow > 0 ? Math.min(100, Math.round((credit / totalFlow) * 100)) : 0;
  const debitPercent = totalFlow > 0 ? Math.min(100, Math.round((debit / totalFlow) * 100)) : 0;

  const filteredTransactions = useMemo(() => {
    const list = transactions.filter((tx) => {
      if (filter === 'all') return true;
      if (filter === 'income') return tx.type === 'income';
      if (filter === 'expense') return tx.type === 'expense';
      if (filter === 'loans') {
        return tx.type === 'loan_received' || Boolean(tx.linkedLoanId);
      }
      return true;
    });
    return list.slice(0, 25);
  }, [transactions, filter]);

  return (
    <div className="space-y-4">
      {/* Top Overview Grid: Side-by-side on large screens, stacked compactly on mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Compact Hero Balance Card */}
        <section className="hero-card rounded-3xl p-4 sm:p-5 lg:col-span-7 flex flex-col justify-between">
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-emerald-300/80 uppercase">
              ALL TIME INCOME
            </p>
            <p className="mt-1 text-2xl sm:text-3xl font-bold text-white tabular-nums tracking-tight">
              {formatINR(allTimeIncome, masked)}
            </p>
          </div>

          <div className="mt-4 pt-3.5 border-t border-emerald-400/15 grid grid-cols-2 gap-3">
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                TOTAL BALANCE
              </p>
              <p
                className={`mt-0.5 text-lg sm:text-xl font-bold tabular-nums ${
                  totalBalance >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {formatINR(totalBalance, masked)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                THIS MONTH
              </p>
              <p
                className={`mt-0.5 text-lg sm:text-xl font-bold tabular-nums ${
                  currentMonthNet >= 0 ? 'text-emerald-300' : 'text-rose-400'
                }`}
              >
                {formatINR(currentMonthNet, masked, true)}
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/20 bg-amber-400/[0.08] px-3 py-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-amber-300">Card Due / Used</span>
              <span className="text-xs font-bold tabular-nums text-amber-300">{formatINR(creditCardDue, masked)}</span>
            </div>
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/[0.08] px-3 py-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-emerald-300">Available Credit Limit</span>
              <span className="text-xs font-bold tabular-nums text-[#4ade80]">{formatINR(availableCreditLimit, masked)}</span>
            </div>
          </div>
        </section>

        {/* Compact Monthly Overview Card */}
        <section className="glass-card rounded-3xl p-4 sm:p-5 lg:col-span-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-xs font-semibold tracking-wider text-slate-300 uppercase">
              Monthly Overview
            </h2>
            <div className="flex items-center gap-1 bg-[#0b110e] border border-emerald-400/15 rounded-xl px-1 py-0.5">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => setSelectedMonth((m) => shiftMonthKey(m, -1))}
                className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-slate-300 hover:bg-white/[0.06]"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-semibold text-emerald-300 px-1.5 whitespace-nowrap tabular-nums">
                {formatMonthLabel(selectedMonth)}
              </span>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => setSelectedMonth((m) => shiftMonthKey(m, 1))}
                className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-slate-300 hover:bg-white/[0.06]"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-[#0b110e]/90 border border-emerald-400/15 p-3">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                  CREDIT
                </span>
                <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <p className="mt-1 text-base sm:text-lg font-bold text-emerald-400 tabular-nums truncate">
                {formatINR(credit, masked)}
              </p>
              <div className="mt-2 h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-400 transition-all duration-300"
                  style={{ width: `${creditPercent}%` }}
                />
              </div>
            </div>

            <div className="rounded-2xl bg-[#0b110e]/90 border border-rose-400/15 p-3">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                  DEBIT
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-rose-400" />
              </div>
              <p className="mt-1 text-base sm:text-lg font-bold text-rose-400 tabular-nums truncate">
                {formatINR(debit, masked)}
              </p>
              <div className="mt-2 h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                <div
                  className="h-full rounded-full bg-rose-500 transition-all duration-300"
                  style={{ width: `${debitPercent}%` }}
                />
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Prominent Recent Transactions Section */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-white">Recent Transactions</h2>
          {transactions.length > 0 ? (
            <button
              type="button"
              onClick={onViewAllHistory}
              className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 min-h-[36px] px-2 flex items-center whitespace-nowrap"
            >
              See all ({transactions.length})
            </button>
          ) : null}
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'income', label: 'Income' },
              { id: 'expense', label: 'Expense' },
              { id: 'loans', label: 'Loans' },
            ] as const
          ).map((item) => {
            const active = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors border ${
                  active
                    ? 'bg-emerald-400 text-[#0b110e] border-emerald-400'
                    : 'bg-[#111b16] text-slate-300 border-emerald-400/14 hover:border-emerald-400/30'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {filteredTransactions.length === 0 ? (
          <div className="glass-card rounded-3xl p-8 text-center">
            <div className="w-12 h-12 rounded-2xl bg-emerald-400/10 border border-emerald-400/20 text-emerald-400 flex items-center justify-center mx-auto mb-3">
              <Wallet className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-slate-200">
              {transactions.length === 0
                ? 'No transactions recorded yet'
                : `No ${filter} transactions yet`}
            </p>
            <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
              All data stays 100% offline on your device. Tap + below to record your first entry.
            </p>
            <button
              type="button"
              onClick={onOpenQuickAdd}
              className="mt-4 min-h-[44px] px-5 rounded-xl bg-emerald-400 text-[#0b110e] text-xs font-bold inline-flex items-center justify-center"
            >
              Add Entry
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
            {filteredTransactions.map((tx) => (
              <TransactionCard
                key={tx.id}
                transaction={tx}
                categories={categories}
                loans={loans}
                masked={masked}
                onSelect={onSelectTransaction}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
