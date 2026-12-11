import React from 'react';
import { ArrowDownLeft, ArrowUpRight, Landmark } from 'lucide-react';

interface QuickAddSheetProps {
  open: boolean;
  onClose: () => void;
  onChooseExpense: () => void;
  onChooseIncome: () => void;
  onChooseLoan: () => void;
}

export const QuickAddSheet: React.FC<QuickAddSheetProps> = ({
  open,
  onClose,
  onChooseExpense,
  onChooseIncome,
  onChooseLoan,
}) => {
  if (!open) return null;

  return (
    <div
      className="premium-backdrop fixed inset-0 z-40 flex items-end justify-center bg-black/65 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[#111b16]/95 backdrop-blur-xl border-t sm:border border-emerald-400/20 rounded-t-3xl sm:rounded-3xl sm:mb-24 p-5 pb-32 sm:pb-5 shadow-2xl space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-white/15 mx-auto mb-2 sm:hidden" />

        <div className="px-1"><p className="lux-secondary-kicker">QUICK RECORD</p><h2 className="text-2xl font-extrabold tracking-tight mt-1">Make a move</h2><p className="text-sm text-slate-400 mt-1">Choose what you want to record.</p></div>

        {/* 1. Add Expense */}
        <button
          type="button"
          onClick={onChooseExpense}
          className="w-full text-left rounded-2xl p-4 bg-rose-500/[0.09] border border-rose-400/25 hover:bg-rose-500/[0.15] active:scale-[0.985] transition-all flex items-center gap-3.5"
        >
          <div className="w-11 h-11 rounded-2xl bg-rose-500/20 border border-rose-400/30 text-rose-300 flex items-center justify-center shrink-0">
            <ArrowUpRight className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-white">Add Expense</p>
            <p className="text-xs text-rose-200/80 mt-0.5">
              Track daily spending, UPI &amp; bills
            </p>
          </div>
        </button>

        {/* 2. Add Income */}
        <button
          type="button"
          onClick={onChooseIncome}
          className="w-full text-left rounded-2xl p-4 bg-emerald-500/[0.09] border border-emerald-400/25 hover:bg-emerald-500/[0.15] active:scale-[0.985] transition-all flex items-center gap-3.5"
        >
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 flex items-center justify-center shrink-0">
            <ArrowDownLeft className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-white">Add Income</p>
            <p className="text-xs text-emerald-200/80 mt-0.5">
              Record salary, cashback &amp; money received
            </p>
          </div>
        </button>

        {/* 3. New Loan / EMI */}
        <button
          type="button"
          onClick={onChooseLoan}
          className="w-full text-left rounded-2xl p-4 bg-blue-500/[0.09] border border-blue-400/25 hover:bg-blue-500/[0.15] active:scale-[0.985] transition-all flex items-center gap-3.5"
        >
          <div className="w-11 h-11 rounded-2xl bg-blue-500/20 border border-blue-400/30 text-blue-300 flex items-center justify-center shrink-0">
            <Landmark className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-white">New Loan / EMI</p>
            <p className="text-xs text-blue-200/80 mt-0.5">
              Record new or existing loan &amp; EMI schedule
            </p>
          </div>
        </button>
      </div>
    </div>
  );
};
