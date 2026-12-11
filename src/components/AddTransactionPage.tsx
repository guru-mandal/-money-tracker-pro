import React, { useEffect, useState } from 'react';
import { ArrowLeft, Calendar, ChevronRight, Check } from 'lucide-react';
import {
  CategoryIconName,
  CategoryItem,
  EXPENSE_PAYMENT_METHODS,
  ExpensePaymentMethod,
  PendingEmiPaymentContext,
  RECEIVED_METHODS,
  ReceivedMethod,
  UPI_APPS,
} from '../types/finance';
import { AddTransactionInput } from '../store/useFinanceStore';
import { FinanceAccount, Transaction } from '../types/finance';
import { formatDisplayDate, getTodayISO } from '../utils/format';
import { calculateAccountBalances } from '../utils/financeMath';
import { renderCategoryIcon } from '../utils/icons';
import { ReasonPickerPage } from './ReasonPickerPage';

interface AddTransactionPageProps {
  initialType: 'expense' | 'income';
  initialTransaction?: Transaction | null;
  expenseCategories: CategoryItem[];
  incomeCategories: CategoryItem[];
  accounts: FinanceAccount[];
  transactions: Transaction[];
  pendingEmiContext?: PendingEmiPaymentContext | null;
  reasonPickerOpen: boolean;
  onSetReasonPickerOpen: (open: boolean) => void;
  onAddCustomCategory: (
    name: string,
    type: 'expense' | 'income',
    icon: CategoryIconName,
    color: string,
  ) => CategoryItem;
  onSave: (input: AddTransactionInput) => void;
  onBack: () => void;
}

export const AddTransactionPage: React.FC<AddTransactionPageProps> = ({
  initialType,
  initialTransaction,
  expenseCategories,
  incomeCategories,
  accounts,
  transactions,
  pendingEmiContext,
  reasonPickerOpen,
  onSetReasonPickerOpen,
  onAddCustomCategory,
  onSave,
  onBack,
}) => {
  const [txType, setTxType] = useState<'expense' | 'income'>(
    pendingEmiContext ? 'expense' : initialTransaction?.type === 'income' ? 'income' : initialTransaction?.type === 'expense' ? 'expense' : initialType,
  );
  const [amount, setAmount] = useState<string>(
    pendingEmiContext ? String(pendingEmiContext.amount) : initialTransaction ? String(initialTransaction.amount) : '',
  );
  const [date, setDate] = useState<string>(initialTransaction?.date || getTodayISO());
  const [notes, setNotes] = useState<string>(
    pendingEmiContext
      ? `${pendingEmiContext.loanName} • EMI #${pendingEmiContext.installmentIndex}/${pendingEmiContext.totalInstallments}`
      : initialTransaction?.notes || '',
  );

  const isEmiPayment = Boolean(pendingEmiContext || initialTransaction?.linkedInstallmentId);

  const activeCategories = txType === 'expense' ? expenseCategories : incomeCategories;

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(() => {
    if (pendingEmiContext) return 'exp_loan_emi';
    if (initialTransaction) return initialTransaction.categoryId;
    return initialType === 'expense' ? '' : incomeCategories[0]?.id || '';
  });

  // Expense Payment Fields
  const [expenseMethod, setExpenseMethod] = useState<ExpensePaymentMethod | ''>((initialTransaction?.paymentMethod as ExpensePaymentMethod) || '');
  const [upiApp, setUpiApp] = useState<string>(initialTransaction?.upiApp || '');
  const [expenseBank, setExpenseBank] = useState<string>(initialTransaction?.bankAccount || '');
  const [walletName, setWalletName] = useState<string>(initialTransaction?.walletName || '');
  const [creditCardName, setCreditCardName] = useState<string>(initialTransaction?.creditCardName || '');

  // Income Received Fields
  const [incomeMethod, setIncomeMethod] = useState<ReceivedMethod | ''>((initialTransaction?.paymentMethod as ReceivedMethod) || '');
  const [incomeBank, setIncomeBank] = useState<string>(initialTransaction?.bankAccount || '');

  const bankAccounts = accounts.filter((account) => account.type === 'bank').map((account) => account.name);
  const walletOptions = accounts.filter((account) => account.type === 'wallet').map((account) => account.name);
  const creditCards = accounts.filter((account) => account.type === 'credit_card').map((account) => account.name);
  const [error, setError] = useState<string>('');
  const transactionsForBalance = React.useMemo(
    () => initialTransaction ? transactions.filter((tx) => tx.id !== initialTransaction.id) : transactions,
    [initialTransaction, transactions],
  );

  useEffect(() => {
    if (pendingEmiContext) {
      setTxType('expense');
      setAmount(String(pendingEmiContext.amount));
      setSelectedCategoryId('exp_loan_emi');
      setNotes(
        `${pendingEmiContext.loanName} • EMI #${pendingEmiContext.installmentIndex}/${pendingEmiContext.totalInstallments}`,
      );
    }
  }, [pendingEmiContext]);

  const handleTypeSwitch = (nextType: 'expense' | 'income') => {
    if ((pendingEmiContext || initialTransaction?.linkedInstallmentId) && nextType === 'income') return;
    setTxType(nextType);
    const list = nextType === 'expense' ? expenseCategories : incomeCategories;
    setSelectedCategoryId(nextType === 'expense' ? '' : list[0]?.id || '');
    setError('');
  };

  const activeCategory = activeCategories.find((c) => c.id === selectedCategoryId);
  const isCreditCardBill = txType === 'expense' && activeCategory?.id === 'exp_credit_card_bill';

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const numericAmount = parseFloat(amount);
    if (!numericAmount || numericAmount <= 0) {
      setError('Enter a valid amount greater than ₹0.');
      return;
    }
    if (!activeCategory) {
      setError('Please select a reason.');
      return;
    }
    if (txType === 'expense') {
      if (!expenseMethod) { setError('Select the payment method.'); return; }
      if (expenseMethod === 'UPI' && (!upiApp || !expenseBank)) { setError('Select the UPI app and bank account used for payment.'); return; }
      if (expenseMethod === 'Wallet' && !walletName) { setError('Select the wallet used for payment.'); return; }
      if (expenseMethod === 'Credit Card' && !creditCardName) { setError('Select the credit card used for payment.'); return; }

      // Check the selected source account, excluding the transaction being edited.
      const balanceRows = transactionsForBalance;
      const balances = calculateAccountBalances(balanceRows, accounts);
      let available = 0;
      let sourceLabel = '';
      if (expenseMethod === 'Cash') {
        available = balances.cashBalance;
        sourceLabel = 'Cash';
      } else if (expenseMethod === 'UPI') {
        available = balances.banks[expenseBank] ?? 0;
        sourceLabel = expenseBank;
      } else if (expenseMethod === 'Wallet') {
        available = balances.wallets[walletName] ?? 0;
        sourceLabel = walletName;
      } else {
        const card = accounts.find((account) => account.type === 'credit_card' && account.name === creditCardName);
        const used = balances.creditCards[creditCardName] ?? 0;
        available = card?.creditLimit && card.creditLimit > 0 ? card.creditLimit - used : Number.POSITIVE_INFINITY;
        sourceLabel = creditCardName;
      }
      if (numericAmount > available + 0.000001) {
        setError(Number.isFinite(available)
          ? `Insufficient balance in ${sourceLabel}. Available: ₹${Math.max(0, available).toFixed(2)}. You cannot spend ₹${numericAmount.toFixed(2)}.`
          : 'Insufficient available credit on this card.');
        return;
      }
    }

    if (isCreditCardBill) {
      if (!creditCardName) { setError('Select the credit card whose bill you are paying.'); return; }
      if (!expenseMethod || expenseMethod === 'Credit Card') { setError('Select how you are paying this credit card bill.'); return; }
      if (expenseMethod === 'UPI' && (!upiApp || !expenseBank)) { setError('Select the UPI app and bank account used for payment.'); return; }
      if (expenseMethod === 'Wallet' && !walletName) { setError('Select the wallet used for payment.'); return; }
    }

    if (txType === 'expense') {
      onSave({
        type: 'expense',
        amount: numericAmount,
        date: date || getTodayISO(),
        categoryId: activeCategory.id,
        categoryName: activeCategory.name,
        notes,
        paymentMethod: expenseMethod || undefined,
        upiApp:
          expenseMethod === 'UPI' || expenseMethod === 'Credit Card'
            ? upiApp || undefined
            : undefined,
        bankAccount: expenseMethod === 'UPI' ? expenseBank || undefined : undefined,
        walletName: expenseMethod === 'Wallet' ? walletName || undefined : undefined,
        creditCardName: isCreditCardBill
          ? creditCardName
          : expenseMethod === 'Credit Card' ? creditCardName || undefined : undefined,
        linkedLoanId: pendingEmiContext?.loanId,
        linkedInstallmentId: pendingEmiContext?.installmentId,
      });
    } else {
      onSave({
        type: 'income',
        amount: numericAmount,
        date: date || getTodayISO(),
        categoryId: activeCategory.id,
        categoryName: activeCategory.name,
        notes,
        paymentMethod: incomeMethod || undefined,
        bankAccount:
          incomeMethod === 'Net Banking' ||
          incomeMethod === 'UPI' ||
          incomeMethod === 'Other'
            ? incomeBank || undefined
            : undefined,
      });
    }
  };

  if (reasonPickerOpen) {
    return (
      <ReasonPickerPage
        type={txType}
        categories={activeCategories}
        selectedCategoryId={activeCategory?.id || ''}
        onSelect={(cat) => {
          setSelectedCategoryId(cat.id);
          onSetReasonPickerOpen(false);
        }}
        onAddCustomCategory={onAddCustomCategory}
        onBack={() => onSetReasonPickerOpen(false)}
      />
    );
  }

  return (
    <div className="premium-overlay fixed inset-0 z-[9999] bg-[#0b110e] flex flex-col safe-top safe-bottom">
      {/* Header */}
      <header className="shrink-0 h-14 px-4 border-b border-emerald-400/15 bg-[#0b110e]/95 backdrop-blur-md flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="min-w-[44px] min-h-[44px] -ml-2 rounded-xl flex items-center justify-center text-slate-200 hover:bg-white/[0.06]"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <h1 className="text-base font-bold text-white">
          {initialTransaction ? 'Edit Transaction' : txType === 'expense' ? 'Add Expense' : 'Add Income'}
        </h1>

        <button
          type="button"
          onClick={() => handleSubmit()}
          className="min-h-[38px] px-4 rounded-xl bg-emerald-400 text-[#0b110e] text-xs font-bold flex items-center gap-1.5 active:scale-95 transition-transform"
        >
          <Check className="w-4 h-4 stroke-[2.5]" />
          {initialTransaction ? 'Update' : 'Save'}
        </button>
      </header>

      {/* Scrollable Body */}
      <form
        onSubmit={handleSubmit}
        className="flex-1 overflow-y-auto px-4 py-4 pb-24"
      >
        <div className="max-w-xl mx-auto space-y-4">
          {!isEmiPayment ? (
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#111b16] border border-emerald-400/15">
              <button
                type="button"
                onClick={() => handleTypeSwitch('expense')}
                className={`min-h-[42px] rounded-xl text-xs font-bold transition-colors ${
                  txType === 'expense'
                    ? 'bg-rose-500 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Expense
              </button>
              <button
                type="button"
                disabled={Boolean(pendingEmiContext || initialTransaction?.linkedInstallmentId)}
                onClick={() => handleTypeSwitch('income')}
                className={`min-h-[42px] rounded-xl text-xs font-bold transition-colors ${
                  txType === 'income'
                    ? 'bg-emerald-400 text-[#0b110e]'
                    : pendingEmiContext || initialTransaction?.linkedInstallmentId
                    ? 'text-slate-600 cursor-not-allowed'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Income
              </button>
            </div>
          ) : null}

          {pendingEmiContext ? (
            <div className="rounded-2xl bg-blue-500/10 border border-blue-400/25 px-3.5 py-2.5 text-xs text-blue-200">
              Paying <span className="font-semibold text-white">{pendingEmiContext.loanName}</span> · Installment{' '}
              <span className="font-semibold tabular-nums">
                #{pendingEmiContext.installmentIndex}/{pendingEmiContext.totalInstallments}
              </span>
            </div>
          ) : null}

          {error ? (
            <div className="rounded-2xl bg-rose-500/12 border border-rose-500/30 px-3.5 py-2.5 text-xs font-medium text-rose-300">
              {error}
            </div>
          ) : null}

          {/* Large Tabular Amount Input */}
          <div className="glass-card rounded-3xl p-4">
            <label className="block text-[11px] font-semibold tracking-wider text-slate-400 uppercase mb-2">
              Amount (₹)
            </label>
            <div className="flex items-center gap-2">
              <span
                className={`text-3xl font-bold ${
                  txType === 'expense' ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                ₹
              </span>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  setError('');
                }}
                placeholder="0.00"
                className="w-full bg-transparent text-3xl sm:text-4xl font-bold text-white tabular-nums placeholder:text-slate-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Reason Selector Card */}
          <button
            type="button"
            onClick={() => onSetReasonPickerOpen(true)}
            className="w-full glass-card rounded-2xl p-3.5 flex items-center justify-between gap-3 hover:border-emerald-400/35 active:scale-[0.99] transition-all"
          >
            <div className="flex items-center gap-3">
              <div
                className="w-11 h-11 rounded-full flex items-center justify-center border shrink-0"
                style={{
                  backgroundColor: `${activeCategory?.color || '#4ade80'}1c`,
                  borderColor: `${activeCategory?.color || '#4ade80'}40`,
                  color: activeCategory?.color || '#4ade80',
                }}
              >
                {renderCategoryIcon(activeCategory?.icon || 'more-horizontal', 'w-5 h-5')}
              </div>
              <div className="text-left">
                <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                  Reason
                </p>
                <p className="text-sm font-bold text-white">
                  {activeCategory?.name || 'Select Reason'}
                </p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400" />
          </button>

          {/* Date Picker (dd MMM yyyy display) */}
          <div className="glass-card rounded-2xl p-3.5">
            <label className="block text-[11px] font-semibold tracking-wider text-slate-400 uppercase mb-1.5">
              Date
            </label>
            <div className="relative flex items-center justify-between min-h-[44px] px-3 rounded-xl bg-[#0b110e] border border-emerald-400/15">
              <div className="flex items-center gap-2.5 text-sm font-semibold text-white tabular-nums">
                <Calendar className="w-4 h-4 text-emerald-400" />
                <span>{formatDisplayDate(date)}</span>
              </div>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                aria-label="Transaction Date"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              <span className="text-[11px] text-emerald-400 font-medium">Change</span>
            </div>
          </div>

          {/* Conditional Payment / Received Method */}
          {txType === 'expense' ? (
            <div className="glass-card rounded-2xl p-4 space-y-3.5">
              {isCreditCardBill ? (
                <div>
                  <label className="block text-[11px] font-semibold tracking-wider text-emerald-300/90 uppercase mb-1.5">
                    CREDIT CARD BILL FOR
                  </label>
                  <select
                    value={creditCardName}
                    onChange={(e) => setCreditCardName(e.target.value)}
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0b110e] border border-emerald-400/20 text-sm text-white focus:outline-none focus:border-emerald-400"
                  >
                    <option value="">Select Credit Card</option>
                    {creditCards.map((card) => <option key={card} value={card}>{card}</option>)}
                  </select>
                </div>
              ) : null}
              <div>
                <label className="block text-[11px] font-semibold tracking-wider text-slate-400 uppercase mb-1.5">
                  Payment Method
                </label>
                <select
                  value={expenseMethod}
                  onChange={(e) => {
                    const val = e.target.value as ExpensePaymentMethod | '';
                    setExpenseMethod(val);
                    setError('');
                  }}
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0b110e] border border-emerald-400/20 text-sm text-white focus:outline-none focus:border-emerald-400"
                >
                  <option value="">Select payment method</option>
                  {EXPENSE_PAYMENT_METHODS.filter((method) => !isCreditCardBill || method !== 'Credit Card').map((method) => (
                    <option key={method} value={method}>
                      {method}
                    </option>
                  ))}
                </select>
              </div>

              {/* UPI -> UPI APPS + PAID FROM • BANK */}
              {expenseMethod === 'UPI' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-[11px] font-semibold tracking-wider text-emerald-300/90 uppercase mb-1.5">
                      UPI APPS
                    </label>
                    <select
                      value={upiApp}
                      onChange={(e) => setUpiApp(e.target.value)}
                      className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0b110e] border border-emerald-400/20 text-sm text-white focus:outline-none focus:border-emerald-400"
                    >
                      <option value="">Select UPI App</option>
                      {UPI_APPS.map((app) => (
                        <option key={app} value={app}>
                          {app}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold tracking-wider text-emerald-300/90 uppercase mb-1.5">
                      PAID FROM • BANK
                    </label>
                    <select
                      value={expenseBank}
                      onChange={(e) => setExpenseBank(e.target.value)}
                      className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0b110e] border border-emerald-400/20 text-sm text-white focus:outline-none focus:border-emerald-400"
                    >
                      <option value="">Select Bank Account</option>
                      {bankAccounts.map((bank) => (
                        <option key={bank} value={bank}>
                          {bank}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : null}

              {/* Wallet -> ONLY SELECT WALLET */}
              {expenseMethod === 'Wallet' ? (
                <div className="pt-1">
                  <label className="block text-[11px] font-semibold tracking-wider text-emerald-300/90 uppercase mb-1.5">
                    SELECT WALLET
                  </label>
                  <select
                    value={walletName}
                    onChange={(e) => setWalletName(e.target.value)}
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0b110e] border border-emerald-400/20 text-sm text-white focus:outline-none focus:border-emerald-400"
                  >
                    <option value="">Select Wallet</option>
                    {walletOptions.map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              {/* Credit Card -> SELECT CREDIT CARD + UPI APPS */}
              {expenseMethod === 'Credit Card' && !isCreditCardBill ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-[11px] font-semibold tracking-wider text-emerald-300/90 uppercase mb-1.5">
                      SELECT CREDIT CARD
                    </label>
                    <select
                      value={creditCardName}
                      onChange={(e) => setCreditCardName(e.target.value)}
                      className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0b110e] border border-emerald-400/20 text-sm text-white focus:outline-none focus:border-emerald-400"
                    >
                      <option value="">Select Credit Card</option>
                      {creditCards.map((card) => (
                        <option key={card} value={card}>
                          {card}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold tracking-wider text-emerald-300/90 uppercase mb-1.5">
                      UPI APPS
                    </label>
                    <select
                      value={upiApp}
                      onChange={(e) => setUpiApp(e.target.value)}
                      className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0b110e] border border-emerald-400/20 text-sm text-white focus:outline-none focus:border-emerald-400"
                    >
                      <option value="">Select UPI App (Optional)</option>
                      {UPI_APPS.map((app) => (
                        <option key={app} value={app}>
                          {app}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="glass-card rounded-2xl p-4 space-y-3.5">
              <div>
                <label className="block text-[11px] font-semibold tracking-wider text-slate-400 uppercase mb-1.5">
                  Amount Received Method
                </label>
                <select
                  value={incomeMethod}
                  onChange={(e) => {
                    const val = e.target.value as ReceivedMethod | '';
                    setIncomeMethod(val);
                  }}
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0b110e] border border-emerald-400/20 text-sm text-white focus:outline-none focus:border-emerald-400"
                >
                  <option value="">Select received method</option>
                  {RECEIVED_METHODS.map((method) => (
                    <option key={method} value={method}>
                      {method}
                    </option>
                  ))}
                </select>
              </div>

              {(incomeMethod === 'Net Banking' ||
                incomeMethod === 'UPI' ||
                incomeMethod === 'Other') && (
                <div className="pt-1">
                  <label className="block text-[11px] font-semibold tracking-wider text-emerald-300/90 uppercase mb-1.5">
                    CREDITED TO • BANK
                  </label>
                  <select
                    value={incomeBank}
                    onChange={(e) => setIncomeBank(e.target.value)}
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0b110e] border border-emerald-400/20 text-sm text-white focus:outline-none focus:border-emerald-400"
                  >
                    <option value="">Select Bank Account</option>
                    {bankAccounts.map((bank) => (
                      <option key={bank} value={bank}>
                        {bank}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {/* Notes Input */}
          <div className="glass-card rounded-2xl p-4">
            <label className="block text-[11px] font-semibold tracking-wider text-slate-400 uppercase mb-1.5">
              Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional description or merchant name..."
              className="w-full rounded-xl bg-[#0b110e] border border-emerald-400/15 p-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400 resize-none"
            />
          </div>

          <button
            type="submit"
            className="w-full min-h-[50px] rounded-2xl bg-emerald-400 text-[#0b110e] font-bold text-sm shadow-lg shadow-emerald-950/50 active:scale-[0.985] transition-transform"
          >
            {txType === 'expense' ? 'Save Expense' : 'Save Income'}
          </button>
        </div>
      </form>
    </div>
  );
};
