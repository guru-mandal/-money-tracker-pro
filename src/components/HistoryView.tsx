import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { CategoryItem, LoanRecord, Transaction } from '../types/finance';
import {
  formatINR,
  formatMonthLabel,
  getCurrentMonthKey,
  getMonthKeyFromISO,
  shiftMonthKey,
} from '../utils/format';
import { TransactionCard } from './TransactionCard';

interface HistoryViewProps {
  transactions: Transaction[];
  categories: CategoryItem[];
  loans: LoanRecord[];
  masked: boolean;
  onSelectTransaction: (tx: Transaction) => void;
}

type HistoryTypeFilter = 'all' | 'income' | 'expense' | 'loans';

export const HistoryView: React.FC<HistoryViewProps> = ({
  transactions,
  categories,
  loans,
  masked,
  onSelectTransaction,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<HistoryTypeFilter>('all');
  const [allMonths, setAllMonths] = useState(true);
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthKey);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (!allMonths && getMonthKeyFromISO(tx.date) !== selectedMonth) {
        return false;
      }
      if (typeFilter === 'income' && tx.type !== 'income') return false;
      if (typeFilter === 'expense' && tx.type !== 'expense') return false;
      if (typeFilter === 'loans' && tx.type !== 'loan_received' && !tx.linkedLoanId) {
        return false;
      }
      if (!q) return true;

      const haystack = [
        tx.categoryName,
        tx.notes,
        tx.paymentMethod,
        tx.upiApp,
        tx.bankAccount,
        tx.walletName,
        tx.creditCardName,
        String(tx.amount),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [transactions, allMonths, selectedMonth, typeFilter, searchQuery]);

  const { totalCredit, totalDebit } = useMemo(() => {
    let c = 0;
    let d = 0;
    for (const tx of filtered) {
      if (tx.type === 'income' || tx.type === 'loan_received') {
        c += tx.amount;
      } else if (tx.categoryId !== 'exp_credit_card_bill') {
        d += tx.amount;
      }
    }
    return { totalCredit: c, totalDebit: d };
  }, [filtered]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-white">Transaction History</h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAllMonths((v) => !v)}
            className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold border transition-colors ${
              allMonths
                ? 'bg-emerald-400 text-[#0b110e] border-emerald-400'
                : 'bg-[#111b16] text-slate-300 border-emerald-400/15'
            }`}
          >
            All Months
          </button>
          {!allMonths ? (
            <div className="flex items-center gap-1 bg-[#111b16] border border-emerald-400/15 rounded-xl px-1 py-0.5">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => setSelectedMonth((m) => shiftMonthKey(m, -1))}
                className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-slate-300"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-semibold text-emerald-300 px-1 whitespace-nowrap tabular-nums">
                {formatMonthLabel(selectedMonth)}
              </span>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => setSelectedMonth((m) => shiftMonthKey(m, 1))}
                className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-slate-300"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search notes, category, bank, UPI app, amount..."
          className="w-full min-h-[46px] pl-10 pr-10 rounded-2xl bg-[#111b16] border border-emerald-400/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400/45"
        />
        {searchQuery ? (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        ) : null}
      </div>

      {/* Type Filter */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'income', label: 'Income' },
            { id: 'expense', label: 'Expense' },
            { id: 'loans', label: 'Loans' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTypeFilter(item.id)}
            className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors ${
              typeFilter === item.id
                ? 'bg-emerald-400 text-[#0b110e] border-emerald-400'
                : 'bg-[#111b16] text-slate-300 border-emerald-400/15'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Totals Strip */}
      <div className="glass-card rounded-2xl p-3 grid grid-cols-3 gap-2 text-center">
        <div>
          <p className="text-[10px] font-semibold text-slate-400 uppercase">Entries</p>
          <p className="text-sm font-bold text-white tabular-nums mt-0.5">{filtered.length}</p>
        </div>
        <div>
          <p className="text-[10px] font-semibold text-slate-400 uppercase">Credit</p>
          <p className="text-sm font-bold text-emerald-400 tabular-nums mt-0.5">
            {formatINR(totalCredit, masked)}
          </p>
        </div>
        <div>
          <p className="text-[10px] font-semibold text-slate-400 uppercase">Debit</p>
          <p className="text-sm font-bold text-rose-400 tabular-nums mt-0.5">
            {formatINR(totalDebit, masked)}
          </p>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="glass-card rounded-3xl p-8 text-center">
          <p className="text-sm font-semibold text-slate-200">No matching transactions</p>
          <p className="text-xs text-slate-400 mt-1">
            Try clearing your search or switching the month filter.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
          {filtered.map((tx) => (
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
    </div>
  );
};
