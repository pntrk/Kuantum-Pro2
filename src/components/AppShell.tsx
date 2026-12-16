import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  Building2,
  ChevronDown,
  ClipboardCheck,
  Cloud,
  FilePlus,
  FileSpreadsheet,
  FolderOpen,
  LayoutDashboard,
  LayoutGrid,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Search,
  Settings,
  Smartphone,
  Upload,
  X,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { SCHOOL_TYPE_LABELS, SchoolProfile, USER_ROLE_LABELS, UserRole } from '../types/saas';

export type MainTabKey = 'overview' | 'matrix' | 'preview' | 'duty' | 'settings';

interface AppShellProps {
  mainTab: MainTabKey;
  onSelectMainTab: (tab: MainTabKey) => void;
  activeSchoolProfile: SchoolProfile;
  schoolDisplayName: string;
  activeRole: UserRole;
  teacherCount: number;
  classCount: number;
  unplacedCount: number;
  qualityScore: number;
  driveUser: { photoURL?: string | null; email?: string | null; displayName?: string | null } | null;
  driveToken: string | null;
  isReconnectingDrive: boolean;
  onQuickDriveReconnect: () => void;
  onOpenDriveModal: () => void;
  onOpenSpotlight: () => void;
  onOpenExportModal: () => void;
  onOpenQualityModal: () => void;
  onOpenImportHub: () => void;
  onOpenEkDers: () => void;
  onOpenWizard: () => void;
  onOpenWorkspaceModal: () => void;
  onEnterTeacherPortal: () => void;
  // File menu handlers
  fileMenuOpen: boolean;
  setFileMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  onRequestNewWorkspace: () => void;
  onTriggerProgramUpload: () => void;
  onExportProgramData: () => void;
  onTriggerLegacyXmlUpload: () => void;
  onExportXmlData: () => void;
  children: React.ReactNode;
}

const SIDEBAR_STORAGE_KEY = 'kuantum_sidebar_collapsed_v1';

const PAGE_TITLES: Record<MainTabKey, { title: string; subtitle: string }> = {
  overview: {
    title: 'Özet Panel',
    subtitle: 'Okul programı, kalite skoru ve günlük vekalet durumu',
  },
  matrix: {
    title: 'Dağıtım Motoru',
    subtitle: 'Haftalık ders programı yerleşimi ve manuel düzenleme',
  },
  preview: {
    title: 'Çıktı & Çarşaf Liste',
    subtitle: 'Öğretmen, sınıf ve okul geneli yazdırma önizlemesi',
  },
  duty: {
    title: 'Nöbet & Vekalet',
    subtitle: 'Haftalık nöbet çizelgesi, devamsızlık ve hızlı vekalet tebliği',
  },
  settings: {
    title: 'Genel Ayarlar',
    subtitle: 'Kurum bilgileri, gün/saat planı ve kadro tanımları',
  },
};

export const AppShell: React.FC<AppShellProps> = ({
  mainTab,
  onSelectMainTab,
  activeSchoolProfile,
  schoolDisplayName,
  activeRole,
  teacherCount,
  classCount,
  unplacedCount,
  qualityScore,
  driveUser,
  driveToken,
  isReconnectingDrive,
  onQuickDriveReconnect,
  onOpenDriveModal,
  onOpenSpotlight,
  onOpenExportModal,
  onOpenQualityModal,
  onOpenImportHub,
  onOpenEkDers,
  onOpenWizard,
  onOpenWorkspaceModal,
  onEnterTeacherPortal,
  fileMenuOpen,
  setFileMenuOpen,
  onRequestNewWorkspace,
  onTriggerProgramUpload,
  onExportProgramData,
  onTriggerLegacyXmlUpload,
  onExportXmlData,
  children,
}) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    if (typeof localStorage === 'undefined') return false;
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, sidebarCollapsed ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, [sidebarCollapsed]);

  const pageMeta = PAGE_TITLES[mainTab] || PAGE_TITLES.matrix;
  const schoolTitle = activeSchoolProfile?.name || schoolDisplayName || 'Okul Çalışma Alanı';
  const schoolTypeLabel = SCHOOL_TYPE_LABELS[activeSchoolProfile?.type || 'ortaokul'];
  const roleShortLabel = USER_ROLE_LABELS[activeRole]?.shortLabel || 'İdareci';

  const handleNavClick = (action: () => void) => {
    action();
    setMobileDrawerOpen(false);
  };

  const renderNavContent = (collapsed: boolean) => (
    <div className="flex flex-col h-full bg-white border-r border-slate-200/90 select-none">
      {/* Brand Row */}
      <div
        className={`h-14 px-3 border-b border-slate-200/80 flex items-center shrink-0 ${
          collapsed ? 'justify-center' : 'justify-between gap-2'
        }`}
      >
        <button
          type="button"
          onClick={() => handleNavClick(() => onSelectMainTab('overview'))}
          className="flex items-center gap-2.5 min-w-0 cursor-pointer group"
          title="Kuantum Pro — Özet Panel"
        >
          <div className="w-8 h-8 rounded-lg bg-indigo-700 text-white flex items-center justify-center shrink-0">
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="7" height="7" rx="1.5" />
              <rect x="14" y="3" width="7" height="7" rx="1.5" />
              <rect x="3" y="14" width="7" height="7" rx="1.5" />
              <path d="M14 17.5h7M17.5 14v7" />
            </svg>
          </div>
          {!collapsed && (
            <div className="text-left min-w-0">
              <div className="text-sm font-extrabold text-slate-900 tracking-tight leading-none truncate">
                Kuantum Pro
              </div>
              <div className="text-[10px] font-medium text-slate-500 leading-tight mt-0.5 truncate">
                Okul Yönetim Sistemi
              </div>
            </div>
          )}
        </button>

        {!collapsed && (
          <button
            type="button"
            onClick={() => setSidebarCollapsed(true)}
            className="hidden md:flex w-7 h-7 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 items-center justify-center transition-colors cursor-pointer shrink-0"
            title="Sol Menüyü Daralt"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Expand button when collapsed on desktop */}
      {collapsed && (
        <div className="hidden md:flex justify-center py-2 border-b border-slate-100">
          <button
            type="button"
            onClick={() => setSidebarCollapsed(false)}
            className="w-9 h-9 rounded-lg text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 flex items-center justify-center transition-colors cursor-pointer"
            title="Sol Menüyü Genişlet"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Active School Workspace Selector */}
      <div className={`p-2.5 border-b border-slate-100 shrink-0 ${collapsed ? 'flex justify-center' : ''}`}>
        <button
          type="button"
          onClick={() => handleNavClick(onOpenWorkspaceModal)}
          className={`w-full rounded-xl border border-slate-200/90 bg-slate-50/80 hover:bg-slate-100/80 hover:border-slate-300 transition-colors cursor-pointer flex items-center ${
            collapsed ? 'justify-center p-2' : 'justify-between gap-2 px-2.5 py-2'
          }`}
          title={`${schoolTitle} — Kurum Değiştir ve Rol Yönetimi`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-indigo-50 border border-indigo-200/80 text-indigo-700 flex items-center justify-center shrink-0">
              <Building2 className="w-3.5 h-3.5" />
            </div>
            {!collapsed && (
              <div className="text-left min-w-0">
                <div className="text-xs font-bold text-slate-900 truncate leading-tight">
                  {schoolTitle}
                </div>
                <div className="text-[10px] text-slate-500 truncate leading-tight mt-0.5 tabular-nums">
                  {schoolTypeLabel} • {roleShortLabel}
                </div>
              </div>
            )}
          </div>
          {!collapsed && <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
        </button>
      </div>

      {/* Navigation Groups */}
      <div className="flex-1 overflow-y-auto custom-scrollbar px-2.5 py-3 space-y-5">
        {/* Group 1: YÖNETİM */}
        <div>
          {!collapsed && (
            <div className="px-2.5 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Yönetim
            </div>
          )}
          <div className="space-y-0.5">
            {[
              {
                id: 'overview' as MainTabKey,
                label: 'Özet Panel',
                icon: LayoutDashboard,
                badge: null as string | null,
              },
              {
                id: 'matrix' as MainTabKey,
                label: 'Dağıtım Motoru',
                icon: LayoutGrid,
                badge: unplacedCount > 0 ? String(unplacedCount) : null,
              },
              {
                id: 'duty' as MainTabKey,
                label: 'Nöbet & Vekalet',
                icon: ClipboardCheck,
                badge: null as string | null,
              },
            ].map((item) => {
              const Icon = item.icon;
              const isActive = mainTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(() => onSelectMainTab(item.id))}
                  title={item.label}
                  className={`w-full rounded-lg text-xs font-semibold flex items-center transition-colors cursor-pointer ${
                    collapsed ? 'justify-center h-10 px-0' : 'justify-between gap-2.5 px-2.5 h-9'
                  } ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-800 font-bold'
                      : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-indigo-700' : 'text-slate-400'
                      }`}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!collapsed && item.badge && (
                    <span
                      className={`text-[10px] font-mono tabular-nums font-bold px-1.5 py-0.5 rounded ${
                        isActive
                          ? 'bg-indigo-100 text-indigo-800'
                          : 'bg-amber-50 text-amber-800 border border-amber-200/80'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Group 2: ARAÇLAR & RAPORLAR */}
        <div>
          {!collapsed && (
            <div className="px-2.5 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Araçlar &amp; Raporlar
            </div>
          )}
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => handleNavClick(() => onSelectMainTab('preview'))}
              title="Çıktı & Çarşaf Liste"
              className={`w-full rounded-lg text-xs font-semibold flex items-center transition-colors cursor-pointer ${
                collapsed ? 'justify-center h-10 px-0' : 'justify-between gap-2.5 px-2.5 h-9'
              } ${
                mainTab === 'preview'
                  ? 'bg-indigo-50 text-indigo-800 font-bold'
                  : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Printer
                  className={`w-4 h-4 shrink-0 ${
                    mainTab === 'preview' ? 'text-indigo-700' : 'text-slate-400'
                  }`}
                />
                {!collapsed && <span className="truncate">Çıktı &amp; Çarşaf Liste</span>}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleNavClick(onOpenQualityModal)}
              title="Kalite Puanı ve 3 Senaryo Karşılaştırma"
              className={`w-full rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 flex items-center transition-colors cursor-pointer ${
                collapsed ? 'justify-center h-10 px-0' : 'justify-between gap-2.5 px-2.5 h-9'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Award className="w-4 h-4 shrink-0 text-slate-400" />
                {!collapsed && <span className="truncate">Kalite &amp; Senaryolar</span>}
              </span>
              {!collapsed && (
                <span className="text-[11px] font-mono tabular-nums font-bold text-indigo-700">
                  {qualityScore}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleNavClick(onOpenEkDers)}
              title="MEB Aylık Ek Ders Puantajı"
              className={`w-full rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 flex items-center transition-colors cursor-pointer ${
                collapsed ? 'justify-center h-10 px-0' : 'justify-between gap-2.5 px-2.5 h-9'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <ClipboardCheck className="w-4 h-4 shrink-0 text-slate-400" />
                {!collapsed && <span className="truncate">Ek Ders Puantajı</span>}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleNavClick(onOpenImportHub)}
              title="aSc XML, Bilsa ve e-Okul Excel Veri Aktarımı"
              className={`w-full rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 flex items-center transition-colors cursor-pointer ${
                collapsed ? 'justify-center h-10 px-0' : 'justify-between gap-2.5 px-2.5 h-9'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <FileSpreadsheet className="w-4 h-4 shrink-0 text-slate-400" />
                {!collapsed && <span className="truncate">Veri Aktarımı</span>}
              </span>
            </button>
          </div>
        </div>

        {/* Group 3: KURUM & AYARLAR */}
        <div>
          {!collapsed && (
            <div className="px-2.5 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Kurum
            </div>
          )}
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => handleNavClick(() => onSelectMainTab('settings'))}
              title="Genel Ayarlar"
              className={`w-full rounded-lg text-xs font-semibold flex items-center transition-colors cursor-pointer ${
                collapsed ? 'justify-center h-10 px-0' : 'justify-between gap-2.5 px-2.5 h-9'
              } ${
                mainTab === 'settings'
                  ? 'bg-indigo-50 text-indigo-800 font-bold'
                  : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Settings
                  className={`w-4 h-4 shrink-0 ${
                    mainTab === 'settings' ? 'text-indigo-700' : 'text-slate-400'
                  }`}
                />
                {!collapsed && <span className="truncate">Genel Ayarlar</span>}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleNavClick(onOpenWizard)}
              title="Yeni Okul Kurulum Sihirbazı ve Örnek Şablonlar"
              className={`w-full rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 flex items-center transition-colors cursor-pointer ${
                collapsed ? 'justify-center h-10 px-0' : 'justify-between gap-2.5 px-2.5 h-9'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Plus className="w-4 h-4 shrink-0 text-slate-400" />
                {!collapsed && <span className="truncate">Yeni Okul / Şablon</span>}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleNavClick(onEnterTeacherPortal)}
              title="Öğretmen Mobil Portalı ve Canlı Tebliğ"
              className={`w-full rounded-lg text-xs font-semibold text-emerald-800 bg-emerald-50/70 hover:bg-emerald-100/80 border border-emerald-200/70 flex items-center transition-colors cursor-pointer mt-1.5 ${
                collapsed ? 'justify-center h-10 px-0' : 'justify-between gap-2.5 px-2.5 h-9'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Smartphone className="w-4 h-4 shrink-0 text-emerald-700" />
                {!collapsed && <span className="truncate">Öğretmen Portalı</span>}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Sidebar Footer: Google Drive Cloud Backup Status */}
      <div className="p-2.5 border-t border-slate-200/80 shrink-0">
        {driveUser && !driveToken ? (
          <button
            type="button"
            onClick={() => handleNavClick(onQuickDriveReconnect)}
            disabled={isReconnectingDrive}
            className={`w-full rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100/80 text-amber-900 text-xs font-semibold flex items-center transition-colors cursor-pointer ${
              collapsed ? 'justify-center h-10 px-0' : 'gap-2.5 px-2.5 py-2'
            }`}
            title="Google Drive oturumu yenilenmeli — tek tıkla bağlanın"
          >
            <RefreshCw className={`w-4 h-4 text-amber-700 shrink-0 ${isReconnectingDrive ? 'animate-spin' : ''}`} />
            {!collapsed && (
              <div className="text-left min-w-0">
                <div className="leading-tight font-bold truncate">
                  {isReconnectingDrive ? 'Bağlanıyor...' : 'Drive Yeniden Bağlan'}
                </div>
                <div className="text-[10px] text-amber-700 truncate">Oturum süresi doldu</div>
              </div>
            )}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => handleNavClick(onOpenDriveModal)}
            className={`w-full rounded-xl border text-xs font-semibold flex items-center transition-colors cursor-pointer ${
              collapsed ? 'justify-center h-10 px-0' : 'gap-2.5 px-2.5 py-2'
            } ${
              driveUser && driveToken
                ? 'border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/70 text-emerald-900'
                : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
            }`}
            title="Google Drive Bulut Yedekleme ve Eşitleme"
          >
            {driveUser?.photoURL ? (
              <img
                src={driveUser.photoURL}
                alt=""
                className="w-5 h-5 rounded-full border border-emerald-300 object-cover shrink-0"
                referrerPolicy="no-referrer"
              />
            ) : (
              <Cloud
                className={`w-4 h-4 shrink-0 ${
                  driveUser && driveToken ? 'text-emerald-600' : 'text-indigo-600'
                }`}
              />
            )}
            {!collapsed && (
              <div className="text-left min-w-0 flex-1">
                <div className="leading-tight font-bold truncate">
                  {driveUser && driveToken ? 'Google Drive Bağlı' : 'Google Drive Yedek'}
                </div>
                <div className="text-[10px] text-slate-500 truncate">
                  {driveUser?.email || 'Bulut yedeklemeyi aç'}
                </div>
              </div>
            )}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="h-[100dvh] w-full bg-slate-50 text-slate-900 flex overflow-hidden">
      {/* Desktop Collapsible Left Sidebar */}
      <aside
        className={`hidden md:block shrink-0 h-full transition-[width] duration-200 ease-out z-[120] ${
          sidebarCollapsed ? 'w-[68px]' : 'w-[244px]'
        }`}
      >
        {renderNavContent(sidebarCollapsed)}
      </aside>

      {/* Mobile Slide-Over Navigation Drawer */}
      <AnimatePresence>
        {mobileDrawerOpen && (
          <div className="md:hidden fixed inset-0 z-[220] flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setMobileDrawerOpen(false)}
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative w-[276px] max-w-[85vw] h-full shadow-2xl z-10"
            >
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="absolute top-3 right-3 z-20 w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
                aria-label="Menüyü Kapat"
              >
                <X className="w-4 h-4" />
              </button>
              {renderNavContent(false)}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Column: Single Clean Top Header + Workspace Canvas */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <header className="h-14 bg-white border-b border-slate-200/90 px-3 sm:px-5 flex items-center justify-between gap-2 shrink-0 relative z-[140]">
          {/* Left: Mobile Menu Trigger + Contextual Breadcrumb */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="md:hidden min-w-[40px] min-h-[40px] rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center justify-center shrink-0 cursor-pointer touch-manipulation"
              aria-label="Menüyü Aç"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <h1 className="text-sm sm:text-[15px] font-bold text-slate-900 truncate leading-tight">
                  {pageMeta.title}
                </h1>
                <span className="hidden lg:inline-block text-slate-300">/</span>
                <span className="hidden lg:inline-block text-xs text-slate-500 truncate">
                  {schoolTitle}
                </span>
              </div>
              <div className="hidden sm:flex items-center gap-2 text-[11px] text-slate-500 leading-tight mt-0.5 truncate">
                <span className="truncate">{pageMeta.subtitle}</span>
                <span className="hidden xl:inline text-slate-300">•</span>
                <span className="hidden xl:inline tabular-nums shrink-0">
                  {teacherCount} öğretmen, {classCount} şube
                </span>
              </div>
            </div>
          </div>

          {/* Right: Clean Single-Row Utility & Primary Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <PWAInstallButton />

            {/* Command Palette / Quick Search */}
            <button
              type="button"
              onClick={onOpenSpotlight}
              className="h-9 bg-slate-50 hover:bg-slate-100 border border-slate-200 hover:border-slate-300 text-slate-600 hover:text-slate-900 px-2.5 sm:px-3 rounded-lg text-xs font-medium flex items-center gap-2 transition-colors shrink-0 cursor-pointer touch-manipulation"
              title="Hızlı Arama ve Komut Paleti (Ctrl + K)"
            >
              <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="hidden sm:inline">Ara</span>
              <kbd className="hidden xl:inline-block bg-white text-[10px] text-slate-400 font-mono px-1.5 py-0.5 rounded border border-slate-200">
                Ctrl+K
              </kbd>
            </button>

            {/* Google Drive Sync / Quick Reconnect (Always visible on mobile & desktop) */}
            {driveUser && !driveToken ? (
              <button
                type="button"
                onClick={onQuickDriveReconnect}
                disabled={isReconnectingDrive}
                className="h-9 bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 px-2.5 sm:px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer touch-manipulation"
                title="Google Drive oturumunu tek tıkla yenile"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-amber-700 shrink-0 ${isReconnectingDrive ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline whitespace-nowrap">
                  {isReconnectingDrive ? 'Bağlanıyor...' : 'Drive Bağlan'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenDriveModal}
                className={`h-9 border px-2.5 sm:px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer touch-manipulation ${
                  driveUser && driveToken
                    ? 'bg-emerald-50 hover:bg-emerald-100/80 border-emerald-200 text-emerald-800'
                    : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
                }`}
                title="Google Drive Bulut Yedekleme"
              >
                {driveUser?.photoURL ? (
                  <img
                    src={driveUser.photoURL}
                    alt=""
                    className="w-4 h-4 rounded-full border border-emerald-300 object-cover shrink-0"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <Cloud
                    className={`w-3.5 h-3.5 shrink-0 ${
                      driveUser && driveToken ? 'text-emerald-600' : 'text-indigo-600'
                    }`}
                  />
                )}
                <span className="hidden lg:inline whitespace-nowrap">
                  {driveUser && driveToken ? 'Drive Eşitli' : 'Drive Yedek'}
                </span>
              </button>
            )}

            {/* File Operations Dropdown */}
            <div className="relative shrink-0 z-[160]">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setFileMenuOpen((prev) => !prev);
                }}
                className="h-9 bg-white hover:bg-slate-50 border border-slate-200 hover:border-slate-300 text-slate-700 px-2.5 sm:px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer touch-manipulation"
                title="Dosya, Yedekleme ve Veri İşlemleri"
              >
                <FolderOpen className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span className="hidden sm:inline">Dosya</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-150 shrink-0 ${
                    fileMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <AnimatePresence>
                {fileMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-[170] cursor-default bg-slate-950/15 md:bg-transparent"
                      onClick={(e) => {
                        e.stopPropagation();
                        setFileMenuOpen(false);
                      }}
                    />
                    <motion.div
                      initial={{ opacity: 0, y: -6, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -6, scale: 0.97 }}
                      transition={{ duration: 0.14, ease: 'easeOut' }}
                      className="absolute right-0 top-full mt-2 w-72 bg-white text-slate-800 rounded-xl shadow-xl border border-slate-200 z-[180] overflow-hidden divide-y divide-slate-100"
                      style={{ transformOrigin: 'top right' }}
                    >
                      {/* Google Drive */}
                      <div className="p-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setFileMenuOpen(false);
                            onOpenDriveModal();
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-semibold text-slate-800 hover:bg-indigo-50 hover:text-indigo-800 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Cloud className="w-4 h-4 text-indigo-600 shrink-0" />
                            <span className="truncate">Google Drive Yedekleme</span>
                          </span>
                          <span className="text-[10px] font-bold text-emerald-700 shrink-0">
                            {driveUser && driveToken ? 'Bağlı' : 'Aç'}
                          </span>
                        </button>
                      </div>

                      {/* JSON Backup */}
                      <div className="p-1.5">
                        <div className="px-2.5 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                          JSON Tam Yedek
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setFileMenuOpen(false);
                            onTriggerProgramUpload();
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors flex items-center gap-2.5 cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          Program Yükle (.json)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFileMenuOpen(false);
                            onExportProgramData();
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors flex items-center gap-2.5 cursor-pointer"
                        >
                          <Save className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                          Program Kaydet (.json)
                        </button>
                      </div>

                      {/* aSc / Bilsa / e-Okul / XML */}
                      <div className="p-1.5">
                        <div className="px-2.5 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                          aSc / Bilsa / e-Okul / XML
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setFileMenuOpen(false);
                            onOpenImportHub();
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-semibold text-indigo-700 hover:bg-indigo-50 transition-colors flex items-center gap-2.5 cursor-pointer"
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          Veri Aktarım Merkezi
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFileMenuOpen(false);
                            onTriggerLegacyXmlUpload();
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors flex items-center gap-2.5 cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          Progmatic / Eski XML Yükle
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFileMenuOpen(false);
                            onExportXmlData();
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors flex items-center gap-2.5 cursor-pointer"
                        >
                          <Save className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                          XML Olarak Kaydet
                        </button>
                      </div>

                      {/* Reset Workspace */}
                      <div className="p-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setFileMenuOpen(false);
                            onRequestNewWorkspace();
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-semibold text-rose-700 hover:bg-rose-50 transition-colors flex items-center gap-2.5 cursor-pointer"
                        >
                          <FilePlus className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                          Yeni Boş Çalışma Alanı Aç
                        </button>
                      </div>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>

            {/* Primary CTA: Export & Print */}
            <button
              type="button"
              onClick={onOpenExportModal}
              className="h-9 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white px-3 sm:px-3.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer touch-manipulation"
              title="PDF, Excel, Çarşaf Liste yazdır veya QR ile paylaş"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Çıktı Al</span>
            </button>
          </div>
        </header>

        {/* Main Viewport Canvas */}
        <main className="flex-1 overflow-hidden p-0 pb-[68px] md:p-3.5 md:pb-3.5 bg-slate-50">
          {children}
        </main>
      </div>

      {/* Mobile Fixed 4-Tab Thumb-Zone Bottom Bar */}
      <nav
        aria-label="Mobil Alt Menü"
        className="md:hidden fixed bottom-0 left-0 right-0 z-[100] bg-white/95 backdrop-blur-md border-t border-slate-200 px-2 py-1 pb-[max(0.4rem,env(safe-area-inset-bottom))]"
      >
        <div className="grid grid-cols-4 gap-1">
          {[
            { id: 'overview' as MainTabKey, label: 'Özet', icon: LayoutDashboard },
            { id: 'matrix' as MainTabKey, label: 'Program', icon: LayoutGrid },
            { id: 'duty' as MainTabKey, label: 'Nöbet', icon: ClipboardCheck },
            { id: 'settings' as MainTabKey, label: 'Ayarlar', icon: Settings },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = mainTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectMainTab(tab.id)}
                className={`min-h-[46px] rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer touch-manipulation ${
                  isActive
                    ? 'text-indigo-700 bg-indigo-50 font-bold'
                    : 'text-slate-500 hover:text-slate-800 font-medium'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.3]' : 'stroke-[1.9]'}`} />
                <span className="text-[11px] leading-tight">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
