import React, { useState } from 'react';
import { Pencil, Save, Trash2, X } from 'lucide-react';
import { CategoryIconName, CategoryItem, DEFAULT_EXPENSE_CATEGORIES, DEFAULT_INCOME_CATEGORIES } from '../types/finance';
import { CUSTOM_ICON_CHOICES, renderCategoryIcon } from '../utils/icons';

interface Props {
  categories: CategoryItem[];
  onUpdate: (id: string, updates: { name: string; icon: CategoryIconName; color: string }) => void;
  onDelete: (id: string) => void;
}

export const CustomCategoryManager: React.FC<Props> = ({ categories, onUpdate, onDelete }) => {
  const [editing, setEditing] = useState<CategoryItem | null>(null);
  const [name, setName] = useState('');
  const [iconIndex, setIconIndex] = useState(0);
  const [error, setError] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const startEdit = (category: CategoryItem) => {
    setEditing(category);
    setName(category.name);
    const index = CUSTOM_ICON_CHOICES.findIndex((choice) => choice.name === category.icon);
    setIconIndex(index >= 0 ? index : 0);
    setError('');
  };

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    if (!editing) return;
    const trimmed = name.trim();
    if (!trimmed) { setError('Enter a category name.'); return; }
    const builtIn = editing.type === 'expense' ? DEFAULT_EXPENSE_CATEGORIES : DEFAULT_INCOME_CATEGORIES;
    if ([...categories, ...builtIn].some((item) => item.id !== editing.id && item.type === editing.type &&
      item.name.trim().toLowerCase() === trimmed.toLowerCase())) {
      setError('This category name already exists.'); return;
    }
    const choice = CUSTOM_ICON_CHOICES[iconIndex] || CUSTOM_ICON_CHOICES[0];
    onUpdate(editing.id, { name: trimmed, icon: choice.name, color: choice.color });
    setEditing(null);
  };

  return (
    <section className="glass-card rounded-3xl p-4 space-y-3">
      <div>
        <h3 className="text-xs font-semibold tracking-wider text-emerald-300 uppercase">Custom Categories</h3>
        <p className="mt-1 text-[11px] text-slate-400">Edit names and icons, or remove categories. Existing transactions keep their saved category history.</p>
      </div>
      {categories.length === 0 ? (
        <p className="rounded-xl bg-white/[0.04] p-3 text-xs text-slate-400">No custom categories yet.</p>
      ) : categories.map((category) => (
        <div key={category.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.07] bg-[#0b110e] p-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full" style={{ color: category.color, backgroundColor: category.color + '20' }}>
            {renderCategoryIcon(category.icon, 'w-4 h-4')}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{category.name}</p>
            <p className="text-[10px] uppercase tracking-wide text-slate-500">{category.type}</p>
          </div>
          <button type="button" onClick={() => startEdit(category)} aria-label={`Edit ${category.name}`} className="min-h-10 min-w-10 rounded-lg bg-emerald-400/10 text-emerald-300 flex items-center justify-center">
            <Pencil size={15}/>
          </button>
          <button type="button" onClick={() => setDeleteId(deleteId === category.id ? null : category.id)} aria-label={`Delete ${category.name}`} className="min-h-10 min-w-10 rounded-lg bg-rose-400/10 text-rose-300 flex items-center justify-center">
            <Trash2 size={15}/>
          </button>
          {deleteId === category.id ? (
            <div className="basis-full rounded-lg bg-rose-500/10 p-2 text-xs text-rose-200">
              Delete this category? Existing transaction records will be preserved.
              <div className="mt-2 flex gap-2">
                <button type="button" onClick={() => setDeleteId(null)} className="rounded-lg bg-white/10 px-3 py-2">Cancel</button>
                <button type="button" onClick={() => { onDelete(category.id); setDeleteId(null); }} className="rounded-lg bg-rose-500 px-3 py-2 font-bold text-white">Delete</button>
              </div>
            </div>
          ) : null}
        </div>
      ))}
      {editing ? (
        <div className="premium-backdrop fixed inset-0 z-[70] flex items-end justify-center bg-black/75 p-0 sm:items-center sm:p-4">
          <form onSubmit={save} className="w-full max-w-md space-y-4 rounded-t-3xl border border-emerald-400/20 bg-[#111b16] p-5 safe-bottom sm:rounded-3xl">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-white">Edit Custom Category</h4>
              <button type="button" onClick={() => setEditing(null)} aria-label="Close" className="min-h-10 min-w-10 rounded-full bg-white/[0.07] text-slate-300"><X className="mx-auto" size={17}/></button>
            </div>
            <label className="block space-y-1.5 text-xs text-slate-300">
              Category name
              <input value={name} maxLength={28} onChange={(event) => { setName(event.target.value); setError(''); }} className="min-h-11 w-full rounded-xl border border-emerald-400/20 bg-[#0b110e] px-3 text-sm text-white outline-none" />
            </label>
            <div>
              <p className="mb-2 text-xs text-slate-300">Choose icon</p>
              <div className="grid grid-cols-6 gap-2">
                {CUSTOM_ICON_CHOICES.map((choice, index) => (
                  <button key={choice.name} type="button" onClick={() => setIconIndex(index)} aria-label={choice.name} className={`flex h-10 items-center justify-center rounded-lg border ${iconIndex === index ? 'border-emerald-400 bg-emerald-400/15' : 'border-white/10 bg-[#0b110e]'}`} style={{ color: choice.color }}>
                    {renderCategoryIcon(choice.name, 'w-4 h-4')}
                  </button>
                ))}
              </div>
            </div>
            {error ? <p role="alert" className="text-xs text-rose-300">{error}</p> : null}
            <button type="submit" className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-400 text-sm font-bold text-[#0b110e]"><Save size={16}/> Save Changes</button>
          </form>
        </div>
      ) : null}
    </section>
  );
};
