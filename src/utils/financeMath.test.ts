import test from 'node:test';
import assert from 'node:assert/strict';
import { Transaction } from '../types/finance';
import { addMonthsToISO } from './format';
import { calculateAccountBalances, calculateFinancialTotals, calculateMonthlyTotals } from './financeMath';

function tx(overrides: Partial<Transaction> = {}): Transaction {
  return {
    id: 'tx-1', type: 'expense', amount: 100, date: '2026-12-05',
    categoryId: 'exp_food', categoryName: 'Food', notes: '', createdAt: '2026-12-05T10:00:00.000Z',
    ...overrides,
  };
}

test('income and loan proceeds are credits, while credit-card bill is not double-counted as expense', () => {
  const rows = [
    tx({ id: 'salary', type: 'income', amount: 20000, categoryId: 'inc_salary' }),
    tx({ id: 'loan', type: 'loan_received', amount: 5000, categoryId: 'loan_received' }),
    tx({ id: 'food', amount: 500 }),
    tx({ id: 'bill', amount: 300, categoryId: 'exp_credit_card_bill' }),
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
