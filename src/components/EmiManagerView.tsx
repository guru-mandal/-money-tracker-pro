import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Landmark, Plus } from 'lucide-react';
import { LoanRecord } from '../types/finance';
import {
  formatCompactChannel,
  formatINR,
  formatMonthLabel,
  getCurrentMonthKey,
  getMonthKeyFromISO,
  shiftMonthKey,
} from '../utils/format';

interface EmiManagerViewProps {
  loans: LoanRecord[];
  masked: boolean;
  onSelectLoan: (loanId: string) => void;
  onAddLoan: () => void;
}

export const EmiManagerView: React.FC<EmiManagerViewProps> = ({
  loans,
  masked,
  onSelectLoan,
  onAddLoan,
}) => {
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthKey);

  const { activeLoansCount, totalRemainingBalance } = useMemo(() => {
    let activeCount = 0;
    let remainingSum = 0;
    for (const loan of loans) {
      const pending = loan.installments.filter((i) => i.status === 'pending');
      if (pending.length > 0) {
        activeCount += 1;
        remainingSum += pending.reduce((s, i) => s + i.amount, 0);
      }
    }
    return { activeLoansCount: activeCount, totalRemainingBalance: remainingSum };
  }, [loans]);

  const { monthEmiTotal, monthEmiCount } = useMemo(() => {
    let sum = 0;
    let count = 0;
    for (const loan of loans) {
      for (const inst of loan.installments) {
        if (inst.status === 'pending' && getMonthKeyFromISO(inst.dueDate) === selectedMonth) {
          sum += inst.amount;
          count += 1;
        }
      }
    }
    return { monthEmiTotal: sum, monthEmiCount: count };
  }, [loans, selectedMonth]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-white">EMI Manager</h2>
        <button
          type="button"
          onClick={onAddLoan}
          className="min-h-[38px] px-3.5 rounded-xl bg-emerald-400/15 border border-emerald-400/30 text-emerald-300 text-xs font-bold flex items-center gap-1.5 hover:bg-emerald-400/25"
        >
          <Plus className="w-4 h-4" />
          Add Loan
        </button>
      </div>

      {/* Top 2 Summary Boxes (2-Column Grid) */}
      <div className="grid grid-cols-2 gap-3">
        {/* Box 1: ACTIVE LOANS */}
        <div className="glass-card rounded-3xl p-3.5 sm:p-4 flex flex-col justify-between">
          <div>
            <p className="text-[10px] sm:text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
              ACTIVE LOANS
            </p>
            <p className="mt-1 text-sm sm:text-base font-bold text-emerald-300 tabular-nums">
              {activeLoansCount} {activeLoansCount === 1 ? 'Active Loan' : 'Active Loans'}
            </p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-white/[0.06]">
            <p className="text-[10px] text-slate-400">Remaining Unpaid</p>
            <p className="text-base sm:text-lg font-bold text-white tabular-nums mt-0.5 truncate">
              {formatINR(totalRemainingBalance, masked)}
            </p>
          </div>
        </div>

        {/* Box 2: THIS MONTH EMI */}
        <div className="glass-card rounded-3xl p-3.5 sm:p-4 flex flex-col justify-between">
          <div>
            <p className="text-[10px] sm:text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
              THIS MONTH EMI
            </p>
            <div className="mt-1.5 flex items-center justify-between bg-[#0b110e] border border-emerald-400/15 rounded-xl px-0.5 py-0.5">
              <button
                type="button"
                aria-label="Previous EMI month"
                onClick={() => setSelectedMonth((m) => shiftMonthKey(m, -1))}
                className="min-w-[28px] min-h-[28px] flex items-center justify-center rounded-lg text-slate-300 hover:bg-white/[0.06]"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-bold text-emerald-300 tabular-nums whitespace-nowrap">
                {formatMonthLabel(selectedMonth)}
              </span>
              <button
                type="button"
                aria-label="Next EMI month"
                onClick={() => setSelectedMonth((m) => shiftMonthKey(m, 1))}
                className="min-w-[28px] min-h-[28px] flex items-center justify-center rounded-lg text-slate-300 hover:bg-white/[0.06]"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="mt-2.5 pt-2 border-t border-white/[0.06]">
            <p className="text-base sm:text-lg font-bold text-amber-300 tabular-nums truncate">
              {formatINR(monthEmiTotal, masked)}
            </p>
            <p className="text-[11px] text-slate-400 tabular-nums mt-0.5">
              {monthEmiCount} {monthEmiCount === 1 ? 'EMI due' : 'EMIs due'}
            </p>
          </div>
        </div>
      </div>

      {/* Clickable Loan Summary Cards */}
      {loans.length === 0 ? (
        <div className="glass-card rounded-3xl p-8 text-center">
          <div className="w-12 h-12 rounded-2xl bg-blue-400/10 border border-blue-400/20 text-blue-300 flex items-center justify-center mx-auto mb-3">
            <Landmark className="w-6 h-6" />
          </div>
          <p className="text-sm font-semibold text-slate-200">No loans tracked yet</p>
          <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
            Add a new loan or an existing running loan to track every EMI installment automatically.
          </p>
          <button
            type="button"
            onClick={onAddLoan}
            className="mt-4 min-h-[44px] px-5 rounded-xl bg-emerald-400 text-[#0b110e] text-xs font-bold inline-flex items-center justify-center"
          >
            Add New / Existing Loan
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {loans.map((loan) => {
            const paidCount = loan.installments.filter((i) => i.status === 'paid').length;
            const totalCount = loan.installments.length;
            const totalRepayment = loan.installments.reduce((s, i) => s + i.amount, 0);
            const progressPercent =
              totalCount > 0 ? Math.round((paidCount / totalCount) * 100) : 0;

            const title =
              loan.mode === 'new'
                ? `Loan Received • ${loan.name}`
                : `Existing Loan • ${loan.name}`;

            const channelMeta =
              loan.mode === 'new'
                ? formatCompactChannel([loan.receivedMethod, loan.creditedBank]) || 'New Loan'
                : 'Running Loan';

            return (
              <button
                key={loan.id}
                type="button"
                onClick={() => onSelectLoan(loan.id)}
                className="w-full text-left glass-card rounded-3xl p-4 hover:border-emerald-400/35 active:scale-[0.985] transition-all space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm sm:text-[15px] font-bold text-white truncate">
                      {title}
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5 truncate">{channelMeta}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-400/15 text-emerald-300 border border-emerald-400/25 tabular-nums shrink-0 whitespace-nowrap">
                    {paidCount}/{totalCount} Paid
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-300 tabular-nums">
                  <span>Total: {formatINR(totalRepayment, masked)}</span>
                  <span className="text-emerald-300 font-semibold">{progressPercent}%</span>
                </div>

                <div className="h-2 w-full rounded-full bg-white/[0.07] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-emerald-300 transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
