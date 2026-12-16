import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  CheckCircle2,
  Download,
  HardDrive,
  History,
  Info,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import {
  auditSchoolWorkspace,
  AuditInput,
  repairSchoolWorkspace,
  RepairResult,
} from '../utils/dataHealthAuditor';
import {
  createSnapshot,
  decodeSnapshotPayload,
  deleteSnapshot,
  downloadEmergencyRecoveryBackup,
  getVaultStorageUsage,
  listSnapshots,
  SnapshotPayload,
  SnapshotTrigger,
  VaultSnapshotRecord,
} from '../services/snapshotVaultService';

interface SystemHealthAndVaultModalProps {
  isOpen: boolean;
  onClose: () => void;
  schoolId: string;
  schoolName: string;
  initialTab?: 'health' | 'vault';
  auditInput: AuditInput;
  currentWorkspacePayload: any;
  onApplyRepair: (result: RepairResult) => void;
  onRestoreSnapshot: (payload: SnapshotPayload, label: string) => void;
}

const TRIGGER_LABELS: Record<SnapshotTrigger, string> = {
  manual: 'Manuel Yedek',
  'auto-solver': 'Dağıtım Öncesi',
  'auto-import': 'İçe Aktarım Öncesi',
  'auto-repair': 'Onarım Öncesi',
  'auto-reset': 'Sıfırlama Öncesi',
  'pre-restore': 'Geri Yükleme Öncesi',
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDateTR(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString('tr-TR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const SystemHealthAndVaultModal: React.FC<SystemHealthAndVaultModalProps> = ({
  isOpen,
  onClose,
  schoolId,
  schoolName,
  initialTab = 'health',
  auditInput,
  currentWorkspacePayload,
  onApplyRepair,
  onRestoreSnapshot,
}) => {
  const [activeTab, setActiveTab] = useState<'health' | 'vault'>(initialTab);
  const [scanTick, setScanTick] = useState(0);
  const [vaultTick, setVaultTick] = useState(0);
  const [manualLabel, setManualLabel] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'info' | 'error'; text: string } | null>(null);
  const [confirmRestoreId, setConfirmRestoreId] = useState<string | null>(null);

  const report = useMemo(() => {
    void scanTick;
    return auditSchoolWorkspace(auditInput);
  }, [auditInput, scanTick]);

  const snapshots = useMemo(() => {
    void vaultTick;
    return listSnapshots(schoolId);
  }, [schoolId, vaultTick]);

  const storageUsage = useMemo(() => {
    void vaultTick;
    return getVaultStorageUsage(schoolId);
  }, [schoolId, vaultTick]);

  if (!isOpen) return null;

  const handleSafeRepair = () => {
    if (report.autoRepairableCount === 0) return;
    // Always create a safety snapshot before repairing
    createSnapshot({
      schoolId,
      label: `Onarım Öncesi (${report.autoRepairableCount} bulgu)`,
      trigger: 'auto-repair',
      workspace: currentWorkspacePayload,
    });
    const result = repairSchoolWorkspace(auditInput);
    onApplyRepair(result);
    setScanTick((t) => t + 1);
    setVaultTick((t) => t + 1);
    setFeedback({
      type: 'success',
      text:
        result.repairedItemsCount > 0
          ? `${result.repairedItemsCount} tutarsızlık güvenle onarıldı. Önceki durum otomatik yedek kasasına alındı.`
          : 'Otomatik onarım gerektiren kayıt bulunmadı.',
    });
  };

  const handleCreateManualSnapshot = (e: React.FormEvent) => {
    e.preventDefault();
    const label =
      manualLabel.trim() ||
      `Kontrol Noktası (${new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })})`;
    const created = createSnapshot({
      schoolId,
      label,
      trigger: 'manual',
      workspace: currentWorkspacePayload,
    });
    if (created) {
      setManualLabel('');
      setVaultTick((t) => t + 1);
      setFeedback({
        type: 'success',
        text: `"${created.label}" sıkıştırılmış yedek kasasına kaydedildi (${formatBytes(created.compressedBytes)}).`,
      });
    } else {
      setFeedback({
        type: 'error',
        text: 'Yedek oluşturulurken depolama sınırına ulaşıldı. Eski bir kaydı silip tekrar deneyin.',
      });
    }
  };

  const handleRestore = (snap: VaultSnapshotRecord) => {
    const decoded = decodeSnapshotPayload(snap);
    if (!decoded) {
      setFeedback({ type: 'error', text: 'Seçili yedek kaydı çözümlenemedi.' });
      return;
    }
    // Capture pre-restore safety net
    createSnapshot({
      schoolId,
      label: `Geri Yükleme Öncesi Otomatik Yedek`,
      trigger: 'pre-restore',
      workspace: currentWorkspacePayload,
    });
    onRestoreSnapshot(decoded, snap.label);
    setConfirmRestoreId(null);
    setScanTick((t) => t + 1);
    setVaultTick((t) => t + 1);
    setFeedback({
      type: 'success',
      text: `"${snap.label}" yedeğine dönüldü. Önceki çalışma alanınız güvenlik için kasada saklandı.`,
    });
  };

  const handleDeleteSnapshot = (snapId: string) => {
    deleteSnapshot(schoolId, snapId);
    setVaultTick((t) => t + 1);
    if (confirmRestoreId === snapId) setConfirmRestoreId(null);
  };

  const scoreTone =
    report.healthScore >= 90
      ? 'text-[#15694B] bg-[#EDF6F0] border-[#CAE4D4]'
      : report.healthScore >= 70
        ? 'text-[#B45309] bg-[#FEF7EC] border-[#E7C697]'
        : 'text-[#B91C1C] bg-[#FEF2F2] border-[#FECACA]';

  return (
    <div className="fixed inset-0 z-[260] flex items-end sm:items-center justify-center bg-[#141926]/45 backdrop-blur-[2px] p-0 sm:p-4">
      <div className="w-full sm:max-w-3xl max-h-[94dvh] sm:max-h-[88dvh] bg-[#F7F6F2] sm:rounded-2xl rounded-t-2xl border border-[#E6E3DC] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-[#26356B] text-white px-4 sm:px-6 pt-[max(0.875rem,env(safe-area-inset-top))] sm:pt-4 pb-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/12 border border-white/15 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold leading-tight truncate">
                Sistem Sağlığı ve Yedekleme Kasası
              </h2>
              <p className="text-xs text-white/75 truncate mt-0.5">
                {schoolName} · Veri bütünlüğü denetimi ve tek tıkla geri dönüş
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Kapat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="bg-white border-b border-[#E6E3DC] px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="inline-flex items-center gap-1 p-1 bg-[#EFECE6] rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('health')}
              className={`min-h-[40px] sm:min-h-[34px] px-3.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'health'
                  ? 'bg-[#26356B] text-white shadow-xs'
                  : 'text-[#4B5263] hover:text-[#141926]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Veri Sağlık Denetçisi</span>
              <span className="font-mono tabular-nums text-[11px] opacity-90">
                {report.healthScore}/100
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('vault')}
              className={`min-h-[40px] sm:min-h-[34px] px-3.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'vault'
                  ? 'bg-[#26356B] text-white shadow-xs'
                  : 'text-[#4B5263] hover:text-[#141926]'
              }`}
            >
              <History className="w-3.5 h-3.5 shrink-0" />
              <span>Yedekleme Kasası</span>
              <span className="font-mono tabular-nums text-[11px] opacity-90">
                {snapshots.length}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              const ok = downloadEmergencyRecoveryBackup();
              setFeedback({
                type: ok ? 'success' : 'error',
                text: ok
                  ? 'Tam acil durum yedeği (.json) indirildi.'
                  : 'Yedek indirilemedi.',
              });
            }}
            className="min-h-[40px] sm:min-h-[34px] px-3 rounded-lg bg-white hover:bg-[#F7F6F2] border border-[#D5D0C5] text-[#353C4D] text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[#26356B]" />
            <span>Acil JSON İndir</span>
          </button>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div className="px-4 sm:px-6 pt-3 shrink-0">
            <div
              className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
                feedback.type === 'success'
                  ? 'bg-[#EDF6F0] border-[#CAE4D4] text-[#14432E]'
                  : feedback.type === 'error'
                    ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                    : 'bg-[#EDF0FA] border-[#C7D0EE] text-[#1D2A59]'
              }`}
            >
              <span>{feedback.text}</span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="text-current opacity-70 hover:opacity-100 p-1 cursor-pointer"
                aria-label="Bildirimi kapat"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {activeTab === 'health' ? (
            <>
              {/* Summary Card */}
              <div className="bg-white rounded-xl border border-[#E6E3DC] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div
                    className={`w-16 h-16 rounded-2xl border flex flex-col items-center justify-center shrink-0 ${scoreTone}`}
                  >
                    <span className="text-xl font-extrabold font-mono tabular-nums leading-none">
                      {report.healthScore}
                    </span>
                    <span className="text-[10px] font-semibold mt-0.5 opacity-80">SAĞLIK</span>
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-[#141926]">
                      {report.issues.length === 0
                        ? 'Tüm veri katmanları tutarlı ve temiz'
                        : `${report.issues.length} bulgu tespit edildi`}
                    </h3>
                    <div className="text-xs text-[#5A6275] mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                      <span>{report.stats.teacherCount} öğretmen</span>
                      <span aria-hidden="true">·</span>
                      <span>{report.stats.classCount} şube</span>
                      <span aria-hidden="true">·</span>
                      <span>{report.stats.placedSlotCount} yerleşim</span>
                      <span aria-hidden="true">·</span>
                      <span>{report.stats.lockedCount} kilit</span>
                      <span aria-hidden="true">·</span>
                      <span>{report.stats.dutyAssignedCount} nöbet ataması</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setScanTick((t) => t + 1)}
                    className="min-h-[42px] sm:min-h-[38px] px-3.5 rounded-xl bg-white hover:bg-[#F7F6F2] border border-[#D5D0C5] text-[#353C4D] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Yeniden Tara</span>
                  </button>

                  {report.autoRepairableCount > 0 && (
                    <button
                      type="button"
                      onClick={handleSafeRepair}
                      className="min-h-[42px] sm:min-h-[38px] px-4 rounded-xl bg-[#26356B] hover:bg-[#1B2652] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Wrench className="w-3.5 h-3.5" />
                      <span>Güvenli Onar ({report.autoRepairableCount})</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Issues List */}
              {report.issues.length === 0 ? (
                <div className="bg-white rounded-xl border border-[#E6E3DC] p-8 text-center">
                  <div className="w-12 h-12 rounded-2xl bg-[#EDF6F0] border border-[#CAE4D4] text-[#15694B] flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h4 className="text-sm font-bold text-[#141926] mt-3">
                    Hiçbir çakışma veya veri tutarsızlığı bulunmadı
                  </h4>
                  <p className="text-xs text-[#5A6275] mt-1 max-w-md mx-auto">
                    Ders dağıtım matrisi, kilit kayıtları, saat dengesi ve nöbet çizelgesi resmi
                    çıktılar ve günlük kullanım için tamamen hazır durumda.
                  </p>
                </div>
              ) : (
                <div className="bg-white rounded-xl border border-[#E6E3DC] divide-y divide-[#ECE9E2]">
                  {report.issues.map((issue) => {
                    const Icon =
                      issue.severity === 'critical'
                        ? AlertCircle
                        : issue.severity === 'warning'
                          ? AlertTriangle
                          : Info;
                    const tone =
                      issue.severity === 'critical'
                        ? 'text-[#B91C1C] bg-[#FEF2F2] border-[#FECACA]'
                        : issue.severity === 'warning'
                          ? 'text-[#B45309] bg-[#FEF7EC] border-[#E7C697]'
                          : 'text-[#26356B] bg-[#EDF0FA] border-[#C7D0EE]';
                    const severityLabel =
                      issue.severity === 'critical'
                        ? 'Kritik'
                        : issue.severity === 'warning'
                          ? 'Uyarı'
                          : 'Bilgi';

                    return (
                      <div key={issue.id} className="p-4 flex items-start gap-3.5">
                        <div
                          className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${tone}`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold text-[#5A6275]">
                            <span
                              className={
                                issue.severity === 'critical'
                                  ? 'text-[#B91C1C]'
                                  : issue.severity === 'warning'
                                    ? 'text-[#B45309]'
                                    : 'text-[#26356B]'
                              }
                            >
                              {severityLabel}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{issue.affectedCount} kayıt</span>
                            {issue.autoRepairable && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#15694B]">Tek tıkla onarılabilir</span>
                              </>
                            )}
                          </div>
                          <h4 className="text-sm font-bold text-[#141926] mt-0.5">
                            {issue.title}
                          </h4>
                          <p className="text-xs text-[#4B5263] mt-1 leading-relaxed">
                            {issue.description}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <>
              {/* Storage & Manual Snapshot Bar */}
              <div className="bg-white rounded-xl border border-[#E6E3DC] p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#353C4D]">
                    <HardDrive className="w-4 h-4 text-[#26356B]" />
                    <span>Tarayıcı Yedek Kasası Kapasitesi</span>
                  </div>
                  <div className="text-xs text-[#5A6275] font-mono tabular-nums">
                    Kasa: {formatBytes(storageUsage.vaultBytes)} · Toplam: %
                    {storageUsage.usagePercent}
                  </div>
                </div>

                <div className="w-full h-2 rounded-full bg-[#EFECE6] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      storageUsage.usagePercent > 80
                        ? 'bg-[#B91C1C]'
                        : storageUsage.usagePercent > 55
                          ? 'bg-[#B45309]'
                          : 'bg-[#26356B]'
                    }`}
                    style={{ width: `${Math.max(4, storageUsage.usagePercent)}%` }}
                  />
                </div>

                <form onSubmit={handleCreateManualSnapshot} className="flex flex-col sm:flex-row gap-2 pt-1">
                  <input
                    type="text"
                    value={manualLabel}
                    onChange={(e) => setManualLabel(e.target.value)}
                    placeholder="Yedek etiketi (örn: 2. Dönem Onaylı Program)"
                    className="flex-1 min-h-[44px] sm:min-h-[38px] px-3.5 rounded-xl bg-[#F7F6F2] border border-[#D5D0C5] text-[16px] sm:text-xs text-[#141926] placeholder:text-[#717889] focus:outline-none focus:border-[#26356B] focus:bg-white"
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] sm:min-h-[38px] px-4 rounded-xl bg-[#26356B] hover:bg-[#1B2652] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    <span>Anlık Yedek Al</span>
                  </button>
                </form>
              </div>

              {/* Snapshots List */}
              {snapshots.length === 0 ? (
                <div className="bg-white rounded-xl border border-[#E6E3DC] p-8 text-center">
                  <div className="w-12 h-12 rounded-2xl bg-[#EDF0FA] border border-[#C7D0EE] text-[#26356B] flex items-center justify-center mx-auto">
                    <History className="w-6 h-6" />
                  </div>
                  <h4 className="text-sm font-bold text-[#141926] mt-3">
                    Henüz kayıtlı anlık yedek bulunmuyor
                  </h4>
                  <p className="text-xs text-[#5A6275] mt-1 max-w-md mx-auto">
                    Otomatik dağıtım, içe aktarım veya güvenli onarım öncesinde sistem otomatik
                    yedek alır; dilediğiniz zaman yukarıdan manuel kontrol noktası da
                    oluşturabilirsiniz.
                  </p>
                </div>
              ) : (
                <div className="bg-white rounded-xl border border-[#E6E3DC] divide-y divide-[#ECE9E2]">
                  {snapshots.map((snap) => {
                    const placedDiff =
                      snap.metrics.placedSlotCount - report.stats.placedSlotCount;
                    const dutyDiff =
                      snap.metrics.dutyAssignedCount - report.stats.dutyAssignedCount;
                    const isConfirming = confirmRestoreId === snap.id;

                    return (
                      <div
                        key={snap.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#5A6275] font-medium">
                            <span className="font-semibold text-[#26356B]">
                              {TRIGGER_LABELS[snap.trigger] || 'Yedek'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {formatDateTR(snap.createdAt)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {formatBytes(snap.compressedBytes)}
                            </span>
                          </div>
                          <div className="text-sm font-bold text-[#141926] mt-0.5 truncate">
                            {snap.label}
                          </div>
                          <div className="text-xs text-[#5A6275] mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono tabular-nums">
                            <span>{snap.metrics.teacherCount} öğretmen</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {snap.metrics.placedSlotCount} yerleşim
                              {placedDiff !== 0 && (
                                <span
                                  className={
                                    placedDiff > 0 ? ' text-[#15694B]' : ' text-[#B45309]'
                                  }
                                >
                                  {' '}
                                  ({placedDiff > 0 ? `+${placedDiff}` : placedDiff})
                                </span>
                              )}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {snap.metrics.dutyAssignedCount} nöbet
                              {dutyDiff !== 0 && (
                                <span
                                  className={dutyDiff > 0 ? ' text-[#15694B]' : ' text-[#B45309]'}
                                >
                                  {' '}
                                  ({dutyDiff > 0 ? `+${dutyDiff}` : dutyDiff})
                                </span>
                              )}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {isConfirming ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleRestore(snap)}
                                className="min-h-[40px] sm:min-h-[34px] px-3.5 rounded-lg bg-[#B45309] hover:bg-[#92400E] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                              >
                                Onayla ve Dön
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmRestoreId(null)}
                                className="min-h-[40px] sm:min-h-[34px] px-3 rounded-lg bg-[#F0EFEA] hover:bg-[#E6E3DC] text-[#353C4D] text-xs font-semibold cursor-pointer"
                              >
                                Vazgeç
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => setConfirmRestoreId(snap.id)}
                                className="min-h-[40px] sm:min-h-[34px] px-3.5 rounded-lg bg-[#EDF0FA] hover:bg-[#DFE4F7] border border-[#C7D0EE] text-[#1D2A59] text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Geri Yükle</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteSnapshot(snap.id)}
                                className="min-w-[40px] min-h-[40px] sm:min-w-[34px] sm:min-h-[34px] rounded-lg bg-white hover:bg-[#FEF2F2] border border-[#E6E3DC] hover:border-[#FECACA] text-[#717889] hover:text-[#B91C1C] flex items-center justify-center cursor-pointer"
                                title="Yedeği Sil"
                                aria-label="Yedeği Sil"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="bg-white border-t border-[#E6E3DC] px-4 sm:px-6 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] text-[#717889] tabular-nums">
            Son tarama: {formatDateTR(report.scannedAt)} · LZ sıkıştırmalı yerel koruma
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] sm:min-h-[34px] px-4 rounded-lg bg-[#F0EFEA] hover:bg-[#E6E3DC] text-[#141926] text-xs font-semibold cursor-pointer"
          >
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
};
