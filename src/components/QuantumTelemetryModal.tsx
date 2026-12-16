import React from 'react';
import {
  Activity,
  Cpu,
  Square,
  CheckCircle2,
  Sparkles,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import { CoreProgressState, DistributionState } from '../types/workerMessages';

interface QuantumTelemetryModalProps {
  distributeState: DistributionState;
  coreStates: CoreProgressState[];
  onStop: () => void;
  totalInitialUnplaced?: number;
}

export const QuantumTelemetryModal: React.FC<QuantumTelemetryModalProps> = ({
  distributeState,
  coreStates,
  onStop,
  totalInitialUnplaced = 0,
}) => {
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

  const overallProgress = distributeState.progress || 0;

  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset =
    circumference - (overallProgress / 100) * circumference;

  return (
    <div className="fixed inset-0 bg-[#141926]/55 z-[300] flex flex-col items-center justify-center p-4 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white border border-[#E6E3DC] p-6 md:p-7 rounded-2xl shadow-2xl max-w-2xl w-full text-[#141926] flex flex-col relative overflow-hidden">
        {/* Top Header & Radial Progress */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-5 mb-5 pb-5 border-b border-[#E6E3DC]">
          <div className="flex items-center gap-5 w-full md:w-auto">
            <div className="relative w-22 h-22 shrink-0 flex items-center justify-center">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r={radius}
                  className="text-[#F0EFEA] stroke-current"
                  strokeWidth="7.5"
                  fill="transparent"
                />
                <circle
                  cx="50"
                  cy="50"
                  r={radius}
                  className="text-[#26356B] transition-all duration-300 ease-out stroke-current"
                  strokeWidth="7.5"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                  fill="transparent"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center tabular-nums">
                <span className="text-lg font-extrabold tracking-tight text-[#141926]">
                  {overallProgress}%
                </span>
                <span className="text-[9px] font-bold text-[#717889] uppercase tracking-wider">
                  Yerleşim
                </span>
              </div>
            </div>

            <div className="text-left min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-semibold text-[#26356B]">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>Çok Çekirdekli Dağıtım Motoru</span>
                <span className="text-[#D5D0C5]">·</span>
                <span className="text-[#717889] tabular-nums">{totalCores} Çekirdek</span>
              </div>
              <h2 className="text-lg md:text-xl font-bold text-[#141926] mt-0.5 tracking-tight">
                Otomatik Ders Dağıtımı
              </h2>
              <p
                className="text-xs text-[#4B5263] font-medium truncate max-w-sm mt-0.5"
                title={distributeState.phase}
              >
                {distributeState.phase || 'Kısıtlar ve ders kombinasyonları hesaplanıyor...'}
              </p>
            </div>
          </div>

          {/* Quick Metrics */}
          <div className="grid grid-cols-2 gap-2.5 w-full md:w-auto shrink-0">
            <div className="bg-[#EDF6F0] border border-[#CFE7D8] px-3.5 py-2.5 rounded-xl text-center min-w-[96px]">
              <div className="text-[10px] font-bold text-[#15694B] uppercase flex items-center justify-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> Yerleşen
              </div>
              <div className="text-lg font-extrabold text-[#15694B] mt-0.5 tabular-nums">
                {totalPlacedEstimated > 0
                  ? totalPlacedEstimated
                  : totalInitialUnplaced
                    ? totalInitialUnplaced - bestUnplaced
                    : '—'}
              </div>
            </div>

            <div className="bg-[#FEF7EC] border border-[#F5DEC0] px-3.5 py-2.5 rounded-xl text-center min-w-[96px]">
              <div className="text-[10px] font-bold text-[#B45309] uppercase flex items-center justify-center gap-1">
                <Clock className="w-3 h-3" /> Kalan Kart
              </div>
              <div className="text-lg font-extrabold text-[#B45309] mt-0.5 tabular-nums">
                {bestUnplaced}
              </div>
            </div>
          </div>
        </div>

        {/* Multi-Core Progress Grid */}
        <div className="w-full space-y-2.5 mb-5 max-h-[38vh] overflow-y-auto custom-scrollbar pr-1">
          <div className="text-[11px] font-bold text-[#717889] uppercase tracking-wider flex items-center justify-between px-0.5 tabular-nums">
            <span>Çekirdek İlerleme Durumu</span>
            <span>
              {activeCores} Aktif · {totalCores} Toplam
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {coreStates.map((core, idx) => {
              const isFailed = core.status === 'failed';
              const isRecovering = core.status === 'recovering';
              const isDone = core.status === 'completed' || core.progress === 100;
              const coreIter = core.iter || 0;

              return (
                <div
                  key={idx}
                  className={`p-3 rounded-xl border flex flex-col justify-between gap-2 text-left transition-colors ${
                    isFailed
                      ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                      : isRecovering
                        ? 'bg-[#FEF7EC] border-[#F5DEC0] text-[#92400E]'
                        : isDone
                          ? 'bg-[#EDF6F0] border-[#CFE7D8] text-[#15694B]'
                          : 'bg-[#F7F6F2] border-[#E6E3DC] text-[#141926]'
                  }`}
                >
                  <div className="flex justify-between items-center text-xs">
                    <div className="flex items-center gap-1.5 font-bold">
                      <Cpu
                        className={`w-3.5 h-3.5 ${
                          isFailed
                            ? 'text-[#B91C1C]'
                            : isRecovering
                              ? 'text-[#B45309] animate-spin'
                              : isDone
                                ? 'text-[#15694B]'
                                : 'text-[#26356B]'
                        }`}
                      />
                      <span>Çekirdek #{idx + 1}</span>
                      {core.retryCount > 0 && (
                        <span className="text-[10px] font-semibold text-[#B45309]">
                          · {core.retryCount} kurtarma
                        </span>
                      )}
                    </div>

                    <span
                      className={`font-bold text-xs tabular-nums ${
                        isFailed
                          ? 'text-[#B91C1C]'
                          : isDone
                            ? 'text-[#15694B]'
                            : 'text-[#26356B]'
                      }`}
                    >
                      {isFailed ? 'Hata' : `${core.progress}%`}
                    </span>
                  </div>

                  {/* Progress Track */}
                  <div className="w-full bg-[#E6E3DC] h-1.5 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 rounded-full ${
                        isFailed
                          ? 'bg-[#B91C1C]'
                          : isRecovering
                            ? 'bg-[#B45309]'
                            : isDone
                              ? 'bg-[#15694B]'
                              : 'bg-[#26356B]'
                      }`}
                      style={{ width: `${isFailed ? 100 : core.progress}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-[#717889] font-medium truncate">
                    <span className="truncate max-w-[180px]" title={core.phase}>
                      {core.phase || 'Optimizasyon sürüyor...'}
                    </span>
                    {coreIter > 0 && (
                      <span className="shrink-0 font-mono tabular-nums text-[10px] text-[#717889]">
                        {coreIter} adım
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Status Note */}
        <div className="bg-[#F7F6F2] px-4 py-3 rounded-xl border border-[#E6E3DC] w-full mb-4 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#EDF0FA] border border-[#C7D0EE] text-[#26356B] flex items-center justify-center shrink-0">
              <Activity className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-[#141926]">
                Kempe ve Yer Değiştirme Zincirleri Aktif
              </div>
              <div className="text-[11px] text-[#4B5263] truncate">
                Kilitli saatler ve öğretmen kısıtları korunarak en dengeli çözüm aranıyor.
              </div>
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-[#15694B] font-semibold shrink-0">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Otomatik Kurtarma</span>
          </div>
        </div>

        {/* Stop Action Button */}
        <button
          onClick={onStop}
          disabled={distributeState.phase.startsWith('İptal')}
          className="btn-tactile w-full bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[#B91C1C] font-bold py-2.5 rounded-xl transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer text-xs sm:text-sm"
        >
          <Square className="w-3.5 h-3.5 fill-current" />
          {distributeState.phase.startsWith('İptal')
            ? 'İşlem Durduruluyor...'
            : 'Dağıtımı Durdur ve En İyi Sonucu Uygula'}
        </button>
      </div>
    </div>
  );
};
