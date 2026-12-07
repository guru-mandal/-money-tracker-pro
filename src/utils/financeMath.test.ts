import test from 'node:test';
import assert from 'node:assert/strict';
import { CategoryItem, FinanceAccount, Transaction } from '../types/finance';
import { addMonthsToISO } from './format';
import { calculateAccountBalances, calculateFinancialTotals, calculateMonthlyTotals, removeCustomCategory, renameCustomCategory } from './financeMath';

function tx(overrides: Partial<Transaction> = {}): Transaction {
  return {
    id: 'tx-1', type: 'expense', amount: 100, date: '2026-12-05',
    categoryId: 'exp_food', categoryName: 'Food', notes: '', createdAt: '2026-12-05T10:00:00.000Z',
    ...overrides,
  };
}

test('income and loan proceeds are credits, while credit-card bill is not double-counted as expense', () => {
  const rows = [
    tx({ id: 'salary', type: 'income', amount: 20000, categoryId: 'inc_salary', paymentMethod: 'Cash' }),
    tx({ id: 'loan', type: 'loan_received', amount: 5000, categoryId: 'loan_received', paymentMethod: 'Cash' }),
    tx({ id: 'food', amount: 500, paymentMethod: 'Cash' }),
    tx({ id: 'bill', amount: 300, categoryId: 'exp_credit_card_bill', creditCardName: 'SBM Rupay Credit Card', paymentMethod: 'Cash' }),
  ];
  assert.deepEqual(calculateFinancialTotals(rows, '2026-12'), {
    allTimeIncome: 20000, totalBalance: 24500, currentMonthNet: 24500,
  });
});

test('card purchase increases outstanding and bill payment reduces it while debiting bank', () => {
  const rows = [
    tx({ id: 'purchase', amount: 1200, paymentMethod: 'Credit Card', creditCardName: 'SBM Rupay Credit Card' }),
    tx({ id: 'bill', amount: 700, categoryId: 'exp_credit_card_bill', creditCardName: 'SBM Rupay Credit Card', paymentMethod: 'UPI', bankAccount: 'HDFC Bank' }),
  ];
  const balances = calculateAccountBalances(rows);
  assert.equal(balances.creditCards['SBM Rupay Credit Card'], 500);
  assert.equal(balances.banks['HDFC Bank'], -700);
});

test('custom bank, wallet and credit-card opening balances are included', () => {
  const accounts: FinanceAccount[] = [
    { id: 'b1', name: 'My Bank', type: 'bank', openingBalance: 5000 },
    { id: 'w1', name: 'My Wallet', type: 'wallet', openingBalance: 250 },
    { id: 'c1', name: 'My Card', type: 'credit_card', openingBalance: 1200, creditLimit: 10000 },
  ];
  const balances = calculateAccountBalances([
    tx({ id: 'bank-out', amount: 500, bankAccount: 'My Bank' }),
    tx({ id: 'wallet-out', amount: 50, paymentMethod: 'Wallet', walletName: 'My Wallet' }),
    tx({ id: 'card-spend', amount: 800, paymentMethod: 'Credit Card', creditCardName: 'My Card' }),
  ], accounts);
  assert.equal(balances.banks['My Bank'], 4500);
  assert.equal(balances.wallets['My Wallet'], 200);
  assert.equal(balances.creditCards['My Card'], 2000);
});

test('cash and wallet income/expense update their respective balances', () => {
  const rows = [
    tx({ id: 'cash-in', type: 'income', amount: 900, paymentMethod: 'Cash' }),
    tx({ id: 'cash-out', amount: 250, paymentMethod: 'Cash' }),
    tx({ id: 'wallet-in', type: 'income', amount: 400, paymentMethod: 'Wallet', walletName: 'Amazon Wallet' }),
    tx({ id: 'wallet-out', amount: 150, paymentMethod: 'Wallet', walletName: 'Amazon Wallet' }),
  ];
  const balances = calculateAccountBalances(rows);
  assert.equal(balances.cashBalance, 650);
  assert.equal(balances.wallets['Amazon Wallet'], 250);
});

test('monthly totals ignore transactions outside the requested month', () => {
  const rows = [
    tx({ id: 'dec-income', type: 'income', amount: 1000 }),
    tx({ id: 'nov-expense', amount: 200, date: '2026-11-30' }),
    tx({ id: 'dec-expense', amount: 300 }),
    tx({ id: 'dec-card-bill', amount: 400, categoryId: 'exp_credit_card_bill' }),
  ];
  assert.deepEqual(calculateMonthlyTotals(rows, '2026-12'), { credit: 1000, debit: 300 });
});

test('EMI month generation clamps end-of-month dates safely', () => {
  assert.equal(addMonthsToISO('2026-01-31', 1), '2026-02-28');
  assert.equal(addMonthsToISO('2024-01-31', 1), '2024-02-29');
  assert.equal(addMonthsToISO('2026-12-15', 2), '2027-02-15');
});

test('renaming a custom category updates its historical transaction label', () => {
  const category: CategoryItem = {
    id: 'exp_custom_1', name: 'Coffee', type: 'expense', icon: 'coffee', color: '#ffffff', isCustom: true,
  };
  const rows = [tx({ categoryId: category.id, categoryName: 'Coffee' })];
  const updated = renameCustomCategory([category], rows, category.id, {
    name: 'Cafe', icon: 'utensils', color: '#22c55e',
  });
  assert.ok(updated);
  assert.equal(updated.categories[0].name, 'Cafe');
  assert.equal(updated.transactions[0].categoryName, 'Cafe');
});

test('duplicate custom category names are rejected without changing the ledger', () => {
  const categories: CategoryItem[] = [
    { id: 'c1', name: 'Coffee', type: 'expense', icon: 'coffee', color: '#fff', isCustom: true },
    { id: 'c2', name: 'Tea', type: 'expense', icon: 'coffee', color: '#fff', isCustom: true },
  ];
  assert.equal(renameCustomCategory(categories, [], 'c2', {
    name: ' coffee ', icon: 'coffee', color: '#fff',
  }), null);
});

test('deleting a custom category does not delete transaction history', () => {
  const categories: CategoryItem[] = [
    { id: 'c1', name: 'Coffee', type: 'expense', icon: 'coffee', color: '#fff', isCustom: true },
  ];
  const remaining = removeCustomCategory(categories, 'c1');
  const historical = tx({ categoryId: 'c1', categoryName: 'Coffee' });
  assert.equal(remaining.length, 0);
  assert.equal(historical.categoryName, 'Coffee');
});


test('total balance includes liquid funds only and never subtracts credit-card used debt', () => {
  const accounts: FinanceAccount[] = [
    { id: 'b1', name: 'HDFC', type: 'bank', openingBalance: 100 },
    { id: 'w1', name: 'Wallet', type: 'wallet', openingBalance: 50 },
    { id: 'c1', name: 'Card', type: 'credit_card', openingBalance: 20, creditLimit: 500 },
  ];
  const rows = [
    tx({ id: 'food', amount: 30, bankAccount: 'HDFC', paymentMethod: 'UPI' }),
    tx({ id: 'card-spend', amount: 40, paymentMethod: 'Credit Card', creditCardName: 'Card' }),
    tx({ id: 'card-bill', amount: 10, categoryId: 'exp_credit_card_bill', creditCardName: 'Card', bankAccount: 'HDFC', paymentMethod: 'UPI' }),
  ];
  assert.equal(calculateFinancialTotals(rows, '2026-12', accounts).totalBalance, 110);
});


test('credit-card already-used amount alone cannot make total liquid balance negative', () => {
  const accounts: FinanceAccount[] = [
    { id: 'b1', name: 'Bank', type: 'bank', openingBalance: 0 },
    { id: 'c1', name: 'Card', type: 'credit_card', openingBalance: 1799.46, creditLimit: 5000 },
  ];
  const totals = calculateFinancialTotals([], '2026-12', accounts);
  const balances = calculateAccountBalances([], accounts);
  assert.equal(totals.totalBalance, 0);
  assert.equal(balances.creditCards.Card, 1799.46);
  assert.equal(accounts[1].creditLimit! - balances.creditCards.Card, 3200.54);
});
