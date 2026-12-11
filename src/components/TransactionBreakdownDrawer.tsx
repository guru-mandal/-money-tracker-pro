import React, { useState } from 'react';
import { Calendar, CreditCard, Landmark, Trash2, X, ExternalLink } from 'lucide-react';
import { CategoryItem, LoanRecord, Transaction } from '../types/finance';
import { formatCompactChannel, formatDisplayDate, formatINR } from '../utils/format';
import { renderCategoryIcon } from '../utils/icons';

interface TransactionBreakdownDrawerProps {
  transaction: Transaction | null;
  categories: CategoryItem[];
  loans: LoanRecord[];
  masked: boolean;
  onClose: () => void;
  onDelete: (txId: string) => void;
  onEdit?: (transaction: Transaction) => void;
  onOpenLoan?: (loanId: string) => void;
}

export const TransactionBreakdownDrawer: React.FC<TransactionBreakdownDrawerProps> = ({
  transaction,
  categories,
  loans,
  masked,
  onClose,
  onDelete,
  onEdit,
  onOpenLoan,
}) => {
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  if (!transaction) return null;

  const category = categories.find((c) => c.id === transaction.categoryId);
  const linkedLoan = transaction.linkedLoanId
    ? loans.find((l) => l.id === transaction.linkedLoanId)
    : undefined;
  const isCredit = transaction.type === 'income' || transaction.type === 'loan_received';
  const isLoanReceived = transaction.type === 'loan_received';

  const paidCount = linkedLoan
    ? linkedLoan.installments.filter((i) => i.status === 'paid').length
    : 0;
  const totalCount = linkedLoan ? linkedLoan.installments.length : 0;

  const totalRepayment = linkedLoan
    ? linkedLoan.installments.reduce((s, i) => s + i.amount, 0)
    : 0;
  const interestFees = linkedLoan
    ? Math.max(0, totalRepayment - linkedLoan.loanAmount)
    : transaction.loanInterest ?? 0;

  const channelText = formatCompactChannel([
    transaction.paymentMethod,
    transaction.creditCardName,
    transaction.walletName,
    transaction.upiApp,
    transaction.bankAccount,
  ]);

  const handleConfirmDelete = () => {
    onDelete(transaction.id);
    setConfirmingDelete(false);
    onClose();
  };

  return (
    <div className="premium-backdrop fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm">
      <div
        className="w-full sm:max-w-md bg-[#111b16] border-t sm:border border-emerald-400/20 rounded-t-3xl sm:rounded-3xl p-5 safe-bottom shadow-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-white/15 mx-auto mb-4 sm:hidden" />

        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center border"
              style={{
                backgroundColor: isLoanReceived
                  ? 'rgba(96, 165, 250, 0.14)'
                  : `${category?.color || '#4ade80'}18`,
                borderColor: isLoanReceived
                  ? 'rgba(96, 165, 250, 0.35)'
                  : `${category?.color || '#4ade80'}35`,
                color: isLoanReceived ? '#60a5fa' : category?.color || '#4ade80',
              }}
            >
              {isLoanReceived ? (
                <Landmark className="w-5 h-5" />
              ) : (
                renderCategoryIcon(category?.icon || 'more-horizontal', 'w-5 h-5')
              )}
            </div>
            <div>
              <p className="text-xs font-medium text-slate-400">
                {isLoanReceived
                  ? 'Loan Disbursement'
                  : transaction.type === 'income'
                  ? 'Income Breakdown'
                  : 'Expense Breakdown'}
              </p>
              <h3 className="text-base font-semibold text-white">
                {transaction.categoryName}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setConfirmingDelete(false);
              onClose();
            }}
            aria-label="Close breakdown"
            className="min-w-[44px] min-h-[44px] rounded-full bg-white/[0.06] flex items-center justify-center text-slate-300 hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="rounded-2xl bg-[#0b110e] border border-emerald-400/15 p-4 text-center mb-4">
          <p className="text-xs text-slate-400 mb-1">Amount</p>
          <p
            className={`text-3xl font-bold tabular-nums ${
              isCredit ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {formatINR(isCredit ? transaction.amount : -transaction.amount, masked, true)}
          </p>
        </div>

        <div className="space-y-2.5 text-sm mb-5">
          <div className="flex items-center justify-between py-2 border-b border-white/[0.06]">
            <span className="text-slate-400 flex items-center gap-2">
              <Calendar className="w-4 h-4" /> Date
            </span>
            <span className="text-slate-100 font-medium tabular-nums">
              {formatDisplayDate(transaction.date)}
            </span>
          </div>

          <div className="flex items-center justify-between py-2 border-b border-white/[0.06]">
            <span className="text-slate-400 flex items-center gap-2">
              <CreditCard className="w-4 h-4" /> Channel
            </span>
            <span className="text-slate-100 font-medium text-right max-w-[60%]">
              {channelText || 'Not specified'}
            </span>
          </div>

          {transaction.notes ? (
            <div className="py-2 border-b border-white/[0.06]">
              <p className="text-slate-400 text-xs mb-1">Notes</p>
              <p className="text-slate-100">{transaction.notes}</p>
            </div>
          ) : null}

          {linkedLoan ? (
            <div className="rounded-xl bg-blue-500/[0.08] border border-blue-400/20 p-3 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-blue-300">
                  Linked Loan • {linkedLoan.name}
                </span>
                <span className="text-xs font-semibold text-emerald-300 tabular-nums">
                  {paidCount}/{totalCount} Paid
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-300 tabular-nums">
                <span>Principal: {formatINR(linkedLoan.loanAmount, masked)}</span>
                <span>Interest: {formatINR(interestFees, masked)}</span>
              </div>
              {onOpenLoan ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenLoan(linkedLoan.id);
                  }}
                  className="mt-2 w-full min-h-[40px] rounded-xl bg-blue-500/15 hover:bg-blue-500/25 text-blue-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  View Installment Schedule
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        {!confirmingDelete && transaction.type !== 'loan_received' && onEdit ? (
          <button
            type="button"
            onClick={() => onEdit(transaction)}
            className="w-full min-h-[48px] mb-2 rounded-2xl bg-emerald-400/10 border border-emerald-400/25 text-emerald-300 font-semibold text-sm flex items-center justify-center gap-2 hover:bg-emerald-400/15 transition-colors"
          >
            Edit Transaction
          </button>
        ) : null}

        {!confirmingDelete ? (
          <button
            type="button"
            onClick={() => setConfirmingDelete(true)}
            className="w-full min-h-[48px] rounded-2xl bg-rose-500/12 border border-rose-500/25 text-rose-300 font-semibold text-sm flex items-center justify-center gap-2 hover:bg-rose-500/20 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            Delete Transaction
          </button>
        ) : (
          <div className="rounded-2xl bg-rose-500/10 border border-rose-500/30 p-3.5 space-y-3">
            <p className="text-xs text-rose-200 leading-relaxed">
              {transaction.linkedInstallmentId
                ? 'Deleting this EMI expense will refund the amount to your balance and revert the EMI installment back to pending.'
                : 'Delete this transaction and recalculate your balance?'}
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                className="min-h-[44px] rounded-xl bg-white/[0.07] text-slate-200 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="min-h-[44px] rounded-xl bg-rose-600 text-white text-sm font-semibold"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
