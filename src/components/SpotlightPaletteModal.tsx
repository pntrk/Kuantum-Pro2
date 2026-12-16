import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Search, 
  User, 
  Users, 
  MapPin, 
  BookOpen, 
  Sparkles, 
  ArrowRight, 
  Command, 
  X, 
  Sliders, 
  Clock, 
  Play, 
  Lock, 
  Eraser, 
  Download,
  SplitSquareVertical,
  Calendar
} from 'lucide-react';

export interface SpotlightItem {
  id: string;
  type: 'teacher' | 'class' | 'room' | 'subject' | 'action';
  title: string;
  subtitle?: string;
  badge?: string;
  details?: string;
  actionPayload?: any;
}

interface SpotlightPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  teachers: string[];
  classes: string[];
  rooms: string[];
  subjects: string[];
  unplacedCount?: number;
  onSelectEntity: (type: 'teacher' | 'class' | 'room' | 'subject', name: string) => void;
  onOpenSplitCompare?: (entityA?: { type: 'teacher' | 'class' | 'room'; name: string }) => void;
  onOpenConstraintModal?: (type: 'teacher' | 'class' | 'room' | 'subject', name: string) => void;
  onTriggerAction?: (actionId: string) => void;
}

export const SpotlightPaletteModal: React.FC<SpotlightPaletteModalProps> = ({
  isOpen,
  onClose,
  teachers,
  classes,
  rooms,
  subjects,
  unplacedCount = 0,
  onSelectEntity,
  onOpenSplitCompare,
  onOpenConstraintModal,
  onTriggerAction
}) => {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<'all' | 'teacher' | 'class' | 'room' | 'subject' | 'action'>('all');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const touchStartY = useRef<number | null>(null);

  // Auto focus input when opened
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Touch gesture to swipe-down close on mobile
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartY.current !== null) {
      const diffY = e.changedTouches[0].clientY - touchStartY.current;
      if (diffY > 60) {
        onClose();
      }
      touchStartY.current = null;
    }
  };

  // Aggregate searchable items
  const allItems: SpotlightItem[] = useMemo(() => {
    const list: SpotlightItem[] = [];

    // Quick Actions
    list.push(
      {
        id: 'action-heatmap',
        type: 'action',
        title: 'Ders Yükü Isı Haritası (Heatmap Overlay)',
        subtitle: 'Okul genelindeki yoğunluk, çakışma ve tepe saatleri çizelge üzerinde renklendir',
        badge: 'Isı Haritası',
        actionPayload: 'toggle_heatmap'
      },
      {
        id: 'action-split-compare',
        type: 'action',
        title: 'Çoklu Karşılaştırma Modunu Aç (Split View)',
        subtitle: 'İki öğretmen veya sınıfın programını yan yana karşılaştır',
        badge: 'Karşılaştır',
        actionPayload: 'open_split_compare'
      },
      {
        id: 'action-distribute',
        type: 'action',
        title: 'Kuantum AI Dağıtımı Başlat',
        subtitle: `${unplacedCount} havuz kartını çok çekirdekli yapay zeka ile yerleştir`,
        badge: 'AI Motoru',
        actionPayload: 'start_distribution'
      },
      {
        id: 'action-predictive',
        type: 'action',
        title: 'Derin Tahmin & Çıkmaz Sokak Analizi',
        subtitle: 'Tıkanma noktaları ve ders yerleşim zorluk ısı haritası',
        badge: 'Tahmin',
        actionPayload: 'open_predictive'
      },
      {
        id: 'action-export-png',
        type: 'action',
        title: 'Programı Resim Olarak İndir (PNG)',
        subtitle: 'Mevcut haftalık çizelgenin yüksek çözünürlüklü ekran görüntüsü',
        badge: 'Dışa Aktar',
        actionPayload: 'export_png'
      }
    );

    // Teachers
    teachers.forEach(t => {
      list.push({
        id: `teacher-${t}`,
        type: 'teacher',
        title: t,
        subtitle: 'Haftalık Ders Programı',
        badge: 'Öğretmen'
      });
    });

    // Classes
    classes.forEach(c => {
      list.push({
        id: `class-${c}`,
        type: 'class',
        title: c,
        subtitle: 'Sınıf / Şube Haftalık Çizelgesi',
        badge: 'Sınıf'
      });
    });

    // Rooms
    rooms.forEach(r => {
      list.push({
        id: `room-${r}`,
        type: 'room',
        title: r,
        subtitle: 'Derslik / Laboratuvar Çizelgesi',
        badge: 'Derslik'
      });
    });

    // Subjects
    subjects.forEach(s => {
      list.push({
        id: `subject-${s}`,
        type: 'subject',
        title: s,
        subtitle: 'Ders Bazlı Program Dağılımı',
        badge: 'Ders'
      });
    });

    return list;
  }, [teachers, classes, rooms, subjects, unplacedCount]);

  // Filter items based on query & category
  const filteredItems = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr-TR');
    return allItems.filter(item => {
      if (activeCategory !== 'all' && item.type !== activeCategory) {
        return false;
      }
      if (!q) return true;
      const titleMatch = item.title.toLocaleLowerCase('tr-TR').includes(q);
      const subMatch = item.subtitle?.toLocaleLowerCase('tr-TR').includes(q);
      const badgeMatch = item.badge?.toLocaleLowerCase('tr-TR').includes(q);
      return titleMatch || subMatch || badgeMatch;
    });
  }, [allItems, query, activeCategory]);

  // Ensure selectedIndex is in bounds
  useEffect(() => {
    if (selectedIndex >= filteredItems.length) {
      setSelectedIndex(Math.max(0, filteredItems.length - 1));
    }
  }, [filteredItems.length, selectedIndex]);

  // Scroll selected item into view
  useEffect(() => {
    if (listRef.current) {
      const selectedEl = listRef.current.querySelector(`[data-index="${selectedIndex}"]`);
      if (selectedEl) {
        selectedEl.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [selectedIndex]);

  // Handle execution
  const executeItem = (item: SpotlightItem) => {
    if (item.type === 'action') {
      if (item.actionPayload === 'open_split_compare' && onOpenSplitCompare) {
        onOpenSplitCompare();
      } else if (onTriggerAction) {
        onTriggerAction(item.actionPayload);
      }
      onClose();
      return;
    }

    onSelectEntity(item.type, item.title);
    onClose();
  };

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => (prev < filteredItems.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => (prev > 0 ? prev - 1 : filteredItems.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredItems[selectedIndex]) {
        executeItem(filteredItems[selectedIndex]);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  if (!isOpen) return null;

  const categories = [
    { key: 'all', label: 'Tümü' },
    { key: 'teacher', label: 'Öğretmenler' },
    { key: 'class', label: 'Sınıflar' },
    { key: 'room', label: 'Derslikler' },
    { key: 'subject', label: 'Dersler' },
    { key: 'action', label: 'Komutlar' }
  ] as const;

  return (
    <div 
      className="fixed inset-0 bg-[#141926]/55 backdrop-blur-xs z-[320] flex items-end md:items-start justify-center pt-0 md:pt-20 p-0 md:p-4 animate-fadeIn"
      onClick={onClose}
    >
      <div 
        className="mobile-sheet-enter bg-white rounded-t-3xl md:rounded-2xl shadow-2xl border-t md:border border-[#E6E3DC] w-full h-[88dvh] md:h-auto max-w-2xl overflow-hidden flex flex-col max-h-[92dvh] md:max-h-[82dvh] pb-safe md:pb-0"
        onClick={e => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Mobile Drag Handle & Header bar */}
        <div 
          className="flex md:hidden flex-col items-center px-4 pt-2.5 pb-2 bg-white border-b border-[#E6E3DC] shrink-0 touch-none"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <div className="w-10 h-1 bg-[#D5D0C5] rounded-full mb-2" />
          <div className="w-full flex items-center justify-between">
            <span className="text-xs font-bold text-[#141926] tracking-tight">Hızlı Arama & Komutlar</span>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] px-3 py-1 bg-[#F0EFEA] hover:bg-[#E6E3DC] text-[#4B5263] font-semibold text-xs rounded-xl transition-colors flex items-center gap-1 touch-manipulation cursor-pointer"
              aria-label="Kapat"
            >
              <X className="w-3.5 h-3.5" />
              <span>Kapat</span>
            </button>
          </div>
        </div>

        {/* Search Header Bar */}
        <div className="p-3 sm:p-4 border-b border-[#E6E3DC] flex items-center gap-2.5 sm:gap-3 bg-[#F7F6F2]/70 shrink-0">
          <Search className="w-5 h-5 text-[#26356B] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            className="w-full bg-transparent text-sm sm:text-base font-semibold text-[#141926] placeholder:text-[#717889] outline-none"
            placeholder="Öğretmen, sınıf, derslik veya komut arayın..."
            value={query}
            onChange={e => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
          />
          {query && (
            <button 
              type="button"
              onClick={() => { setQuery(''); inputRef.current?.focus(); }}
              className="p-1.5 text-[#717889] hover:text-[#141926] rounded-lg hover:bg-[#E6E3DC]/60 transition-colors shrink-0 cursor-pointer"
              title="Aramayı Temizle"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          
          {/* Desktop ESC hint */}
          <kbd className="hidden sm:inline-flex items-center text-[10px] font-mono font-semibold text-[#717889] bg-white px-2 py-0.5 rounded-md border border-[#E6E3DC] shrink-0">
            ESC
          </kbd>

          <button
            type="button"
            onClick={onClose}
            className="hidden md:flex p-1.5 text-[#717889] hover:text-[#141926] hover:bg-[#F0EFEA] rounded-lg transition-colors items-center justify-center shrink-0 w-8 h-8 cursor-pointer"
            title="Pencereyi Kapat (Esc)"
            aria-label="Kapat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="px-3 sm:px-4 py-2 border-b border-[#E6E3DC] bg-white flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0">
          {categories.map(cat => (
            <button
              key={cat.key}
              onClick={() => {
                setActiveCategory(cat.key);
                setSelectedIndex(0);
                inputRef.current?.focus();
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeCategory === cat.key
                  ? 'bg-[#26356B] text-white'
                  : 'text-[#4B5263] hover:bg-[#F0EFEA] hover:text-[#141926]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Results List */}
        <div 
          ref={listRef}
          className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar md:max-h-[55vh] min-h-0 bg-white"
        >
          {filteredItems.length === 0 ? (
            <div className="py-12 text-center text-[#717889]">
              <Search className="w-8 h-8 mx-auto mb-2 opacity-35" />
              <p className="text-sm font-semibold text-[#141926]">Eşleşen sonuç bulunamadı</p>
              <p className="text-xs text-[#717889] mt-1">Farklı bir arama terimi veya kategori seçebilirsiniz.</p>
            </div>
          ) : (
            filteredItems.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              
              let Icon = User;
              let iconBg = 'bg-[#EDF0FA] text-[#26356B]';
              if (item.type === 'class') {
                Icon = Users;
                iconBg = 'bg-[#EDF6F0] text-[#15694B]';
              } else if (item.type === 'room') {
                Icon = MapPin;
                iconBg = 'bg-[#FEF7EC] text-[#B45309]';
              } else if (item.type === 'subject') {
                Icon = BookOpen;
                iconBg = 'bg-[#F5EEF8] text-[#6B2D8C]';
              } else if (item.type === 'action') {
                Icon = Sparkles;
                iconBg = 'bg-[#EDF0FA] text-[#26356B]';
              }

              return (
                <div
                  key={item.id}
                  data-index={idx}
                  onClick={() => executeItem(item)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`px-3 py-2.5 rounded-xl flex items-center justify-between cursor-pointer transition-colors min-h-[52px] ${
                    isSelected 
                      ? 'bg-[#EDF0FA]/75 border border-[#C7D0EE] text-[#141926]' 
                      : 'hover:bg-[#F7F6F2] text-[#4B5263] border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${iconBg}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-sm truncate text-[#141926]">
                          {item.title}
                        </span>
                        {item.badge && (
                          <span className="text-[11px] font-medium text-[#717889] shrink-0">
                            · {item.badge}
                          </span>
                        )}
                      </div>
                      {item.subtitle && (
                        <p className="text-xs text-[#717889] truncate mt-0.5">
                          {item.subtitle}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isSelected && item.type !== 'action' && (
                      <div className="hidden sm:flex items-center gap-1">
                        {onOpenSplitCompare && (item.type === 'teacher' || item.type === 'class' || item.type === 'room') && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenSplitCompare({ type: item.type as any, name: item.title });
                              onClose();
                            }}
                            title="Karşılaştırma Modunda Aç"
                            className="px-2 py-1 rounded-lg bg-white border border-[#E6E3DC] text-[#4B5263] hover:text-[#26356B] hover:border-[#C7D0EE] text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <SplitSquareVertical className="w-3.5 h-3.5" />
                            <span>Karşılaştır</span>
                          </button>
                        )}
                        {onOpenConstraintModal && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenConstraintModal(item.type, item.title);
                              onClose();
                            }}
                            title="Kısıtlamaları ve İzinli Saatleri Düzenle"
                            className="px-2 py-1 rounded-lg bg-white border border-[#E6E3DC] text-[#4B5263] hover:text-[#26356B] hover:border-[#C7D0EE] text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <Sliders className="w-3.5 h-3.5" />
                            <span>Kısıtlar</span>
                          </button>
                        )}
                      </div>
                    )}

                    <ArrowRight className={`w-4 h-4 transition-transform ${isSelected ? 'text-[#26356B] translate-x-0.5' : 'text-[#C8C3B8]'}`} />
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer shortcuts helper */}
        <div className="p-2.5 sm:p-3 bg-[#F7F6F2] border-t border-[#E6E3DC] flex items-center justify-between text-xs text-[#717889] font-medium shrink-0">
          <div className="hidden sm:flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-white border border-[#E6E3DC] rounded font-mono text-[10px]">↑</kbd>
              <kbd className="px-1.5 py-0.5 bg-white border border-[#E6E3DC] rounded font-mono text-[10px]">↓</kbd> Gezin
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-white border border-[#E6E3DC] rounded font-mono text-[10px]">Enter</kbd> Aç
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-white border border-[#E6E3DC] rounded font-mono text-[10px]">Ctrl+K</kbd> Komut
            </span>
          </div>

          <span className="text-[#26356B] font-semibold text-[11px] tabular-nums ml-auto">
            {filteredItems.length} sonuç
          </span>
        </div>
      </div>
    </div>
  );
};
