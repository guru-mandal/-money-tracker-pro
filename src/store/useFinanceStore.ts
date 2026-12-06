import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { decryptFinanceData, encryptFinanceData, isNativeFinanceStorage } from '../utils/capacitorBridge';
import {
  BANK_ACCOUNTS,
  CategoryIconName,
  CategoryItem,
  CREDIT_CARDS,
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
  ExpensePaymentMethod,
  LoanInstallment,
  LoanMode,
  LoanRecord,
  MoneyTrackerBackup,
  ReceivedMethod,
  Transaction,
  WALLET_OPTIONS,
} from '../types/finance';
import {
  addMonthsToISO,
  formatCompactChannel,
  generateId,
  getCurrentMonthKey,
  getMonthKeyFromISO,
} from '../utils/format';

const STORAGE_KEY = 'money_tracker_v1_data';
const PREVIOUS_STORAGE_KEY = 'money_tracker_v1_data_previous';
const ENCRYPTED_STORAGE_KEY = 'money_tracker_v1_data_encrypted';
const ENCRYPTED_PREVIOUS_STORAGE_KEY = 'money_tracker_v1_data_encrypted_previous';

interface PersistedState {
  transactions: Transaction[];
  loans: LoanRecord[];
  customCategories: CategoryItem[];
  privacyMasked: boolean;
}

const EMPTY_STATE: PersistedState = {
  transactions: [],
  loans: [],
  customCategories: [],
  privacyMasked: false,
};

function parsePersistedState(raw: string | null): PersistedState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (!parsed || !Array.isArray(parsed.transactions) || !Array.isArray(parsed.loans) ||
        !Array.isArray(parsed.customCategories)) return null;
    return {
      transactions: parsed.transactions,
      loans: parsed.loans,
      customCategories: parsed.customCategories,
      privacyMasked: Boolean(parsed.privacyMasked),
    };
  } catch {
    return null;
  }
}

function loadFromStorage(): PersistedState {
  try {
    const current = parsePersistedState(localStorage.getItem(STORAGE_KEY));
    if (current) return current;
    const previousRaw = localStorage.getItem(PREVIOUS_STORAGE_KEY);
    const previous = parsePersistedState(previousRaw);
    if (previous) {
      localStorage.setItem(STORAGE_KEY, previousRaw as string);
      return previous;
    }
  } catch {
    // Storage may be unavailable in private browsing or when device space is exhausted.
  }
  return EMPTY_STATE;
}

export interface AddTransactionInput {
  type: 'expense' | 'income';
  amount: number;
  date: string;
  categoryId: string;
  categoryName: string;
  notes: string;
  paymentMethod?: ExpensePaymentMethod | ReceivedMethod;
  upiApp?: string;
  bankAccount?: string;
  walletName?: string;
  creditCardName?: string;
  linkedLoanId?: string;
  linkedInstallmentId?: string;
}

export interface AddLoanInput {
  mode: LoanMode;
  name: string;
  loanAmount: number;
  receivedAmount: number;
  receivedMethod?: ReceivedMethod;
  creditedBank?: string;
  monthlyEmi: number;
  totalInstallments: number;
  firstEmiDate: string;
  installments: Array<{
    dueDate: string;
    amount: number;
    isEdited?: boolean;
  }>;
}

export function useFinanceStore() {
  const [state, setState] = useState<PersistedState>(EMPTY_STATE);
  const [isHydrated, setIsHydrated] = useState(false);
  const [storageError, setStorageError] = useState('');
  const writeSequence = useRef(0);

  useEffect(() => {
    let active = true;
    const hydrate = async () => {
      try {
        if (isNativeFinanceStorage()) {
          const encrypted = localStorage.getItem(ENCRYPTED_STORAGE_KEY);
          const encryptedPrevious = localStorage.getItem(ENCRYPTED_PREVIOUS_STORAGE_KEY);
          if (encrypted) {
            try {
              const parsed = parsePersistedState(await decryptFinanceData(encrypted));
              if (!parsed) throw new Error('Encrypted finance data has an invalid structure.');
              if (active) setState(parsed);
            } catch (primaryError) {
              if (!encryptedPrevious) throw primaryError;
              const fallback = parsePersistedState(await decryptFinanceData(encryptedPrevious));
              if (!fallback) throw primaryError;
              if (active) {
                setState(fallback);
                localStorage.setItem(ENCRYPTED_STORAGE_KEY, encryptedPrevious);
              }
            }
          } else {
            const legacy = parsePersistedState(localStorage.getItem(STORAGE_KEY)) ||
              parsePersistedState(localStorage.getItem(PREVIOUS_STORAGE_KEY));
            if (legacy) {
              const ciphertext = await encryptFinanceData(JSON.stringify(legacy));
              if (!active) return;
              localStorage.setItem(ENCRYPTED_STORAGE_KEY, ciphertext);
              localStorage.removeItem(STORAGE_KEY);
              localStorage.removeItem(PREVIOUS_STORAGE_KEY);
              setState(legacy);
            } else if (localStorage.getItem(STORAGE_KEY) || localStorage.getItem(PREVIOUS_STORAGE_KEY)) {
              throw new Error('Old finance data could not be read. Existing files were kept untouched.');
            }
          }
        } else {
          setState(loadFromStorage());
        }
        if (active) setIsHydrated(true);
      } catch (error) {
        if (active) setStorageError(error instanceof Error ? error.message : 'Secure finance storage is unavailable.');
      }
    };
    void hydrate();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!isHydrated || storageError) return;
    const snapshot = JSON.stringify(state);
    if (isNativeFinanceStorage()) {
      const sequence = ++writeSequence.current;
      void encryptFinanceData(snapshot).then((ciphertext) => {
        if (sequence !== writeSequence.current) return;
        const previous = localStorage.getItem(ENCRYPTED_STORAGE_KEY);
        if (previous && previous !== ciphertext) {
          localStorage.setItem(ENCRYPTED_PREVIOUS_STORAGE_KEY, previous);
        }
        localStorage.setItem(ENCRYPTED_STORAGE_KEY, ciphertext);
        localStorage.removeItem(STORAGE_KEY);
        localStorage.removeItem(PREVIOUS_STORAGE_KEY);
      }).catch((error) => {
        if (sequence === writeSequence.current) {
          setStorageError(error instanceof Error ? error.message : 'Could not save encrypted finance data.');
        }
      });
      return;
    }
    try {
      const previousSnapshot = localStorage.getItem(STORAGE_KEY);
      if (previousSnapshot && previousSnapshot !== snapshot) {
        localStorage.setItem(PREVIOUS_STORAGE_KEY, previousSnapshot);
      }
      localStorage.setItem(STORAGE_KEY, snapshot);
    } catch {
      setStorageError('Local storage is full or unavailable. Export a backup before continuing.');
    }
  }, [state, isHydrated, storageError]);

  const expenseCategories = useMemo(
    () => [
      ...DEFAULT_EXPENSE_CATEGORIES,
      ...state.customCategories.filter((c) => c.type === 'expense'),
    ],
    [state.customCategories],
  );

  const incomeCategories = useMemo(
    () => [
      ...DEFAULT_INCOME_CATEGORIES,
      ...state.customCategories.filter((c) => c.type === 'income'),
    ],
    [state.customCategories],
  );

  const allCategories = useMemo(
    () => [...expenseCategories, ...incomeCategories],
    [expenseCategories, incomeCategories],
  );

  const togglePrivacyMask = useCallback(() => {
    setState((prev) => ({ ...prev, privacyMasked: !prev.privacyMasked }));
  }, []);

  const addCustomCategory = useCallback(
    (name: string, type: 'expense' | 'income', icon: CategoryIconName, color: string): CategoryItem => {
      const created: CategoryItem = {
        id: generateId(type === 'expense' ? 'exp_custom' : 'inc_custom'),
        name: name.trim(),
        type,
        icon,
        color,
        isCustom: true,
      };
      setState((prev) => ({
        ...prev,
        customCategories: [...prev.customCategories, created],
      }));
      return created;
    },
    [],
  );

  const updateCustomCategory = useCallback((
    categoryId: string,
    updates: { name: string; icon: CategoryIconName; color: string },
  ) => {
    const name = updates.name.trim();
    if (!name) return;
    setState((prev) => {
      const target = prev.customCategories.find((category) => category.id === categoryId);
      if (!target || prev.customCategories.some((category) =>
        category.id !== categoryId && category.type === target.type &&
        category.name.trim().toLowerCase() === name.toLowerCase())) return prev;
      return {
        ...prev,
        customCategories: prev.customCategories.map((category) =>
          category.id === categoryId ? { ...category, name, icon: updates.icon, color: updates.color } : category),
        transactions: prev.transactions.map((tx) =>
          tx.categoryId === categoryId ? { ...tx, categoryName: name } : tx),
      };
    });
  }, []);

  const deleteCustomCategory = useCallback((categoryId: string) => {
    setState((prev) => ({
      ...prev,
      customCategories: prev.customCategories.filter((category) => category.id !== categoryId),
    }));
  }, []);

  const addTransaction = useCallback((input: AddTransactionInput): Transaction => {
    const newTx: Transaction = {
      id: generateId('tx'),
      type: input.type,
      amount: Number(input.amount),
      date: input.date,
      categoryId: input.categoryId,
      categoryName: input.categoryName,
      notes: input.notes.trim(),
      paymentMethod: input.paymentMethod,
      upiApp: input.upiApp,
      bankAccount: input.bankAccount,
      walletName: input.walletName,
      creditCardName: input.creditCardName,
      linkedLoanId: input.linkedLoanId,
      linkedInstallmentId: input.linkedInstallmentId,
      createdAt: new Date().toISOString(),
    };

    const paidViaText =
      formatCompactChannel([
        input.paymentMethod,
        input.creditCardName,
        input.walletName,
        input.upiApp,
        input.bankAccount,
      ]) || 'Direct';

    setState((prev) => {
      let nextLoans = prev.loans;
      if (input.linkedLoanId && input.linkedInstallmentId) {
        nextLoans = prev.loans.map((loan) => {
          if (loan.id !== input.linkedLoanId) return loan;
          return {
            ...loan,
            installments: loan.installments.map((inst) => {
              if (inst.id !== input.linkedInstallmentId) return inst;
              return {
                ...inst,
                status: 'paid',
                paidDate: input.date,
                paidVia: paidViaText,
                paidTxId: newTx.id,
              };
            }),
          };
        });
      }

      return {
        ...prev,
        transactions: [newTx, ...prev.transactions],
        loans: nextLoans,
      };
    });

    return newTx;
  }, []);

  const updateTransaction = useCallback((txId: string, input: AddTransactionInput) => {
    const paidViaText =
      formatCompactChannel([
        input.paymentMethod,
        input.creditCardName,
        input.walletName,
        input.upiApp,
        input.bankAccount,
      ]) || 'Direct';

    setState((prev) => {
      const existing = prev.transactions.find((tx) => tx.id === txId);
      if (!existing || existing.type === 'loan_received') return prev;

      const updated: Transaction = {
        ...existing,
        type: input.type,
        amount: Number(input.amount),
        date: input.date,
        categoryId: input.categoryId,
        categoryName: input.categoryName,
        notes: input.notes.trim(),
        paymentMethod: input.paymentMethod,
        upiApp: input.upiApp,
        bankAccount: input.bankAccount,
        walletName: input.walletName,
        creditCardName: input.creditCardName,
      };

      const nextLoans = existing.linkedLoanId && existing.linkedInstallmentId
        ? prev.loans.map((loan) => loan.id !== existing.linkedLoanId ? loan : ({
            ...loan,
            installments: loan.installments.map((inst) => inst.id !== existing.linkedInstallmentId ? inst : ({
              ...inst,
              amount: Number(input.amount),
              paidDate: input.date,
              paidVia: paidViaText,
            })),
          }))
        : prev.loans;

      return {
        ...prev,
        transactions: prev.transactions.map((tx) => tx.id === txId ? updated : tx),
        loans: nextLoans,
      };
    });
  }, []);

  const deleteTransaction = useCallback((txId: string) => {
    setState((prev) => {
      const target = prev.transactions.find((t) => t.id === txId);
      if (!target) return prev;

      if (target.type === 'loan_received' && target.linkedLoanId) {
        return {
          ...prev,
          loans: prev.loans.filter((loan) => loan.id !== target.linkedLoanId),
          transactions: prev.transactions.filter((tx) => tx.linkedLoanId !== target.linkedLoanId),
        };
      }

      const nextTransactions = prev.transactions.filter((t) => t.id !== txId);
      let nextLoans = prev.loans;

      if (target.linkedLoanId && target.linkedInstallmentId) {
        nextLoans = prev.loans.map((loan) => {
          if (loan.id !== target.linkedLoanId) return loan;
          return {
            ...loan,
            installments: loan.installments.map((inst) => {
              if (inst.id !== target.linkedInstallmentId) return inst;
              return {
                ...inst,
                status: 'pending',
                paidDate: undefined,
                paidVia: undefined,
                paidTxId: undefined,
              };
            }),
          };
        });
      }

      return {
        ...prev,
        transactions: nextTransactions,
        loans: nextLoans,
      };
    });
  }, []);

  const addLoan = useCallback((input: AddLoanInput): LoanRecord => {
    const loanId = generateId('loan');
    const installments: LoanInstallment[] = input.installments.map((row, idx) => ({
      id: generateId('emi'),
      index: idx + 1,
      dueDate: row.dueDate || addMonthsToISO(input.firstEmiDate, idx),
      amount: Number(row.amount),
      isEdited: Boolean(row.isEdited),
      status: 'pending',
    }));

    const totalRepayment = installments.reduce((sum, item) => sum + item.amount, 0);
    const interestAndFees = Math.max(0, totalRepayment - input.loanAmount);

    let receivedTx: Transaction | undefined;
    if (input.mode === 'new' && input.receivedAmount > 0) {
      receivedTx = {
        id: generateId('tx'),
        type: 'loan_received',
        amount: Number(input.receivedAmount),
        date: input.firstEmiDate ? input.firstEmiDate : new Date().toISOString().slice(0, 10),
        categoryId: 'loan_received',
        categoryName: 'Loan Received',
        notes: `Loan Received • ${input.name.trim()}`,
        paymentMethod: input.receivedMethod,
        bankAccount: input.receivedMethod === 'Cash' ? undefined : input.creditedBank,
        linkedLoanId: loanId,
        loanPrincipal: input.loanAmount,
        loanInterest: interestAndFees,
        createdAt: new Date().toISOString(),
      };
      // Use today's date for the loan disbursement transaction so it shows accurately in current month
      const now = new Date();
      receivedTx.date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
        now.getDate(),
      ).padStart(2, '0')}`;
    }

    const loanRecord: LoanRecord = {
      id: loanId,
      mode: input.mode,
      name: input.name.trim(),
      loanAmount: Number(input.loanAmount),
      receivedAmount: input.mode === 'new' ? Number(input.receivedAmount) : 0,
      receivedMethod: input.mode === 'new' ? input.receivedMethod : undefined,
      creditedBank:
        input.mode === 'new' && input.receivedMethod !== 'Cash' ? input.creditedBank : undefined,
      monthlyEmi: Number(input.monthlyEmi),
      totalInstallments: installments.length,
      firstEmiDate: input.firstEmiDate,
      installments,
      receivedTxId: receivedTx?.id,
      createdAt: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      loans: [loanRecord, ...prev.loans],
      transactions: receivedTx ? [receivedTx, ...prev.transactions] : prev.transactions,
    }));

    return loanRecord;
  }, []);

  const updateLoanInstallment = useCallback(
    (loanId: string, installmentId: string, dueDate: string, amount: number) => {
      setState((prev) => ({
        ...prev,
        loans: prev.loans.map((loan) => {
          if (loan.id !== loanId) return loan;
          return {
            ...loan,
            installments: loan.installments.map((inst) => {
              if (inst.id !== installmentId) return inst;
              return {
                ...inst,
                dueDate,
                amount: Number(amount),
                isEdited: true,
              };
            }),
          };
        }),
      }));
    },
    [],
  );

  const revertPaidInstallment = useCallback((loanId: string, installmentId: string) => {
    setState((prev) => {
      const loan = prev.loans.find((l) => l.id === loanId);
      const inst = loan?.installments.find((i) => i.id === installmentId);
      const txIdToRemove = inst?.paidTxId;

      return {
        ...prev,
        transactions: txIdToRemove
          ? prev.transactions.filter((t) => t.id !== txIdToRemove)
          : prev.transactions,
        loans: prev.loans.map((l) => {
          if (l.id !== loanId) return l;
          return {
            ...l,
            installments: l.installments.map((i) => {
              if (i.id !== installmentId) return i;
              return {
                ...i,
                status: 'pending',
                paidDate: undefined,
                paidVia: undefined,
                paidTxId: undefined,
              };
            }),
          };
        }),
      };
    });
  }, []);

  const deleteLoan = useCallback((loanId: string) => {
    setState((prev) => ({
      ...prev,
      loans: prev.loans.filter((l) => l.id !== loanId),
      transactions: prev.transactions.filter((t) => t.linkedLoanId !== loanId),
    }));
  }, []);

  const exportBackupJson = useCallback((): string => {
    const payload: MoneyTrackerBackup = {
      version: 2,
      exportedAt: new Date().toISOString(),
      transactions: state.transactions,
      loans: state.loans,
      customCategories: state.customCategories,
      privacyMasked: state.privacyMasked,
    };
    return JSON.stringify(payload, null, 2);
  }, [state]);

  const importBackupJson = useCallback((rawJson: string): { ok: boolean; message: string } => {
    try {
      const parsed = JSON.parse(rawJson) as Partial<MoneyTrackerBackup>;
      if (!parsed || ![1, 2].includes(Number(parsed.version)) ||
          !Array.isArray(parsed.transactions) || !Array.isArray(parsed.loans) ||
          (parsed.customCategories !== undefined && !Array.isArray(parsed.customCategories))) {
        return { ok: false, message: 'Invalid backup version or file structure. Your current data was not changed.' };
      }

      const validTransaction = (value: unknown): value is Transaction => {
        if (!value || typeof value !== 'object') return false;
        const tx = value as Partial<Transaction>;
        return typeof tx.id === 'string' && tx.id.length > 0 &&
          ['expense', 'income', 'loan_received'].includes(String(tx.type)) &&
          typeof tx.amount === 'number' && Number.isFinite(tx.amount) && tx.amount > 0 &&
          typeof tx.date === 'string' && typeof tx.categoryId === 'string' &&
          typeof tx.categoryName === 'string' && typeof tx.notes === 'string' &&
          typeof tx.createdAt === 'string';
      };
      const validLoan = (value: unknown): value is LoanRecord => {
        if (!value || typeof value !== 'object') return false;
        const loan = value as Partial<LoanRecord>;
        return typeof loan.id === 'string' && typeof loan.name === 'string' &&
          typeof loan.loanAmount === 'number' && Number.isFinite(loan.loanAmount) &&
          typeof loan.monthlyEmi === 'number' && Number.isFinite(loan.monthlyEmi) &&
          typeof loan.firstEmiDate === 'string' && Array.isArray(loan.installments) &&
          loan.installments.every((item) => item && typeof item.id === 'string' &&
            typeof item.index === 'number' && typeof item.dueDate === 'string' &&
            typeof item.amount === 'number' && Number.isFinite(item.amount) &&
            ['pending', 'paid'].includes(item.status));
      };
      const validCategory = (value: unknown): value is CategoryItem => {
        if (!value || typeof value !== 'object') return false;
        const category = value as Partial<CategoryItem>;
        return typeof category.id === 'string' && typeof category.name === 'string' &&
          ['expense', 'income'].includes(String(category.type)) &&
          typeof category.icon === 'string' && typeof category.color === 'string';
      };

      if (!parsed.transactions.every(validTransaction) || !parsed.loans.every(validLoan) ||
          (parsed.customCategories && !parsed.customCategories.every(validCategory))) {
        return { ok: false, message: 'Backup contains invalid transaction, loan, EMI or category records. Nothing was restored.' };
      }

      const nextState: PersistedState = {
        transactions: parsed.transactions,
        loans: parsed.loans,
        customCategories: parsed.customCategories || [],
        privacyMasked: Boolean(parsed.privacyMasked),
      };
      setState(nextState);
      return {
        ok: true,
        message: `Restored ${nextState.transactions.length} transactions and ${nextState.loans.length} loans with EMI schedules and custom categories.`,
      };
    } catch {
      return { ok: false, message: 'Could not parse backup JSON. Your current data was not changed.' };
    }
  }, []);

  const resetAllData = useCallback(() => {
    setState(EMPTY_STATE);
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(PREVIOUS_STORAGE_KEY);
      localStorage.removeItem(ENCRYPTED_STORAGE_KEY);
      localStorage.removeItem(ENCRYPTED_PREVIOUS_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  // Financial aggregates
  const { allTimeIncome, totalBalance, currentMonthNet } = useMemo(() => {
    const currentMonth = getCurrentMonthKey();
    let incomeSum = 0;
    let totalCredits = 0;
    let totalDebits = 0;
    let monthCredits = 0;
    let monthDebits = 0;

    for (const tx of state.transactions) {
      const isCredit = tx.type === 'income' || tx.type === 'loan_received';
      if (tx.type === 'income') {
        incomeSum += tx.amount;
      }
      if (isCredit) {
        totalCredits += tx.amount;
        if (getMonthKeyFromISO(tx.date) === currentMonth) {
          monthCredits += tx.amount;
        }
      } else if (tx.categoryId !== 'exp_credit_card_bill') {
        // Paying a card bill is a transfer against an existing card liability, not a second expense.
        totalDebits += tx.amount;
        if (getMonthKeyFromISO(tx.date) === currentMonth) {
          monthDebits += tx.amount;
        }
      }
    }

    return {
      allTimeIncome: incomeSum,
      totalBalance: totalCredits - totalDebits,
      currentMonthNet: monthCredits - monthDebits,
    };
  }, [state.transactions]);

  const getMonthlyOverview = useCallback(
    (monthKey: string) => {
      let credit = 0;
      let debit = 0;
      for (const tx of state.transactions) {
        if (getMonthKeyFromISO(tx.date) !== monthKey) continue;
        if (tx.type === 'income' || tx.type === 'loan_received') {
          credit += tx.amount;
        } else if (tx.categoryId !== 'exp_credit_card_bill') {
          debit += tx.amount;
        }
      }
      return { credit, debit };
    },
    [state.transactions],
  );

  const accountBalances = useMemo(() => {
    const banks: Record<string, number> = {};
    for (const b of BANK_ACCOUNTS) banks[b] = 0;

    const wallets: Record<string, number> = {};
    for (const w of WALLET_OPTIONS) wallets[w] = 0;

    const creditCards: Record<string, number> = {};
    for (const c of CREDIT_CARDS) creditCards[c] = 0;

    let cashBalance = 0;

    for (const tx of state.transactions) {
      const isCredit = tx.type === 'income' || tx.type === 'loan_received';
      if (tx.categoryId === 'exp_credit_card_bill' && tx.creditCardName) {
        // A bill payment reduces the selected card's outstanding spend and debits its funding source.
        creditCards[tx.creditCardName] = (creditCards[tx.creditCardName] || 0) - tx.amount;
        if (tx.paymentMethod === 'Cash') cashBalance -= tx.amount;
        else if (tx.paymentMethod === 'Wallet' && tx.walletName) wallets[tx.walletName] = (wallets[tx.walletName] || 0) - tx.amount;
        else if (tx.bankAccount) banks[tx.bankAccount] = (banks[tx.bankAccount] || 0) - tx.amount;
      } else if (tx.paymentMethod === 'Cash') {
        cashBalance += isCredit ? tx.amount : -tx.amount;
      } else if (tx.paymentMethod === 'Wallet' && tx.walletName) {
        wallets[tx.walletName] = (wallets[tx.walletName] || 0) + (isCredit ? tx.amount : -tx.amount);
      } else if (tx.paymentMethod === 'Credit Card' && tx.creditCardName) {
        // Card purchases increase the outstanding amount.
        creditCards[tx.creditCardName] = (creditCards[tx.creditCardName] || 0) + tx.amount;
      } else if (tx.bankAccount) {
        banks[tx.bankAccount] = (banks[tx.bankAccount] || 0) + (isCredit ? tx.amount : -tx.amount);
      }
    }

    return { banks, wallets, creditCards, cashBalance };
  }, [state.transactions]);

  const sortedTransactions = useMemo(
    () =>
      [...state.transactions].sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.createdAt.localeCompare(a.createdAt);
      }),
    [state.transactions],
  );

  return {
    isHydrated,
    storageError,
    customCategories: state.customCategories,
    transactions: sortedTransactions,
    loans: state.loans,
    expenseCategories,
    incomeCategories,
    allCategories,
    privacyMasked: state.privacyMasked,
    allTimeIncome,
    totalBalance,
    currentMonthNet,
    accountBalances,
    togglePrivacyMask,
    addCustomCategory,
    updateCustomCategory,
    deleteCustomCategory,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    addLoan,
    updateLoanInstallment,
    revertPaidInstallment,
    deleteLoan,
    getMonthlyOverview,
    exportBackupJson,
    importBackupJson,
    resetAllData,
  };
}
