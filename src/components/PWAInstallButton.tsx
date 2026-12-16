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
        className={`h-9 bg-indigo-50 hover:bg-indigo-100 active:bg-indigo-200/80 text-indigo-700 border border-indigo-200 px-3 rounded-lg font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors shrink-0 cursor-pointer touch-manipulation ${className}`}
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
          className={`h-9 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 px-3 rounded-lg font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors shrink-0 cursor-pointer touch-manipulation ${className}`}
          title="iPhone / iPad Ana Ekrana Ekle"
        >
          <Smartphone className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
          <span className="hidden lg:inline">Ana Ekrana Ekle</span>
          <span className="lg:hidden">Yükle</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-[300] flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-3 sm:p-4">
            <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl text-slate-900 border border-slate-200">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center">
                    <Smartphone className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">iPhone / iPad&apos;e Yükle</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-3.5 space-y-2 text-xs text-slate-600">
                <div className="flex items-start gap-2.5 bg-slate-50 p-2.5 rounded-xl border border-slate-200/80">
                  <span className="w-5 h-5 rounded-md bg-indigo-600 text-white flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5 tabular-nums">1</span>
                  <span>Safari alt çubuğundaki <Share className="w-3.5 h-3.5 inline mx-1 text-indigo-600" /> <strong>Paylaş</strong> simgesine dokunun.</span>
                </div>
                <div className="flex items-start gap-2.5 bg-slate-50 p-2.5 rounded-xl border border-slate-200/80">
                  <span className="w-5 h-5 rounded-md bg-indigo-600 text-white flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5 tabular-nums">2</span>
                  <span>Aşağı kaydırıp <strong>&quot;Ana Ekrana Ekle&quot;</strong> seçeneğine dokunun.</span>
                </div>
                <div className="flex items-start gap-2.5 bg-slate-50 p-2.5 rounded-xl border border-slate-200/80">
                  <span className="w-5 h-5 rounded-md bg-indigo-600 text-white flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5 tabular-nums">3</span>
                  <span>Sağ üstteki <strong>&quot;Ekle&quot;</strong> butonuna basarak tam ekran kullanın.</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full h-10 rounded-xl bg-indigo-600 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer"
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
