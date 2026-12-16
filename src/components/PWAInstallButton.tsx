import React, { useState } from 'react';
import { Download, Smartphone, X, Share } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`btn-tactile min-h-[40px] md:min-h-0 md:h-9 bg-[#EDF0FA] hover:bg-[#DFE4F7] text-[#26356B] border border-[#C7D0EE] px-3 rounded-lg font-semibold text-xs flex items-center justify-center gap-1.5 shrink-0 cursor-pointer touch-manipulation whitespace-nowrap ${className}`}
        title="Uygulamayı telefon veya bilgisayara yükle"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden lg:inline">Uygulamayı Yükle</span>
        <span className="lg:hidden">Yükle</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`btn-tactile min-h-[40px] md:min-h-0 md:h-9 bg-[#EDF0FA] hover:bg-[#DFE4F7] border border-[#C7D0EE] text-[#26356B] px-3 rounded-lg font-semibold text-xs flex items-center justify-center gap-1.5 shrink-0 cursor-pointer touch-manipulation whitespace-nowrap ${className}`}
          title="iPhone / iPad Ana Ekrana Ekle"
        >
          <Smartphone className="w-3.5 h-3.5 text-[#26356B] shrink-0" />
          <span className="hidden lg:inline">Ana Ekrana Ekle</span>
          <span className="lg:hidden">Yükle</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-[300] flex items-end sm:items-center justify-center bg-[#141926]/45 backdrop-blur-xs p-0 sm:p-4">
            <div className="w-full max-w-sm rounded-t-3xl sm:rounded-2xl bg-white p-5 pb-safe shadow-xl text-[#141926] border border-[#E6E3DC]">
              <div className="w-10 h-1 bg-[#D5D0C5] rounded-full mx-auto mb-3 sm:hidden" />
              <div className="flex items-center justify-between pb-3 border-b border-[#F0EFEA]">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#EDF0FA] border border-[#C7D0EE] text-[#26356B] flex items-center justify-center">
                    <Smartphone className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-bold text-[#141926]">iPhone / iPad&apos;e Yükle</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="w-9 h-9 rounded-lg hover:bg-[#F7F6F2] flex items-center justify-center text-[#717889] hover:text-[#141926] cursor-pointer"
                  aria-label="Kapat"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-3.5 space-y-2 text-xs text-[#4B5263]">
                <div className="flex items-start gap-2.5 bg-[#F7F6F2] p-2.5 rounded-xl border border-[#E6E3DC]">
                  <span className="w-5 h-5 rounded-md bg-[#26356B] text-white flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5 tabular-nums">1</span>
                  <span>Safari alt çubuğundaki <Share className="w-3.5 h-3.5 inline mx-1 text-[#26356B]" /> <strong>Paylaş</strong> simgesine dokunun.</span>
                </div>
                <div className="flex items-start gap-2.5 bg-[#F7F6F2] p-2.5 rounded-xl border border-[#E6E3DC]">
                  <span className="w-5 h-5 rounded-md bg-[#26356B] text-white flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5 tabular-nums">2</span>
                  <span>Aşağı kaydırıp <strong>&quot;Ana Ekrana Ekle&quot;</strong> seçeneğine dokunun.</span>
                </div>
                <div className="flex items-start gap-2.5 bg-[#F7F6F2] p-2.5 rounded-xl border border-[#E6E3DC]">
                  <span className="w-5 h-5 rounded-md bg-[#26356B] text-white flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5 tabular-nums">3</span>
                  <span>Sağ üstteki <strong>&quot;Ekle&quot;</strong> butonuna basarak tam ekran kullanın.</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="btn-tactile mt-4 w-full min-h-[44px] rounded-xl bg-[#26356B] text-xs font-semibold text-white hover:bg-[#1B2652] cursor-pointer"
              >
                Anladım
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
