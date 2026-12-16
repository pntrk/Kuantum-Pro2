import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Cpu,
  Lock,
  ShieldCheck,
  Square,
  Wand2,
} from 'lucide-react';
import { CoreProgressState, DistributionState } from '../types/workerMessages';

interface QuantumTelemetryModalProps {
  distributeState: DistributionState;
  coreStates: CoreProgressState[];
  onStop: () => void;
  totalInitialUnplaced?: number;
  lockedBlockCount?: number;
}

function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const QuantumTelemetryModal: React.FC<QuantumTelemetryModalProps> = ({
  distributeState,
  coreStates,
  onStop,
  totalInitialUnplaced = 0,
  lockedBlockCount = 0,
}) => {
  const [elapsedSec, setElapsedSec] = useState(0);
  const [showCoreDetails, setShowCoreDetails] = useState(false);

  useEffect(() => {
    if (!distributeState.isRunning) {
      setElapsedSec(0);
      return;
    }
    const start = Date.now();
    setElapsedSec(0);
    const timer = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - start) / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [distributeState.isRunning]);

  if (!distributeState.isRunning) return null;

  const totalCores = coreStates.length;
  const activeCores = coreStates.filter(
    (c) => c.status === 'running' || c.status === 'idle'
  ).length;

  const currentUnplacedValues = coreStates
    .map((c) => c.unplaced)
    .filter((v): v is number => typeof v === 'number');

  const bestUnplaced =
    currentUnplacedValues.length > 0 ? Math.min(...currentUnplacedValues) : 0;

  const totalPlacedEstimated =
    totalInitialUnplaced > 0
      ? Math.max(0, totalInitialUnplaced - bestUnplaced)
      : 0;

  const overallProgress = Math.min(100, Math.max(0, distributeState.progress || 0));
  const isStopping = distributeState.phase.startsWith('İptal');

  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset =
    circumference - (overallProgress / 100) * circumference;

  return (
    <div className="fixed inset-0 bg-[#141926]/55 z-[300] flex items-end sm:items-center justify-center p-0 sm:p-4 backdrop-blur-xs">
      <div className="mobile-sheet-enter bg-white border border-[#E6E3DC] rounded-t-3xl sm:rounded-2xl shadow-2xl max-w-xl w-full max-h-[92dvh] text-[#141926] overflow-y-auto scroll-contain">
        <div className="w-full flex justify-center pt-2.5 pb-0.5 sm:hidden shrink-0 touch-none bg-white">
          <div className="w-10 h-1 bg-[#D5D0C5] rounded-full" />
        </div>
        {/* Top Hero Progress Band */}
        <div className="p-5 sm:p-6 flex flex-col sm:flex-row items-center gap-4 sm:gap-5 border-b border-[#ECE9E2]">
          <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r={radius}
                className="text-[#ECE9E2] stroke-current"
                strokeWidth="7"
                fill="transparent"
              />
              <circle
                cx="50"
                cy="50"
                r={radius}
                className="text-[#26356B] transition-all duration-300 ease-out stroke-current"
                strokeWidth="7"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                fill="transparent"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center font-mono tabular-nums">
              <span className="text-xl font-extrabold tracking-tight text-[#141926]">
                %{overallProgress}
              </span>
              <span className="text-[10px] font-semibold text-[#717889]">
                {formatElapsed(elapsedSec)}
              </span>
            </div>
          </div>

          <div className="text-center sm:text-left min-w-0 flex-1 space-y-1">
            <div className="flex items-center justify-center sm:justify-start gap-2 text-xs font-semibold text-[#26356B]">
              <Wand2 className="w-3.5 h-3.5 shrink-0" />
              <span>Otomatik Dağıtım Çalışıyor</span>
              <span className="text-[#D5D0C5]" aria-hidden="true">
                ·
              </span>
              <span className="font-mono tabular-nums text-[#717889]">
                {totalCores} Çekirdek
              </span>
            </div>
            <h2 className="text-lg font-extrabold text-[#141926] tracking-tight">
              En Dengeli Ders Programı Hazırlanıyor
            </h2>
            <p
              className="text-xs text-[#5A6275] leading-relaxed truncate"
              title={distributeState.phase}
            >
              {distributeState.phase ||
                'Kilitli saatler ve öğretmen kısıtları korunarak en iyi yerleşim hesaplanıyor...'}
            </p>
          </div>
        </div>

        {/* Clean 3-Column Tabular Metrics Strip (Zero Nested Cards) */}
        <div className="grid grid-cols-3 divide-x divide-[#ECE9E2] bg-[#FAF9F6] border-b border-[#ECE9E2]">
          <div className="px-4 py-3.5 text-center">
            <div className="text-[11px] font-semibold text-[#5A6275]">Yerleşen Kart</div>
            <div className="text-xl font-extrabold font-mono tabular-nums text-[#15694B] mt-0.5">
              {totalInitialUnplaced > 0 ? totalPlacedEstimated : '—'}
            </div>
          </div>
          <div className="px-4 py-3.5 text-center">
            <div className="text-[11px] font-semibold text-[#5A6275]">Kalan Kart</div>
            <div className="text-xl font-extrabold font-mono tabular-nums text-[#B45309] mt-0.5">
              {bestUnplaced}
            </div>
          </div>
          <div className="px-4 py-3.5 text-center">
            <div className="text-[11px] font-semibold text-[#5A6275] flex items-center justify-center gap-1">
              <Lock className="w-3 h-3 text-[#26356B]" />
              <span>Kilitli Korunan</span>
            </div>
            <div className="text-xl font-extrabold font-mono tabular-nums text-[#26356B] mt-0.5">
              {lockedBlockCount}
            </div>
          </div>
        </div>

        {/* Collapsible Per-Core Progress Drawer */}
        <div className="px-6 py-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-[#5A6275]">
              <ShieldCheck className="w-4 h-4 text-[#15694B] shrink-0" />
              <span>
                Dağıtım öncesi otomatik yedek alındı; istediğiniz an durdurup en iyi sonucu uygulayabilirsiniz.
              </span>
            </div>
          </div>

          {totalCores > 0 && (
            <div className="border-t border-[#ECE9E2] pt-3">
              <button
                type="button"
                onClick={() => setShowCoreDetails((prev) => !prev)}
                className="w-full flex items-center justify-between text-xs font-semibold text-[#5A6275] hover:text-[#141926] cursor-pointer py-1"
              >
                <span className="flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5 text-[#26356B]" />
                  <span>
                    Paralel Çekirdek Detayları ({activeCores} aktif / {totalCores})
                  </span>
                </span>
                {showCoreDetails ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>

              {showCoreDetails && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2.5 max-h-40 overflow-y-auto pr-0.5">
                  {coreStates.map((core, idx) => {
                    const isFailed = core.status === 'failed';
                    const isDone = core.status === 'completed' || core.progress === 100;
                    return (
                      <div
                        key={idx}
                        className="p-2.5 rounded-xl border border-[#ECE9E2] bg-[#FAF9F6] space-y-1.5"
                      >
                        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                          <span className="font-bold text-[#353C4D]">#{idx + 1}</span>
                          <span
                            className={`font-extrabold ${
                              isFailed
                                ? 'text-[#B91C1C]'
                                : isDone
                                  ? 'text-[#15694B]'
                                  : 'text-[#26356B]'
                            }`}
                          >
                            {isFailed ? 'Hata' : `%${core.progress}`}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-[#E6E3DC] overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              isFailed
                                ? 'bg-[#B91C1C]'
                                : isDone
                                  ? 'bg-[#15694B]'
                                  : 'bg-[#26356B]'
                            }`}
                            style={{ width: `${isFailed ? 100 : core.progress}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Primary Stop & Apply Best CTA */}
          <div className="pb-safe sm:pb-0">
            <button
              type="button"
              onClick={onStop}
              disabled={isStopping}
              className="btn-tactile w-full min-h-[48px] sm:min-h-[44px] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[#B91C1C] font-bold rounded-xl transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer text-xs sm:text-sm px-4"
            >
              <Square className="w-3.5 h-3.5 fill-current shrink-0" />
              <span className="truncate">
                {isStopping
                  ? 'İşlem Durduruluyor...'
                  : 'Durdur ve En İyi Sonucu Uygula'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
