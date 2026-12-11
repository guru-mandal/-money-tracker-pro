import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Calendar, Check, Info, Pencil } from 'lucide-react';
import {
  FinanceAccount,
  LoanMode,
  RECEIVED_METHODS,
  ReceivedMethod,
} from '../types/finance';
import { AddLoanInput } from '../store/useFinanceStore';
import { addMonthsToISO, formatDisplayDate, formatINR, getTodayISO } from '../utils/format';

interface AddLoanPageProps {
  accounts: FinanceAccount[];
  onSave: (input: AddLoanInput) => void;
  onBack: () => void;
}

interface DraftInstallment {
  dueDate: string;
  amount: number;
  isEdited: boolean;
}

export const AddLoanPage: React.FC<AddLoanPageProps> = ({ accounts, onSave, onBack }) => {
  const bankAccounts = accounts.filter((account) => account.type === 'bank').map((account) => account.name);
  const [mode, setMode] = useState<LoanMode>('new');
  const [name, setName] = useState('');
  const [loanAmount, setLoanAmount] = useState('');
  const [receivedAmount, setReceivedAmount] = useState('');
  const [receivedAmountTouched, setReceivedAmountTouched] = useState(false);
  const [receivedMethod, setReceivedMethod] = useState<ReceivedMethod | ''>('');
  const [creditedBank, setCreditedBank] = useState('');

  const [monthlyEmi, setMonthlyEmi] = useState('');
  const [totalInstallments, setTotalInstallments] = useState('6');
  const [firstEmiDate, setFirstEmiDate] = useState(getTodayISO());

  const [draftInstallments, setDraftInstallments] = useState<DraftInstallment[]>([]);
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [error, setError] = useState('');

  // Mirror loanAmount into receivedAmount until manually edited
  useEffect(() => {
    if (!receivedAmountTouched) {
      setReceivedAmount(loanAmount);
    }
  }, [loanAmount, receivedAmountTouched]);

  // Live schedule regeneration when base EMI inputs change
  useEffect(() => {
    const count = Math.min(120, Math.max(0, Math.floor(Number(totalInstallments) || 0)));
    const emiVal = parseFloat(monthlyEmi) || 0;

    if (count <= 0) {
      setDraftInstallments([]);
      return;
    }

    setDraftInstallments((prev) => {
      const next: DraftInstallment[] = [];
      for (let i = 0; i < count; i++) {
        const existing = prev[i];
        if (existing && existing.isEdited) {
          next.push(existing);
        } else {
          next.push({
            dueDate: addMonthsToISO(firstEmiDate || getTodayISO(), i),
            amount: emiVal > 0 ? emiVal : 0,
            isEdited: false,
          });
        }
      }
      return next;
    });
    setEditingIdx(null);
  }, [monthlyEmi, totalInstallments, firstEmiDate]);

  const { totalRepayment, interestAndFees, finalEmiDate } = useMemo(() => {
    const total = draftInstallments.reduce((sum, item) => sum + (item.amount || 0), 0);
    const principal = parseFloat(loanAmount) || 0;
    const interest = Math.max(0, total - principal);
    const lastDate =
      draftInstallments.length > 0
        ? draftInstallments[draftInstallments.length - 1].dueDate
        : '';
    return {
      totalRepayment: total,
      interestAndFees: interest,
      finalEmiDate: lastDate,
    };
  }, [draftInstallments, loanAmount]);

  const startEditRow = (idx: number) => {
    const row = draftInstallments[idx];
    if (!row) return;
    setEditingIdx(idx);
    setEditDate(row.dueDate);
    setEditAmount(String(row.amount));
  };

  const commitEditRow = (idx: number) => {
    const parsedAmt = parseFloat(editAmount);
    if (isNaN(parsedAmt) || parsedAmt < 0) return;
    setDraftInstallments((prev) =>
      prev.map((row, i) =>
        i === idx
          ? {
              dueDate: editDate || row.dueDate,
              amount: parsedAmt,
              isEdited: true,
            }
          : row,
      ),
    );
    setEditingIdx(null);
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!name.trim()) {
      setError('Please enter a Loan Name or Lender.');
      return;
    }
    const principal = parseFloat(loanAmount) || 0;
    if (principal <= 0) {
      setError('Enter a valid Loan Amount greater than ₹0.');
      return;
    }
    const count = Math.floor(Number(totalInstallments) || 0);
    if (count <= 0 || count > 120) {
      setError('Total installments must be between 1 and 120.');
      return;
    }
    const emiVal = parseFloat(monthlyEmi) || 0;
    if (emiVal <= 0 && draftInstallments.every((d) => d.amount <= 0)) {
      setError('Enter a valid Monthly EMI amount.');
      return;
    }
    const recAmt = mode === 'new' ? parseFloat(receivedAmount) || 0 : 0;
    if (mode === 'new' && !receivedMethod) {
      setError('Select how the loan amount was received.');
      return;
    }
    if (mode === 'new' && receivedMethod !== 'Cash' && !creditedBank) {
      setError('Select the bank account where the loan amount was credited.');
      return;
    }
    if (mode === 'new' && recAmt <= 0) {
      setError('Enter a valid Received Amount for a new loan.');
      return;
    }

    onSave({
      mode,
      name: name.trim(),
      loanAmount: principal,
      receivedAmount: recAmt,
      receivedMethod: mode === 'new' ? receivedMethod || undefined : undefined,
      creditedBank:
        mode === 'new' && receivedMethod !== 'Cash' ? creditedBank || undefined : undefined,
      monthlyEmi: emiVal,
      totalInstallments: count,
      firstEmiDate: firstEmiDate || getTodayISO(),
      installments: draftInstallments,
    });
  };

  return (
    <div className="premium-overlay fixed inset-0 z-[70] bg-[#0d151a] flex flex-col safe-top safe-bottom">
      {/* Header */}
      <header className="shrink-0 h-14 px-4 border-b border-emerald-400/15 bg-[#0d151a]/95 backdrop-blur-md flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="min-w-[44px] min-h-[44px] -ml-2 rounded-xl flex items-center justify-center text-slate-200 hover:bg-white/[0.06]"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <h1 className="text-base font-bold text-white">Add Loan / EMI</h1>

        <button
          type="button"
          onClick={() => handleSubmit()}
          className="min-h-[38px] px-4 rounded-xl bg-emerald-400 text-[#0b110e] text-xs font-bold flex items-center gap-1.5 active:scale-95 transition-transform"
        >
          <Check className="w-4 h-4 stroke-[2.5]" />
          Save
        </button>
      </header>

      <form
        onSubmit={handleSubmit}
        className="flex-1 overflow-y-auto px-4 py-4 pb-24"
      >
        <div className="max-w-2xl mx-auto space-y-4">
          {/* Top Segmented Toggle */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#19262b] border border-emerald-400/15">
            <button
              type="button"
              onClick={() => {
                setMode('new');
                setError('');
              }}
              className={`min-h-[44px] px-2 rounded-xl text-xs font-bold transition-colors ${
                mode === 'new'
                  ? 'bg-emerald-400 text-[#0b110e]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              New Loan (Add to Balance)
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('existing');
                setError('');
              }}
              className={`min-h-[44px] px-2 rounded-xl text-xs font-bold transition-colors ${
                mode === 'existing'
                  ? 'bg-blue-400 text-[#0b110e]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Existing / Running Loan
            </button>
          </div>

          {mode === 'existing' ? (
            <div className="rounded-2xl bg-blue-500/[0.09] border border-blue-400/25 p-3.5 flex items-start gap-2.5 text-xs text-blue-200 leading-relaxed">
              <Info className="w-4 h-4 text-blue-300 shrink-0 mt-0.5" />
              <span>
                <strong className="text-white">₹0</strong> will be added to your Total Balance. Only upcoming EMIs are tracked and deducted from your balance when marked Paid.
              </span>
            </div>
          ) : null}

          {error ? (
            <div className="rounded-2xl bg-rose-500/12 border border-rose-500/30 px-3.5 py-2.5 text-xs font-medium text-rose-300">
              {error}
            </div>
          ) : null}

          {/* Core Loan Inputs */}
          <div className="glass-card rounded-3xl p-4 space-y-3.5">
            <div>
              <label className="block text-[11px] font-semibold tracking-wider text-slate-400 uppercase mb-1.5">
                Loan Name / Lender
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError('');
                }}
                placeholder="e.g., HDFC Personal Loan, Navi, Bike EMI"
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0d151a] border border-emerald-400/20 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold tracking-wider text-slate-400 uppercase mb-1.5">
                  Loan Amount ₹
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  value={loanAmount}
                  onChange={(e) => {
                    setLoanAmount(e.target.value);
                    setError('');
                  }}
                  placeholder="0.00"
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0d151a] border border-emerald-400/20 text-sm font-bold text-white tabular-nums placeholder:text-slate-600 focus:outline-none focus:border-emerald-400"
                />
              </div>

              {mode === 'new' ? (
                <div>
                  <label className="block text-[11px] font-semibold tracking-wider text-slate-400 uppercase mb-1.5">
                    Received Amount ₹
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    value={receivedAmount}
                    onChange={(e) => {
                      setReceivedAmountTouched(true);
                      setReceivedAmount(e.target.value);
                      setError('');
                    }}
                    placeholder="0.00"
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0d151a] border border-emerald-400/20 text-sm font-bold text-emerald-300 tabular-nums placeholder:text-slate-600 focus:outline-none focus:border-emerald-400"
                  />
                </div>
              ) : null}
            </div>

            {mode === 'new' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold tracking-wider text-slate-400 uppercase mb-1.5">
                    Received Method
                  </label>
                  <select
                    value={receivedMethod}
                    onChange={(e) => setReceivedMethod(e.target.value as ReceivedMethod | '')}
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0d151a] border border-emerald-400/20 text-sm text-white focus:outline-none focus:border-emerald-400"
                  >
                    <option value="">Select received method</option>
                    {RECEIVED_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                {receivedMethod !== 'Cash' ? (
                  <div>
                    <label className="block text-[11px] font-semibold tracking-wider text-emerald-300/90 uppercase mb-1.5">
                      Credited Bank Account
                    </label>
                    <select
                      value={creditedBank}
                      onChange={(e) => setCreditedBank(e.target.value)}
                      className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0d151a] border border-emerald-400/20 text-sm text-white focus:outline-none focus:border-emerald-400"
                    >
                      <option value="">Select Bank Account</option>
                      {bankAccounts.map((bank) => (
                        <option key={bank} value={bank}>
                          {bank}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* EMI Schedule Inputs */}
          <div className="glass-card rounded-3xl p-4 space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold tracking-wider text-slate-400 uppercase mb-1.5">
                  Monthly EMI ₹
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  value={monthlyEmi}
                  onChange={(e) => {
                    setMonthlyEmi(e.target.value);
                    setError('');
                  }}
                  placeholder="0.00"
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0d151a] border border-emerald-400/20 text-sm font-bold text-white tabular-nums placeholder:text-slate-600 focus:outline-none focus:border-emerald-400"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold tracking-wider text-slate-400 uppercase mb-1.5">
                  Total / Remaining EMIs
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="120"
                  value={totalInstallments}
                  onChange={(e) => {
                    setTotalInstallments(e.target.value);
                    setError('');
                  }}
                  placeholder="6"
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0d151a] border border-emerald-400/20 text-sm font-bold text-white tabular-nums placeholder:text-slate-600 focus:outline-none focus:border-emerald-400"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold tracking-wider text-slate-400 uppercase mb-1.5">
                  First / Next EMI Date
                </label>
                <div className="relative flex items-center justify-between min-h-[46px] px-3 rounded-xl bg-[#0d151a] border border-emerald-400/20">
                  <div className="flex items-center gap-2 text-xs font-semibold text-white tabular-nums">
                    <Calendar className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{formatDisplayDate(firstEmiDate)}</span>
                  </div>
                  <input
                    type="date"
                    value={firstEmiDate}
                    onChange={(e) => setFirstEmiDate(e.target.value)}
                    aria-label="First EMI Date"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Live Schedule Preview Card */}
          <div className="glass-card rounded-3xl p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-white">Schedule Preview</h2>
              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-400/15 text-emerald-300 border border-emerald-400/25 tabular-nums">
                {draftInstallments.length} EMIS
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[#0d151a] border border-emerald-400/15 p-3">
              <div>
                <p className="text-[10px] font-semibold text-slate-400 uppercase">
                  Total repayment
                </p>
                <p className="text-xs sm:text-sm font-bold text-white tabular-nums mt-0.5">
                  {formatINR(totalRepayment)}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold text-slate-400 uppercase">
                  Interest &amp; fees
                </p>
                <p className="text-xs sm:text-sm font-bold text-amber-300 tabular-nums mt-0.5">
                  {formatINR(interestAndFees)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-semibold text-slate-400 uppercase">
                  Final EMI date
                </p>
                <p className="text-xs sm:text-sm font-bold text-emerald-300 tabular-nums mt-0.5">
                  {finalEmiDate ? formatDisplayDate(finalEmiDate) : '—'}
                </p>
              </div>
            </div>

            {draftInstallments.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4">
                Enter Monthly EMI and Total Installments to preview your schedule.
              </p>
            ) : (
              <div className="space-y-2 max-h-[340px] overflow-y-auto pr-0.5">
                {draftInstallments.map((row, idx) => {
                  const isEditing = editingIdx === idx;
                  return (
                    <div
                      key={idx}
                      className="rounded-2xl bg-[#0d151a] border border-white/[0.08] p-3"
                    >
                      {!isEditing ? (
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="px-2 py-0.5 rounded-lg bg-white/[0.06] text-[11px] font-bold text-slate-300 tabular-nums shrink-0">
                              #{idx + 1}/{draftInstallments.length}
                            </span>
                            <span className="text-xs font-medium text-slate-200 tabular-nums truncate">
                              {formatDisplayDate(row.dueDate)}
                            </span>
                            {row.isEdited ? (
                              <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-amber-400/15 text-amber-300 border border-amber-400/25">
                                Edited
                              </span>
                            ) : null}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-sm font-bold text-white tabular-nums">
                              {formatINR(row.amount)}
                            </span>
                            <button
                              type="button"
                              onClick={() => startEditRow(idx)}
                              aria-label={`Edit EMI ${idx + 1}`}
                              className="w-8 h-8 rounded-full bg-white/[0.06] border border-white/10 flex items-center justify-center text-slate-300 hover:text-emerald-300 hover:border-emerald-400/35"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-emerald-300 tabular-nums">
                              Editing #{idx + 1}/{draftInstallments.length}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div className="relative flex items-center min-h-[40px] px-2.5 rounded-xl bg-[#19262b] border border-emerald-400/25">
                              <span className="text-xs text-white tabular-nums">
                                {formatDisplayDate(editDate)}
                              </span>
                              <input
                                type="date"
                                value={editDate}
                                onChange={(e) => setEditDate(e.target.value)}
                                aria-label="Installment Date"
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
                              aria-label="Installment Amount"
                              className="min-h-[40px] px-2.5 rounded-xl bg-[#19262b] border border-emerald-400/25 text-xs font-bold text-white tabular-nums focus:outline-none"
                            />
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingIdx(null)}
                              className="min-h-[34px] px-3 rounded-lg bg-white/[0.06] text-xs text-slate-300"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => commitEditRow(idx)}
                              className="min-h-[34px] px-3 rounded-lg bg-emerald-400 text-[#0b110e] text-xs font-bold"
                            >
                              Apply
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="submit"
            className="w-full min-h-[50px] rounded-2xl bg-emerald-400 text-[#0b110e] font-bold text-sm shadow-lg shadow-emerald-950/50 active:scale-[0.985] transition-transform"
          >
            Save Loan &amp; Schedule
          </button>
        </div>
      </form>
    </div>
  );
};
