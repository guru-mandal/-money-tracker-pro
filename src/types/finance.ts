export type TransactionType = 'expense' | 'income' | 'loan_received';

export type ExpensePaymentMethod = 'UPI' | 'Wallet' | 'Credit Card' | 'Cash';
export type ReceivedMethod = 'Net Banking' | 'UPI' | 'Cash' | 'Other';

export const UPI_APPS = [
  'GPay',
  'PhonePe',
  'MobiKwik',
  'Paytm',
  'Amazon Pay',
  'Navi',
  'CRED',
  'BHIM',
  'Jupiter',
] as const;

export const BANK_ACCOUNTS = [
  'Canara Bank',
  'Bank of India',
  'HDFC Bank',
  'Airtel Payments Bank',
  'Jio Payments Bank',
  'Punjab National Bank',
  'State Bank of India',
  'NSDL Payments Bank',
] as const;

export const WALLET_OPTIONS = [
  'Amazon Wallet',
  'PhonePe Wallet',
  'Jupiter Pot',
  'MobiKwik Wallet',
] as const;

export const CREDIT_CARDS = [
  'SBM Rupay Credit Card',
  'Utkarsh Wish Credit Card',
] as const;

export const EXPENSE_PAYMENT_METHODS: ExpensePaymentMethod[] = [
  'UPI',
  'Wallet',
  'Credit Card',
  'Cash',
];

export const RECEIVED_METHODS: ReceivedMethod[] = [
  'Net Banking',
  'UPI',
  'Cash',
  'Other',
];

export type CategoryIconName =
  | 'utensils'
  | 'cookie'
  | 'shopping-cart'
  | 'droplets'
  | 'apple'
  | 'carrot'
  | 'wine'
  | 'cigarette'
  | 'shopping-bag'
  | 'package'
  | 'shirt'
  | 'sparkles'
  | 'smartphone'
  | 'zap'
  | 'plane'
  | 'home'
  | 'heart-pulse'
  | 'stethoscope'
  | 'baby'
  | 'send'
  | 'banknote'
  | 'landmark'
  | 'credit-card'
  | 'more-horizontal'
  | 'briefcase'
  | 'laptop'
  | 'building-2'
  | 'award'
  | 'badge-percent'
  | 'trending-up'
  | 'rotate-ccw'
  | 'gift'
  | 'key-round'
  | 'wallet'
  | 'car'
  | 'graduation-cap'
  | 'film'
  | 'coffee';

export interface CategoryItem {
  id: string;
  name: string;
  type: 'expense' | 'income';
  icon: CategoryIconName;
  color: string;
  isCustom?: boolean;
}

export const DEFAULT_EXPENSE_CATEGORIES: CategoryItem[] = [
  { id: 'exp_food', name: 'Food', type: 'expense', icon: 'utensils', color: '#f97316' },
  { id: 'exp_snacks', name: 'Snacks', type: 'expense', icon: 'cookie', color: '#f59e0b' },
  { id: 'exp_grocery', name: 'Grocery', type: 'expense', icon: 'shopping-cart', color: '#84cc16' },
  { id: 'exp_personal_water', name: 'Personal Water', type: 'expense', icon: 'droplets', color: '#38bdf8' },
  { id: 'exp_fruits', name: 'Fruits', type: 'expense', icon: 'apple', color: '#ef4444' },
  { id: 'exp_vegetables', name: 'Vegetables', type: 'expense', icon: 'carrot', color: '#22c55e' },
  { id: 'exp_alcohol', name: 'Alcohol', type: 'expense', icon: 'wine', color: '#a855f7' },
  { id: 'exp_cigarettes', name: 'Cigarettes', type: 'expense', icon: 'cigarette', color: '#94a3b8' },
  { id: 'exp_shopping', name: 'Shopping', type: 'expense', icon: 'shopping-bag', color: '#ec4899' },
  { id: 'exp_online_orders', name: 'Online Orders', type: 'expense', icon: 'package', color: '#fb923c' },
  { id: 'exp_clothing', name: 'Clothing', type: 'expense', icon: 'shirt', color: '#818cf8' },
  { id: 'exp_beauty', name: 'Beauty', type: 'expense', icon: 'sparkles', color: '#f472b6' },
  { id: 'exp_phone', name: 'Phone', type: 'expense', icon: 'smartphone', color: '#60a5fa' },
  { id: 'exp_recharge', name: 'Recharge', type: 'expense', icon: 'zap', color: '#eab308' },
  { id: 'exp_travel', name: 'Travel', type: 'expense', icon: 'plane', color: '#2dd4bf' },
  { id: 'exp_room_rent', name: 'Room Rent', type: 'expense', icon: 'home', color: '#fb7185' },
  { id: 'exp_health', name: 'Health', type: 'expense', icon: 'heart-pulse', color: '#f43f5e' },
  { id: 'exp_medical', name: 'Medical', type: 'expense', icon: 'stethoscope', color: '#ef4444' },
  { id: 'exp_kids', name: 'Kids', type: 'expense', icon: 'baby', color: '#fbbf24' },
  { id: 'exp_send_money', name: 'Send Money', type: 'expense', icon: 'send', color: '#34d399' },
  { id: 'exp_cash_withdrawal', name: 'Cash Withdrawal', type: 'expense', icon: 'banknote', color: '#4ade80' },
  { id: 'exp_loan_emi', name: 'Loan EMI', type: 'expense', icon: 'landmark', color: '#60a5fa' },
  { id: 'exp_credit_card_bill', name: 'Credit Card Bill', type: 'expense', icon: 'credit-card', color: '#c084fc' },
  { id: 'exp_other', name: 'Other', type: 'expense', icon: 'more-horizontal', color: '#94a3b8' },
];

export const DEFAULT_INCOME_CATEGORIES: CategoryItem[] = [
  { id: 'inc_salary', name: 'Salary', type: 'income', icon: 'briefcase', color: '#4ade80' },
  { id: 'inc_freelance', name: 'Freelance', type: 'income', icon: 'laptop', color: '#34d399' },
  { id: 'inc_business', name: 'Business', type: 'income', icon: 'building-2', color: '#2dd4bf' },
  { id: 'inc_bonus', name: 'Bonus', type: 'income', icon: 'award', color: '#facc15' },
  { id: 'inc_cashback', name: 'Cashback', type: 'income', icon: 'badge-percent', color: '#22c55e' },
  { id: 'inc_investment', name: 'Investment', type: 'income', icon: 'trending-up', color: '#38bdf8' },
  { id: 'inc_refund', name: 'Refund', type: 'income', icon: 'rotate-ccw', color: '#a3e635' },
  { id: 'inc_gift', name: 'Gift', type: 'income', icon: 'gift', color: '#f472b6' },
  { id: 'inc_rent_received', name: 'Rent Received', type: 'income', icon: 'key-round', color: '#60a5fa' },
  { id: 'inc_other', name: 'Other', type: 'income', icon: 'more-horizontal', color: '#94a3b8' },
];

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  date: string; // ISO YYYY-MM-DD
  categoryId: string;
  categoryName: string;
  notes: string;
  // Payment/Received channel metadata
  paymentMethod?: ExpensePaymentMethod | ReceivedMethod;
  upiApp?: string;
  bankAccount?: string;
  walletName?: string;
  creditCardName?: string;
  // Loan linkage
  linkedLoanId?: string;
  linkedInstallmentId?: string;
  loanPrincipal?: number;
  loanInterest?: number;
  createdAt: string;
}

export interface LoanInstallment {
  id: string;
  index: number; // 1-based
  dueDate: string; // ISO YYYY-MM-DD
  amount: number;
  isEdited?: boolean;
  status: 'pending' | 'paid';
  paidDate?: string;
  paidVia?: string;
  paidTxId?: string;
}

export type LoanMode = 'new' | 'existing';

export interface LoanRecord {
  id: string;
  mode: LoanMode;
  name: string;
  loanAmount: number;
  receivedAmount: number;
  receivedMethod?: ReceivedMethod;
  creditedBank?: string;
  monthlyEmi: number;
  totalInstallments: number;
  firstEmiDate: string; // ISO YYYY-MM-DD
  installments: LoanInstallment[];
  receivedTxId?: string;
  createdAt: string;
}

export type FinanceAccountType = 'bank' | 'wallet' | 'credit_card';

export interface FinanceAccount {
  id: string;
  name: string;
  type: FinanceAccountType;
  openingBalance: number;
  creditLimit?: number;
  isDefault?: boolean;
  isPrimary?: boolean;
}

export const DEFAULT_FINANCE_ACCOUNTS: FinanceAccount[] = [
  ...BANK_ACCOUNTS.map((name, index) => ({ id: `bank_${index}`, name, type: 'bank' as const, openingBalance: 0, isDefault: true, isPrimary: index === 0 })),
  ...WALLET_OPTIONS.map((name, index) => ({ id: `wallet_${index}`, name, type: 'wallet' as const, openingBalance: 0, isDefault: true })),
  ...CREDIT_CARDS.map((name, index) => ({ id: `card_${index}`, name, type: 'credit_card' as const, openingBalance: 0, creditLimit: 0, isDefault: true })),
];

export interface MoneyTrackerBackup {
  version: number;
  exportedAt: string;
  transactions: Transaction[];
  loans: LoanRecord[];
  customCategories: CategoryItem[];
  accounts?: FinanceAccount[];
  privacyMasked?: boolean;
}

export type MainTab = 'home' | 'emi' | 'history' | 'more';

export interface PendingEmiPaymentContext {
  loanId: string;
  installmentId: string;
  loanName: string;
  installmentIndex: number;
  totalInstallments: number;
  amount: number;
}
