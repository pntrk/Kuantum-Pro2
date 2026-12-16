import React, { useState } from 'react';
import { 
  Brain, 
  Sparkles, 
  CheckCircle2, 
  AlertTriangle, 
  XCircle, 
  RefreshCw, 
  ShieldAlert, 
  Layers, 
  TrendingUp, 
  Clock, 
  UserX, 
  HelpCircle, 
  Zap, 
  Sliders, 
  ArrowRight,
  Flame,
  Swords,
  X
} from 'lucide-react';
import { ShadowAnalysisResult, CardHeatmap } from '../types/shadowAnalysisTypes';

interface DeepPredictiveAnalysisModalProps {
  isOpen: boolean;
  onClose: () => void;
  analysis: ShadowAnalysisResult | null;
  isRunningDeep: boolean;
  onForceDeepRun: () => void;
  onApplyPredictiveSort?: () => void;
  deepLearningActive: boolean;
  onToggleDeepLearning: (active: boolean) => void;
}

export const DeepPredictiveAnalysisModal: React.FC<DeepPredictiveAnalysisModalProps> = ({
  isOpen,
  onClose,
  analysis,
  isRunningDeep,
  onForceDeepRun,
  onApplyPredictiveSort,
  deepLearningActive,
  onToggleDeepLearning
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'heatmap' | 'bottlenecks'>('overview');
  if (!isOpen) return null;

  const getStatusBadge = (status?: string) => {
    switch (status) {
      case 'optimal':
        return { label: 'Optimum / Mükemmel Dağıtılabilir', color: 'bg-emerald-100 text-emerald-800 border-emerald-300', icon: CheckCircle2 };
      case 'feasible':
        return { label: 'Dağıtılabilir', color: 'bg-blue-100 text-blue-800 border-blue-300', icon: CheckCircle2 };
      case 'tight':
        return { label: 'Dar Boğazlar Mevcut', color: 'bg-amber-100 text-amber-800 border-amber-300', icon: AlertTriangle };
      case 'critical':
        return { label: 'Kritik Risk / Dar Kapasite', color: 'bg-orange-100 text-orange-800 border-orange-300', icon: AlertTriangle };
      case 'impossible':
        return { label: 'Dağıtılamaz / 0 Uygun Saat', color: 'bg-rose-100 text-rose-800 border-rose-300', icon: XCircle };
      default:
        return { label: 'Analiz Ediliyor...', color: 'bg-slate-100 text-slate-800 border-slate-300', icon: RefreshCw };
    }
  };

  const statusBadge = getStatusBadge(analysis?.solvabilityStatus);
  const StatusIcon = statusBadge.icon;
  const feasibilityScore = analysis?.feasibilityScore ?? 0;
  const heatmap = analysis?.heatmap;
  const cardHeatmapList: CardHeatmap[] = heatmap?.cards ? Object.values(heatmap.cards) : [];
  const deadEnds = analysis?.deadEndWarnings || [];

  return (
    <div
      className="fixed inset-0 z-[120] bg-[#141926]/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="mobile-sheet-enter bg-white w-full max-w-5xl rounded-t-3xl sm:rounded-2xl shadow-2xl border border-[#E6E3DC] overflow-hidden flex flex-col max-h-[94dvh] sm:max-h-[92dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="w-full flex justify-center pt-2.5 pb-1 sm:hidden shrink-0 touch-none bg-white" onClick={onClose}>
          <div className="w-10 h-1 bg-[#D5D0C5] rounded-full" />
        </div>

        {/* Header */}
        <div className="bg-white text-[#141926] px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between gap-2.5 border-b border-[#E6E3DC] shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#EDF0FA] flex items-center justify-center border border-[#C7D0EE] shrink-0">
              <Brain className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-[#26356B]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-lg font-bold tracking-tight text-[#141926] truncate">Derin Analiz & Isı Haritası</h2>
                <span className="hidden sm:inline text-[11px] font-semibold text-[#717889]">
                  · Kestirimsel Motor
                </span>
              </div>
              <p className="text-xs text-[#717889] hidden sm:block truncate">
                Tahtadaki boşlukları tarar, çakışma potansiyelini ve ders zorluk ağırlıklarını hesaplar
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onForceDeepRun}
              disabled={isRunningDeep}
              className="btn-tactile min-h-[40px] sm:min-h-[36px] bg-[#EDF0FA] hover:bg-[#E1E7F8] text-[#26356B] border border-[#C7D0EE] px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
              title="Çok aşamalı Monte Carlo simülasyonunu baştan çalıştır"
            >
              <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isRunningDeep ? 'animate-spin' : ''}`} />
              <span className="sm:hidden">{isRunningDeep ? 'Hesap...' : 'Yenile'}</span>
              <span className="hidden sm:inline">{isRunningDeep ? 'Hesaplanıyor...' : 'Simülasyonu Yenile'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] rounded-xl flex items-center justify-center text-[#717889] hover:text-[#141926] hover:bg-[#F0EFEA] transition-colors cursor-pointer shrink-0"
              aria-label="Kapat"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="bg-[#F7F6F2] border-b border-[#E6E3DC] px-4 sm:px-6 flex items-center gap-4 text-xs font-semibold overflow-x-auto no-scrollbar shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`min-h-[44px] py-2.5 border-b-2 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'overview'
                ? 'border-[#26356B] text-[#26356B]'
                : 'border-transparent text-[#717889] hover:text-[#141926]'
            }`}
          >
            <Layers className="w-4 h-4 shrink-0" />
            Genel Durum
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('heatmap')}
            className={`min-h-[44px] py-2.5 border-b-2 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'heatmap'
                ? 'border-[#26356B] text-[#26356B]'
                : 'border-transparent text-[#717889] hover:text-[#141926]'
            }`}
          >
            <Flame className="w-4 h-4 text-[#B45309] shrink-0" />
            Zorluk Matrisi ({cardHeatmapList.length})
            {deadEnds.length > 0 && (
              <span className="text-[#B91C1C] text-[11px] font-bold tabular-nums">
                · {deadEnds.length} Çıkmaz
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('bottlenecks')}
            className={`min-h-[44px] py-2.5 border-b-2 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'bottlenecks'
                ? 'border-[#26356B] text-[#26356B]'
                : 'border-transparent text-[#717889] hover:text-[#141926]'
            }`}
          >
            <UserX className="w-4 h-4 shrink-0" />
            Dar Boğazlar ({analysis?.bottlenecks.length || 0})
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 pb-safe-lg sm:pb-6 overflow-y-auto scroll-contain space-y-4 sm:space-y-5 flex-1 custom-scrollbar bg-[#F7F6F2]/60">
          
          {/* Instant Dead-End Alert Banner */}
          {deadEnds.length > 0 && (
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 space-y-2 shadow-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-rose-800 font-black text-sm">
                  <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                  <span>Matematiksel Çıkmaz Tespiti (Dead-End Detection): {deadEnds.length} Ders İçin 0 Boş Yer Kaldı!</span>
                </div>
                <span className="bg-rose-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full uppercase">
                  Kritik Engel
                </span>
              </div>
              <p className="text-xs text-rose-700 leading-relaxed">
                Kullanıcının belirlediği kapalı saat kısıtlamaları veya mevcut kilitli yerleşimler sebebiyle aşağıdaki dersler için ortak boş zaman dilimi matematiksel olarak tükenmiştir:
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
                {deadEnds.map((w, i) => (
                  <div key={i} className="bg-white p-3 rounded-lg border border-rose-200 shadow-xs text-xs space-y-1">
                    <div className="flex items-center justify-between font-bold text-slate-800">
                      <span className="text-rose-700 font-black">{w.subject}</span>
                      <span className="bg-rose-100 text-rose-800 px-2 py-0.5 rounded text-[10px] font-bold">{w.hours} Saat</span>
                    </div>
                    <div className="text-[11px] text-slate-700 font-semibold">{w.warningMessage}</div>
                    <div className="text-[10px] text-slate-500">{w.details}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'overview' && (
            <>
              {/* Top KPI Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                
                {/* Feasibility Index */}
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
                  <div className="flex items-center justify-between text-slate-500 text-xs font-bold mb-1">
                    <span>Dağıtılabilirlik Skoru</span>
                    <Sparkles className="w-4 h-4 text-indigo-500" />
                  </div>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className={`text-3xl font-black ${
                      feasibilityScore >= 80 ? 'text-emerald-600' :
                      feasibilityScore >= 50 ? 'text-amber-600' : 'text-rose-600'
                    }`}>
                      %{feasibilityScore}
                    </span>
                    <span className="text-[10px] text-slate-400 font-semibold">tahmini başarı</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-full mt-3 overflow-hidden border border-slate-200">
                    <div 
                      className={`h-full rounded-full transition-all duration-500 ${
                        feasibilityScore >= 80 ? 'bg-emerald-500' :
                        feasibilityScore >= 50 ? 'bg-amber-500' : 'bg-rose-500'
                      }`}
                      style={{ width: `${feasibilityScore}%` }}
                    />
                  </div>
                </div>

                {/* Status Classification */}
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
                  <div className="flex items-center justify-between text-slate-500 text-xs font-bold mb-1">
                    <span>Programın Durumu</span>
                    <Layers className="w-4 h-4 text-blue-500" />
                  </div>
                  <div className={`mt-2 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-black ${statusBadge.color}`}>
                    <StatusIcon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{statusBadge.label}</span>
                  </div>
                  <p className="text-[10px] text-slate-500 mt-2">
                    {analysis?.bottlenecks.length ? `${analysis.bottlenecks.length} kritik dar boğaz saptandı` : 'Kapasite engeli yok'}
                  </p>
                </div>

                {/* Sim Placement Rate */}
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
                  <div className="flex items-center justify-between text-slate-500 text-xs font-bold mb-1">
                    <span>Monte Carlo Simülasyonu</span>
                    <TrendingUp className="w-4 h-4 text-purple-500" />
                  </div>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-3xl font-black text-slate-800">
                      %{analysis?.predictiveStats.simulatedPlacementRate ?? 0}
                    </span>
                    <span className="text-[10px] text-slate-400 font-semibold">yerleşim oranı</span>
                  </div>
                  <p className="text-[10px] text-slate-500 mt-2 flex items-center gap-1">
                    <Clock className="w-3 h-3 text-slate-400" />
                    {analysis?.predictiveStats.computationTimeMs ?? 0} ms arka plan süresi
                  </p>
                </div>

                {/* Teacher Balance Index */}
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
                  <div className="flex items-center justify-between text-slate-500 text-xs font-bold mb-1">
                    <span>Öğretmen Yük Dengesi</span>
                    <Sliders className="w-4 h-4 text-emerald-500" />
                  </div>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-3xl font-black text-indigo-600">
                      %{analysis?.predictiveStats.teacherLoadBalanceScore ?? 0}
                    </span>
                    <span className="text-[10px] text-slate-400 font-semibold">homojenlik</span>
                  </div>
                  <p className="text-[10px] text-slate-500 mt-2">
                    Bekleyen ders: <span className="font-bold text-slate-700">{analysis?.predictiveStats.unplacedLessons ?? 0}</span>
                  </p>
                </div>

              </div>

              {/* Deep Learning Toggle & Pool Sync Banner */}
              <div className="bg-white border border-[#E6E3DC] rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-[#EDF0FA] text-[#26356B] border border-[#C7D0EE] rounded-xl shrink-0">
                    <Zap className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-[#141926] uppercase tracking-wide">
                      Tahmine Dayalı Akıllı Havuz Sıralaması
                    </h4>
                    <p className="text-xs text-[#4B5263] mt-0.5">
                      Zor ve kısıtlı dersleri otomatik tespit edip dağıtım motorunun ilk sırasına yerleştirir.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                  {onApplyPredictiveSort && (
                    <button
                      onClick={onApplyPredictiveSort}
                      className="btn-tactile bg-[#26356B] hover:bg-[#1B2652] text-white px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <ArrowRight className="w-3.5 h-3.5" /> Havuzu Zorluğa Göre Diz
                    </button>
                  )}
                  <label className="flex items-center gap-2 cursor-pointer bg-[#F7F6F2] px-3 py-2 rounded-lg border border-[#E6E3DC] text-xs font-semibold text-[#141926]">
                    <input 
                      type="checkbox" 
                      className="hidden" 
                      checked={deepLearningActive} 
                      onChange={(e) => onToggleDeepLearning(e.target.checked)} 
                    />
                    <span>Sürekli Öğrenme:</span>
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                      deepLearningActive ? 'bg-[#26356B] text-white' : 'bg-[#E6E3DC] text-[#4B5263]'
                    }`}>
                      {deepLearningActive ? 'Açık' : 'Kapalı'}
                    </span>
                  </label>
                </div>
              </div>

              {/* Two-Column Section: Smart Recommendations */}
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2 font-black text-slate-800 text-sm">
                    <Sparkles className="w-4 h-4 text-indigo-500" />
                    <span>Akıllı Dağıtım Tavsiyeleri</span>
                  </div>
                  <span className="text-xs bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded font-bold">
                    {analysis?.suggestedFixes.length || 0} Tavsiye
                  </span>
                </div>

                {(!analysis?.suggestedFixes || analysis.suggestedFixes.length === 0) ? (
                  <div className="py-6 text-center text-slate-400 text-xs">
                    <HelpCircle className="w-8 h-8 text-indigo-300 mx-auto mb-2 opacity-80" />
                    Önerilecek ek kısıtlama gevşetmesi bulunmuyor.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-72 overflow-y-auto pr-1 custom-scrollbar">
                    {analysis.suggestedFixes.map((fix, idx) => (
                      <div 
                        key={idx} 
                        className={`p-3 rounded-lg border text-xs space-y-1.5 transition-colors ${
                          fix.severity === 'critical' ? 'bg-rose-50/70 border-rose-200' :
                          fix.severity === 'warning' ? 'bg-amber-50/70 border-amber-200' :
                          fix.severity === 'success' ? 'bg-emerald-50/70 border-emerald-200' :
                          'bg-blue-50/70 border-blue-200'
                        }`}
                      >
                        <div className="flex items-center gap-2 font-bold text-slate-800">
                          {fix.severity === 'critical' ? <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" /> :
                           fix.severity === 'warning' ? <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" /> :
                           <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                          <span className="text-slate-900 font-black">{fix.title}</span>
                        </div>
                        <p className="text-slate-600 text-xs leading-relaxed">{fix.description}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {/* TAB 2: Heatmap & Probability Matrix */}
          {activeTab === 'heatmap' && (
            <div className="space-y-4">
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div>
                  <h3 className="font-black text-slate-800 text-sm flex items-center gap-2">
                    <Flame className="w-4 h-4 text-amber-500" />
                    Ders Kartı Zorluk & Çakışma Isı Matrisi
                  </h3>
                  <p className="text-xs text-slate-500">
                    Her kartın tahtada kalan geçerli (çakışmasız) slot sayısı, rekabet ettiği diğer kartlar ve Heuristic Zorluk Ağırlığı
                  </p>
                </div>
                {heatmap?.maxContentionSlot && (
                  <div className="bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg text-xs text-amber-900">
                    <span className="font-bold">En Yoğun Talep Slotu:</span> Gün {heatmap.maxContentionSlot.dayIndex + 1}, Saat {heatmap.maxContentionSlot.periodIndex + 1} ({heatmap.maxContentionSlot.contentionScore} kart talip)
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {cardHeatmapList.map((card) => {
                  const isDead = card.isDeadEnd || card.validSlotsCount === 0;
                  return (
                    <div 
                      key={card.cardId} 
                      className={`p-3.5 rounded-xl border transition-all shadow-xs space-y-2.5 ${
                        isDead ? 'bg-rose-50/80 border-rose-300' :
                        card.difficultyLevel === 'extreme' ? 'bg-amber-50/80 border-amber-300' :
                        card.difficultyLevel === 'high' ? 'bg-orange-50/60 border-orange-200' :
                        'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {/* Card Header */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 truncate">
                          <span className="font-black text-slate-900 text-xs truncate">{card.subject}</span>
                          <span className="text-[10px] text-slate-500 font-bold bg-slate-100 px-1.5 py-0.2 rounded">
                            {card.hours}s
                          </span>
                        </div>
                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                          isDead ? 'bg-rose-600 text-white' :
                          card.difficultyLevel === 'extreme' ? 'bg-amber-600 text-white' :
                          card.difficultyLevel === 'high' ? 'bg-orange-500 text-white' :
                          'bg-indigo-100 text-indigo-800'
                        }`}>
                          {isDead ? 'Dead-End (0)' : `Ağırlık: ${card.heuristicWeight}`}
                        </span>
                      </div>

                      {/* Teachers & Classes */}
                      <div className="text-[11px] text-slate-600 space-y-0.5">
                        <div className="truncate">Öğretmen: <span className="font-semibold text-slate-800">{card.teachers.join(', ') || '-'}</span></div>
                        <div className="truncate">Sınıf: <span className="font-semibold text-slate-800">{card.classes.join(', ') || '-'}</span></div>
                      </div>

                      {/* Remaining Valid Slots Indicator */}
                      <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between text-xs">
                        <span className="text-slate-500 font-medium">Kalan Geçerli Slot:</span>
                        <span className={`font-black px-2 py-0.5 rounded ${
                          isDead ? 'bg-rose-200 text-rose-900' :
                          card.validSlotsCount <= 3 ? 'bg-amber-200 text-amber-900' :
                          'bg-emerald-100 text-emerald-800'
                        }`}>
                          {card.validSlotsCount} alternatif
                        </span>
                      </div>

                      {/* Competing Cards List */}
                      {card.competingCards && card.competingCards.length > 0 && (
                        <div className="pt-1.5 border-t border-slate-200/50 space-y-1">
                          <div className="text-[10px] text-slate-500 font-bold flex items-center gap-1">
                            <Swords className="w-3 h-3 text-slate-400" />
                            En Çok Rekabet Ettiği Dersler:
                          </div>
                          <div className="space-y-1">
                            {card.competingCards.slice(0, 2).map((comp, cIdx) => (
                              <div key={cIdx} className="text-[10px] bg-black/5 p-1 rounded flex items-center justify-between">
                                <span className="font-semibold text-slate-800 truncate max-w-[140px]">{comp.subject}</span>
                                <span className="text-slate-500 text-[9px] truncate max-w-[100px]">{comp.conflictResource}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: Capacity Bottlenecks */}
          {activeTab === 'bottlenecks' && (
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2 font-black text-slate-800 text-sm">
                  <UserX className="w-4 h-4 text-amber-500" />
                  <span>Kapasite & Kısıtlama Dar Boğazları</span>
                </div>
                <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-bold">
                  {analysis?.bottlenecks.length || 0} Kayıt
                </span>
              </div>

              {(!analysis?.bottlenecks || analysis.bottlenecks.length === 0) ? (
                <div className="py-8 text-center text-slate-400 text-xs">
                  <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto mb-2 opacity-80" />
                  Belirgin bir kapasite dar boğazı veya aşırı kısıtlama tespit edilmedi.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {analysis.bottlenecks.map((item, idx) => (
                    <div key={idx} className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 font-bold text-xs text-slate-800">
                          <span className={`w-2 h-2 rounded-full ${item.riskScore >= 90 ? 'bg-rose-500' : 'bg-amber-500'}`} />
                          <span>{item.name}</span>
                          <span className="text-[10px] text-slate-400 uppercase font-semibold">({item.type})</span>
                        </div>
                        <span className={`text-[10px] font-black px-2 py-0.5 rounded ${
                          item.riskScore >= 90 ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'
                        }`}>
                          Risk: %{item.riskScore}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">{item.message}</p>
                      <div className="flex items-center gap-3 text-[10px] text-slate-500 pt-1">
                        <span>Açık Alan: <b>{item.freeHours}s</b></span>
                        <span>İhtiyaç: <b>{item.requiredHours}s</b></span>
                        <span>Doluluk: <b>%{item.utilizationRate}</b></span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="bg-white border-t border-slate-200 px-6 py-3.5 flex items-center justify-between">
          <div className="text-xs text-slate-500 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Sürekli Analiz & Zorluk Isı Haritası arka planda otomatik güncellenir</span>
          </div>
          <button
            onClick={onClose}
            className="bg-slate-800 hover:bg-slate-900 text-white font-bold px-5 py-2 rounded-xl text-xs shadow-sm transition-all"
          >
            Kapat
          </button>
        </div>

      </div>
    </div>
  );
};

