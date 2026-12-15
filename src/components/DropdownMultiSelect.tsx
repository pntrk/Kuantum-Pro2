import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check, X, Search, CheckSquare, Square } from 'lucide-react';

export interface DropdownMultiSelectProps {
  label: string;
  required?: boolean;
  items: string[];
  selected: string[];
  onChange: (newSelected: string[]) => void;
  placeholder?: string;
  emptyMessage?: string;
  defaultOpen?: boolean;
  compact?: boolean;
}

export const DropdownMultiSelect: React.FC<DropdownMultiSelectProps> = ({
  label,
  required = false,
  items = [],
  selected = [],
  onChange,
  placeholder = 'Seçim yapınız...',
  emptyMessage = 'Kayıt bulunmuyor',
  defaultOpen = false,
  compact = false
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [searchQuery, setSearchQuery] = useState('');
  const containerRef = useRef<HTMLDivElement | null>(null);

  const filteredItems = items.filter(item =>
    item.toLocaleLowerCase('tr-TR').includes(searchQuery.trim().toLocaleLowerCase('tr-TR'))
  );

  const isAllSelected = items.length > 0 && selected.length === items.length;
  const isNoneSelected = selected.length === 0;

  const handleToggleItem = (item: string) => {
    if (selected.includes(item)) {
      onChange(selected.filter(i => i !== item));
    } else {
      onChange([...selected, item]);
    }
  };

  const handleSelectAll = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange([...items]);
  };

  const handleClearAll = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange([]);
  };

  // Get readable summary text for the trigger
  const getSummaryText = () => {
    if (selected.length === 0) {
      return <span className="text-slate-400 font-medium italic">{placeholder}</span>;
    }
    if (isAllSelected) {
      return (
        <span className="text-emerald-700 font-bold flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"></span>
          Tümü Seçili ({items.length})
        </span>
      );
    }
    if (selected.length <= 2) {
      return <span className="text-indigo-900 font-bold truncate">{selected.join(', ')}</span>;
    }
    return (
      <span className="text-indigo-900 font-bold truncate">
        {selected.slice(0, 2).join(', ')}
        <span className="text-indigo-600 font-semibold ml-1 text-xs">
          (+{selected.length - 2} daha)
        </span>
      </span>
    );
  };

  return (
    <div ref={containerRef} className="w-full flex flex-col gap-1 text-left select-none">
      {/* Top Header Label & Quick Inline Action Badges */}
      <div className="flex items-center justify-between gap-1">
        <label className={`font-black text-slate-800 flex items-center gap-1 ${compact ? 'text-xs' : 'text-sm'}`}>
          <span>{label}</span>
          {required && <span className="text-rose-500 font-bold">*</span>}
        </label>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleSelectAll}
            disabled={items.length === 0}
            className={`font-bold text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 active:bg-indigo-100 px-2 py-0.5 rounded transition-colors disabled:opacity-40 cursor-pointer ${compact ? 'text-[10px]' : 'text-xs'}`}
            title="Listedeki tüm öğeleri seç"
          >
            Tümünü Seç
          </button>
          <span className="text-slate-300 font-normal">|</span>
          <button
            type="button"
            onClick={handleClearAll}
            disabled={isNoneSelected}
            className={`font-bold text-slate-500 hover:text-slate-700 hover:bg-slate-100 active:bg-slate-200 px-2 py-0.5 rounded transition-colors disabled:opacity-40 cursor-pointer ${compact ? 'text-[10px]' : 'text-xs'}`}
            title="Tüm seçimleri kaldır"
          >
            Tüm Seçimleri Kaldır
          </button>
        </div>
      </div>

      {/* Dropdown Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(prev => !prev)}
        className={`w-full bg-white border text-left flex items-center justify-between gap-2 transition-all cursor-pointer shadow-2xs ${
          isOpen
            ? 'border-indigo-500 ring-2 ring-indigo-500/20 rounded-t-xl'
            : 'border-slate-300 hover:border-indigo-400 rounded-xl'
        } ${compact ? 'p-2 text-xs' : 'p-2.5 text-sm'}`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {selected.length > 0 && (
            <span className="bg-indigo-600 text-white font-black text-[10px] px-1.5 py-0.5 rounded-full shrink-0 shadow-2xs">
              {selected.length}
            </span>
          )}
          <div className="min-w-0 flex-1 truncate">{getSummaryText()}</div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 text-slate-400">
          <span className="text-[11px] font-semibold text-slate-400 hidden sm:inline">
            {isOpen ? 'Kapat' : 'Aç'}
          </span>
          <ChevronDown
            className={`w-4 h-4 transition-transform duration-200 ${
              isOpen ? 'rotate-180 text-indigo-600' : 'text-slate-400'
            }`}
          />
        </div>
      </button>

      {/* Collapsible Dropdown Content */}
      {isOpen && (
        <div className="bg-slate-50 border-x border-b border-indigo-200 rounded-b-xl p-2.5 shadow-sm space-y-2 animate-in fade-in duration-150">
          {/* Action Toolbar & Search Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pb-1.5 border-b border-slate-200/80">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Listede hızlı ara..."
                className="w-full bg-white border border-slate-200 rounded-lg pl-8 pr-7 py-1 text-xs font-semibold text-slate-800 placeholder:text-slate-400 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/30 transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Selection stats badge */}
            <div className="flex items-center justify-between sm:justify-end gap-2 text-[11px] font-bold text-slate-500 shrink-0">
              <span>
                Seçili: <strong className="text-indigo-700">{selected.length}</strong> / {items.length}
              </span>
            </div>
          </div>

          {/* Individual Item Checkboxes List */}
          <div className="max-h-44 overflow-y-auto custom-scrollbar space-y-1 pr-1">
            {items.length === 0 ? (
              <div className="p-3 text-center text-xs text-slate-400 italic">
                {emptyMessage}
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="p-3 text-center text-xs text-slate-400 italic">
                "{searchQuery}" ile eşleşen öğe bulunamadı
              </div>
            ) : (
              filteredItems.map(item => {
                const isSelected = selected.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => handleToggleItem(item)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all text-left cursor-pointer border ${
                      isSelected
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                        : 'bg-white hover:bg-indigo-50/70 text-slate-700 border-slate-200/90 hover:border-indigo-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      {isSelected ? (
                        <CheckSquare className="w-4 h-4 text-white shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-300 shrink-0" />
                      )}
                      <span className="truncate">{item}</span>
                    </div>

                    {isSelected && (
                      <span className="text-[10px] bg-white/20 px-1.5 py-0.2 rounded font-extrabold uppercase shrink-0">
                        Seçili
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
