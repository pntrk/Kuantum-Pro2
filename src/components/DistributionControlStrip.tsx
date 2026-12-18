import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Award,
  Brain,
  CheckCircle2,
  ChevronDown,
  Cpu,
  GitCompare,
  Lock,
  PanelLeftOpen,
  RefreshCw,
  Settings2,
  ShieldAlert,
  SlidersHorizontal,
  Wand2,
} from 'lucide-react';
import { SOFT_CONSTRAINT_PRESETS, SoftConstraintProfile } from '../types/saas';

interface DistributionControlStripProps {
  isDistributing: boolean;
  unplacedCount: number;
  placedHours: number;
  totalHours: number;
  placementRate: number;
  qualityScore: number;
  teacherGaps: number;
  lockedBlockCount: number;
  deadEndCount: number;
  scenarioCount: number;
  selectedCoreCount: number;
  onSelectCoreCount: (cores: number) => void;
  softProfile: SoftConstraintProfile;
  onUpdateSoftProfile: (profile: SoftConstraintProfile) => void;
  deepLearningActive: boolean;
  isRunningDeepAnalysis: boolean;
  feasibilityScore?: number | null;
  onToggleDeepLearning: (next: boolean) => void;
  onOpenDeepAnalysis: () => void;
  onAutoDistribute: () => void;
  onRedistributeUnlocked: () => void;
  onRunPreAnalysis: () => void;
  onOpenRulesModal: () => void;
  onOpenQualityModal: (tab: 'quality' | 'constraints' | 'scenarios') => void;
  onFilterDeadEnds: () => void;
  isPoolCollapsed?: boolean;
  onExpandPool?: () => void;
}

const PRESET_OPTIONS: Array<{
  id: 'fast' | 'balanced' | 'zero_gaps';
  shortLabel: string;
  tooltip: string;
}> = [
  {
    id: 'fast',
    shortLabel: 'Hızlı',
    tooltip: 'Sıkı kısıtlı okullarda önce %100 yerleşimi garantiler',
  },
  {
    id: 'balanced',
    shortLabel: 'Dengeli',
    tooltip: 'Pencere kontrolü, boş gün ve sabah ağır dersler arasında MEB standardı dengesi',
  },
  {
    id: 'zero_gaps',
    shortLabel: 'Sıfır Pencere',
    tooltip: 'Öğretmen boş saatlerini ve sınıf içi boşlukları en agresif şekilde azaltır',
  },
];

const CORE_OPTIONS = [1, 2, 4, 6, 8, 12, 16];

export const DistributionControlStrip: React.FC<DistributionControlStripProps> = ({
  isDistributing,
  unplacedCount,
  placedHours,
  totalHours,
  placementRate,
  qualityScore,
  teacherGaps,
  lockedBlockCount,
  deadEndCount,
  scenarioCount,
  selectedCoreCount,
  onSelectCoreCount,
  softProfile,
  onUpdateSoftProfile,
  deepLearningActive,
  isRunningDeepAnalysis,
  feasibilityScore,
  onToggleDeepLearning,
  onOpenDeepAnalysis,
  onAutoDistribute,
  onRedistributeUnlocked,
  onRunPreAnalysis,
  onOpenRulesModal,
  onOpenQualityModal,
  onFilterDeadEnds,
  isPoolCollapsed = false,
  onExpandPool,
}) => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!settingsOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSettingsOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [settingsOpen]);

  const isFullyPlaced = totalHours > 0 && unplacedCount === 0;
  const roundedRate = Math.min(100, Math.max(0, Math.round(placementRate)));

  const qualityTextColor =
    qualityScore >= 85
      ? 'text-[#15694B] dark:text-[#34D399]'
      : qualityScore >= 70
        ? 'text-[#26356B] dark:text-[#9DB2F2]'
        : qualityScore >= 50
          ? 'text-[#B45309] dark:text-[#FBBF24]'
          : 'text-[#B91C1C] dark:text-[#FCA5A5]';

  return (
    <section
      aria-label="Dağıtım Motoru Kontrol Şeridi"
      className="hidden md:flex items-center justify-between gap-3 px-4 py-2.5 bg-white dark:bg-[#141926] rounded-2xl border border-[#E6E3DC] dark:border-[#242C3F] shrink-0"
    >
      {/* Left Zone: Pool Toggle (when collapsed) + Live Placement Progress & Quick Status */}
      <div className="flex items-center gap-3.5 min-w-0">
        {isPoolCollapsed && onExpandPool && (
          <button
            type="button"
            onClick={onExpandPool}
            className="h-9 px-2.5 rounded-xl border border-[#E6E3DC] dark:border-[#2C364D] bg-[#F7F6F2] dark:bg-[#182032] hover:bg-[#EFECE6] dark:hover:bg-[#1F2940] text-[#141926] dark:text-[#E8EDF7] text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            title="Dağıtım Havuzunu Göster"
          >
            <PanelLeftOpen className="w-3.5 h-3.5 text-[#26356B] dark:text-[#9DB2F2]" />
            <span>Havuz ({unplacedCount})</span>
          </button>
        )}

        {/* Placement Progress Block */}
        <div className="flex flex-col justify-center min-w-[148px] max-w-[190px]">
          <div className="flex items-center justify-between gap-2 text-xs leading-none">
            <span
              className={`font-extrabold tabular-nums flex items-center gap-1 ${
                isFullyPlaced ? 'text-[#15694B] dark:text-[#34D399]' : 'text-[#141926] dark:text-[#E8EDF7]'
              }`}
            >
              {isFullyPlaced && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
              %{roundedRate} Yerleşim
            </span>
            <span className="font-mono tabular-nums text-[11px] font-semibold text-[#717889] dark:text-[#8E9AB2]">
              {placedHours}/{totalHours} sa
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[#ECE9E2] dark:bg-[#242C3F] overflow-hidden mt-1.5">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                isFullyPlaced ? 'bg-[#15694B] dark:bg-[#34D399]' : 'bg-[#26356B] dark:bg-[#5E7CE2]'
              }`}
              style={{ width: `${roundedRate}%` }}
            />
          </div>
        </div>

        <span className="h-6 w-px bg-[#ECE9E2] dark:bg-[#242C3F] shrink-0" aria-hidden="true" />

        {/* Unboxed Tabular Metrics (Quality + Locks + Dead-end alert) */}
        <div className="flex items-center gap-2.5 text-xs min-w-0 overflow-hidden">
          <button
            type="button"
            onClick={() => onOpenQualityModal('quality')}
            className="flex items-center gap-1.5 text-left hover:opacity-80 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
            title="Kalite karnesini ve öğretmen boş pencere özetini aç"
          >
            <Award className={`w-3.5 h-3.5 shrink-0 ${qualityTextColor}`} />
            <span className="text-[#5A6275] dark:text-[#9AA5BE] font-medium hidden xl:inline">Kalite</span>
            <span className={`font-mono tabular-nums font-extrabold ${qualityTextColor}`}>
              {qualityScore}/100
            </span>
            {teacherGaps > 0 && (
              <span className="hidden 2xl:inline text-[11px] text-[#717889] dark:text-[#8E9AB2] font-mono tabular-nums">
                · {teacherGaps} pencere
              </span>
            )}
          </button>

          {lockedBlockCount > 0 && (
            <>
              <span className="text-[#D5D0C5] dark:text-[#37435C] shrink-0" aria-hidden="true">
                ·
              </span>
              <span
                className="flex items-center gap-1 text-[#5A6275] dark:text-[#9AA5BE] font-semibold font-mono tabular-nums whitespace-nowrap shrink-0"
                title="Yeniden dağıtımda sabit tutulacak kilitli ders blokları"
              >
                <Lock className="w-3 h-3 text-[#B45309] dark:text-[#FBBF24] shrink-0" />
                <span>{lockedBlockCount} kilitli</span>
              </span>
            </>
          )}

          {deadEndCount > 0 && (
            <>
              <span className="text-[#D5D0C5] dark:text-[#37435C] shrink-0" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                onClick={onFilterDeadEnds}
                className="flex items-center gap-1 text-[#B91C1C] dark:text-[#FCA5A5] hover:text-[#991B1B] font-bold cursor-pointer whitespace-nowrap shrink-0 underline underline-offset-2"
                title="Yerleşebilecek saati kalmayan kartları havuzda filtrele"
              >
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                <span className="font-mono tabular-nums">{deadEndCount} tıkanma</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Center Zone: 1-Click Strategy Mode Selector */}
      <div className="hidden xl:flex items-center gap-2 shrink-0">
        <span className="text-[11px] font-semibold text-[#717889] dark:text-[#8E9AB2] whitespace-nowrap">Mod:</span>
        <div
          role="group"
          aria-label="Dağıtım Stratejisi"
          className="inline-flex items-center p-0.5 rounded-xl bg-[#F3F2EE] dark:bg-[#0D111A] border border-[#E6E3DC] dark:border-[#242C3F]"
        >
          {PRESET_OPTIONS.map((opt) => {
            const active = softProfile.presetId === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={isDistributing}
                onClick={() =>
                  onUpdateSoftProfile({ ...SOFT_CONSTRAINT_PRESETS[opt.id].profile })
                }
                title={opt.tooltip}
                className={`h-8 px-3 rounded-lg text-xs transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                  active
                    ? 'bg-white dark:bg-[#1E2A45] text-[#26356B] dark:text-[#DCE5FA] font-bold shadow-2xs'
                    : 'text-[#5A6275] dark:text-[#9AA5BE] hover:text-[#141926] dark:hover:text-white font-medium'
                }`}
              >
                {opt.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Zone: Primary CTA + Redistribute Unlocked + Pre-Check + Compact Engine Settings */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Primary Distribution Button */}
        <button
          type="button"
          onClick={isFullyPlaced ? onRedistributeUnlocked : onAutoDistribute}
          disabled={isDistributing}
          className="btn-tactile h-9 px-4 rounded-xl bg-[#26356B] hover:bg-[#1B2652] dark:bg-[#3A52A0] dark:hover:bg-[#2F458B] disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          title={
            isFullyPlaced
              ? 'Kilitli kartları koruyarak açık derslerin kalitesini yeniden optimize et'
              : 'Havuzdaki bekleyen dersleri çok çekirdekli motorla otomatik dağıt'
          }
        >
          <Wand2 className={`w-3.5 h-3.5 shrink-0 ${isDistributing ? 'animate-spin' : ''}`} />
          <span>
            {isDistributing
              ? 'Dağıtılıyor...'
              : isFullyPlaced
                ? 'Kaliteyi İyileştir'
                : `Otomatik Dağıt (${unplacedCount})`}
          </span>
        </button>

        {/* Redistribute Unlocked Only (shown when both placed and unplaced exist) */}
        {!isFullyPlaced && placedHours > 0 && (
          <button
            type="button"
            onClick={onRedistributeUnlocked}
            disabled={isDistributing}
            className="h-9 px-3 rounded-xl border border-[#D5D0C5] dark:border-[#2C364D] bg-white dark:bg-[#182032] hover:bg-[#F7F6F2] dark:hover:bg-[#1F2940] disabled:opacity-50 text-[#26356B] dark:text-[#B9CAFA] text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            title="Kilitli dersleri sabit tutup tüm açık dersleri baştan en verimli şekilde dağıt"
          >
            <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isDistributing ? 'animate-spin' : ''}`} />
            <span className="hidden lg:inline">Açıkları Yeniden Dağıt</span>
          </button>
        )}

        {/* 1-Click Pre-Check */}
        <button
          type="button"
          onClick={onRunPreAnalysis}
          className="h-9 px-3 rounded-xl border border-[#E6E3DC] dark:border-[#2C364D] bg-[#F7F6F2] dark:bg-[#182032] hover:bg-[#EFECE6] dark:hover:bg-[#1F2940] text-[#353C4D] dark:text-[#E8EDF7] text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          title="Dağıtım öncesi çakışma ve yerleşim uygunluk analizi yap"
        >
          <Activity className="w-3.5 h-3.5 text-[#26356B] dark:text-[#9DB2F2] shrink-0" />
          <span>Ön Kontrol</span>
        </button>

        {/* Compact Engine Settings Popover */}
        <div className="relative" ref={popoverRef}>
          <button
            type="button"
            onClick={() => setSettingsOpen((prev) => !prev)}
            className={`h-9 px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
              settingsOpen
                ? 'bg-[#EDF0FA] dark:bg-[#1E2A45] border-[#B6C3EC] dark:border-[#5E7CE2] text-[#26356B] dark:text-[#DCE5FA]'
                : 'bg-white dark:bg-[#182032] border-[#E6E3DC] dark:border-[#2C364D] hover:bg-[#F7F6F2] dark:hover:bg-[#1F2940] text-[#353C4D] dark:text-[#E8EDF7]'
            }`}
            title="Dağıtım motoru ayarları, çekirdek sayısı, kurallar ve senaryolar"
            aria-expanded={settingsOpen}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
            <span>Ayarlar</span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-[#717889] dark:text-[#9AA5BE] transition-transform duration-150 ${
                settingsOpen ? 'rotate-180 text-[#26356B] dark:text-[#DCE5FA]' : ''
              }`}
            />
          </button>

          {settingsOpen && (
            <div className="absolute right-0 top-full mt-2 w-80 bg-white dark:bg-[#141926] rounded-2xl border border-[#E6E3DC] dark:border-[#242C3F] shadow-xl z-[140] p-4 space-y-4">
              {/* Mobile/Tablet preset switcher inside popover when viewport < xl */}
              <div className="xl:hidden space-y-1.5">
                <div className="text-[11px] font-bold text-[#5A6275] dark:text-[#9AA5BE]">Dağıtım Modu</div>
                <div className="grid grid-cols-3 gap-1 p-0.5 rounded-xl bg-[#F3F2EE] dark:bg-[#0D111A] border border-[#E6E3DC] dark:border-[#242C3F]">
                  {PRESET_OPTIONS.map((opt) => {
                    const active = softProfile.presetId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          onUpdateSoftProfile({ ...SOFT_CONSTRAINT_PRESETS[opt.id].profile })
                        }
                        className={`py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                          active
                            ? 'bg-white dark:bg-[#1E2A45] text-[#26356B] dark:text-[#DCE5FA] font-bold shadow-2xs'
                            : 'text-[#5A6275] dark:text-[#9AA5BE] font-medium'
                        }`}
                      >
                        {opt.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* CPU Core Selector */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#141926] dark:text-[#E8EDF7] flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 text-[#26356B] dark:text-[#9DB2F2]" />
                    Paralel İşlemci Çekirdeği
                  </span>
                  <span className="font-mono tabular-nums font-bold text-[#26356B] dark:text-[#9DB2F2]">
                    {selectedCoreCount} çekirdek
                  </span>
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {CORE_OPTIONS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      disabled={isDistributing}
                      onClick={() => onSelectCoreCount(c)}
                      className={`h-8 rounded-lg text-xs font-mono tabular-nums font-bold border transition-colors cursor-pointer disabled:opacity-50 ${
                        selectedCoreCount === c
                          ? 'bg-[#26356B] dark:bg-[#3A52A0] border-[#26356B] dark:border-[#5E7CE2] text-white'
                          : 'bg-[#F7F6F2] dark:bg-[#182032] border-[#E6E3DC] dark:border-[#2C364D] text-[#353C4D] dark:text-[#D5DCEF] hover:bg-[#EFECE6] dark:hover:bg-[#1F2940]'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              {/* Quick Constraint Toggles */}
              <div className="space-y-2.5 pt-3 border-t border-[#ECE9E2] dark:border-[#242C3F]">
                <label className="flex items-center justify-between gap-2 text-xs text-[#141926] dark:text-[#E8EDF7] font-medium cursor-pointer">
                  <span>Aynı ders aynı güne gelmesin</span>
                  <input
                    type="checkbox"
                    checked={softProfile.preventSameDay}
                    onChange={(e) =>
                      onUpdateSoftProfile({
                        ...softProfile,
                        presetId: 'custom',
                        preventSameDay: e.target.checked,
                      })
                    }
                    className="w-4 h-4 rounded accent-[#26356B] cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between gap-2 text-xs text-[#141926] dark:text-[#E8EDF7] font-medium cursor-pointer">
                  <span>Öğretmenlere en az 1 boş gün aç</span>
                  <input
                    type="checkbox"
                    checked={softProfile.preferFreeDay}
                    onChange={(e) =>
                      onUpdateSoftProfile({
                        ...softProfile,
                        presetId: 'custom',
                        preferFreeDay: e.target.checked,
                      })
                    }
                    className="w-4 h-4 rounded accent-[#26356B] cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between gap-2 text-xs text-[#141926] dark:text-[#E8EDF7] font-medium cursor-pointer">
                  <span className="flex items-center gap-1.5">
                    <span>Akıllı havuz sıralaması</span>
                    {typeof feasibilityScore === 'number' && (
                      <span className="font-mono tabular-nums text-[11px] font-bold text-[#15694B] dark:text-[#34D399]">
                        · %{feasibilityScore}
                      </span>
                    )}
                  </span>
                  <input
                    type="checkbox"
                    checked={deepLearningActive}
                    onChange={(e) => onToggleDeepLearning(e.target.checked)}
                    className="w-4 h-4 rounded accent-[#26356B] cursor-pointer"
                  />
                </label>
              </div>

              {/* Deep Actions Links */}
              <div className="grid grid-cols-1 gap-1.5 pt-3 border-t border-[#ECE9E2] dark:border-[#242C3F]">
                <button
                  type="button"
                  onClick={() => {
                    setSettingsOpen(false);
                    onOpenRulesModal();
                  }}
                  className="w-full h-9 px-3 rounded-xl bg-[#F7F6F2] dark:bg-[#182032] hover:bg-[#EFECE6] dark:hover:bg-[#1F2940] text-[#141926] dark:text-[#E8EDF7] text-xs font-semibold flex items-center justify-between cursor-pointer transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <Settings2 className="w-3.5 h-3.5 text-[#5A6275] dark:text-[#9AA5BE]" />
                    Tüm Dağıtım Şartları &amp; Kurallar
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSettingsOpen(false);
                    onOpenQualityModal('constraints');
                  }}
                  className="w-full h-9 px-3 rounded-xl bg-[#F7F6F2] dark:bg-[#182032] hover:bg-[#EFECE6] dark:hover:bg-[#1F2940] text-[#141926] dark:text-[#E8EDF7] text-xs font-semibold flex items-center justify-between cursor-pointer transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <GitCompare className="w-3.5 h-3.5 text-[#26356B] dark:text-[#9DB2F2]" />
                    Kısıt Ağırlıkları &amp; Senaryolar
                  </span>
                  <span className="font-mono tabular-nums text-[11px] text-[#717889] dark:text-[#8E9AB2]">
                    {scenarioCount}/3
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSettingsOpen(false);
                    onOpenDeepAnalysis();
                  }}
                  className="w-full h-9 px-3 rounded-xl bg-[#F7F6F2] dark:bg-[#182032] hover:bg-[#EFECE6] dark:hover:bg-[#1F2940] text-[#141926] dark:text-[#E8EDF7] text-xs font-semibold flex items-center justify-between cursor-pointer transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <Brain
                      className={`w-3.5 h-3.5 text-[#26356B] dark:text-[#9DB2F2] ${
                        isRunningDeepAnalysis ? 'animate-spin' : ''
                      }`}
                    />
                    Derin Kestirimsel Analiz Raporu
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
