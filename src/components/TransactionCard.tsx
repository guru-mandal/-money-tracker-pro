import React from 'react';
import { Landmark } from 'lucide-react';
import { CategoryItem, LoanRecord, Transaction } from '../types/finance';
import { formatCompactChannel, formatDisplayDate, formatINR } from '../utils/format';
import { renderCategoryIcon } from '../utils/icons';

interface TransactionCardProps {
  transaction: Transaction;
  categories: CategoryItem[];
  loans: LoanRecord[];
  masked: boolean;
  onSelect: (tx: Transaction) => void;
  hideDate?: boolean;
  compact?: boolean;
}

export const TransactionCard: React.FC<TransactionCardProps> = ({
  transaction,
  categories,
  loans,
  masked,
  onSelect,
  hideDate = false,
  compact = false,
}) => {
  const category = categories.find((c) => c.id === transaction.categoryId);
  const linkedLoan = transaction.linkedLoanId
    ? loans.find((l) => l.id === transaction.linkedLoanId)
    : undefined;

  const isCredit = transaction.type === 'income' || transaction.type === 'loan_received';
  const isLoanReceived = transaction.type === 'loan_received';

  const channelSummary = formatCompactChannel([
    transaction.paymentMethod,
    transaction.creditCardName,
    transaction.walletName,
    transaction.upiApp,
    transaction.bankAccount,
  ]);

  const paidCount = linkedLoan
    ? linkedLoan.installments.filter((i) => i.status === 'paid').length
    : 0;
  const totalCount = linkedLoan ? linkedLoan.installments.length : 0;

  const iconColor = isLoanReceived
    ? '#60a5fa'
    : category?.color || (isCredit ? '#4ade80' : '#f87171');

  const displayTitle = isLoanReceived
    ? transaction.notes || `Loan Received${linkedLoan ? ` • ${linkedLoan.name}` : ''}`
    : transaction.categoryName;

  return (
    <button
      type="button"
      onClick={() => onSelect(transaction)}
      className={"premium-transaction w-full text-left glass-card rounded-2xl transition-transform duration-150 active:scale-[0.985] hover:border-emerald-400/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 " + (compact ? "p-3" : "p-3.5")}
    >
      <div className="flex items-start gap-3">
        <div
          className={"rounded-full shrink-0 flex items-center justify-center border " + (compact ? "h-9 w-9" : "w-10 h-10")}
          style={{
            backgroundColor: `${iconColor}18`,
            borderColor: `${iconColor}35`,
            color: iconColor,
          }}
        >
          {isLoanReceived ? (
            <Landmark className="w-5 h-5" />
          ) : (
            renderCategoryIcon(category?.icon || 'more-horizontal', 'w-5 h-5')
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className={"font-semibold text-slate-100 truncate leading-snug " + (compact ? "text-[13px]" : "text-[14px]")}>
                {displayTitle}
              </p>
              {!isLoanReceived && transaction.notes ? (
                <p className="text-xs text-slate-400 truncate mt-0.5">{transaction.notes}</p>
              ) : null}
            </div>
            <span
              className={`tabular-nums text-[15px] font-bold shrink-0 whitespace-nowrap ${
                isCredit ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {formatINR(isCredit ? transaction.amount : -transaction.amount, masked, true)}
            </span>
          </div>

          {/* Tags & Metadata */}
          {isLoanReceived ? (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-blue-500/12 text-blue-300 border border-blue-400/20 tabular-nums">
                Principal: {formatINR(transaction.loanPrincipal ?? linkedLoan?.loanAmount ?? transaction.amount, masked)}
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-500/12 text-amber-300 border border-amber-400/20 tabular-nums">
                Interest: {formatINR(transaction.loanInterest ?? 0, masked)}
              </span>
              {linkedLoan ? (
                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-500/12 text-emerald-300 border border-emerald-400/20 tabular-nums">
                  {paidCount}/{totalCount} Paid
                </span>
              ) : null}
            </div>
          ) : (
            <div className={"mt-2 flex flex-wrap items-center gap-1.5 " + (compact ? "hidden" : "")}>
              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-white/[0.05] text-slate-300 border border-white/[0.08]">
                {transaction.categoryName}
              </span>
              {(transaction.bankAccount ||
                transaction.walletName ||
                transaction.creditCardName) && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-500/10 text-emerald-300 border border-emerald-400/20">
                  {transaction.bankAccount ||
                    transaction.walletName ||
                    transaction.creditCardName}
                </span>
              )}
              {linkedLoan ? (
                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-blue-500/12 text-blue-300 border border-blue-400/20 tabular-nums">
                  {paidCount}/{totalCount} Paid
                </span>
              ) : null}
            </div>
          )}

          <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-slate-400">
            <span className={"inline-flex max-w-[78%] truncate rounded-md border border-emerald-400/12 bg-emerald-400/[.06] px-2 py-1 " + (compact ? "text-[9px] text-emerald-200/90" : "text-[11px]")}>{channelSummary || 'Direct entry'}</span>
            {!hideDate ? <span className="shrink-0 whitespace-nowrap tabular-nums">{formatDisplayDate(transaction.date)}</span> : null}
          </div>
        </div>
      </div>
    </button>
  );
};
