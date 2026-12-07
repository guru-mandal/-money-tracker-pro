import {
  BANK_ACCOUNTS,
  CategoryIconName,
  CategoryItem,
  CREDIT_CARDS,
  DEFAULT_FINANCE_ACCOUNTS,
  FinanceAccount,
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
  Transaction,
  WALLET_OPTIONS,
} from '../types/finance';
import { getMonthKeyFromISO } from './format';

export interface FinancialTotals {
  allTimeIncome: number;
  totalBalance: number;
  currentMonthNet: number;
}

export function calculateFinancialTotals(
  transactions: Transaction[],
  currentMonth: string,
  accounts: FinanceAccount[] = DEFAULT_FINANCE_ACCOUNTS,
): FinancialTotals {
  let allTimeIncome = 0;
  let totalCredits = 0;
  let totalDebits = 0;
  let monthCredits = 0;
  let monthDebits = 0;
  for (const tx of transactions) {
    const credit = tx.type === 'income' || tx.type === 'loan_received';
    if (tx.type === 'income') allTimeIncome += tx.amount;
    if (credit) {
      totalCredits += tx.amount;
      if (getMonthKeyFromISO(tx.date) === currentMonth) monthCredits += tx.amount;
    } else if (tx.categoryId !== 'exp_credit_card_bill') {
      totalDebits += tx.amount;
      if (getMonthKeyFromISO(tx.date) === currentMonth) monthDebits += tx.amount;
    }
  }
  // Home "Total Balance" is liquid money only. Credit-card debt is tracked
  // separately and must never reduce cash, bank, or wallet availability.
  const liquidBalances = calculateAccountBalances(transactions, accounts);
  const totalLiquidBalance =
    liquidBalances.cashBalance +
    Object.values(liquidBalances.banks).reduce((sum, balance) => sum + balance, 0) +
    Object.values(liquidBalances.wallets).reduce((sum, balance) => sum + balance, 0);
  return {
    allTimeIncome,
    totalBalance: totalLiquidBalance,
    currentMonthNet: monthCredits - monthDebits,
  };
}

export function calculateMonthlyTotals(transactions: Transaction[], monthKey: string) {
  let credit = 0;
  let debit = 0;
  for (const tx of transactions) {
    if (getMonthKeyFromISO(tx.date) !== monthKey) continue;
    if (tx.type === 'income' || tx.type === 'loan_received') credit += tx.amount;
    else if (tx.categoryId !== 'exp_credit_card_bill') debit += tx.amount;
  }
  return { credit, debit };
}

export function calculateAccountBalances(transactions: Transaction[], accounts: FinanceAccount[] = DEFAULT_FINANCE_ACCOUNTS) {
  const allAccounts = accounts.length ? accounts : DEFAULT_FINANCE_ACCOUNTS;
  const banks: Record<string, number> = Object.fromEntries(allAccounts.filter((account) => account.type === 'bank').map((account) => [account.name, account.openingBalance]));
  const wallets: Record<string, number> = Object.fromEntries(allAccounts.filter((account) => account.type === 'wallet').map((account) => [account.name, account.openingBalance]));
  const creditCards: Record<string, number> = Object.fromEntries(allAccounts.filter((account) => account.type === 'credit_card').map((account) => [account.name, account.openingBalance]));
  let cashBalance = 0;

  for (const tx of transactions) {
    const credit = tx.type === 'income' || tx.type === 'loan_received';
    if (tx.categoryId === 'exp_credit_card_bill' && tx.creditCardName) {
      creditCards[tx.creditCardName] = (creditCards[tx.creditCardName] || 0) - tx.amount;
      if (tx.paymentMethod === 'Cash') cashBalance -= tx.amount;
      else if (tx.paymentMethod === 'Wallet' && tx.walletName) {
        wallets[tx.walletName] = (wallets[tx.walletName] || 0) - tx.amount;
      } else if (tx.bankAccount) {
        banks[tx.bankAccount] = (banks[tx.bankAccount] || 0) - tx.amount;
      }
    } else if (tx.paymentMethod === 'Cash') {
      cashBalance += credit ? tx.amount : -tx.amount;
    } else if (tx.paymentMethod === 'Wallet' && tx.walletName) {
      wallets[tx.walletName] = (wallets[tx.walletName] || 0) + (credit ? tx.amount : -tx.amount);
    } else if (tx.paymentMethod === 'Credit Card' && tx.creditCardName) {
      creditCards[tx.creditCardName] = (creditCards[tx.creditCardName] || 0) + tx.amount;
    } else if (tx.bankAccount) {
      banks[tx.bankAccount] = (banks[tx.bankAccount] || 0) + (credit ? tx.amount : -tx.amount);
    }
  }
  return { banks, wallets, creditCards, cashBalance };
}

export function renameCustomCategory(
  categories: CategoryItem[],
  transactions: Transaction[],
  categoryId: string,
  updates: { name: string; icon: CategoryIconName; color: string },
): { categories: CategoryItem[]; transactions: Transaction[] } | null {
  const target = categories.find((category) => category.id === categoryId);
  const name = updates.name.trim();
  const defaults = target?.type === 'expense' ? DEFAULT_EXPENSE_CATEGORIES : DEFAULT_INCOME_CATEGORIES;
  if (!target || !name || [...categories, ...defaults].some((category) =>
    category.id !== categoryId && category.type === target.type &&
    category.name.trim().toLowerCase() === name.toLowerCase())) return null;
  return {
    categories: categories.map((category) => category.id === categoryId
      ? { ...category, name, icon: updates.icon, color: updates.color }
      : category),
    transactions: transactions.map((tx) => tx.categoryId === categoryId
      ? { ...tx, categoryName: name }
      : tx),
  };
}

export function removeCustomCategory(
  categories: import('../types/finance').CategoryItem[],
  categoryId: string,
): CategoryItem[] {
  return categories.filter((category) => category.id !== categoryId);
}
