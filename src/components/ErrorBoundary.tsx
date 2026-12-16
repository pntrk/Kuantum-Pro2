import React from 'react';
import { AlertTriangle, ChevronDown, ChevronUp, Download, History, RefreshCw } from 'lucide-react';
import {
  downloadEmergencyRecoveryBackup,
  listSnapshots,
  restoreLatestHealthySnapshotToStorage,
} from '../services/snapshotVaultService';
import { getActiveSchoolId } from '../services/tenantService';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: string;
  showDetails: boolean;
  recoveryMessage: string | null;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState;
  declare props: Readonly<ErrorBoundaryProps>;
  declare setState: (
    updater: Partial<ErrorBoundaryState> | ((prev: ErrorBoundaryState) => Partial<ErrorBoundaryState>)
  ) => void;

  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: '',
      showDetails: false,
      recoveryMessage: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Uygulama hata sınırı tarafından yakalandı:', error, info.componentStack);
    this.setState({
      errorInfo: info.componentStack || '',
    });
  }

  handleDownloadEmergencyBackup = () => {
    const ok = downloadEmergencyRecoveryBackup();
    this.setState({
      recoveryMessage: ok
        ? 'Acil durum yedek dosyası (.json) cihazınıza indirildi.'
        : 'Yedek oluşturulurken tarayıcı depolamasına ulaşılamadı.',
    });
  };

  handleRestoreLastSnapshot = () => {
    const result = restoreLatestHealthySnapshotToStorage();
    if (result.restored) {
      this.setState({
        recoveryMessage: `"${result.label}" yedeği geri yüklendi. Uygulama yeniden başlatılıyor...`,
      });
      setTimeout(() => {
        window.location.reload();
      }, 600);
    } else {
      this.setState({
        recoveryMessage: 'Geri yüklenecek kayıtlı anlık yedek bulunamadı.',
      });
    }
  };

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    let snapshotCount = 0;
    try {
      snapshotCount = listSnapshots(getActiveSchoolId()).length;
    } catch {
      snapshotCount = 0;
    }

    return (
      <div className="min-h-[100dvh] w-full bg-[#F7F6F2] text-[#141926] flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-xl bg-white border border-[#E6E3DC] rounded-2xl shadow-sm p-6 sm:p-8">
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[#717889]">
                Kuantum Pro · Kurtarma Modu
              </div>
              <h1 className="text-lg sm:text-xl font-bold text-[#141926] mt-1 leading-snug">
                Beklenmedik bir ekran hatası oluştu
              </h1>
              <p className="text-sm text-[#4B5263] mt-2 leading-relaxed">
                Verileriniz tarayıcı belleğinde korunuyor. Çalışmanıza devam etmek için
                uygulamayı yeniden başlatabilir, acil JSON yedeği indirebilir veya son sağlıklı
                anlık yedeğe tek tıkla dönebilirsiniz.
              </p>
            </div>
          </div>

          {this.state.recoveryMessage && (
            <div className="mt-4 px-3.5 py-2.5 rounded-xl bg-[#EDF6F0] border border-[#CAE4D4] text-[#14432E] text-xs font-semibold">
              {this.state.recoveryMessage}
            </div>
          )}

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={this.handleReload}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#26356B] hover:bg-[#1B2652] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4 shrink-0" />
              <span>Uygulamayı Yeniden Başlat</span>
            </button>

            <button
              type="button"
              onClick={this.handleDownloadEmergencyBackup}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white hover:bg-[#F7F6F2] border border-[#D5D0C5] text-[#141926] text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#26356B] shrink-0" />
              <span>Acil Yedek İndir (.json)</span>
            </button>

            {snapshotCount > 0 && (
              <button
                type="button"
                onClick={this.handleRestoreLastSnapshot}
                className="sm:col-span-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#FEF7EC] hover:bg-[#FDEFD9] border border-[#E7C697] text-[#78350F] text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <History className="w-4 h-4 text-[#B45309] shrink-0" />
                <span>Son Sağlıklı Yedeğe Dön ({snapshotCount} kayıt mevcut)</span>
              </button>
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-[#ECE9E2]">
            <button
              type="button"
              onClick={() => this.setState((prev) => ({ showDetails: !prev.showDetails }))}
              className="text-xs font-medium text-[#5A6275] hover:text-[#141926] flex items-center gap-1.5 cursor-pointer"
            >
              {this.state.showDetails ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
              <span>Teknik Hata Ayrıntısını {this.state.showDetails ? 'Gizle' : 'Göster'}</span>
            </button>

            {this.state.showDetails && (
              <pre className="mt-3 p-3 rounded-xl bg-[#F7F6F2] border border-[#E6E3DC] text-[11px] font-mono text-[#353C4D] overflow-x-auto max-h-48 whitespace-pre-wrap break-words">
                {this.state.error?.message || 'Bilinmeyen hata'}
                {this.state.errorInfo ? `\n${this.state.errorInfo.trim()}` : ''}
              </pre>
            )}
          </div>
        </div>
      </div>
    );
  }
}
