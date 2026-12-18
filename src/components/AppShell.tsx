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
  Minimize2,
  Monitor,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Smartphone,
  Sun,
  Tv,
  Upload,
  X,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { SCHOOL_TYPE_LABELS, SchoolProfile, USER_ROLE_LABELS, UserRole } from '../types/saas';
import { useAppPreferences } from '../hooks/useAppPreferences';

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
  focusMode?: boolean;
  onToggleFocusMode?: () => void;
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
  onOpenHealthVault?: (tab?: 'health' | 'vault') => void;
  onOpenKioskBoard?: () => void;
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
    subtitle: 'Okul programı, kalite puanı ve günlük vekalet akışı',
  },
  matrix: {
    title: 'Dağıtım Motoru',
    subtitle: 'Haftalık ders programı yerleşimi ve manuel düzenleme',
  },
  preview: {
    title: 'Çıktı & Çarşaf Liste',
    subtitle: 'Öğretmen, sınıf ve okul geneli baskı önizlemesi',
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
  focusMode = false,
  onToggleFocusMode,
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
  onOpenHealthVault,
  onOpenKioskBoard,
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
  const drawerTouchStartX = React.useRef<number | null>(null);
  const { themeMode, cycleThemeMode } = useAppPreferences();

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
    <div className="flex flex-col h-full bg-white dark:bg-[#161B26] border-r border-[#E6E3DC] dark:border-[#283246] select-none transition-colors">
      {/* Brand Row */}
      <div
        className={`h-14 px-3 border-b border-[#ECE9E2] dark:border-[#283246] flex items-center shrink-0 ${
          collapsed ? 'justify-center' : 'justify-between gap-2'
        }`}
      >
        <button
          type="button"
          onClick={() => handleNavClick(() => onSelectMainTab('overview'))}
          className="flex items-center gap-2.5 min-w-0 cursor-pointer group"
          title="Kuantum Pro — Özet Panel"
        >
          <div className="w-8 h-8 rounded-lg bg-[#26356B] text-white flex items-center justify-center shrink-0 shadow-2xs group-hover:bg-[#1B2652] transition-colors">
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="7" height="7" rx="1.5" />
              <rect x="14" y="3" width="7" height="7" rx="1.5" />
              <rect x="3" y="14" width="7" height="7" rx="1.5" />
              <path d="M14 17.5h7M17.5 14v7" />
            </svg>
          </div>
          {!collapsed && (
            <div className="text-left min-w-0">
              <div className="text-[14px] font-extrabold text-[#141926] dark:text-[#F1F4F9] tracking-tight leading-none truncate">
                Kuantum Pro
              </div>
              <div className="text-[10.5px] font-medium text-[#717889] dark:text-[#8290A8] leading-tight mt-0.5 truncate">
                Okul Yönetim Sistemi
              </div>
            </div>
          )}
        </button>

        {!collapsed && (
          <button
            type="button"
            onClick={() => setSidebarCollapsed(true)}
            className="hidden md:flex w-7 h-7 rounded-lg text-[#717889] dark:text-[#8290A8] hover:text-[#141926] dark:hover:text-[#F1F4F9] hover:bg-[#F0EFEA] dark:hover:bg-[#1D2433] items-center justify-center transition-colors cursor-pointer shrink-0"
            title="Sol Menüyü Daralt"
            aria-label="Sol Menüyü Daralt"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Expand button when collapsed on desktop */}
      {collapsed && (
        <div className="hidden md:flex justify-center py-2 border-b border-[#F0EFEA] dark:border-[#283246]">
          <button
            type="button"
            onClick={() => setSidebarCollapsed(false)}
            className="w-9 h-9 rounded-lg text-[#5A6275] dark:text-[#A9B4C9] hover:text-[#26356B] dark:hover:text-[#8EA4F4] hover:bg-[#EDF0FA] dark:hover:bg-[#1E2845] flex items-center justify-center transition-colors cursor-pointer"
            title="Sol Menüyü Genişlet"
            aria-label="Sol Menüyü Genişlet"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Active School Workspace Selector */}
      <div className={`p-2.5 border-b border-[#F0EFEA] dark:border-[#283246] shrink-0 ${collapsed ? 'flex justify-center' : ''}`}>
        <button
          type="button"
          onClick={() => handleNavClick(onOpenWorkspaceModal)}
          className={`w-full rounded-xl border border-[#E6E3DC] dark:border-[#283246] bg-[#F7F6F2]/90 dark:bg-[#1D2433] hover:bg-[#F0EFEA] dark:hover:bg-[#232B3D] hover:border-[#D5D0C5] dark:hover:border-[#37435C] transition-colors cursor-pointer flex items-center ${
            collapsed ? 'justify-center p-2' : 'justify-between gap-2 px-2.5 py-2'
          }`}
          title={`${schoolTitle} — Kurum Değiştir ve Rol Yönetimi`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-[#EDF0FA] dark:bg-[#1E2845] border border-[#C7D0EE]/80 dark:border-[#364778] text-[#26356B] dark:text-[#8EA4F4] flex items-center justify-center shrink-0">
              <Building2 className="w-3.5 h-3.5" />
            </div>
            {!collapsed && (
              <div className="text-left min-w-0">
                <div className="text-xs font-bold text-[#141926] dark:text-[#F1F4F9] truncate leading-tight">
                  {schoolTitle}
                </div>
                <div className="text-[10.5px] text-[#717889] dark:text-[#8290A8] truncate leading-tight mt-0.5 tabular-nums">
                  {schoolTypeLabel} · {roleShortLabel}
                </div>
              </div>
            )}
          </div>
          {!collapsed && <ChevronDown className="w-3.5 h-3.5 text-[#717889] dark:text-[#8290A8] shrink-0" />}
        </button>
      </div>

      {/* Navigation Groups */}
      <div className="flex-1 overflow-y-auto custom-scrollbar px-2.5 py-3 space-y-5">
        {/* Group 1: Yönetim */}
        <div>
          {!collapsed && (
            <div className="px-2.5 mb-1.5 text-[11px] font-semibold text-[#717889] tracking-tight">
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
                  className={`w-full rounded-lg text-[13px] md:text-[12.5px] flex items-center transition-colors cursor-pointer touch-manipulation ${
                    collapsed ? 'justify-center h-10 px-0' : 'justify-between gap-2.5 px-2.5 min-h-[44px] md:min-h-0 md:h-9'
                  } ${
                    isActive
                      ? 'bg-[#EDF0FA] dark:bg-[#1E2845] text-[#1D2A59] dark:text-[#DCE5FF] font-bold'
                      : 'text-[#4B5263] dark:text-[#B4BED2] hover:bg-[#F7F6F2] dark:hover:bg-[#1D2433] hover:text-[#141926] dark:hover:text-[#F1F4F9] font-medium'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-[#26356B] dark:text-[#8EA4F4]' : 'text-[#717889] dark:text-[#8290A8]'
                      }`}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!collapsed && item.badge && (
                    <span
                      className={`text-[11px] font-mono tabular-nums font-bold ${
                        isActive ? 'text-[#26356B] dark:text-[#8EA4F4]' : 'text-[#B45309] dark:text-[#FBBF24]'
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

        {/* Group 2: Araçlar & Raporlar */}
        <div>
          {!collapsed && (
            <div className="px-2.5 mb-1.5 text-[11px] font-semibold text-[#717889] dark:text-[#8290A8] tracking-tight">
              Araçlar &amp; Raporlar
            </div>
          )}
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => handleNavClick(() => onSelectMainTab('preview'))}
              title="Çıktı & Çarşaf Liste"
              className={`w-full rounded-lg text-[13px] md:text-[12.5px] flex items-center transition-colors cursor-pointer touch-manipulation ${
                collapsed ? 'justify-center h-10 px-0' : 'justify-between gap-2.5 px-2.5 min-h-[44px] md:min-h-0 md:h-9'
              } ${
                mainTab === 'preview'
                  ? 'bg-[#EDF0FA] dark:bg-[#1E2845] text-[#1D2A59] dark:text-[#DCE5FF] font-bold'
                  : 'text-[#4B5263] dark:text-[#B4BED2] hover:bg-[#F7F6F2] dark:hover:bg-[#1D2433] hover:text-[#141926] dark:hover:text-[#F1F4F9] font-medium'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Printer
                  className={`w-4 h-4 shrink-0 ${
                    mainTab === 'preview' ? 'text-[#26356B] dark:text-[#8EA4F4]' : 'text-[#717889] dark:text-[#8290A8]'
                  }`}
                />
                {!collapsed && <span className="truncate">Çıktı &amp; Çarşaf Liste</span>}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleNavClick(onOpenQualityModal)}
              title="Kalite Puanı ve 3 Senaryo Karşılaştırma"
              className={`w-full rounded-lg text-[13px] md:text-[12.5px] font-medium text-[#4B5263] dark:text-[#B4BED2] hover:bg-[#F7F6F2] dark:hover:bg-[#1D2433] hover:text-[#141926] dark:hover:text-[#F1F4F9] flex items-center transition-colors cursor-pointer touch-manipulation ${
                collapsed ? 'justify-center h-10 px-0' : 'justify-between gap-2.5 px-2.5 min-h-[44px] md:min-h-0 md:h-9'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Award className="w-4 h-4 shrink-0 text-[#717889] dark:text-[#8290A8]" />
                {!collapsed && <span className="truncate">Kalite &amp; Senaryolar</span>}
              </span>
              {!collapsed && (
                <span className="text-[11px] font-mono tabular-nums font-bold text-[#26356B] dark:text-[#8EA4F4]">
                  {qualityScore}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleNavClick(onOpenEkDers)}
              title="MEB Aylık Ek Ders Puantajı"
              className={`w-full rounded-lg text-[13px] md:text-[12.5px] font-medium text-[#4B5263] dark:text-[#B4BED2] hover:bg-[#F7F6F2] dark:hover:bg-[#1D2433] hover:text-[#141926] dark:hover:text-[#F1F4F9] flex items-center transition-colors cursor-pointer touch-manipulation ${
                collapsed ? 'justify-center h-10 px-0' : 'justify-between gap-2.5 px-2.5 min-h-[44px] md:min-h-0 md:h-9'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <ClipboardCheck className="w-4 h-4 shrink-0 text-[#717889] dark:text-[#8290A8]" />
                {!collapsed && <span className="truncate">Ek Ders Puantajı</span>}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleNavClick(onOpenImportHub)}
              title="aSc XML, Bilsa ve e-Okul Excel Veri Aktarımı"
              className={`w-full rounded-lg text-[13px] md:text-[12.5px] font-medium text-[#4B5263] dark:text-[#B4BED2] hover:bg-[#F7F6F2] dark:hover:bg-[#1D2433] hover:text-[#141926] dark:hover:text-[#F1F4F9] flex items-center transition-colors cursor-pointer touch-manipulation ${
                collapsed ? 'justify-center h-10 px-0' : 'justify-between gap-2.5 px-2.5 min-h-[44px] md:min-h-0 md:h-9'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <FileSpreadsheet className="w-4 h-4 shrink-0 text-[#717889] dark:text-[#8290A8]" />
                {!collapsed && <span className="truncate">Veri Aktarımı</span>}
              </span>
            </button>

            {onOpenKioskBoard && (
              <button
                type="button"
                onClick={() => handleNavClick(onOpenKioskBoard)}
                title="Öğretmenler Odası Dijital Pano (TV / Kiosk Modu)"
                className={`w-full rounded-lg text-[13px] md:text-[12.5px] font-medium text-[#4B5263] dark:text-[#B4BED2] hover:bg-[#F7F6F2] dark:hover:bg-[#1D2433] hover:text-[#141926] dark:hover:text-[#F1F4F9] flex items-center transition-colors cursor-pointer touch-manipulation ${
                  collapsed ? 'justify-center h-10 px-0' : 'justify-between gap-2.5 px-2.5 min-h-[44px] md:min-h-0 md:h-9'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Tv className="w-4 h-4 shrink-0 text-[#26356B] dark:text-[#8EA4F4]" />
                  {!collapsed && <span className="truncate">Dijital Pano</span>}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Group 3: Kurum */}
        <div>
          {!collapsed && (
            <div className="px-2.5 mb-1.5 text-[11px] font-semibold text-[#717889] dark:text-[#8290A8] tracking-tight">
              Kurum
            </div>
          )}
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => handleNavClick(() => onSelectMainTab('settings'))}
              title="Genel Ayarlar"
              className={`w-full rounded-lg text-[13px] md:text-[12.5px] flex items-center transition-colors cursor-pointer touch-manipulation ${
                collapsed ? 'justify-center h-10 px-0' : 'justify-between gap-2.5 px-2.5 min-h-[44px] md:min-h-0 md:h-9'
              } ${
                mainTab === 'settings'
                  ? 'bg-[#EDF0FA] dark:bg-[#1E2845] text-[#1D2A59] dark:text-[#DCE5FF] font-bold'
                  : 'text-[#4B5263] dark:text-[#B4BED2] hover:bg-[#F7F6F2] dark:hover:bg-[#1D2433] hover:text-[#141926] dark:hover:text-[#F1F4F9] font-medium'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Settings
                  className={`w-4 h-4 shrink-0 ${
                    mainTab === 'settings' ? 'text-[#26356B] dark:text-[#8EA4F4]' : 'text-[#717889] dark:text-[#8290A8]'
                  }`}
                />
                {!collapsed && <span className="truncate">Genel Ayarlar</span>}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleNavClick(onOpenWizard)}
              title="Yeni Okul Kurulum Sihirbazı ve Örnek Şablonlar"
              className={`w-full rounded-lg text-[13px] md:text-[12.5px] font-medium text-[#4B5263] dark:text-[#B4BED2] hover:bg-[#F7F6F2] dark:hover:bg-[#1D2433] hover:text-[#141926] dark:hover:text-[#F1F4F9] flex items-center transition-colors cursor-pointer touch-manipulation ${
                collapsed ? 'justify-center h-10 px-0' : 'justify-between gap-2.5 px-2.5 min-h-[44px] md:min-h-0 md:h-9'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Plus className="w-4 h-4 shrink-0 text-[#717889] dark:text-[#8290A8]" />
                {!collapsed && <span className="truncate">Yeni Okul / Şablon</span>}
              </span>
            </button>

            {onOpenHealthVault && (
              <button
                type="button"
                onClick={() => handleNavClick(() => onOpenHealthVault('health'))}
                title="Veri Sağlık Denetçisi ve Otomatik Yedekleme Kasası"
                className={`w-full rounded-lg text-[13px] md:text-[12.5px] font-medium text-[#4B5263] dark:text-[#B4BED2] hover:bg-[#F7F6F2] dark:hover:bg-[#1D2433] hover:text-[#141926] dark:hover:text-[#F1F4F9] flex items-center transition-colors cursor-pointer touch-manipulation ${
                  collapsed ? 'justify-center h-10 px-0' : 'justify-between gap-2.5 px-2.5 min-h-[44px] md:min-h-0 md:h-9'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <ShieldCheck className="w-4 h-4 shrink-0 text-[#15694B] dark:text-[#34D399]" />
                  {!collapsed && <span className="truncate">Sağlık &amp; Yedek Kasası</span>}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleNavClick(onEnterTeacherPortal)}
              title="Öğretmen Mobil Portalı ve Canlı Tebliğ"
              className={`w-full rounded-lg text-[13px] md:text-[12.5px] font-semibold text-[#155940] dark:text-[#6EE7B7] bg-[#EDF6F0] dark:bg-[#0F2922] hover:bg-[#E1F0E6] dark:hover:bg-[#14372D] border border-[#CAE4D4] dark:border-[#1E4F40] flex items-center transition-colors cursor-pointer touch-manipulation mt-2 ${
                collapsed ? 'justify-center h-10 px-0' : 'justify-between gap-2.5 px-2.5 min-h-[44px] md:min-h-0 md:h-9'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Smartphone className="w-4 h-4 shrink-0 text-[#15694B] dark:text-[#34D399]" />
                {!collapsed && <span className="truncate">Öğretmen Portalı</span>}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Sidebar Footer: Google Drive Cloud Backup Status */}
      <div className="p-2.5 border-t border-[#ECE9E2] dark:border-[#283246] shrink-0">
        {driveUser && !driveToken ? (
          <button
            type="button"
            onClick={() => handleNavClick(onQuickDriveReconnect)}
            disabled={isReconnectingDrive}
            className={`w-full rounded-xl border border-[#E7C697] dark:border-[#785322] bg-[#FEF7EC] dark:bg-[#2B2110] hover:bg-[#FDEFD9] dark:hover:bg-[#3A2C16] text-[#78350F] dark:text-[#FDE68A] text-xs font-semibold flex items-center transition-colors cursor-pointer ${
              collapsed ? 'justify-center h-10 px-0' : 'gap-2.5 px-2.5 py-2'
            }`}
            title="Google Drive oturumu yenilenmeli — tek tıkla bağlanın"
          >
            <RefreshCw className={`w-4 h-4 text-[#B45309] dark:text-[#FBBF24] shrink-0 ${isReconnectingDrive ? 'animate-spin' : ''}`} />
            {!collapsed && (
              <div className="text-left min-w-0">
                <div className="leading-tight font-bold truncate">
                  {isReconnectingDrive ? 'Bağlanıyor...' : 'Drive Yeniden Bağlan'}
                </div>
                <div className="text-[10.5px] text-[#92400E] dark:text-[#FCD34D] truncate">Oturum süresi doldu</div>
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
                ? 'border-[#CAE4D4] dark:border-[#1E4F40] bg-[#EDF6F0] dark:bg-[#0F2922] hover:bg-[#E1F0E6] dark:hover:bg-[#14372D] text-[#14432E] dark:text-[#A7F3D0]'
                : 'border-[#E6E3DC] dark:border-[#283246] bg-[#F7F6F2] dark:bg-[#1D2433] hover:bg-[#F0EFEA] dark:hover:bg-[#232B3D] text-[#353C4D] dark:text-[#D5DDEB]'
            }`}
            title="Google Drive Bulut Yedekleme ve Eşitleme"
          >
            {driveUser?.photoURL ? (
              <img
                src={driveUser.photoURL}
                alt=""
                className="w-5 h-5 rounded-full border border-[#A6D4B8] object-cover shrink-0"
                referrerPolicy="no-referrer"
              />
            ) : (
              <Cloud
                className={`w-4 h-4 shrink-0 ${
                  driveUser && driveToken ? 'text-[#15694B] dark:text-[#34D399]' : 'text-[#26356B] dark:text-[#8EA4F4]'
                }`}
              />
            )}
            {!collapsed && (
              <div className="text-left min-w-0 flex-1">
                <div className="leading-tight font-bold truncate">
                  {driveUser && driveToken ? 'Google Drive Bağlı' : 'Google Drive Yedek'}
                </div>
                <div className="text-[10.5px] text-[#717889] dark:text-[#8290A8] truncate">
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
    <div className="h-[100dvh] w-full bg-[#F7F6F2] dark:bg-[#0F131C] text-[#141926] dark:text-[#F1F4F9] flex overflow-hidden transition-colors">
      {/* Desktop Collapsible Left Sidebar (auto-hidden cleanly in Focus Mode) */}
      <aside
        className={`hidden md:block shrink-0 h-full transition-[width,opacity] duration-200 ease-out z-[120] overflow-hidden ${
          focusMode
            ? 'w-0 opacity-0 pointer-events-none'
            : sidebarCollapsed
              ? 'w-[68px] opacity-100'
              : 'w-[244px] opacity-100'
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
              className="fixed inset-0 bg-[#141926]/40 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              onTouchStart={(e) => {
                drawerTouchStartX.current = e.touches[0]?.clientX ?? null;
              }}
              onTouchEnd={(e) => {
                if (drawerTouchStartX.current === null) return;
                const deltaX = (e.changedTouches[0]?.clientX ?? 0) - drawerTouchStartX.current;
                drawerTouchStartX.current = null;
                if (deltaX < -60) setMobileDrawerOpen(false);
              }}
              className="relative w-[288px] max-w-[86vw] h-full shadow-2xl z-10 pb-safe bg-white dark:bg-[#161B26]"
            >
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="absolute top-2 right-2 z-20 min-w-[44px] min-h-[44px] rounded-xl bg-[#F0EFEA] dark:bg-[#1D2433] hover:bg-[#E6E3DC] dark:hover:bg-[#232B3D] text-[#4B5263] dark:text-[#B4BED2] flex items-center justify-center cursor-pointer touch-manipulation"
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
        <header className="h-[52px] md:h-14 bg-white dark:bg-[#161B26] border-b border-[#E6E3DC] dark:border-[#283246] px-3 sm:px-5 flex items-center justify-between gap-2 shrink-0 relative z-[140] transition-colors">
          {/* Left: Mobile Menu Trigger + Contextual Breadcrumb */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="md:hidden min-w-[44px] min-h-[44px] -ml-1 rounded-xl text-[#353C4D] dark:text-[#D5DDEB] hover:bg-[#F7F6F2] dark:hover:bg-[#1D2433] flex items-center justify-center shrink-0 cursor-pointer touch-manipulation"
              aria-label="Menüyü Aç"
            >
              <Menu className="w-5 h-5" />
            </button>

            {focusMode && onToggleFocusMode && (
              <button
                type="button"
                onClick={onToggleFocusMode}
                className="hidden md:inline-flex h-8 px-2.5 rounded-lg bg-[#EDF0FA] dark:bg-[#1E2845] hover:bg-[#DFE4F7] dark:hover:bg-[#27345A] border border-[#C7D0EE] dark:border-[#364778] text-[#26356B] dark:text-[#8EA4F4] text-xs font-semibold items-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                title="Odak Modundan Çık (Esc)"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Odaktan Çık</span>
              </button>
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <h1 className="text-[14px] sm:text-[15px] font-bold text-[#141926] dark:text-[#F1F4F9] truncate leading-tight">
                  {pageMeta.title}
                </h1>
                <span className="hidden lg:inline-block text-[#D5D0C5] dark:text-[#37435C]" aria-hidden="true">/</span>
                <span className="hidden lg:inline-block text-xs text-[#717889] dark:text-[#8290A8] truncate">
                  {schoolTitle}
                </span>
              </div>
              <div className="hidden sm:flex items-center gap-2 text-[11px] text-[#717889] dark:text-[#8290A8] leading-tight mt-0.5 truncate">
                <span className="truncate">{pageMeta.subtitle}</span>
                <span className="hidden xl:inline text-[#D5D0C5] dark:text-[#37435C]" aria-hidden="true">·</span>
                <span className="hidden xl:inline tabular-nums shrink-0">
                  {teacherCount} öğretmen · {classCount} şube
                </span>
              </div>
            </div>
          </div>

          {/* Right: Clean Single-Row Utility & Primary Actions (44x44 touch targets on mobile) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="hidden sm:flex items-center">
              <PWAInstallButton />
            </div>

            {/* Warm Institutional Light / Dark / System Theme Toggle */}
            <button
              type="button"
              onClick={cycleThemeMode}
              className="min-w-[44px] min-h-[44px] sm:min-w-0 md:min-h-0 md:h-9 bg-[#F7F6F2] dark:bg-[#1D2433] hover:bg-[#F0EFEA] dark:hover:bg-[#232B3D] border border-[#E6E3DC] dark:border-[#283246] hover:border-[#D5D0C5] dark:hover:border-[#37435C] text-[#4B5263] dark:text-[#D5DDEB] px-2.5 rounded-xl md:rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shrink-0 cursor-pointer touch-manipulation whitespace-nowrap"
              title={`Tema: ${themeMode === 'dark' ? 'Koyu Tema' : themeMode === 'system' ? 'Sistem Teması' : 'Açık Tema'} (Değiştirmek için tıklayın)`}
              aria-label="Tema Değiştir"
            >
              {themeMode === 'dark' ? (
                <Moon className="w-4 h-4 md:w-3.5 md:h-3.5 text-[#8EA4F4] shrink-0" />
              ) : themeMode === 'system' ? (
                <Monitor className="w-4 h-4 md:w-3.5 md:h-3.5 text-[#26356B] dark:text-[#8EA4F4] shrink-0" />
              ) : (
                <Sun className="w-4 h-4 md:w-3.5 md:h-3.5 text-[#B45309] shrink-0" />
              )}
              <span className="hidden xl:inline">
                {themeMode === 'dark' ? 'Koyu' : themeMode === 'system' ? 'Sistem' : 'Açık'}
              </span>
            </button>

            {/* Command Palette / Quick Search */}
            <button
              type="button"
              onClick={onOpenSpotlight}
              className="min-w-[44px] min-h-[44px] sm:min-w-0 md:min-h-0 md:h-9 bg-[#F7F6F2] dark:bg-[#1D2433] hover:bg-[#F0EFEA] dark:hover:bg-[#232B3D] border border-[#E6E3DC] dark:border-[#283246] hover:border-[#D5D0C5] dark:hover:border-[#37435C] text-[#4B5263] dark:text-[#B4BED2] hover:text-[#141926] dark:hover:text-[#F1F4F9] px-2.5 sm:px-3 rounded-xl md:rounded-lg text-xs font-medium flex items-center justify-center gap-2 transition-colors shrink-0 cursor-pointer touch-manipulation whitespace-nowrap"
              title="Hızlı Arama ve Komut Paleti (Ctrl + K)"
              aria-label="Hızlı Arama"
            >
              <Search className="w-4 h-4 md:w-3.5 md:h-3.5 text-[#717889] dark:text-[#8290A8] shrink-0" />
              <span className="hidden sm:inline">Ara</span>
              <kbd className="hidden xl:inline-block bg-white dark:bg-[#161B26] text-[10px] text-[#717889] dark:text-[#8290A8] font-mono px-1.5 py-0.5 rounded border border-[#E6E3DC] dark:border-[#283246]">
                Ctrl+K
              </kbd>
            </button>

            {/* Google Drive Sync / Quick Reconnect (hidden on narrow mobile unless reconnect needed; always available in File menu & Drawer) */}
            {driveUser && !driveToken ? (
              <button
                type="button"
                onClick={onQuickDriveReconnect}
                disabled={isReconnectingDrive}
                className="min-w-[44px] min-h-[44px] sm:min-w-0 md:min-h-0 md:h-9 bg-[#FEF7EC] dark:bg-[#2B2110] hover:bg-[#FDEFD9] dark:hover:bg-[#3A2C16] border border-[#E7C697] dark:border-[#785322] text-[#78350F] dark:text-[#FDE68A] px-2.5 sm:px-3 rounded-xl md:rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shrink-0 cursor-pointer touch-manipulation whitespace-nowrap"
                title="Google Drive oturumunu tek tıkla yenile"
                aria-label="Google Drive Yeniden Bağlan"
              >
                <RefreshCw className={`w-4 h-4 md:w-3.5 md:h-3.5 text-[#B45309] dark:text-[#FBBF24] shrink-0 ${isReconnectingDrive ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">
                  {isReconnectingDrive ? 'Bağlanıyor...' : 'Drive Bağlan'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenDriveModal}
                className={`hidden sm:flex min-h-[40px] md:min-h-0 md:h-9 border px-2.5 sm:px-3 rounded-lg text-xs font-semibold items-center gap-1.5 transition-colors shrink-0 cursor-pointer touch-manipulation whitespace-nowrap ${
                  driveUser && driveToken
                    ? 'bg-[#EDF6F0] dark:bg-[#0F2922] hover:bg-[#E1F0E6] dark:hover:bg-[#14372D] border-[#CAE4D4] dark:border-[#1E4F40] text-[#14432E] dark:text-[#A7F3D0]'
                    : 'bg-white dark:bg-[#1D2433] hover:bg-[#F7F6F2] dark:hover:bg-[#232B3D] border-[#E6E3DC] dark:border-[#283246] text-[#353C4D] dark:text-[#D5DDEB]'
                }`}
                title="Google Drive Bulut Yedekleme"
              >
                {driveUser?.photoURL ? (
                  <img
                    src={driveUser.photoURL}
                    alt=""
                    className="w-4 h-4 rounded-full border border-[#A6D4B8] object-cover shrink-0"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <Cloud
                    className={`w-3.5 h-3.5 shrink-0 ${
                      driveUser && driveToken ? 'text-[#15694B] dark:text-[#34D399]' : 'text-[#26356B] dark:text-[#8EA4F4]'
                    }`}
                  />
                )}
                <span className="hidden lg:inline">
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
                className="min-w-[44px] min-h-[44px] sm:min-w-0 md:min-h-0 md:h-9 bg-white dark:bg-[#1D2433] hover:bg-[#F7F6F2] dark:hover:bg-[#232B3D] border border-[#E6E3DC] dark:border-[#283246] hover:border-[#D5D0C5] dark:hover:border-[#37435C] text-[#353C4D] dark:text-[#D5DDEB] px-2.5 sm:px-3 rounded-xl md:rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer touch-manipulation"
                title="Dosya, Yedekleme ve Veri İşlemleri"
                aria-label="Dosya ve Yedekleme Menüsü"
              >
                <FolderOpen className="w-4 h-4 md:w-3.5 md:h-3.5 text-[#717889] dark:text-[#8290A8] shrink-0" />
                <span className="hidden sm:inline">Dosya</span>
                <ChevronDown
                  className={`hidden sm:inline w-3.5 h-3.5 text-[#717889] dark:text-[#8290A8] transition-transform duration-150 shrink-0 ${
                    fileMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <AnimatePresence>
                {fileMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-[170] cursor-default bg-[#141926]/20 md:bg-transparent"
                      onClick={(e) => {
                        e.stopPropagation();
                        setFileMenuOpen(false);
                      }}
                    />
                    <motion.div
                      initial={{ opacity: 0, y: -6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -6, scale: 0.98 }}
                      transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute right-0 top-full mt-2 w-72 max-w-[calc(100vw-24px)] bg-white dark:bg-[#161B26] text-[#141926] dark:text-[#F1F4F9] rounded-2xl shadow-xl border border-[#E6E3DC] dark:border-[#283246] z-[180] overflow-hidden divide-y divide-[#F0EFEA] dark:divide-[#283246]"
                      style={{ transformOrigin: 'top right' }}
                    >
                      {/* Google Drive & Snapshot Vault */}
                      <div className="p-1.5 space-y-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setFileMenuOpen(false);
                            onOpenDriveModal();
                          }}
                          className="w-full min-h-[44px] md:min-h-0 text-left px-2.5 py-2.5 rounded-xl text-xs font-semibold text-[#141926] dark:text-[#F1F4F9] hover:bg-[#EDF0FA] dark:hover:bg-[#1E2845] hover:text-[#26356B] dark:hover:text-[#8EA4F4] transition-colors flex items-center justify-between gap-2 cursor-pointer touch-manipulation"
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Cloud className="w-4 h-4 text-[#26356B] dark:text-[#8EA4F4] shrink-0" />
                            <span className="truncate">Google Drive Yedekleme</span>
                          </span>
                          <span className="text-[11px] font-semibold text-[#15694B] dark:text-[#34D399] shrink-0">
                            {driveUser && driveToken ? 'Bağlı' : 'Aç'}
                          </span>
                        </button>
                        {onOpenHealthVault && (
                          <button
                            type="button"
                            onClick={() => {
                              setFileMenuOpen(false);
                              onOpenHealthVault('vault');
                            }}
                            className="w-full min-h-[44px] md:min-h-0 text-left px-2.5 py-2 rounded-xl text-xs font-semibold text-[#141926] dark:text-[#F1F4F9] hover:bg-[#EDF6F0] dark:hover:bg-[#0F2922] hover:text-[#15694B] dark:hover:text-[#34D399] transition-colors flex items-center gap-2.5 cursor-pointer touch-manipulation"
                          >
                            <ShieldCheck className="w-4 h-4 text-[#15694B] dark:text-[#34D399] shrink-0" />
                            <span className="truncate">Sağlık &amp; Anlık Yedek Kasası</span>
                          </button>
                        )}
                      </div>

                      {/* JSON Backup */}
                      <div className="p-1.5">
                        <div className="px-2.5 py-1 text-[10.5px] font-semibold text-[#717889] dark:text-[#8290A8]">
                          JSON Tam Yedek
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setFileMenuOpen(false);
                            onTriggerProgramUpload();
                          }}
                          className="w-full min-h-[44px] md:min-h-0 text-left px-2.5 py-2 rounded-xl text-xs font-medium text-[#353C4D] dark:text-[#D5DDEB] hover:bg-[#F7F6F2] dark:hover:bg-[#1D2433] transition-colors flex items-center gap-2.5 cursor-pointer touch-manipulation"
                        >
                          <Upload className="w-3.5 h-3.5 text-[#15694B] dark:text-[#34D399] shrink-0" />
                          Program Yükle (.json)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFileMenuOpen(false);
                            onExportProgramData();
                          }}
                          className="w-full min-h-[44px] md:min-h-0 text-left px-2.5 py-2 rounded-xl text-xs font-medium text-[#353C4D] dark:text-[#D5DDEB] hover:bg-[#F7F6F2] dark:hover:bg-[#1D2433] transition-colors flex items-center gap-2.5 cursor-pointer touch-manipulation"
                        >
                          <Save className="w-3.5 h-3.5 text-[#26356B] dark:text-[#8EA4F4] shrink-0" />
                          Program Kaydet (.json)
                        </button>
                      </div>

                      {/* aSc / Bilsa / e-Okul / XML */}
                      <div className="p-1.5">
                        <div className="px-2.5 py-1 text-[10.5px] font-semibold text-[#717889] dark:text-[#8290A8]">
                          aSc / Bilsa / e-Okul / XML
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setFileMenuOpen(false);
                            onOpenImportHub();
                          }}
                          className="w-full min-h-[44px] md:min-h-0 text-left px-2.5 py-2 rounded-xl text-xs font-semibold text-[#26356B] dark:text-[#8EA4F4] hover:bg-[#EDF0FA] dark:hover:bg-[#1E2845] transition-colors flex items-center gap-2.5 cursor-pointer touch-manipulation"
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5 text-[#15694B] dark:text-[#34D399] shrink-0" />
                          Veri Aktarım Merkezi
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFileMenuOpen(false);
                            onTriggerLegacyXmlUpload();
                          }}
                          className="w-full min-h-[44px] md:min-h-0 text-left px-2.5 py-2 rounded-xl text-xs font-medium text-[#353C4D] dark:text-[#D5DDEB] hover:bg-[#F7F6F2] dark:hover:bg-[#1D2433] transition-colors flex items-center gap-2.5 cursor-pointer touch-manipulation"
                        >
                          <Upload className="w-3.5 h-3.5 text-[#B45309] dark:text-[#FBBF24] shrink-0" />
                          Progmatic / Eski XML Yükle
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFileMenuOpen(false);
                            onExportXmlData();
                          }}
                          className="w-full min-h-[44px] md:min-h-0 text-left px-2.5 py-2 rounded-xl text-xs font-medium text-[#353C4D] dark:text-[#D5DDEB] hover:bg-[#F7F6F2] dark:hover:bg-[#1D2433] transition-colors flex items-center gap-2.5 cursor-pointer touch-manipulation"
                        >
                          <Save className="w-3.5 h-3.5 text-[#26356B] dark:text-[#8EA4F4] shrink-0" />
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
                          className="w-full min-h-[44px] md:min-h-0 text-left px-2.5 py-2 rounded-xl text-xs font-semibold text-[#B91C1C] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#2D1619] transition-colors flex items-center gap-2.5 cursor-pointer touch-manipulation"
                        >
                          <FilePlus className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171] shrink-0" />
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
              className="btn-tactile min-w-[44px] min-h-[44px] sm:min-w-0 md:min-h-0 md:h-9 bg-[#26356B] hover:bg-[#1B2652] text-white px-2.5 sm:px-3.5 rounded-xl md:rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer touch-manipulation"
              title="PDF, Excel, Çarşaf Liste yazdır veya QR ile paylaş"
              aria-label="Çıktı Al"
            >
              <Printer className="w-4 h-4 md:w-3.5 md:h-3.5 shrink-0" />
              <span className="hidden sm:inline">Çıktı Al</span>
            </button>
          </div>
        </header>

        {/* Main Viewport Canvas */}
        <main
          className={`flex-1 overflow-hidden bg-[#F7F6F2] dark:bg-[#0F131C] p-0 pb-[62px] md:pb-3 transition-colors ${
            focusMode ? 'md:p-2' : 'md:p-3.5'
          }`}
        >
          {children}
        </main>
      </div>

      {/* Mobile Fixed 5-Tab Thumb-Zone Bottom Bar (compact 58px to respect 15% sticky budget) */}
      <nav
        aria-label="Mobil Alt Menü"
        className="md:hidden fixed bottom-0 left-0 right-0 z-[100] bg-white/95 dark:bg-[#161B26]/95 backdrop-blur-md border-t border-[#E6E3DC] dark:border-[#283246] px-1.5 pt-1 pb-safe transition-colors"
      >
        <div className="grid grid-cols-5 gap-1">
          {[
            { id: 'overview' as MainTabKey, label: 'Özet', icon: LayoutDashboard, badge: 0 },
            { id: 'matrix' as MainTabKey, label: 'Program', icon: LayoutGrid, badge: unplacedCount },
            { id: 'duty' as MainTabKey, label: 'Nöbet', icon: ClipboardCheck, badge: 0 },
            { id: 'preview' as MainTabKey, label: 'Çıktı', icon: Printer, badge: 0 },
            { id: 'settings' as MainTabKey, label: 'Ayarlar', icon: Settings, badge: 0 },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = mainTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectMainTab(tab.id)}
                className={`relative min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer touch-manipulation ${
                  isActive
                    ? 'text-[#26356B] dark:text-[#8EA4F4] bg-[#EDF0FA] dark:bg-[#1E2845] font-bold'
                    : 'text-[#666E80] dark:text-[#8290A8] hover:text-[#141926] dark:hover:text-[#F1F4F9] font-medium'
                }`}
              >
                <Icon className={`w-[18px] h-[18px] ${isActive ? 'stroke-[2.3]' : 'stroke-[1.85]'}`} />
                <span className="text-[10px] leading-tight truncate max-w-full px-0.5">{tab.label}</span>
                {tab.badge > 0 && (
                  <span className="absolute top-1 right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#B45309] text-white text-[9px] font-bold flex items-center justify-center font-mono tabular-nums">
                    {tab.badge > 99 ? '99+' : tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
