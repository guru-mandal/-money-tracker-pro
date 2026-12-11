import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Landmark, Plus } from 'lucide-react';
import { LoanRecord } from '../types/finance';
import {
  formatCompactChannel,
  formatEmiCountdown,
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

  const sortedLoans = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return loans
      .map((loan) => ({
        loan,
        nextInstallment: loan.installments
          .filter((installment) => installment.status !== 'paid')
          .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.index - b.index)[0] ?? null,
      }))
      .sort((a, b) => {
        if (!a.nextInstallment && !b.nextInstallment) return 0;
        if (!a.nextInstallment) return 1;
        if (!b.nextInstallment) return -1;
        return a.nextInstallment.dueDate.localeCompare(b.nextInstallment.dueDate);
      });
  }, [loans]);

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
        <div><p className="lux-secondary-kicker">REPAYMENT PLANNER</p><h2 className="lux-secondary-heading font-extrabold text-white">EMI Manager</h2></div>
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
        <div className="lux-secondary-panel flex flex-col justify-between">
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
            <p className="text-lg font-bold text-white tabular-nums mt-1 break-words">
              {formatINR(totalRemainingBalance, masked)}
            </p>
          </div>
        </div>

        {/* Box 2: THIS MONTH EMI */}
        <div className="lux-secondary-panel flex flex-col justify-between">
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
            <p className="text-lg font-bold text-amber-300 tabular-nums break-words">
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
            Add Loan
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {sortedLoans.map(({ loan, nextInstallment }) => {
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

                {nextInstallment ? (() => {
                  const dueDate = new Date(`${nextInstallment.dueDate}T00:00:00`);
                  const today = new Date();
                  today.setHours(0, 0, 0, 0);
                  const daysUntilDue = Math.ceil((dueDate.getTime() - today.getTime()) / 86400000);
                  const urgency = daysUntilDue < 0
                    ? { label: 'Overdue', className: 'bg-rose-500/15 text-rose-300 border-rose-400/25' }
                    : daysUntilDue <= 5
                      ? { label: 'Due Soon', className: 'bg-amber-400/15 text-amber-300 border-amber-400/25' }
                      : { label: 'Upcoming', className: 'bg-emerald-400/10 text-emerald-300 border-emerald-400/20' };
                  const formattedDueDate = new Intl.DateTimeFormat('en-GB', {
                    day: '2-digit', month: 'short', year: 'numeric',
                  }).format(dueDate);
                  return (
                    <div className="rounded-2xl border border-white/[0.07] bg-[#0b110e]/80 px-3 py-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2 text-xs font-semibold text-slate-200">
                          <CalendarDays className="h-4 w-4 shrink-0 text-emerald-300" />
                          <span className="truncate">Next EMI: {formattedDueDate}</span>
                        </div>
                        <span className="shrink-0 text-sm font-extrabold text-white tabular-nums">
                          {formatINR(nextInstallment.amount, masked)}
                        </span>
                      </div>
                      <div className="mt-2 flex justify-end">
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${urgency.className}`}>
                          {urgency.label} · {formatEmiCountdown(nextInstallment.dueDate)}
                        </span>
                      </div>
                    </div>
                  );
                })() : (
                  <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.08] px-3 py-2.5 text-xs font-bold text-[#4ade80]">
                    All EMIs Completed
                  </div>
                )}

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
