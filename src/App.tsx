import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  CalendarClock,
  Eye,
  EyeOff,
  History,
  Home,
  LayoutGrid,
  Plus,
  UserCircle2,
  Wallet,
} from 'lucide-react';
import { AddLoanPage } from './components/AddLoanPage';
import { AccountSetupPage } from './components/AccountSetupPage';
import { AddTransactionPage } from './components/AddTransactionPage';
import { EmiManagerView } from './components/EmiManagerView';
import { HistoryView } from './components/HistoryView';
import { HomeView } from './components/HomeView';
import { LoanScheduleDrawer } from './components/LoanScheduleDrawer';
import { MoreView } from './components/MoreView';
import { QuickAddSheet } from './components/QuickAddSheet';
import { TransactionBreakdownDrawer } from './components/TransactionBreakdownDrawer';
import { useFinanceStore } from './store/useFinanceStore';
import { AppLockGate } from './components/AppLockScreen';
import { MainTab, PendingEmiPaymentContext, Transaction } from './types/finance';
import {
  configureNativeStatusBar,
  subscribeAndroidBackButton,
} from './utils/capacitorBridge';

// Best-effort short tap feedback; unsupported WebViews simply skip it.
function tapFeedback() {
  try { if (typeof navigator.vibrate === 'function') navigator.vibrate(8); } catch { /* optional feedback */ }
}

const NAVIGATION_STORAGE_KEY = 'money-tracker.navigation.v1';
type SavedNavigation = {
  activeTab: MainTab;
  accountSetupOpen: boolean;
  quickAddOpen: boolean;
  addTxMode: 'expense' | 'income' | null;
  addLoanOpen: boolean;
  selectedTxId: string | null;
  activeLoanId: string | null;
};

const VALID_TABS: MainTab[] = ['home', 'emi', 'history', 'more'];

function readSavedNavigation(): SavedNavigation {
  const fallback: SavedNavigation = {
    activeTab: 'home',
    accountSetupOpen: false,
    quickAddOpen: false,
    addTxMode: null,
    addLoanOpen: false,
    selectedTxId: null,
    activeLoanId: null,
  };
  try {
    const raw = window.localStorage.getItem(NAVIGATION_STORAGE_KEY);
    if (!raw) return fallback;
    const saved = JSON.parse(raw) as Partial<SavedNavigation>;
    return {
      activeTab: VALID_TABS.includes(saved.activeTab as MainTab)
        ? (saved.activeTab as MainTab)
        : 'home',
      accountSetupOpen: saved.accountSetupOpen === true,
      quickAddOpen: saved.quickAddOpen === true,
      addTxMode: saved.addTxMode === 'expense' || saved.addTxMode === 'income'
        ? saved.addTxMode
        : null,
      addLoanOpen: saved.addLoanOpen === true,
      selectedTxId: typeof saved.selectedTxId === 'string' ? saved.selectedTxId : null,
      activeLoanId: typeof saved.activeLoanId === 'string' ? saved.activeLoanId : null,
    };
  } catch {
    return fallback;
  }
}

function FinanceApp() {
  const store = useFinanceStore();
  const backupFileRef = useRef<HTMLInputElement | null>(null);
  const [backupToast, setBackupToast] = useState('');
  const openBackupFilePicker = () => {
    (window as Window & { __isSystemFilePickerOpen?: boolean }).__isSystemFilePickerOpen = true;
    if (backupFileRef.current) { backupFileRef.current.value = ''; backupFileRef.current.click(); }
  };
  const handleBackupFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    (window as Window & { __isSystemFilePickerOpen?: boolean }).__isSystemFilePickerOpen = false;
    input.value = '';
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.json')) { setBackupToast('Please select a valid .json backup file.'); return; }
    if (file.size <= 0 || file.size > 25 * 1024 * 1024) { setBackupToast(file.size <= 0 ? 'Selected backup file is empty.' : 'Backup file exceeds 25 MB.'); return; }
    const reader = new FileReader();
    reader.onerror = () => setBackupToast('Android could not read this file. Please try again from Downloads.');
    reader.onload = async () => {
      const raw = typeof reader.result === 'string' ? reader.result.replace(/^\uFEFF/, '').trim() : '';
      if (!raw) { setBackupToast('Selected backup file is empty or unreadable.'); return; }
      setBackupToast('Restoring backup…');
      const result = await store.importBackupJson(raw);
      setBackupToast(result.message);
      if (!result.ok) window.setTimeout(() => setBackupToast(''), 5000);
    };
    reader.readAsText(file);
  };
  const [initialNavigation] = useState(readSavedNavigation);

  const [activeTab, setActiveTab] = useState<MainTab>(initialNavigation.activeTab);
  const [quickAddOpen, setQuickAddOpen] = useState(initialNavigation.quickAddOpen);

  // Full-screen overlay states
  const [addTxMode, setAddTxMode] = useState<'expense' | 'income' | null>(initialNavigation.addTxMode);
  const [reasonPickerOpen, setReasonPickerOpen] = useState(false);
  const [pendingEmiContext, setPendingEmiContext] =
    useState<PendingEmiPaymentContext | null>(null);
  const [addLoanOpen, setAddLoanOpen] = useState(initialNavigation.addLoanOpen);
  const [accountSetupOpen, setAccountSetupOpen] = useState(initialNavigation.accountSetupOpen);

  // Drawers
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(
    () => store.transactions.find((tx) => tx.id === initialNavigation.selectedTxId) || null,
  );
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [activeLoanId, setActiveLoanId] = useState<string | null>(initialNavigation.activeLoanId);

  const activeLoan = activeLoanId
    ? store.loans.find((l) => l.id === activeLoanId) || null
    : null;

  // Keep latest navigation state in ref for hardware Android back button handler
  const backStateRef = useRef({
    reasonPickerOpen,
    addTxMode,
    addLoanOpen,
    selectedTx,
    activeLoanId,
    quickAddOpen,
    activeTab,
    accountSetupOpen,
  });

  backStateRef.current = {
    reasonPickerOpen,
    addTxMode,
    addLoanOpen,
    selectedTx,
    activeLoanId,
    quickAddOpen,
    activeTab,
    accountSetupOpen,
  };

  // Persist only navigation/UI state. Finance records and calculations remain
  // owned by the existing finance store and are never rewritten here.
  useEffect(() => {
    try {
      const navigation: SavedNavigation = {
        activeTab,
        accountSetupOpen,
        quickAddOpen,
        addTxMode,
        addLoanOpen,
        selectedTxId: selectedTx?.id || null,
        activeLoanId,
      };
      window.localStorage.setItem(NAVIGATION_STORAGE_KEY, JSON.stringify(navigation));
    } catch {
      // Navigation persistence is best-effort when browser storage is unavailable.
    }
  }, [
    activeTab,
    accountSetupOpen,
    quickAddOpen,
    addTxMode,
    addLoanOpen,
    selectedTx,
    activeLoanId,
  ]);

  useEffect(() => {
    const resetPickerFlag = () => {
      window.setTimeout(() => {
        (window as Window & { __isSystemFilePickerOpen?: boolean }).__isSystemFilePickerOpen = false;
      }, 1000);
    };
    window.addEventListener('focus', resetPickerFlag);
    return () => window.removeEventListener('focus', resetPickerFlag);
  }, []);

  // Resolve saved entity IDs after the finance store has hydrated.
  useEffect(() => {
    if (!initialNavigation.selectedTxId || selectedTx) return;
    const restoredTransaction = store.transactions.find(
      (tx) => tx.id === initialNavigation.selectedTxId,
    );
    if (restoredTransaction) setSelectedTx(restoredTransaction);
  }, [initialNavigation.selectedTxId, selectedTx, store.transactions]);

  useEffect(() => {
    if (!store.isHydrated || !activeLoanId) return;
    if (!store.loans.some((loan) => loan.id === activeLoanId)) setActiveLoanId(null);
  }, [activeLoanId, store.isHydrated, store.loans]);

  useEffect(() => {
    configureNativeStatusBar();

    const unsubscribe = subscribeAndroidBackButton(() => {
      const s = backStateRef.current;
      if (s.accountSetupOpen) {
        setAccountSetupOpen(false);
        return true;
      }
      if (s.reasonPickerOpen) {
        setReasonPickerOpen(false);
        return true;
      }
      if (s.addTxMode !== null) {
        setAddTxMode(null);
        setPendingEmiContext(null);
        setEditingTx(null);
        return true;
      }
      if (s.addLoanOpen) {
        setAddLoanOpen(false);
        return true;
      }
      if (s.selectedTx !== null) {
        setSelectedTx(null);
        return true;
      }
      if (s.activeLoanId !== null) {
        setActiveLoanId(null);
        return true;
      }
      if (s.quickAddOpen) {
        setQuickAddOpen(false);
        return true;
      }
      if (s.activeTab !== 'home') {
        setActiveTab('home');
        return true;
      }
      return false;
    });

    return unsubscribe;
  }, []);

  const handleOpenExpense = () => {
    setQuickAddOpen(false);
    setPendingEmiContext(null);
    setReasonPickerOpen(false);
    setAddTxMode('expense');
  };

  const handleOpenIncome = () => {
    setQuickAddOpen(false);
    setPendingEmiContext(null);
    setReasonPickerOpen(false);
    setAddTxMode('income');
  };

  const handleOpenLoan = () => {
    setQuickAddOpen(false);
    setAddLoanOpen(true);
  };

  if (store.storageError || !store.isHydrated) {
    return (
      <div className="min-h-screen bg-[#0b110e] text-white flex items-center justify-center p-6">
        <section className="max-w-md w-full rounded-3xl border border-emerald-400/20 bg-[#111b16] p-6 text-center">
          <h1 className="text-lg font-bold">Money Tracker Secure Storage</h1>
          <p className="mt-3 text-sm text-slate-300">
            {store.storageError || 'Unlocking encrypted finance records…'}
          </p>
          {store.storageError ? (
            <p className="mt-3 text-xs text-amber-300">
              Your saved data has not been cleared. Do not uninstall the app or clear its storage. Export or recover your data before attempting a reset.
            </p>
          ) : null}
        </section>
      </div>
    );
  }

  return (
    <div className="premium-shell min-h-screen text-slate-100 flex flex-col safe-top">
      {/* Slim Top Header */}
      <header className="premium-header sticky top-0 z-30 h-16 px-4 backdrop-blur-lg">
        <div className="max-w-5xl mx-auto h-full flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5"><span className="premium-brand-icon"><Wallet size={20}/></span><div><h1 className="text-base font-extrabold tracking-tight text-white">Money Tracker</h1><p className="text-[10px] font-medium tracking-wide text-emerald-200/60">YOUR MONEY, IN FOCUS</p></div></div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={store.togglePrivacyMask}
              aria-label={store.privacyMasked ? 'Show amounts' : 'Hide amounts'}
              title={store.privacyMasked ? 'Show amounts' : 'Hide amounts'}
              className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-300 hover:text-emerald-300 hover:bg-white/[0.05] transition-colors"
            >
              {store.privacyMasked ? (
                <EyeOff className="w-5 h-5 text-emerald-400" />
              ) : (
                <Eye className="w-5 h-5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setAccountSetupOpen(true)}
              aria-label="Account Setup"
              title="Account Setup"
              className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center transition-colors ${
                activeTab === 'more'
                  ? 'text-emerald-400 bg-emerald-400/10'
                  : 'text-slate-300 hover:text-emerald-300 hover:bg-white/[0.05]'
              }`}
            >
              <UserCircle2 className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Scrollable Content */}
      <main key={activeTab} className="premium-page flex-1 w-full max-w-5xl mx-auto px-4 pt-5 pb-28">
        {activeTab === 'home' ? (
          <HomeView
            totalBalance={store.totalBalance}
            accounts={store.accounts}
            accountBalances={store.accountBalances}
            currentMonthNet={store.currentMonthNet}
            transactions={store.transactions}
            categories={store.allCategories}
            loans={store.loans}
            masked={store.privacyMasked}
            onSelectTransaction={(tx) => setSelectedTx(tx)}
            onOpenQuickAdd={() => setQuickAddOpen(true)}
            onViewAllHistory={() => setActiveTab('history')}
          />
        ) : null}

        {activeTab === 'emi' ? (
          <EmiManagerView
            loans={store.loans}
            masked={store.privacyMasked}
            onSelectLoan={(loanId) => setActiveLoanId(loanId)}
            onAddLoan={() => setAddLoanOpen(true)}
          />
        ) : null}

        {activeTab === 'history' ? (
          <HistoryView
            transactions={store.transactions}
            categories={store.allCategories}
            loans={store.loans}
            masked={store.privacyMasked}
            onSelectTransaction={(tx) => setSelectedTx(tx)}
            onAddEntry={() => setQuickAddOpen(true)}
          />
        ) : null}

        {activeTab === 'more' ? (
          <MoreView
            accountBalances={store.accountBalances}
            transactionCount={store.transactions.length}
            customCategories={store.customCategories}
            accounts={store.accounts}
            onAddFinanceAccount={store.addFinanceAccount}
            onUpdateFinanceAccount={store.updateFinanceAccount}
            onDeleteFinanceAccount={store.deleteFinanceAccount}
            onUpdateCustomCategory={store.updateCustomCategory}
            onDeleteCustomCategory={store.deleteCustomCategory}
            loanCount={store.loans.length}
            masked={store.privacyMasked}
            onExportJson={store.exportBackupJson}
            onImportJson={store.importBackupJson}
            onPickImportFile={openBackupFilePicker}
            onResetAll={store.resetAllData}
          />
        ) : null}
      </main>

      {accountSetupOpen ? (
        <AccountSetupPage
          accounts={store.accounts}
          balances={store.accountBalances}
          masked={store.privacyMasked}
          onUpdate={store.updateFinanceAccount}
          onAdd={store.addFinanceAccount}
          onBack={() => setAccountSetupOpen(false)}
        />
      ) : null}

      {/* Upgraded "+" Glassmorphic Action Sheet */}
      <QuickAddSheet
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        onChooseExpense={handleOpenExpense}
        onChooseIncome={handleOpenIncome}
        onChooseLoan={handleOpenLoan}
      />

      {/* Pinned 5-Item Bottom Navigation Bar */}
      <nav
        aria-label="Primary navigation"
        className="premium-nav fixed bottom-0 left-0 right-0 z-40 backdrop-blur-xl safe-bottom"
      >
        <div className="max-w-lg mx-auto h-[72px] px-3 grid grid-cols-5 items-center">
          {/* 1. Home */}
          <button
            type="button"
            aria-current={activeTab === 'home' ? 'page' : undefined}
            onClick={() => {
              tapFeedback();
              setQuickAddOpen(false);
              setActiveTab('home');
            }}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
              activeTab === 'home' ? 'premium-nav-active text-emerald-300' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Home className="w-5 h-5" />
            <span className="text-[10px] font-semibold tracking-tight">Home</span>
          </button>

          {/* 2. EMI */}
          <button
            type="button"
            aria-current={activeTab === 'emi' ? 'page' : undefined}
            onClick={() => {
              tapFeedback();
              setQuickAddOpen(false);
              setActiveTab('emi');
            }}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
              activeTab === 'emi' ? 'premium-nav-active text-emerald-300' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <CalendarClock className="w-5 h-5" />
            <span className="text-[10px] font-semibold tracking-tight">EMI</span>
          </button>

          {/* 3. Center Elevated "+" Action Button */}
          <div className="flex items-center justify-center">
            <button
              type="button"
              aria-label={quickAddOpen ? 'Close quick add' : 'Quick add transaction or loan'}
              onClick={() => { tapFeedback(); setQuickAddOpen((prev) => !prev); }}
              className={`premium-add -mt-5 w-14 h-14 rounded-[21px] flex items-center justify-center shadow-lg transition-all duration-200 active:scale-95 border ${
                quickAddOpen
                  ? 'bg-rose-500 text-white border-rose-300/40 rotate-45 shadow-rose-950/60'
                  : 'bg-emerald-400 text-[#0b110e] border-emerald-200/40 rotate-0 shadow-emerald-950/70'
              }`}
            >
              <Plus className="w-6 h-6 stroke-[2.5]" />
            </button>
          </div>

          {/* 4. History */}
          <button
            type="button"
            aria-current={activeTab === 'history' ? 'page' : undefined}
            onClick={() => {
              tapFeedback();
              setQuickAddOpen(false);
              setActiveTab('history');
            }}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
              activeTab === 'history' ? 'premium-nav-active text-emerald-300' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <History className="w-5 h-5" />
            <span className="text-[10px] font-semibold tracking-tight">History</span>
          </button>

          {/* 5. More */}
          <button
            type="button"
            aria-current={activeTab === 'more' ? 'page' : undefined}
            onClick={() => {
              tapFeedback();
              setQuickAddOpen(false);
              setActiveTab('more');
            }}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
              activeTab === 'more' ? 'premium-nav-active text-emerald-300' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <LayoutGrid className="w-5 h-5" />
            <span className="text-[10px] font-semibold tracking-tight">More</span>
          </button>
        </div>
      </nav>

      <input ref={backupFileRef} type="file" accept=".json,application/json,*/*" onChange={handleBackupFileChange} className="fixed -left-[9999px] top-0 h-px w-px opacity-0" aria-hidden="true" tabIndex={-1} />
      {backupToast ? <div role="status" className="fixed left-4 right-4 top-16 z-[100] mx-auto max-w-md rounded-2xl border border-emerald-300/25 bg-[#10251a] px-4 py-3 text-xs font-semibold text-emerald-100 shadow-2xl">{backupToast}</div> : null}

      {/* Full-Screen Add Expense / Add Income */}
      {addTxMode !== null ? (
        <AddTransactionPage
          initialType={addTxMode}
          initialTransaction={editingTx}
          expenseCategories={store.expenseCategories}
          incomeCategories={store.incomeCategories}
          accounts={store.accounts}
          transactions={store.transactions}
          pendingEmiContext={pendingEmiContext}
          reasonPickerOpen={reasonPickerOpen}
          onSetReasonPickerOpen={setReasonPickerOpen}
          onAddCustomCategory={store.addCustomCategory}
          onSave={(input) => {
            if (editingTx) store.updateTransaction(editingTx.id, input);
            else store.addTransaction(input);
            setAddTxMode(null);
            setEditingTx(null);
            setPendingEmiContext(null);
            setReasonPickerOpen(false);
          }}
          onBack={() => {
            // EMI payments are launched from the EMI manager. The schedule
            // drawer is already closed, so Back returns to the manager.
            if (pendingEmiContext) setActiveTab('emi');
            setAddTxMode(null);
            setEditingTx(null);
            setPendingEmiContext(null);
            setReasonPickerOpen(false);
          }}
        />
      ) : null}

      {/* Full-Screen Add Loan / EMI */}
      {addLoanOpen ? (
        <AddLoanPage
          accounts={store.accounts}
          onSave={(input) => {
            const created = store.addLoan(input);
            setAddLoanOpen(false);
            setActiveTab('emi');
            setActiveLoanId(created.id);
          }}
          onBack={() => setAddLoanOpen(false)}
        />
      ) : null}

      {/* Transaction Breakdown Drawer */}
      <TransactionBreakdownDrawer
        transaction={selectedTx}
        categories={store.allCategories}
        loans={store.loans}
        masked={store.privacyMasked}
        onClose={() => setSelectedTx(null)}
        onDelete={(txId) => store.deleteTransaction(txId)}
        onEdit={(tx) => {
          setSelectedTx(null);
          setEditingTx(tx);
          setAddTxMode(tx.type === 'income' ? 'income' : 'expense');
          setPendingEmiContext(null);
          setReasonPickerOpen(false);
        }}
        onOpenLoan={(loanId) => {
          setActiveTab('emi');
          setActiveLoanId(loanId);
        }}
      />

      {/* Full-Height Loan Installment Schedule Drawer */}
      <LoanScheduleDrawer
        loan={activeLoan}
        masked={store.privacyMasked}
        onClose={() => setActiveLoanId(null)}
        onMarkPaid={(loan, installment) => {
          // Dismiss the schedule before presenting the full-screen expense form.
          setActiveLoanId(null);
          setPendingEmiContext({
            loanId: loan.id,
            installmentId: installment.id,
            loanName: loan.name,
            installmentIndex: installment.index,
            totalInstallments: loan.installments.length,
            amount: installment.amount,
          });
          setReasonPickerOpen(false);
          setAddTxMode('expense');
        }}
        onRevertPaid={(loanId, installmentId) =>
          store.revertPaidInstallment(loanId, installmentId)
        }
        onUpdateInstallment={(loanId, installmentId, dueDate, amount) =>
          store.updateLoanInstallment(loanId, installmentId, dueDate, amount)
        }
        onDeleteLoan={(loanId) => store.deleteLoan(loanId)}
      />
    </div>
  );
}


export default function App() {
  return <AppLockGate><FinanceApp /></AppLockGate>;
}
