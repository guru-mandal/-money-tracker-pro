import React, { useState } from 'react';
import {
  Banknote,
  Building2,
  CreditCard,
  RotateCcw,
  Wallet,
} from 'lucide-react';
import {
  BANK_ACCOUNTS,
  CREDIT_CARDS,
  WALLET_OPTIONS,
} from '../types/finance';
import { CloudBackupPanel } from './CloudBackupPanel';
import { CustomCategoryManager } from './CustomCategoryManager';
import { CategoryIconName, CategoryItem } from '../types/finance';
import { formatINR } from '../utils/format';

interface MoreViewProps {
  accountBalances: {
    banks: Record<string, number>;
    wallets: Record<string, number>;
    creditCards: Record<string, number>;
    cashBalance: number;
  };
  transactionCount: number;
  customCategories: CategoryItem[];
  onUpdateCustomCategory: (id: string, updates: { name: string; icon: CategoryIconName; color: string }) => void;
  onDeleteCustomCategory: (id: string) => void;
  loanCount: number;
  masked: boolean;
  onExportJson: () => string;
  onImportJson: (raw: string) => { ok: boolean; message: string };
  onResetAll: () => void;
}

export const MoreView: React.FC<MoreViewProps> = ({
  accountBalances,
  transactionCount,
  customCategories,
  onUpdateCustomCategory,
  onDeleteCustomCategory,
  loanCount,
  masked,
  onExportJson,
  onImportJson,
  onResetAll,
}) => {
  const [confirmResetStep, setConfirmResetStep] = useState(false);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-white">Accounts & Backup</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          100% offline local storage · {transactionCount} transactions · {loanCount} loans
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Cash & Bank Accounts */}
        <section className="glass-card rounded-3xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold tracking-wider text-emerald-300 uppercase flex items-center gap-2">
              <Building2 className="w-4 h-4" /> Bank & Cash Balances
            </h3>
          </div>

          <div className="rounded-2xl bg-[#0b110e] border border-emerald-400/15 p-3 flex items-center justify-between">
            <span className="text-sm font-medium text-slate-200 flex items-center gap-2">
              <Banknote className="w-4 h-4 text-emerald-400" /> Cash in Hand
            </span>
            <span
              className={`text-sm font-bold tabular-nums ${
                accountBalances.cashBalance >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {formatINR(accountBalances.cashBalance, masked)}
            </span>
          </div>

          <div className="divide-y divide-white/[0.06]">
            {BANK_ACCOUNTS.map((bank) => {
              const bal = accountBalances.banks[bank] || 0;
              return (
                <div key={bank} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                  <span className="text-slate-300 truncate">{bank}</span>
                  <span
                    className={`font-semibold tabular-nums shrink-0 ${
                      bal > 0
                        ? 'text-emerald-400'
                        : bal < 0
                        ? 'text-rose-400'
                        : 'text-slate-500'
                    }`}
                  >
                    {formatINR(bal, masked)}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Wallets, Credit Cards & Backup */}
        <div className="space-y-4">
          <section className="glass-card rounded-3xl p-4 space-y-3">
            <h3 className="text-xs font-semibold tracking-wider text-emerald-300 uppercase flex items-center gap-2">
              <Wallet className="w-4 h-4" /> Wallets & Credit Cards
            </h3>

            <div className="divide-y divide-white/[0.06]">
              {WALLET_OPTIONS.map((wallet) => {
                const bal = accountBalances.wallets[wallet] || 0;
                return (
                  <div
                    key={wallet}
                    className="py-2 flex items-center justify-between gap-2 text-sm"
                  >
                    <span className="text-slate-300">{wallet}</span>
                    <span
                      className={`font-semibold tabular-nums ${
                        bal < 0 ? 'text-rose-400' : bal > 0 ? 'text-emerald-400' : 'text-slate-500'
                      }`}
                    >
                      {formatINR(bal, masked)}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="pt-2 border-t border-white/[0.08] space-y-2">
              <p className="text-[11px] font-semibold text-slate-400 uppercase flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5" /> Credit Card Spend
              </p>
              {CREDIT_CARDS.map((card) => {
                const spent = accountBalances.creditCards[card] || 0;
                return (
                  <div
                    key={card}
                    className="flex items-center justify-between gap-2 text-sm py-1"
                  >
                    <span className="text-slate-300">{card}</span>
                    <span className="font-semibold text-amber-300 tabular-nums">
                      {formatINR(spent, masked)}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          <CustomCategoryManager categories={customCategories} onUpdate={onUpdateCustomCategory} onDelete={onDeleteCustomCategory} />
          <CloudBackupPanel onExportJson={onExportJson} onImportJson={onImportJson} />

          {/* Reset All Data */}
          <section className="glass-card rounded-3xl p-4">
            {!confirmResetStep ? (
              <button
                type="button"
                onClick={() => setConfirmResetStep(true)}
                className="w-full min-h-[46px] rounded-2xl bg-rose-500/12 border border-rose-500/25 text-rose-300 font-semibold text-xs flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                Reset All Data
              </button>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-rose-200 leading-relaxed">
                  Are you sure? This permanently wipes all transactions, loans, EMI histories, and custom categories from this device.
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setConfirmResetStep(false)}
                    className="min-h-[44px] rounded-xl bg-white/[0.07] text-slate-200 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetAll();
                      setConfirmResetStep(false);
                      
                    }}
                    className="min-h-[44px] rounded-xl bg-rose-600 text-white text-xs font-bold"
                  >
                    Confirm Reset
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
