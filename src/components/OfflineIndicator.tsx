import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-16 md:bottom-4 left-4 z-[200] flex items-center gap-2 rounded-xl bg-[#FEF7EC] px-3.5 py-2 text-xs font-semibold text-[#78350F] shadow-lg border border-[#E7C697]">
      <WifiOff className="w-4 h-4 text-[#B45309] shrink-0" />
      <span>Çevrimdışı Mod · Kayıtlı veriler kullanılıyor</span>
    </div>
  );
};
