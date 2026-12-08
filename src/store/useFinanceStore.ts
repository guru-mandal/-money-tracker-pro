import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { decryptFinanceData, encryptFinanceData, isNativeFinanceStorage } from '../utils/capacitorBridge';
import { calculateAccountBalances, calculateFinancialTotals, calculateMonthlyTotals, removeCustomCategory, renameCustomCategory } from '../utils/financeMath';
import {
  CategoryIconName,
  CategoryItem,
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
  ExpensePaymentMethod,
  FinanceAccount,
  DEFAULT_FINANCE_ACCOUNTS,
  LoanInstallment,
  LoanMode,
  LoanRecord,
  MoneyTrackerBackup,
  ReceivedMethod,
  Transaction,
} from '../types/finance';
import {
  addMonthsToISO,
  formatCompactChannel,
  generateId,
  getCurrentMonthKey,
} from '../utils/format';

const STORAGE_KEY = 'money_tracker_v1_data';
const PREVIOUS_STORAGE_KEY = 'money_tracker_v1_data_previous';
const ENCRYPTED_STORAGE_KEY = 'money_tracker_v1_data_encrypted';
const ENCRYPTED_PREVIOUS_STORAGE_KEY = 'money_tracker_v1_data_encrypted_previous';

interface PersistedState {
  transactions: Transaction[];
  loans: LoanRecord[];
  customCategories: CategoryItem[];
  accounts: FinanceAccount[];
  privacyMasked: boolean;
}

function ensurePrimaryAccount(accounts: FinanceAccount[]): FinanceAccount[] {
  if (accounts.some((account) => account.isPrimary)) return accounts;
  return accounts.map((account, index) => ({ ...account, isPrimary: index === 0 }));
}

const EMPTY_STATE: PersistedState = {
  transactions: [],
  loans: [],
  customCategories: [],
  accounts: DEFAULT_FINANCE_ACCOUNTS,
  privacyMasked: false,
};

function parsePersistedState(raw: string | null): PersistedState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (!parsed || !Array.isArray(parsed.transactions) || !Array.isArray(parsed.loans) ||
        (parsed.customCategories !== undefined && !Array.isArray(parsed.customCategories))) return null;
    return {
      transactions: parsed.transactions,
      loans: parsed.loans,
      customCategories: Array.isArray(parsed.customCategories) ? parsed.customCategories : [],
      accounts: ensurePrimaryAccount(Array.isArray(parsed.accounts) ? parsed.accounts : DEFAULT_FINANCE_ACCOUNTS),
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

  const addFinanceAccount = useCallback((input: Omit<FinanceAccount, 'id' | 'isDefault'>) => {
    const name = input.name.trim();
    if (!name) return { ok: false, message: 'Enter an account name.' };
    if (state.accounts.some((account) => account.type === input.type && account.name.toLowerCase() === name.toLowerCase())) {
      return { ok: false, message: 'An account with this name already exists.' };
    }
    const makePrimary = input.isPrimary === true || !state.accounts.some((account) => account.isPrimary);
    const account: FinanceAccount = { ...input, isPrimary: makePrimary, id: generateId('account'), name, isDefault: false };
    setState((prev) => ({
      ...prev,
      accounts: [...prev.accounts.map((item) => makePrimary ? { ...item, isPrimary: false } : item), account],
    }));
    return { ok: true, message: makePrimary ? 'Account added and set as primary.' : 'Account added.' };
  }, [state.accounts]);

  const updateFinanceAccount = useCallback((id: string, input: Omit<FinanceAccount, 'id' | 'isDefault'>) => {
    const name = input.name.trim();
    if (!name) return { ok: false, message: 'Enter an account name.' };
    if (state.accounts.some((account) => account.id !== id && account.type === input.type && account.name.toLowerCase() === name.toLowerCase())) {
      return { ok: false, message: 'An account with this name already exists.' };
    }
    const existing = state.accounts.find((account) => account.id === id);
    if (!existing) return { ok: false, message: 'Account not found.' };
    const makePrimary = input.isPrimary === true;
    setState((prev) => ({
      ...prev,
      accounts: prev.accounts.map((account) => ({
        ...account,
        ...(account.id === id ? { ...input, name, isPrimary: input.isPrimary ?? account.isPrimary } : {}),
        ...(makePrimary && account.id !== id ? { isPrimary: false } : {}),
      })),
      transactions: prev.transactions.map((tx) => ({
        ...tx,
        bankAccount: existing.type === 'bank' && tx.bankAccount === existing.name ? name : tx.bankAccount,
        walletName: existing.type === 'wallet' && tx.walletName === existing.name ? name : tx.walletName,
        creditCardName: existing.type === 'credit_card' && tx.creditCardName === existing.name ? name : tx.creditCardName,
      })),
      loans: prev.loans.map((loan) => ({
        ...loan,
        creditedBank: existing.type === 'bank' && loan.creditedBank === existing.name ? name : loan.creditedBank,
      })),
    }));
    return { ok: true, message: makePrimary ? 'Primary account updated.' : 'Account updated.' };
  }, [state.accounts]);

  const deleteFinanceAccount = useCallback((id: string) => {
    const existing = state.accounts.find((account) => account.id === id);
    if (!existing) return;
    if (existing.isDefault) return;
    setState((prev) => ({ ...prev, accounts: prev.accounts.filter((account) => account.id !== id) }));
  }, [state.accounts]);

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
      const updated = renameCustomCategory(prev.customCategories, prev.transactions, categoryId, { ...updates, name });
      if (!updated) return prev;
      return { ...prev, customCategories: updated.categories, transactions: updated.transactions };
    });
  }, []);

  const deleteCustomCategory = useCallback((categoryId: string) => {
    setState((prev) => ({
      ...prev,
      customCategories: removeCustomCategory(prev.customCategories, categoryId),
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
    const storage: Record<string, string> = {};
    try {
      for (let index = 0; index < localStorage.length; index += 1) {
        const key = localStorage.key(index);
        if (key) {
          const value = localStorage.getItem(key);
          if (value !== null) storage[key] = value;
        }
      }
    } catch { /* The finance snapshot below remains exportable if storage enumeration is unavailable. */ }

    const data = {
      ...state,
      transactions: state.transactions,
      loans: state.loans,
      accounts: state.accounts,
      creditCards: state.accounts.filter((account) => account.type === 'credit_card'),
      settings: { privacyMasked: state.privacyMasked },
    };
    const payload = {
      version: "2.0",
      exportedAt: new Date().toISOString(),
      storage,
      data,
    };
    const json = JSON.stringify(payload, null, 2);
    if (!json || json === '{}' || json.length < 2) throw new Error('Backup could not be serialized.');
    return json;
  }, [state]);

  const importBackupJson = useCallback(async (rawJson: string): Promise<{ ok: boolean; message: string }> => {
    try {
      if (typeof rawJson !== 'string' || !rawJson.trim()) {
        return { ok: false, message: 'Backup file is empty. Your current data was not changed.' };
      }
      const parsed: unknown = JSON.parse(rawJson.replace(/^\uFEFF/, '').trim());
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return { ok: false, message: 'Invalid backup: expected a JSON object. Your current data was not changed.' };
      }
      const root = parsed as Record<string, unknown>;
      const storage = root.storage && typeof root.storage === 'object' && !Array.isArray(root.storage)
        ? root.storage as Record<string, unknown> : {};
      const wrappedData = root.data && typeof root.data === 'object' && !Array.isArray(root.data)
        ? root.data as Record<string, unknown> : null;

      const parseStored = (value: unknown): unknown => {
        if (typeof value !== 'string') return value;
        try { return JSON.parse(value); } catch { return value; }
      };
      const storedSnapshot = parseStored(storage[STORAGE_KEY]) ?? parseStored(storage[PREVIOUS_STORAGE_KEY]) ?? parseStored(root[STORAGE_KEY]) ?? parseStored(root[PREVIOUS_STORAGE_KEY]);
      const candidate = wrappedData ?? (storedSnapshot && typeof storedSnapshot === 'object'
        ? storedSnapshot as Record<string, unknown> : root);
      const readValue = (key: string): unknown =>
        candidate[key] ?? parseStored(storage[key]) ?? parseStored(storage[`money_tracker_${key}`]);

      const rawTransactions = readValue('transactions');
      const rawLoans = readValue('loans');
      const rawCategories = readValue('customCategories') ?? readValue('categories');
      const rawAccounts = readValue('accounts');
      const rawCreditCards = readValue('creditCards') ?? readValue('cards');
      const rawOpeningBalances = parseStored(readValue('openingBalances'));
      const settings = parseStored(readValue('settings'));
      const privacyMasked = typeof candidate.privacyMasked === 'boolean'
        ? candidate.privacyMasked
        : Boolean(settings && typeof settings === 'object' && (settings as Record<string, unknown>).privacyMasked);

      const transactions = Array.isArray(rawTransactions) ? rawTransactions : [];
      const loans = Array.isArray(rawLoans) ? rawLoans : [];
      const customCategories = Array.isArray(rawCategories) ? rawCategories : [];
      let accounts = Array.isArray(rawAccounts) ? rawAccounts as FinanceAccount[] : [...state.accounts];
      if (Array.isArray(rawCreditCards)) {
        const importedCards = (rawCreditCards as Array<Record<string, unknown>>).map((card, index) => ({
          id: String(card.id ?? `imported_card_${index}`),
          name: String(card.name ?? card.cardName ?? `Credit Card ${index + 1}`),
          type: 'credit_card' as const,
          openingBalance: Number(card.openingBalance ?? card.balance ?? card.usedAmount ?? 0),
          creditLimit: Number(card.creditLimit ?? card.limit ?? 0),
          isDefault: false,
        }));
        const existingIds = new Set(accounts.map((account) => account.id));
        const existingNames = new Set(accounts.filter((account) => account.type === 'credit_card').map((account) => account.name.toLowerCase()));
        accounts = [...accounts, ...importedCards.filter((card) => !existingIds.has(card.id) && !existingNames.has(card.name.toLowerCase()))];
      }
      if (rawOpeningBalances && typeof rawOpeningBalances === 'object' && !Array.isArray(rawOpeningBalances)) {
        const balances = rawOpeningBalances as Record<string, unknown>;
        accounts = accounts.map((account) => {
          const rawBalance = balances[account.id] ?? balances[account.name];
          const balanceValue = rawBalance && typeof rawBalance === 'object'
            ? (rawBalance as Record<string, unknown>).openingBalance ?? (rawBalance as Record<string, unknown>).balance
            : rawBalance;
          const numericBalance = Number(balanceValue);
          return balanceValue !== undefined && Number.isFinite(numericBalance)
            ? { ...account, openingBalance: numericBalance }
            : account;
        });
      }
      const hasFinancePayload = Array.isArray(rawTransactions) || Array.isArray(rawLoans) ||
        Array.isArray(rawAccounts) || Array.isArray(rawCreditCards) || Array.isArray(rawCategories) ||
        (rawOpeningBalances !== null && typeof rawOpeningBalances === 'object');
      if (!hasFinancePayload) {
        return { ok: false, message: 'This JSON does not contain recognizable Money Tracker data. Nothing was changed.' };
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
      const validAccount = (value: unknown): value is FinanceAccount => {
        if (!value || typeof value !== 'object') return false;
        const account = value as Partial<FinanceAccount>;
        return typeof account.id === 'string' && typeof account.name === 'string' &&
          ['bank', 'wallet', 'credit_card'].includes(String(account.type)) &&
          typeof account.openingBalance === 'number' && Number.isFinite(account.openingBalance) &&
          (account.creditLimit === undefined || (typeof account.creditLimit === 'number' &&
            Number.isFinite(account.creditLimit) && account.creditLimit >= 0));
      };
      if (!transactions.every(validTransaction) || !loans.every(validLoan) ||
          !customCategories.every(validCategory) || !accounts.every(validAccount)) {
        return { ok: false, message: 'Backup contains invalid finance records. Your existing data was not changed.' };
      }

      const nextState: PersistedState = {
        transactions: transactions as Transaction[],
        loans: loans as LoanRecord[],
        customCategories: customCategories as CategoryItem[],
        accounts: ensurePrimaryAccount(accounts.length ? accounts : DEFAULT_FINANCE_ACCOUNTS),
        privacyMasked,
      };

      // Restore portable local settings first. Native encrypted finance storage is
      // deliberately re-created from the validated/decrypted finance snapshot below.
      for (const [key, value] of Object.entries(storage)) {
        if (!key) continue;
        // PIN, biometric, recovery and Android App Lock credentials are device-bound.
        // Never replace or erase the credentials already configured on this device.
        if (/(pin|biometric|applock|app_lock|recovery|security)/i.test(key)) continue;
        if ([ENCRYPTED_STORAGE_KEY, ENCRYPTED_PREVIOUS_STORAGE_KEY, STORAGE_KEY, PREVIOUS_STORAGE_KEY].includes(key)) continue;
        const serializedValue = typeof value === 'string' ? value : JSON.stringify(value);
        if (serializedValue !== undefined) localStorage.setItem(key, serializedValue);
      }
      const snapshot = JSON.stringify(nextState);
      if (isNativeFinanceStorage()) {
        const ciphertext = await encryptFinanceData(snapshot);
        const currentCiphertext = localStorage.getItem(ENCRYPTED_STORAGE_KEY);
        if (currentCiphertext) localStorage.setItem(ENCRYPTED_PREVIOUS_STORAGE_KEY, currentCiphertext);
        localStorage.setItem(ENCRYPTED_STORAGE_KEY, ciphertext);
        localStorage.removeItem(STORAGE_KEY);
        localStorage.removeItem(PREVIOUS_STORAGE_KEY);
      } else {
        const previous = localStorage.getItem(STORAGE_KEY);
        if (previous) localStorage.setItem(PREVIOUS_STORAGE_KEY, previous);
        localStorage.setItem(STORAGE_KEY, snapshot);
      }
      writeSequence.current += 1;
      setState(nextState);
      const accountCount = nextState.accounts.length;
      const transactionCount = nextState.transactions.length;
      const loanCount = nextState.loans.length;
      const creditCardCount = nextState.accounts.filter((account) => account.type === 'credit_card').length;
      window.setTimeout(() => window.location.reload(), 500);
      return {
        ok: true,
        message: `Restored: ${transactionCount} transactions, ${loanCount} loans, ${accountCount} accounts, ${creditCardCount} credit cards.`,
      };
    } catch (error) {
      return {
        ok: false,
        message: error instanceof Error && error.message
          ? `Backup restore failed: ${error.message}`
          : 'Could not read this JSON backup. Your current data was not changed.',
      };
    }
  }, [state]);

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
  const { allTimeIncome, totalBalance, currentMonthNet } = useMemo(
    () => calculateFinancialTotals(state.transactions, getCurrentMonthKey(), state.accounts),
    [state.transactions, state.accounts],
  );

  const getMonthlyOverview = useCallback(
    (monthKey: string) => calculateMonthlyTotals(state.transactions, monthKey),
    [state.transactions],
  );

  const accountBalances = useMemo(
    () => calculateAccountBalances(state.transactions, state.accounts),
    [state.transactions, state.accounts],
  );

  const creditCardDue = useMemo(
    () => Object.values(accountBalances.creditCards).reduce((sum, used) => sum + used, 0),
    [accountBalances.creditCards],
  );

  const availableCreditLimit = useMemo(
    () => state.accounts
      .filter((account) => account.type === 'credit_card')
      .reduce((sum, account) => sum + (account.creditLimit ?? 0) - (accountBalances.creditCards[account.name] ?? 0), 0),
    [state.accounts, accountBalances.creditCards],
  );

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
    accounts: state.accounts,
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
    creditCardDue,
    availableCreditLimit,
    togglePrivacyMask,
    addFinanceAccount,
    updateFinanceAccount,
    deleteFinanceAccount,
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
