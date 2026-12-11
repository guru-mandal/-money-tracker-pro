import React, { useState } from 'react';
import { ArrowLeft, Check, Plus, X } from 'lucide-react';
import { CategoryIconName, CategoryItem } from '../types/finance';
import { CUSTOM_ICON_CHOICES, renderCategoryIcon } from '../utils/icons';

interface ReasonPickerPageProps {
  type: 'expense' | 'income';
  categories: CategoryItem[];
  selectedCategoryId: string;
  onSelect: (category: CategoryItem) => void;
  onAddCustomCategory: (
    name: string,
    type: 'expense' | 'income',
    icon: CategoryIconName,
    color: string,
  ) => CategoryItem;
  onBack: () => void;
}

export const ReasonPickerPage: React.FC<ReasonPickerPageProps> = ({
  type,
  categories,
  selectedCategoryId,
  onSelect,
  onAddCustomCategory,
  onBack,
}) => {
  const [showNewModal, setShowNewModal] = useState(false);
  const [customName, setCustomName] = useState('');
  const [selectedIconIndex, setSelectedIconIndex] = useState(0);
  const [error, setError] = useState('');

  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customName.trim();
    if (!trimmed) {
      setError('Please enter a category name.');
      return;
    }
    if (categories.some((category) => category.name.trim().toLowerCase() === trimmed.toLowerCase())) {
      setError('A category with this name already exists.');
      return;
    }
    const chosen = CUSTOM_ICON_CHOICES[selectedIconIndex] || CUSTOM_ICON_CHOICES[0];
    const created = onAddCustomCategory(trimmed, type, chosen.name, chosen.color);
    setShowNewModal(false);
    setCustomName('');
    setError('');
    onSelect(created);
  };

  return (
    <div className="premium-overlay fixed inset-0 z-50 bg-[#0d151a] flex flex-col safe-top safe-bottom">
      {/* Header */}
      <header className="shrink-0 h-14 px-4 border-b border-emerald-400/15 bg-[#0d151a]/95 backdrop-blur-md flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="min-w-[44px] min-h-[44px] -ml-2 rounded-xl flex items-center justify-center text-slate-200 hover:bg-white/[0.06]"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-base font-bold text-white">Select Reason</h1>
        <div className="w-[44px]" />
      </header>

      {/* 4-Column Circular Icon Grid */}
      <div className="flex-1 overflow-y-auto px-4 py-5">
        <div className="max-w-2xl mx-auto">
          <p className="text-xs font-semibold tracking-wider text-slate-400 uppercase mb-4">
            {type === 'expense' ? 'Expense Categories' : 'Income Categories'}
          </p>

          <div className="grid grid-cols-4 gap-3 sm:gap-4">
            {categories.map((cat) => {
              const active = cat.id === selectedCategoryId;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelect(cat)}
                  className={`flex flex-col items-center p-2.5 rounded-2xl border transition-all active:scale-95 ${
                    active
                      ? 'bg-emerald-400/15 border-emerald-400/60 shadow-sm'
                      : 'bg-[#19262b] border-emerald-400/10 hover:border-emerald-400/30'
                  }`}
                >
                  <div
                    className="w-12 h-12 rounded-full flex items-center justify-center border mb-2 relative"
                    style={{
                      backgroundColor: `${cat.color}1c`,
                      borderColor: active ? '#4ade80' : `${cat.color}40`,
                      color: cat.color,
                    }}
                  >
                    {renderCategoryIcon(cat.icon, 'w-5 h-5')}
                    {active ? (
                      <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-emerald-400 text-[#0b110e] flex items-center justify-center">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    ) : null}
                  </div>
                  <span className="text-[11px] font-medium text-slate-200 text-center leading-tight line-clamp-2">
                    {cat.name}
                  </span>
                </button>
              );
            })}

            {/* Add New (+) Tile */}
            <button
              type="button"
              onClick={() => setShowNewModal(true)}
              className="flex flex-col items-center p-2.5 rounded-2xl border border-dashed border-emerald-400/35 bg-emerald-400/[0.04] hover:bg-emerald-400/[0.09] active:scale-95 transition-all"
            >
              <div className="w-12 h-12 rounded-full flex items-center justify-center bg-emerald-400/15 text-emerald-400 border border-emerald-400/30 mb-2">
                <Plus className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-semibold text-emerald-300 text-center leading-tight">
                Add New (+)
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Custom Category Modal */}
      {showNewModal ? (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowNewModal(false)}
        >
          <form
            onSubmit={handleCreateCategory}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-[#19262b] border-t sm:border border-emerald-400/20 rounded-t-3xl sm:rounded-3xl p-5 safe-bottom space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white">
                New {type === 'expense' ? 'Expense' : 'Income'} Category
              </h2>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                aria-label="Close"
                className="min-w-[40px] min-h-[40px] rounded-full bg-white/[0.06] flex items-center justify-center text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase mb-1.5">
                Category Name
              </label>
              <input
                type="text"
                value={customName}
                onChange={(e) => {
                  setCustomName(e.target.value);
                  setError('');
                }}
                placeholder="e.g., Pet Care, Gym, Dividend"
                maxLength={28}
                autoFocus
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0d151a] border border-emerald-400/20 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
              />
              {error ? <p className="text-xs text-rose-400 mt-1">{error}</p> : null}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase mb-2">
                Select Icon
              </label>
              <div className="grid grid-cols-6 gap-2">
                {CUSTOM_ICON_CHOICES.map((choice, idx) => {
                  const selected = idx === selectedIconIndex;
                  return (
                    <button
                      key={choice.name}
                      type="button"
                      onClick={() => setSelectedIconIndex(idx)}
                      className={`h-11 rounded-xl flex items-center justify-center border transition-colors ${
                        selected
                          ? 'bg-emerald-400/20 border-emerald-400'
                          : 'bg-[#0d151a] border-white/10'
                      }`}
                      style={{ color: choice.color }}
                    >
                      {renderCategoryIcon(choice.name, 'w-5 h-5')}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] rounded-2xl bg-emerald-400 text-[#0b110e] font-bold text-sm"
            >
              Create &amp; Select
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
};
