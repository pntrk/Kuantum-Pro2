import React, { useEffect, useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe,
  KeyRound,
  Link2,
  Monitor,
  Printer,
  Radio,
  Send,
  Shield,
  X,
} from 'lucide-react';
import {
  buildKioskBroadcastPayload,
  encodeKioskShareHash,
  KioskBroadcastPayload,
} from '../utils/kioskShareUtils';
import { SchoolSettings } from '../types/workerMessages';

interface KioskShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  schoolId: string;
  schoolName: string;
  academicYear?: string;
  totalTeachers?: number;
  teachers?: string[];
  classes?: string[];
  schoolSettings?: SchoolSettings;
  activeDays: Array<{ id: number; name: string; periods?: number }>;
  periods: number[];
  periodTimes: Record<number, { start: string; end: string }>;
  teacherSchedules?: Record<string, any[][]>;
  classSchedules?: Record<string, any[][]>;
  darkBoard?: boolean;
}

type ShareTab = 'instant' | 'tv' | 'vercel';

export const KioskShareModal: React.FC<KioskShareModalProps> = ({
  isOpen,
  onClose,
  schoolId,
  schoolName,
  academicYear,
  totalTeachers,
  teachers,
  classes,
  schoolSettings,
  activeDays,
  periods,
  periodTimes,
  teacherSchedules,
  classSchedules,
  darkBoard = false,
}) => {
  const [activeTab, setActiveTab] = useState<ShareTab>('instant');
  const [includeRadar, setIncludeRadar] = useState<boolean>(false);
  const [pinEnabled, setPinEnabled] = useState<boolean>(false);
  const [pinCode, setPinCode] = useState<string>('1234');
  const [instantUrl, setInstantUrl] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string>('');
  const [downloadedNotice, setDownloadedNotice] = useState<boolean>(false);

  const baseOrigin = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}${window.location.pathname}`;
  }, []);

  const tvUrl = `${baseOrigin}?pano=tv`;
  const vercelFixedUrl = `${baseOrigin}?pano=okul`;

  const payload = useMemo<KioskBroadcastPayload | null>(() => {
    if (!isOpen) return null;
    return buildKioskBroadcastPayload({
      schoolId,
      schoolName,
      academicYear,
      totalTeachers,
      teachers,
      classes,
      schoolSettings,
      activeDays,
      periods,
      periodTimes,
      teacherSchedules,
      classSchedules,
      includeRadar: activeTab === 'instant' ? includeRadar : true,
    });
  }, [
    isOpen,
    schoolId,
    schoolName,
    academicYear,
    totalTeachers,
    teachers,
    classes,
    schoolSettings,
    activeDays,
    periods,
    periodTimes,
    teacherSchedules,
    classSchedules,
    activeTab,
    includeRadar,
  ]);

  useEffect(() => {
    if (!isOpen || !payload || activeTab !== 'instant') return;
    let cancelled = false;
    const cleanPin = pinEnabled ? pinCode.replace(/\D/g, '').slice(0, 4) : '';
    const effectivePin = cleanPin.length === 4 ? cleanPin : '';

    encodeKioskShareHash(payload, effectivePin).then((hash) => {
      if (!cancelled) {
        setInstantUrl(`${baseOrigin}${hash}`);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, payload, activeTab, pinEnabled, pinCode, baseOrigin]);

  if (!isOpen) return null;

  const activeUrl =
    activeTab === 'instant' ? instantUrl : activeTab === 'tv' ? tvUrl : vercelFixedUrl;
  const qrTooLong = activeTab === 'instant' && activeUrl.length > 2200;

  const copyText = async (text: string, key: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(''), 2400);
  };

  const handleDownloadPanoJson = () => {
    const fullPayload = buildKioskBroadcastPayload({
      schoolId,
      schoolName,
      academicYear,
      totalTeachers,
      teachers,
      classes,
      schoolSettings,
      activeDays,
      periods,
      periodTimes,
      teacherSchedules,
      classSchedules,
      includeRadar: true,
    });
    const blob = new Blob([JSON.stringify(fullPayload)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pano-data.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setDownloadedNotice(true);
    window.setTimeout(() => setDownloadedNotice(false), 3200);
  };

  const handlePrintQrPoster = () => {
    const qrSvgEl = document.getElementById('kuantum-kiosk-qr-svg');
    const qrHtml = qrSvgEl ? qrSvgEl.outerHTML : '';
    const pinNote =
      activeTab === 'instant' && pinEnabled && pinCode.length === 4
        ? `<div class="pin">Erişim PIN Kodu: <strong>${pinCode}</strong></div>`
        : '';
    const html = `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8" />
<title>${schoolName} - Dijital Pano QR</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; margin: 0; padding: 48px 32px; color: #141926; text-align: center; }
  .card { max-width: 520px; margin: 0 auto; border: 2px solid #26356B; border-radius: 24px; padding: 40px 32px; }
  h1 { margin: 0 0 8px; font-size: 26px; color: #26356B; }
  p { margin: 0 0 24px; font-size: 15px; color: #4B5263; }
  .qr { display: inline-block; padding: 18px; border: 1px solid #E6E3DC; border-radius: 16px; background: #fff; }
  .pin { margin-top: 20px; font-size: 18px; color: #141926; background: #EFF2FA; display: inline-block; padding: 8px 18px; border-radius: 10px; }
  .foot { margin-top: 24px; font-size: 12px; color: #64748B; }
</style>
</head>
<body>
  <div class="card">
    <h1>${schoolName}</h1>
    <p>Öğretmenler Odası Canlı Dijital Pano<br/>Günün Nöbetçi Kadrosu · Vekaletler · Duyurular</p>
    <div class="qr">${qrHtml}</div>
    ${pinNote}
    <div class="foot">Telefon kameranızla QR kodu okutun ve "Ana Ekrana Ekle" diyerek panoyu uygulama gibi kullanın.</div>
  </div>
</body>
</html>`;

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (!doc || !iframe.contentWindow) {
      document.body.removeChild(iframe);
      return;
    }
    doc.open();
    doc.write(html);
    doc.close();
    window.setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        window.setTimeout(() => {
          if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        }, 1200);
      }
    }, 150);
  };

  const whatsappShareHref = (() => {
    const lines = [
      `📺 *${schoolName} — Dijital Pano*`,
      `Günün nöbetçi kadrosu, vekaletler ve duyurular (salt okunur):`,
      activeUrl,
    ];
    if (activeTab === 'instant' && pinEnabled && pinCode.length === 4) {
      lines.push(`🔐 Giriş PIN Kodu: *${pinCode}*`);
    }
    return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
  })();

  const surface = darkBoard
    ? 'bg-[#131B2E] border-[#263352] text-[#F1F5F9]'
    : 'bg-white border-[#E4E1D8] text-[#141926]';
  const subtleBox = darkBoard
    ? 'bg-[#0C1222] border-[#1F2A44]'
    : 'bg-[#F7F6F2] border-[#E6E3DC]';
  const muted = darkBoard ? 'text-[#94A3B8]' : 'text-[#5A6275]';

  return (
    <div
      className="fixed inset-0 z-[150] bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Dijital Pano Paylaş ve Yansıt"
    >
      <div
        className={`w-full sm:max-w-2xl max-h-[92vh] rounded-t-3xl sm:rounded-2xl border shadow-2xl flex flex-col overflow-hidden ${surface}`}
      >
        {/* Header */}
        <div
          className={`px-5 py-4 border-b flex items-center justify-between gap-3 shrink-0 ${
            darkBoard ? 'border-[#1F2A44]' : 'border-[#E6E3DC]'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#26356B] text-white flex items-center justify-center shrink-0">
              <Link2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold tracking-tight truncate">
                Öğretmenler Odası Yayın &amp; Link Merkezi
              </h2>
              <p className={`text-xs truncate ${muted}`}>
                Bulut kurulumu olmadan salt okunur TV ve telefon bağlantıları
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 cursor-pointer ${
              darkBoard
                ? 'hover:bg-[#1E2B45] text-[#CBD5E1]'
                : 'hover:bg-[#F0EFEA] text-[#5A6275]'
            }`}
            aria-label="Kapat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div
          className={`px-5 pt-3.5 pb-2 border-b shrink-0 ${
            darkBoard ? 'border-[#1F2A44]' : 'border-[#E6E3DC]'
          }`}
        >
          <div
            className={`grid grid-cols-3 gap-1 p-1 rounded-xl border ${
              darkBoard
                ? 'bg-[#0B101D] border-[#1F2A44]'
                : 'bg-[#F0EFEA] border-[#E4E1D8]'
            }`}
          >
            {[
              { id: 'instant' as const, label: 'Anlık Link & QR', icon: Link2 },
              { id: 'vercel' as const, label: 'Sabit Vercel Linki', icon: Globe },
              { id: 'tv' as const, label: '2. Ekran / TV', icon: Monitor },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[40px] px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer touch-manipulation ${
                    active
                      ? darkBoard
                        ? 'bg-[#26356B] text-white'
                        : 'bg-white text-[#141926] shadow-2xs'
                      : darkBoard
                        ? 'text-[#94A3B8] hover:text-white'
                        : 'text-[#5A6275] hover:text-[#141926]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {activeTab === 'instant' && (
            <>
              <p className={`text-xs sm:text-sm leading-relaxed ${muted}`}>
                Hiçbir sunucu veya bulut ayarı gerekmeden günün nöbetçi kadrosu, vekaletler ve duyuruları tek bir{' '}
                <strong className={darkBoard ? 'text-white' : 'text-[#141926]'}>salt okunur link</strong> haline getirir. Öğretmenler telefon veya TV'den tıklayıp doğrudan izler.
              </p>

              {/* Options */}
              <div className={`rounded-xl border p-3.5 space-y-3 ${subtleBox}`}>
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <div className="min-w-0">
                    <div className="text-xs font-bold flex items-center gap-1.5">
                      <Radio className="w-3.5 h-3.5 text-[#15694B] dark:text-[#34D399]" />
                      <span>Canlı Radar (Ders Programı) Dahil Olsun</span>
                    </div>
                    <div className={`text-[11px] mt-0.5 ${muted}`}>
                      Kapalıyken link çok kısa kalır ve QR kod telefon kamerasında anında okunur.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={includeRadar}
                    onChange={(e) => setIncludeRadar(e.target.checked)}
                    className="w-4 h-4 accent-[#26356B] shrink-0"
                  />
                </label>

                <div className={`pt-2.5 border-t ${darkBoard ? 'border-[#1F2A44]' : 'border-[#E6E3DC]'}`}>
                  <div className="flex items-center justify-between gap-3">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={pinEnabled}
                        onChange={(e) => setPinEnabled(e.target.checked)}
                        className="w-4 h-4 accent-[#26356B]"
                      />
                      <span className="text-xs font-bold flex items-center gap-1.5">
                        <KeyRound className="w-3.5 h-3.5 text-[#26356B] dark:text-[#93C5FD]" />
                        <span>İsteğe Bağlı 4 Haneli PIN Koruması</span>
                      </span>
                    </label>
                    {pinEnabled && (
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        value={pinCode}
                        onChange={(e) => setPinCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="1234"
                        aria-label="4 Haneli PIN Kodu"
                        className={`w-24 h-9 px-3 rounded-lg border text-center font-mono font-extrabold tracking-[0.25em] text-sm ${
                          darkBoard
                            ? 'bg-[#131B2E] border-[#263352] text-white'
                            : 'bg-white border-[#D5D1C7] text-[#141926]'
                        }`}
                      />
                    )}
                  </div>
                </div>
              </div>
            </>
          )}

          {activeTab === 'vercel' && (
            <div className={`rounded-xl border p-4 space-y-3 ${subtleBox}`}>
              <div className="flex items-start gap-2.5">
                <Globe className="w-4 h-4 text-[#26356B] dark:text-[#93C5FD] shrink-0 mt-0.5" />
                <div className="text-xs sm:text-sm leading-relaxed">
                  <div className="font-extrabold">Vercel / GitHub Sabit Linki (Link Hiç Değişmez)</div>
                  <p className={`mt-1 text-xs ${muted}`}>
                    Öğretmenler odası TV'sine ve telefonlara <strong>sadece 1 kez</strong> aşağıdaki sabit linki kaydedin. Değişiklik yaptığınızda{' '}
                    <code className="font-mono font-bold">pano-data.json</code> dosyasını indirip GitHub{' '}
                    <code className="font-mono font-bold">public/</code> klasörüne attığınızda Vercel otomatik yayınlar ve tüm ekranlar 60 saniye içinde kendiliğinden güncellenir.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleDownloadPanoJson}
                className="w-full min-h-[44px] rounded-xl bg-[#15694B] hover:bg-[#10533B] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer touch-manipulation"
              >
                {downloadedNotice ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>pano-data.json İndirildi (public/ klasörüne yükleyin)</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>Güncel pano-data.json Dosyasını İndir (Pano + Canlı Radar)</span>
                  </>
                )}
              </button>
            </div>
          )}

          {activeTab === 'tv' && (
            <div className={`rounded-xl border p-4 space-y-2 ${subtleBox}`}>
              <div className="flex items-start gap-2.5">
                <Monitor className="w-4 h-4 text-[#26356B] dark:text-[#93C5FD] shrink-0 mt-0.5" />
                <div className="text-xs sm:text-sm leading-relaxed">
                  <div className="font-extrabold">Aynı Bilgisayar / HDMI 2. Ekran Canlı TV Modu</div>
                  <p className={`mt-1 text-xs ${muted}`}>
                    Öğretmenler odası TV'si veya projeksiyon idare bilgisayarına bağlıysa bu linki yeni bir tarayıcı penceresinde açıp TV ekranına sürükleyin. Siz diğer sekmede nöbet, vekalet veya duyuru değiştirdiğiniz anda TV ekranı{' '}
                    <strong>anında, sayfa yenilemeden</strong> güncellenir.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* URL + Actions + QR Display */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
            <div className="sm:col-span-7 space-y-2.5">
              <div className={`text-[11px] font-bold uppercase tracking-wider ${muted}`}>
                Salt Okunur Pano Bağlantısı
              </div>
              <div
                className={`rounded-xl border px-3 py-2.5 font-mono text-[11px] break-all max-h-24 overflow-y-auto ${subtleBox}`}
              >
                {activeUrl || 'Bağlantı hazırlanıyor...'}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => copyText(activeUrl, 'url')}
                  className="min-h-[42px] px-3 rounded-xl bg-[#26356B] hover:bg-[#1D2A57] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
                >
                  {copiedKey === 'url' ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Kopyalandı</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Linki Kopyala</span>
                    </>
                  )}
                </button>

                <a
                  href={whatsappShareHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] px-3 rounded-xl bg-[#15694B] hover:bg-[#10533B] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 touch-manipulation"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>WhatsApp Paylaş</span>
                </a>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <a
                  href={activeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`min-h-[40px] px-3 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 touch-manipulation ${
                    darkBoard
                      ? 'border-[#263352] hover:bg-[#19233B] text-[#E2E8F0]'
                      : 'border-[#DCD8CE] hover:bg-[#F5F4F0] text-[#141926]'
                  }`}
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Yeni Sekmede Aç</span>
                </a>

                <button
                  type="button"
                  disabled={qrTooLong || !activeUrl}
                  onClick={handlePrintQrPoster}
                  className={`min-h-[40px] px-3 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 touch-manipulation ${
                    darkBoard
                      ? 'border-[#263352] hover:bg-[#19233B] text-[#E2E8F0]'
                      : 'border-[#DCD8CE] hover:bg-[#F5F4F0] text-[#141926]'
                  }`}
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>QR Afiş Yazdır</span>
                </button>
              </div>
            </div>

            {/* QR Code Box */}
            <div className="sm:col-span-5 flex flex-col items-center justify-center">
              {qrTooLong ? (
                <div
                  className={`w-full rounded-xl border p-4 text-center space-y-2 ${subtleBox}`}
                >
                  <Shield className="w-6 h-6 mx-auto text-[#B45309]" />
                  <div className="text-xs font-bold">Ders Programı QR İçin Çok Uzun</div>
                  <p className={`text-[11px] leading-relaxed ${muted}`}>
                    Link WhatsApp ve tarayıcıda sorunsuz çalışır. QR kod okutmak için{' '}
                    <strong>Canlı Radar</strong> seçeneğini kapatın veya <strong>Sabit Vercel Linki</strong> sekmesini kullanın.
                  </p>
                  <button
                    type="button"
                    onClick={() => setIncludeRadar(false)}
                    className="px-3 py-1.5 rounded-lg bg-[#26356B] text-white text-[11px] font-bold cursor-pointer"
                  >
                    QR İçin Kısa Linke Geç
                  </button>
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl bg-white border border-[#E6E3DC] shadow-2xs flex flex-col items-center">
                  {activeUrl && (
                    <QRCodeSVG
                      id="kuantum-kiosk-qr-svg"
                      value={activeUrl}
                      size={168}
                      level="L"
                      includeMargin={false}
                    />
                  )}
                  <div className="mt-2 text-[11px] font-bold text-[#141926] text-center">
                    {activeTab === 'vercel'
                      ? 'Sabit Okul Pano QR'
                      : activeTab === 'tv'
                        ? '2. Ekran TV QR'
                        : 'Anlık Pano QR Kodu'}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
