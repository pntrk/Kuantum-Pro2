import React, { useState } from 'react';
import { Download, Share, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  darkSurface?: boolean;
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  darkSurface = false,
  compact = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  const btnBase = darkSurface
    ? 'bg-[#172544] hover:bg-[#1E3159] text-[#E0E7FF] border-[#293B66]'
    : 'bg-[#EFF2FA] hover:bg-[#E1E7F6] text-[#26356B] border-[#C9D3EE]';

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`min-h-[38px] sm:min-h-[36px] px-3 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer touch-manipulation whitespace-nowrap shrink-0 ${btnBase}`}
        title="Panoyu uygulama olarak cihaza kur"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className={compact ? 'hidden sm:inline' : ''}>Uygulamayı Kur</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`min-h-[38px] sm:min-h-[36px] px-3 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer touch-manipulation whitespace-nowrap shrink-0 ${btnBase}`}
          title="Ana Ekrana Ekle"
        >
          <Share className="w-3.5 h-3.5 shrink-0" />
          <span className={compact ? 'hidden sm:inline' : ''}>Ana Ekrana Ekle</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-[200] bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-3 sm:p-4">
            <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#131B2E] border border-[#E6E3DC] dark:border-[#1F2A44] p-5 shadow-2xl text-[#141926] dark:text-[#F1F5F9]">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="text-base font-extrabold">Telefonunuza Uygulama Olarak Ekleyin</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-[#5A6275] dark:text-[#94A3B8] hover:bg-[#F0EFEA] dark:hover:bg-[#1E293B] cursor-pointer"
                  aria-label="Kapat"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="space-y-2.5 text-sm text-[#4B5263] dark:text-[#CBD5E1]">
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#EFF2FA] dark:bg-[#1E2B45] text-[#26356B] dark:text-[#93C5FD] text-xs font-extrabold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span>
                    Safari alt çubuğundaki <strong>Paylaş</strong> simgesine dokunun.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#EFF2FA] dark:bg-[#1E2B45] text-[#26356B] dark:text-[#93C5FD] text-xs font-extrabold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span>
                    Menüyü aşağı kaydırıp <strong>Ana Ekrana Ekle</strong> seçeneğine basın.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full min-h-[44px] rounded-xl bg-[#26356B] hover:bg-[#1D2A57] text-white text-sm font-bold cursor-pointer"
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

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-16 md:bottom-4 left-4 z-[150] inline-flex items-center gap-2 rounded-xl bg-[#B45309] text-white px-3.5 py-2 text-xs font-bold shadow-lg">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Çevrimdışı — Son kaydedilen pano gösteriliyor</span>
    </div>
  );
};
