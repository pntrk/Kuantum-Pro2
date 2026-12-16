import React, { useState } from 'react';
import {
  Building2,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileSpreadsheet,
  GraduationCap,
  Layers,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  LicensePlan,
  LICENSE_PLAN_DETAILS,
  SCHOOL_TYPE_LABELS,
  SchoolType,
} from '../types/saas';
import { processUploadedLogoFile } from '../utils/schoolLogoUtils';

interface SchoolOnboardingWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete: (result: {
    profile: {
      name: string;
      mebCode: string;
      city: string;
      district: string;
      type: SchoolType;
      year: string;
      principal: string;
      vicePrincipal: string;
      logo: string;
      plan: LicensePlan;
    };
    periodsPerDay: number;
    activeDaysCount: number;
    startMode: 'sample_ilkokul' | 'sample_ortaokul' | 'sample_lise' | 'import_hub' | 'blank';
  }) => void;
}

const STEPS = [
  { id: 1, title: 'Kurum Kimliği', subtitle: 'Okul adı, türü ve yönetim' },
  { id: 2, title: 'Zaman Çizelgesi', subtitle: 'Gün ve günlük ders saati' },
  { id: 3, title: 'Başlangıç Verisi', subtitle: 'Örnek okul veya içe aktarım' },
  { id: 4, title: 'Onay ve Başlat', subtitle: 'Çalışma alanını oluştur' },
];

export const SchoolOnboardingWizardModal: React.FC<SchoolOnboardingWizardModalProps> = ({
  isOpen,
  onClose,
  onComplete,
}) => {
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [mebCode, setMebCode] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [type, setType] = useState<SchoolType>('ortaokul');
  const [year, setYear] = useState('2025-2026');
  const [principal, setPrincipal] = useState('');
  const [vicePrincipal, setVicePrincipal] = useState('');
  const [logo, setLogo] = useState('');
  const [plan, setPlan] = useState<LicensePlan>('trial');
  const [periodsPerDay, setPeriodsPerDay] = useState(7);
  const [activeDaysCount, setActiveDaysCount] = useState(5);
  const [startMode, setStartMode] = useState<
    'sample_ilkokul' | 'sample_ortaokul' | 'sample_lise' | 'import_hub' | 'blank'
  >('sample_ortaokul');
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const handleSchoolTypeSelect = (nextType: SchoolType) => {
    setType(nextType);
    if (nextType === 'ilkokul') {
      setPeriodsPerDay(6);
      setStartMode('sample_ilkokul');
    } else if (nextType === 'lise' || nextType === 'ozel_kolej') {
      setPeriodsPerDay(8);
      setStartMode('sample_lise');
    } else {
      setPeriodsPerDay(7);
      setStartMode('sample_ortaokul');
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await processUploadedLogoFile(file);
      setLogo(dataUrl);
    } catch {
      setErrorMsg('Logo dosyası işlenemedi. Lütfen PNG veya JPG seçin.');
    }
  };

  const handleNext = () => {
    setErrorMsg('');
    if (step === 1 && !name.trim() && !startMode.startsWith('sample_')) {
      setErrorMsg('Lütfen okul adını girin.');
      return;
    }
    if (step < 4) setStep(step + 1);
  };

  const handleFinish = () => {
    const fallbackName =
      startMode === 'sample_ilkokul'
        ? '23 Nisan İlkokulu'
        : startMode === 'sample_lise'
          ? 'Cumhuriyet Fen ve Anadolu Lisesi'
          : startMode === 'sample_ortaokul'
            ? 'Cumhuriyet Ortaokulu'
            : 'Yeni Okul';

    onComplete({
      profile: {
        name: name.trim() || fallbackName,
        mebCode: mebCode.trim(),
        city: city.trim(),
        district: district.trim(),
        type,
        year: year.trim() || '2025-2026',
        principal: principal.trim(),
        vicePrincipal: vicePrincipal.trim(),
        logo,
        plan,
      },
      periodsPerDay,
      activeDaysCount,
      startMode,
    });
    setStep(1);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[260] flex items-end sm:items-center justify-center bg-[#141926]/55 backdrop-blur-xs p-0 sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="mobile-sheet-enter bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-[#E6E3DC] w-full max-w-3xl max-h-[95dvh] sm:max-h-[92dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="w-full flex justify-center pt-2.5 pb-1 sm:hidden shrink-0 touch-none bg-white" onClick={onClose}>
          <div className="w-10 h-1 bg-[#D5D0C5] rounded-full" />
        </div>

        {/* Header */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 bg-white border-b border-[#E6E3DC] text-[#141926] flex items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#EDF0FA] border border-[#C7D0EE] flex items-center justify-center text-[#26356B] shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold tracking-tight text-[#141926] truncate">Yeni Okul Kurulum Sihirbazı</h2>
              <p className="text-xs text-[#717889] truncate">
                <span className="sm:hidden">Adım {step}/4 · {STEPS[step - 1]?.title}</span>
                <span className="hidden sm:inline">4 adımda kurumunuza özel bağımsız çalışma alanı oluşturun</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] rounded-xl text-[#717889] hover:text-[#141926] hover:bg-[#F0EFEA] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Kapat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Stepper */}
        <div className="px-4 sm:px-6 py-2.5 sm:py-3 bg-[#F7F6F2] border-b border-[#E6E3DC] grid grid-cols-4 gap-1.5 sm:gap-2 shrink-0">
          {STEPS.map((s) => {
            const active = step === s.id;
            const done = step > s.id;
            return (
              <div
                key={s.id}
                className={`flex items-center justify-center sm:justify-start gap-2 px-2 py-1.5 sm:px-2.5 sm:py-2 rounded-xl border transition-colors ${
                  active
                    ? 'bg-white border-[#C7D0EE]'
                    : done
                      ? 'bg-[#EDF6F0] border-[#CFE7D8]'
                      : 'bg-transparent border-transparent opacity-65'
                }`}
              >
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 tabular-nums ${
                    done
                      ? 'bg-[#15694B] text-white'
                      : active
                        ? 'bg-[#26356B] text-white'
                        : 'bg-[#E6E3DC] text-[#4B5263]'
                  }`}
                >
                  {done ? <Check className="w-3.5 h-3.5" /> : s.id}
                </div>
                <div className="min-w-0 hidden sm:block">
                  <div className="text-xs font-bold text-[#141926] truncate">{s.title}</div>
                  <div className="text-[10px] text-[#717889] truncate">{s.subtitle}</div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto scroll-contain custom-scrollbar flex-1 space-y-5">
          {errorMsg && (
            <div className="px-4 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
              {errorMsg}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Okul / Kurum Adı
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Örn: Cumhuriyet Ortaokulu"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Okul Türü</label>
                  <select
                    value={type}
                    onChange={(e) => handleSchoolTypeSelect(e.target.value as SchoolType)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  >
                    {Object.entries(SCHOOL_TYPE_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    MEB Kurum Kodu (İsteğe Bağlı)
                  </label>
                  <input
                    type="text"
                    value={mebCode}
                    onChange={(e) => setMebCode(e.target.value)}
                    placeholder="Örn: 741902"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">İl / İlçe</label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="İl"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                    <input
                      type="text"
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      placeholder="İlçe"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Öğretim Yılı</label>
                  <input
                    type="text"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    placeholder="2025-2026"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Okul Müdürü</label>
                  <input
                    type="text"
                    value={principal}
                    onChange={(e) => setPrincipal(e.target.value)}
                    placeholder="Ad Soyad"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Programdan Sorumlu Md. Yrd.
                  </label>
                  <input
                    type="text"
                    value={vicePrincipal}
                    onChange={(e) => setVicePrincipal(e.target.value)}
                    placeholder="Ad Soyad"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex items-center gap-3">
                  {logo ? (
                    <img
                      src={logo}
                      alt="Logo"
                      className="w-11 h-11 rounded-lg object-contain bg-white border border-slate-200 p-1"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-400">
                      <GraduationCap className="w-5 h-5" />
                    </div>
                  )}
                  <div>
                    <div className="text-xs font-bold text-slate-800">Okul Logosu</div>
                    <div className="text-[11px] text-slate-500">
                      Çarşaf liste, PDF ve resmi ek ders çıktılarında otomatik kullanılır.
                    </div>
                  </div>
                </div>
                <label className="px-3 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  Logo Seç
                  <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                </label>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h3 className="text-sm font-bold text-slate-900 mb-1">Hızlı MEB Ön Ayarları</h3>
                <p className="text-xs text-slate-500 mb-3">
                  Okul kademenize uygun günlük ders sayısını tek tıkla seçebilirsiniz.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { label: 'İlkokul (6 Ders)', periods: 6, days: 5, sub: 'Haftalık 30 saat' },
                    { label: 'Ortaokul (7 Ders)', periods: 7, days: 5, sub: 'Haftalık 35 saat' },
                    { label: 'Lise / Kolej (8 Ders)', periods: 8, days: 5, sub: 'Haftalık 40 saat' },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setPeriodsPerDay(preset.periods);
                        setActiveDaysCount(preset.days);
                      }}
                      className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                        periodsPerDay === preset.periods && activeDaysCount === preset.days
                          ? 'border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-500/30'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="text-sm font-bold text-slate-900">{preset.label}</div>
                      <div className="text-xs text-slate-500 mt-0.5 tabular-nums">{preset.sub}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-2">
                    <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                    Haftalık Aktif Gün Sayısı
                  </label>
                  <div className="flex gap-2">
                    {[5, 6].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setActiveDaysCount(d)}
                        className={`flex-1 py-2.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                          activeDaysCount === d
                            ? 'bg-[#26356B] text-white border-[#26356B]'
                            : 'bg-white text-[#4B5263] border-[#E6E3DC] hover:bg-[#F7F6F2]'
                        }`}
                      >
                        {d} Gün ({d === 5 ? 'Pzt–Cum' : 'Pzt–Cmt'})
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-2">
                    <Clock className="w-3.5 h-3.5 text-indigo-600" />
                    Günlük Ders Saati: <span className="text-indigo-700 tabular-nums">{periodsPerDay} Saat</span>
                  </label>
                  <input
                    type="range"
                    min={5}
                    max={10}
                    value={periodsPerDay}
                    onChange={(e) => setPeriodsPerDay(Number(e.target.value))}
                    className="w-full accent-indigo-600 mt-2"
                  />
                  <div className="flex justify-between text-[11px] text-slate-500 tabular-nums mt-1">
                    <span>5 Ders</span>
                    <span>7 Ders</span>
                    <span>10 Ders</span>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Abonelik & Lisans Planı
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(['trial', 'standard', 'enterprise'] as LicensePlan[]).map((p) => {
                    const info = LICENSE_PLAN_DETAILS[p];
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPlan(p)}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          plan === p
                            ? 'border-indigo-600 bg-indigo-50/70'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <div className="text-xs font-bold text-slate-900">{info.name}</div>
                        <div className="text-[11px] text-indigo-700 font-semibold mt-0.5">{info.priceLabel}</div>
                        <div className="text-[10px] text-slate-500 mt-1 tabular-nums">
                          Max {info.maxTeachers} öğretmen • {info.maxClasses} şube
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Çalışma Alanını Nasıl Başlatalım?</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Sistemi hemen test etmek için hazır MEB örnek okul verisi yükleyebilir veya aSc/Bilsa/Excel dosyalarınızı aktarabilirsiniz.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  {
                    id: 'sample_ortaokul' as const,
                    title: 'Hazır Örnek Ortaokul (Önerilen)',
                    desc: '8 şube, 13 öğretmen, 35 saat/hafta yerleşik program + nöbet çizelgesi',
                    icon: Sparkles,
                  },
                  {
                    id: 'sample_lise' as const,
                    title: 'Hazır Örnek Fen / Anadolu Lisesi',
                    desc: '8 şube, 14 öğretmen, 40 saat/hafta lab destekli yerleşik program',
                    icon: GraduationCap,
                  },
                  {
                    id: 'sample_ilkokul' as const,
                    title: 'Hazır Örnek İlkokul',
                    desc: '8 şube, sınıf ve branş öğretmenleriyle 30 saat/hafta MEB programı',
                    icon: Layers,
                  },
                  {
                    id: 'import_hub' as const,
                    title: 'aSc XML / Bilsa / e-Okul Excel İçe Aktar',
                    desc: 'Mevcut okul programınızı veya ders yükü tablonuzu sihirbazla aktarın',
                    icon: FileSpreadsheet,
                  },
                  {
                    id: 'blank' as const,
                    title: 'Boş Okul Çalışma Alanı Oluştur',
                    desc: 'Öğretmen, sınıf ve ders yüklerini sıfırdan kendiniz tanımlayın',
                    icon: Building2,
                  },
                ].map((opt) => {
                  const Icon = opt.icon;
                  const selected = startMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setStartMode(opt.id)}
                      className={`p-4 rounded-xl border text-left transition-all flex items-start gap-3 cursor-pointer ${
                        selected
                          ? 'border-[#26356B] bg-[#EDF0FA]/70'
                          : 'border-[#E6E3DC] hover:border-[#D5D0C5] bg-white'
                      }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                          selected ? 'bg-[#26356B] text-white' : 'bg-[#F0EFEA] text-[#4B5263]'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900">{opt.title}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">{opt.desc}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="text-xs font-bold text-indigo-700 uppercase tracking-wider">
                  Kurulum Özeti
                </div>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <div className="text-[11px] text-slate-500">Kurum Adı</div>
                    <div className="font-bold text-slate-900">
                      {name.trim() ||
                        (startMode === 'sample_ilkokul'
                          ? '23 Nisan İlkokulu'
                          : startMode === 'sample_lise'
                            ? 'Cumhuriyet Fen ve Anadolu Lisesi'
                            : startMode === 'sample_ortaokul'
                              ? 'Cumhuriyet Ortaokulu'
                              : 'Yeni Okul')}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Okul Türü & Yıl</div>
                    <div className="font-bold text-slate-900">
                      {SCHOOL_TYPE_LABELS[type]} • {year}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Zaman Çizelgesi</div>
                    <div className="font-bold text-slate-900 tabular-nums">
                      {activeDaysCount} Gün × {periodsPerDay} Ders ({activeDaysCount * periodsPerDay} saat/hafta)
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Lisans Planı</div>
                    <div className="font-bold text-slate-900">{LICENSE_PLAN_DETAILS[plan].name}</div>
                  </div>
                </div>
              </div>
              <div className="text-xs text-slate-600 leading-relaxed">
                Oluşturduğunuz yeni okul, mevcut diğer okullarınızdan tamamen izole ayrı bir çalışma alanı olarak kaydedilir. Üst çubuktaki okul seçiciden istediğiniz zaman okullar arasında geçiş yapabilirsiniz.
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3.5 pb-safe sm:pb-4 bg-[#F7F6F2] border-t border-[#E6E3DC] flex items-center justify-between gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => (step > 1 ? setStep(step - 1) : onClose())}
            className="btn-tactile min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl border border-[#E6E3DC] bg-white hover:bg-[#F0EFEA] text-[#4B5263] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <ChevronLeft className="w-4 h-4 shrink-0" />
            {step > 1 ? 'Geri' : 'Vazgeç'}
          </button>

          {step < 4 ? (
            <button
              type="button"
              onClick={handleNext}
              className="btn-tactile min-h-[44px] sm:min-h-[40px] flex-1 sm:flex-initial justify-center px-5 py-2.5 rounded-xl bg-[#26356B] hover:bg-[#1B2652] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              Devam Et
              <ChevronRight className="w-4 h-4 shrink-0" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="btn-tactile min-h-[44px] sm:min-h-[40px] flex-1 sm:flex-initial justify-center px-5 py-2.5 rounded-xl bg-[#15694B] hover:bg-[#10533B] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Check className="w-4 h-4 shrink-0" />
              Okulu Oluştur ve Başlat
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
