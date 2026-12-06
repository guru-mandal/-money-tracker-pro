import React, { useRef, useState } from 'react';
import {
  Banknote,
  Building2,
  CreditCard,
  Download,
  RotateCcw,
  ShieldCheck,
  Upload,
  Wallet,
} from 'lucide-react';
import {
  BANK_ACCOUNTS,
  CREDIT_CARDS,
  WALLET_OPTIONS,
} from '../types/finance';
import { exportJsonBackupNativeOrWeb } from '../utils/capacitorBridge';
import { formatINR, getTodayISO } from '../utils/format';

interface MoreViewProps {
  accountBalances: {
    banks: Record<string, number>;
    wallets: Record<string, number>;
    creditCards: Record<string, number>;
    cashBalance: number;
  };
  transactionCount: number;
  loanCount: number;
  masked: boolean;
  onExportJson: () => string;
  onImportJson: (raw: string) => { ok: boolean; message: string };
  onResetAll: () => void;
}

export const MoreView: React.FC<MoreViewProps> = ({
  accountBalances,
  transactionCount,
  loanCount,
  masked,
  onExportJson,
  onImportJson,
  onResetAll,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmResetStep, setConfirmResetStep] = useState(false);

  const handleExport = async () => {
    const json = onExportJson();
    const filename = `money-tracker-backup-${getTodayISO()}.json`;
    const result = await exportJsonBackupNativeOrWeb(json, filename);
    setStatusBanner({
      type: result.success ? 'success' : 'error',
      text: result.message,
    });
  };

  const handleImportChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const res = onImportJson(content);
      setStatusBanner({
        type: res.ok ? 'success' : 'error',
        text: res.message,
      });
    };
    reader.onerror = () => {
      setStatusBanner({
        type: 'error',
        text: 'Could not read the selected file.',
      });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-white">Accounts & Backup</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          100% offline local storage · {transactionCount} transactions · {loanCount} loans
        </p>
      </div>

      {statusBanner ? (
        <div
          className={`rounded-2xl p-3.5 text-xs font-medium border ${
            statusBanner.type === 'success'
              ? 'bg-emerald-500/12 border-emerald-400/25 text-emerald-300'
              : 'bg-rose-500/12 border-rose-400/25 text-rose-300'
          }`}
        >
          {statusBanner.text}
        </div>
      ) : null}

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

          {/* JSON Backup & Restore */}
          <section className="glass-card rounded-3xl p-4 space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <h3 className="text-xs font-semibold tracking-wider text-emerald-300 uppercase">
                Offline JSON Backup
              </h3>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Export your complete offline ledger (transactions, custom categories, loans &amp; EMI schedules) or restore from a JSON backup file.
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleExport}
                className="min-h-[46px] rounded-2xl bg-emerald-400 text-[#0b110e] font-bold text-xs flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
              >
                <Download className="w-4 h-4" />
                Export JSON
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[46px] rounded-2xl bg-white/[0.07] border border-emerald-400/20 text-slate-100 font-semibold text-xs flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
              >
                <Upload className="w-4 h-4" />
                Import JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportChange}
                className="hidden"
              />
            </div>
          </section>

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
                      setStatusBanner({
                        type: 'success',
                        text: 'All local data has been reset.',
                      });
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
