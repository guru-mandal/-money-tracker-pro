import React, { useState } from 'react';
import { Check, Clock, Pencil, RotateCcw, Trash2, X } from 'lucide-react';
import { LoanInstallment, LoanRecord } from '../types/finance';
import { formatDisplayDate, formatINR, formatEmiCountdown } from '../utils/format';

interface LoanScheduleDrawerProps {
  loan: LoanRecord | null;
  masked: boolean;
  onClose: () => void;
  onMarkPaid: (loan: LoanRecord, installment: LoanInstallment) => void;
  onRevertPaid: (loanId: string, installmentId: string) => void;
  onUpdateInstallment: (
    loanId: string,
    installmentId: string,
    dueDate: string,
    amount: number,
  ) => void;
  onDeleteLoan: (loanId: string) => void;
}

export const LoanScheduleDrawer: React.FC<LoanScheduleDrawerProps> = ({
  loan,
  masked,
  onClose,
  onMarkPaid,
  onRevertPaid,
  onUpdateInstallment,
  onDeleteLoan,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [confirmDeleteLoan, setConfirmDeleteLoan] = useState(false);

  if (!loan) return null;

  const paidCount = loan.installments.filter((i) => i.status === 'paid').length;
  const totalCount = loan.installments.length;
  const progressPercent = totalCount > 0 ? Math.round((paidCount / totalCount) * 100) : 0;

  const remainingBalance = loan.installments
    .filter((i) => i.status === 'pending')
    .reduce((sum, i) => sum + i.amount, 0);

  const nextDueInstallment = loan.installments.filter(i=>i.status==='pending').sort((a,b)=>a.dueDate.localeCompare(b.dueDate)||a.index-b.index)[0];

  const startEditing = (inst: LoanInstallment) => {
    setEditingId(inst.id);
    setEditDate(inst.dueDate);
    setEditAmount(String(inst.amount));
  };

  const saveEdit = (instId: string) => {
    const parsed = parseFloat(editAmount);
    if (isNaN(parsed) || parsed < 0) return;
    onUpdateInstallment(loan.id, instId, editDate, parsed);
    setEditingId(null);
  };

  const titlePrefix = loan.mode === 'new' ? 'Loan Received' : 'Existing Loan';

  return (
    <div className="premium-overlay fixed inset-0 z-[1000] bg-[#0d151a] flex flex-col safe-top safe-bottom">
      {/* Glassmorphic Sticky Header */}
      <header className="shrink-0 bg-[#19262b]/95 backdrop-blur-xl border-b border-emerald-400/20 px-4 pt-3 pb-4 shadow-lg">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-bold text-white truncate">
                  {titlePrefix} • {loan.name}
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-400/15 text-emerald-300 border border-emerald-400/30 tabular-nums shrink-0">
                  {paidCount}/{totalCount} Paid
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300 tabular-nums">
                <span>
                  Remaining:{' '}
                  <strong className="text-white">{formatINR(remainingBalance, masked)}</strong>
                </span>
                <span>
                  Next Due:{' '}
                  <strong className="text-amber-300">
                    {nextDueInstallment ? formatDisplayDate(nextDueInstallment.dueDate) + ' · ' + formatEmiCountdown(nextDueInstallment.dueDate) : 'Completed'}
                  </strong>
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setConfirmDeleteLoan(false);
                onClose();
              }}
              aria-label="Close schedule"
              className="min-w-[44px] min-h-[44px] rounded-full bg-white/[0.06] border border-white/10 flex items-center justify-center text-slate-200 hover:bg-white/10 shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Glowing Progress Bar */}
          <div className="mt-3 h-2 w-full rounded-full bg-white/[0.07] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-emerald-300 shadow-[0_0_12px_rgba(74,222,128,0.6)] transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </header>

      {/* Vertical Timeline & Installments */}
      <div className="flex-1 overflow-y-auto px-4 py-5">
        <div className="max-w-2xl mx-auto">
          <div className="relative pl-7 space-y-3.5">
            {/* Vertical Timeline Rail */}
            <div className="absolute left-[11px] top-4 bottom-4 w-[2px] bg-white/[0.08]" />

            {loan.installments.map((inst) => {
              const isPaid = inst.status === 'paid';
              const isNextDue = !isPaid && nextDueInstallment?.id === inst.id;
              const isEditing = editingId === inst.id;

              return (
                <div key={inst.id} className="relative">
                  {/* Status Node */}
                  <div className="absolute -left-7 top-4 flex items-center justify-center w-6 h-6">
                    {isPaid ? (
                      <div className="w-6 h-6 rounded-full bg-emerald-400 text-[#0b110e] flex items-center justify-center shadow-sm">
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </div>
                    ) : isNextDue ? (
                      <div className="w-5 h-5 rounded-full bg-amber-400/20 border-2 border-amber-400 amber-pulse-ring flex items-center justify-center">
                        <div className="w-2 h-2 rounded-full bg-amber-400" />
                      </div>
                    ) : (
                      <div className="w-4 h-4 rounded-full bg-[#19262b] border-2 border-slate-600" />
                    )}
                  </div>

                  {/* Spacious 2-Tier Installment Card */}
                  <div
                    className={`rounded-2xl p-3.5 border transition-colors ${
                      isPaid
                        ? 'bg-emerald-500/[0.06] border-emerald-400/25'
                        : isNextDue
                        ? 'bg-amber-500/[0.06] border-amber-400/35'
                        : 'glass-card'
                    }`}
                  >
                    {/* Top Row */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded-lg bg-white/[0.07] text-[11px] font-bold text-slate-200 tabular-nums">
                          EMI {String(inst.index).padStart(2, '0')} /{' '}
                          {String(totalCount).padStart(2, '0')}
                        </span>
                        <span className="text-xs font-semibold text-slate-300 tabular-nums">
                          {formatDisplayDate(inst.dueDate)}
                        </span>
                        {isNextDue ? (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-400/20 text-amber-300 border border-amber-400/30 uppercase tracking-wide">
                            NEXT DUE
                          </span>
                        ) : null}
                        {inst.isEdited ? (
                          <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-white/[0.07] text-slate-300">
                            Edited
                          </span>
                        ) : null}
                      </div>

                      <span className="text-base font-bold text-white tabular-nums shrink-0">
                        {formatINR(inst.amount, masked)}
                      </span>
                    </div>

                    {/* Inline Edit Mode */}
                    {isEditing ? (
                      <div className="mt-3 pt-3 border-t border-white/[0.08] space-y-2.5">
                        <div className="grid grid-cols-2 gap-2">
                          <div className="relative flex items-center min-h-[42px] px-3 rounded-xl bg-[#0d151a] border border-emerald-400/25">
                            <span className="text-xs text-white tabular-nums">
                              {formatDisplayDate(editDate)}
                            </span>
                            <input
                              type="date"
                              value={editDate}
                              onChange={(e) => setEditDate(e.target.value)}
                              aria-label="Edit installment date"
                              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                            />
                          </div>
                          <input
                            type="number"
                            inputMode="decimal"
                            step="0.01"
                            min="0"
                            value={editAmount}
                            onChange={(e) => setEditAmount(e.target.value)}
                            aria-label="Edit installment amount"
                            className="min-h-[42px] px-3 rounded-xl bg-[#0d151a] border border-emerald-400/25 text-xs font-bold text-white tabular-nums focus:outline-none"
                          />
                        </div>
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="min-h-[36px] px-3 rounded-xl bg-white/[0.06] text-xs font-medium text-slate-300"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => saveEdit(inst.id)}
                            className="min-h-[36px] px-3.5 rounded-xl bg-emerald-400 text-[#0b110e] text-xs font-bold"
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    ) : (
                      /* Bottom Row */
                      <div className="mt-2.5 pt-2.5 border-t border-white/[0.06] flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          {isPaid ? (
                            <p className="text-xs text-emerald-300 leading-snug break-words">
                              ✓ Paid via {inst.paidVia || 'Direct'}
                              {inst.paidDate ? ` · ${formatDisplayDate(inst.paidDate)}` : ''}
                            </p>
                          ) : (
                            <p className="text-xs text-slate-400 flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5 shrink-0" />
                              <span>Scheduled installment</span>
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {!isPaid ? (
                            <>
                              <button
                                type="button"
                                onClick={() => startEditing(inst)}
                                aria-label={`Edit EMI ${inst.index}`}
                                className="w-9 h-9 rounded-full bg-white/[0.07] border border-white/10 flex items-center justify-center text-slate-300 hover:text-emerald-300 hover:border-emerald-400/35"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onMarkPaid(loan, inst)}
                                className="min-h-[36px] px-3.5 rounded-xl bg-emerald-400 text-[#0b110e] text-xs font-bold active:scale-95 transition-transform whitespace-nowrap"
                              >
                                Mark Paid
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onRevertPaid(loan.id, inst.id)}
                              title="Tap to undo paid status"
                              className="min-h-[34px] px-3 rounded-xl bg-emerald-400/15 border border-emerald-400/30 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 hover:bg-emerald-400/25 whitespace-nowrap"
                            >
                              <span>✓ Paid</span>
                              <RotateCcw className="w-3 h-3 opacity-75" />
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Delete Loan Action */}
          <div className="mt-6 pt-4 border-t border-white/[0.08]">
            {!confirmDeleteLoan ? (
              <button
                type="button"
                onClick={() => setConfirmDeleteLoan(true)}
                className="w-full min-h-[46px] rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs font-semibold flex items-center justify-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                Delete Loan &amp; Linked Entries
              </button>
            ) : (
              <div className="rounded-2xl bg-rose-500/10 border border-rose-500/30 p-3.5 space-y-2.5">
                <p className="text-xs text-rose-200 leading-relaxed">
                  Delete <strong className="text-white">{loan.name}</strong> and all linked loan/EMI transactions? Your balances will recalculate automatically.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteLoan(false)}
                    className="min-h-[42px] rounded-xl bg-white/[0.07] text-slate-200 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteLoan(loan.id);
                      setConfirmDeleteLoan(false);
                      onClose();
                    }}
                    className="min-h-[42px] rounded-xl bg-rose-600 text-white text-xs font-bold"
                  >
                    Confirm Delete
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
