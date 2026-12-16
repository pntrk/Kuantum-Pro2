import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Cloud, 
  CloudCheck, 
  CloudUpload, 
  CloudDownload, 
  RefreshCw, 
  Smartphone, 
  Laptop, 
  AlertTriangle, 
  CheckCircle2, 
  X, 
  LogOut, 
  Clock, 
  ShieldCheck, 
  ExternalLink,
  Info,
  AlertCircle,
  Copy,
  Check
} from 'lucide-react';
import { User } from 'firebase/auth';
import { 
  signInWithGoogle, 
  signOutFromGoogle, 
  findDriveBackupFile, 
  downloadDriveBackupFile, 
  uploadDriveBackupFile, 
  DriveFileInfo,
  GoogleDriveApiError,
  getStoredAccessToken,
  clearStoredAccessToken,
  isTokenValid,
  ensureValidAccessToken
} from '../services/googleDriveService';

interface GoogleDriveSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User | null;
  accessToken: string | null;
  onAuthSuccess: (user: User, token: string) => void;
  onAuthLogout: () => void;
  getCurrentAppData: () => any;
  onApplyCloudData: (cloudData: any) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export const GoogleDriveSyncModal: React.FC<GoogleDriveSyncModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  accessToken,
  onAuthSuccess,
  onAuthLogout,
  getCurrentAppData,
  onApplyCloudData,
  showToast
}) => {
  const [loading, setLoading] = useState(false);
  const [driveFileInfo, setDriveFileInfo] = useState<DriveFileInfo | null>(null);
  const [checkingDrive, setCheckingDrive] = useState(false);
  const [driveApiError, setDriveApiError] = useState<GoogleDriveApiError | null>(null);
  const [confirmModal, setConfirmModal] = useState<{
    type: 'upload' | 'download';
    title: string;
    description: string;
  } | null>(null);

  const [authError, setAuthError] = useState<{
    code?: string;
    message: string;
    details?: string;
    domain?: string;
  } | null>(null);
  const [domainCopied, setDomainCopied] = useState(false);

  const [autoSyncEnabled, setAutoSyncEnabled] = useState<boolean>(() => {
    return localStorage.getItem('kuantum_drive_autosync') === 'true';
  });

  const [lastSyncTime, setLastSyncTime] = useState<string | null>(() => {
    return localStorage.getItem('kuantum_drive_last_sync');
  });

  // Check Drive for existing backup when opened & authenticated
  useEffect(() => {
    if (isOpen) {
      if (accessToken && isTokenValid()) {
        checkDriveStatus(accessToken);
      } else if (currentUser) {
        // Automatically check/renew token seamlessly without forcing prompts
        ensureValidAccessToken(false).then((validToken) => {
          if (validToken) {
            onAuthSuccess(currentUser, validToken);
            checkDriveStatus(validToken);
          }
        }).catch(() => {});
      }
    }
  }, [isOpen, accessToken, currentUser]);

  const checkDriveStatus = async (token: string) => {
    setCheckingDrive(true);
    setDriveApiError(null);
    try {
      const file = await findDriveBackupFile(token);
      setDriveFileInfo(file);
    } catch (err: any) {
      console.warn('Drive kontrol hatası:', err);
      setDriveApiError({
        name: err.name || 'DriveError',
        message: err.message || 'Google Drive kontrol edilemedi.',
        status: err.status,
        code: err.code,
        rawMessage: err.rawMessage,
        isApiDisabled: err.isApiDisabled,
        isScopeInsufficient: err.isScopeInsufficient,
        isTokenExpired: err.isTokenExpired,
        helpLink: err.helpLink
      });
    } finally {
      setCheckingDrive(false);
    }
  };

  const handleToggleAutoSync = (enabled: boolean) => {
    setAutoSyncEnabled(enabled);
    localStorage.setItem('kuantum_drive_autosync', enabled ? 'true' : 'false');
    showToast(
      enabled 
        ? 'Otomatik Drive senkronizasyonu aktif edildi.' 
        : 'Otomatik senkronizasyon kapatıldı.'
    );
  };

  const handleSignIn = async (forceConsent = false) => {
    setAuthError(null);
    setDriveApiError(null);
    setLoading(true);
    try {
      const result = await signInWithGoogle(forceConsent, false);
      if (!result) {
        setAuthError({
          code: 'auth/popup-closed-by-user',
          message: 'Giriş İptal Edildi',
          details: 'Google giriş penceresi işlem tamamlanmadan kapatıldı. Hazır olduğunuzda tekrar deneyebilirsiniz.',
          domain: window.location.hostname
        });
        showToast('Google giriş penceresi kapatıldı.', 'warning');
        return;
      }
      const { user, accessToken: token } = result;
      onAuthSuccess(user, token);
      showToast(`Hoş geldiniz, ${user.displayName || user.email}! Google Drive bağlandı.`);
      await checkDriveStatus(token);
    } catch (error: any) {
      const errCode = error?.code || '';
      if (errCode === 'auth/popup-closed-by-user' || errCode === 'auth/cancelled-popup-request') {
        setAuthError({
          code: errCode,
          message: 'Giriş İptal Edildi',
          details: 'Google giriş penceresi işlem tamamlanmadan kapatıldı. Hazır olduğunuzda tekrar deneyebilirsiniz.',
          domain: window.location.hostname
        });
        showToast('Google giriş penceresi kapatıldı.', 'warning');
        return;
      }

      console.warn('Google giriş uyarısı:', errCode || error?.message || error);
      let userMsg = error.message || 'Google ile giriş yapılamadı.';
      let details = '';
      const currentHost = window.location.hostname;

      if (errCode === 'auth/unauthorized-domain') {
        userMsg = 'Yetkisiz Alan Adı (Authorized Domain)';
        details = `Bu alan adı ("${currentHost}") Firebase projesinin yetkili alan adları listesinde henüz ekli değil. Google girişinin çalışması için bu adresin Firebase Konsolu'nda yetkilendirilmesi gerekir.`;
      } else if (errCode === 'auth/popup-blocked') {
        userMsg = 'Açılır Pencere Engellendi';
        details = 'Tarayıcınız Google giriş penceresini engelledi. Lütfen adres çubuğundaki kalkan veya açılır pencere simgesine tıklayarak izin verin.';
      }

      setAuthError({
        code: errCode,
        message: userMsg,
        details,
        domain: currentHost
      });
      showToast(userMsg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    setLoading(true);
    try {
      await signOutFromGoogle();
      onAuthLogout();
      setDriveFileInfo(null);
      setDriveApiError(null);
      showToast('Google oturumu kapatıldı.');
    } catch (error: any) {
      showToast('Çıkış yapılırken bir hata oluştu.', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Ensure an active token exists in memory, renewing via Firebase Auth popup when needed
  const getOrRenewToken = async (forcePrompt = false): Promise<string | null> => {
    if (!forcePrompt) {
      if (isTokenValid()) {
        const stored = accessToken || getStoredAccessToken();
        if (stored) return stored;
      }
    }
    try {
      showToast('Google Drive bağlantısı kontrol ediliyor...', 'info');
      // Pass false to avoid forcing repeated consent screens or account selection
      const result = await signInWithGoogle(false, false);
      if (!result) {
        showToast('Google giriş penceresi kapatıldı.', 'warning');
        return null;
      }
      const { user, accessToken: freshToken } = result;
      onAuthSuccess(user, freshToken);
      return freshToken;
    } catch (err: any) {
      setDriveApiError({
        name: 'AuthError',
        message: err.message || 'Google Drive erişim izni alınamadı.',
        isTokenExpired: true
      });
      showToast(err.message || 'Google oturumu doğrulanamadı.', 'warning');
      return null;
    }
  };

  // Perform Upload to Google Drive with automatic retry on token expiry
  const executeUpload = async (isRetry = false) => {
    setDriveApiError(null);
    setLoading(true);

    const token = await getOrRenewToken();
    if (!token) {
      setLoading(false);
      setConfirmModal(null);
      return;
    }

    try {
      const currentData = getCurrentAppData();
      const updatedMeta = await uploadDriveBackupFile(
        token, 
        currentData, 
        driveFileInfo?.id
      );

      setDriveFileInfo(updatedMeta);
      const nowStr = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
      setLastSyncTime(nowStr);
      localStorage.setItem('kuantum_drive_last_sync', nowStr);
      
      showToast('Program verileri ve nöbet planı Google Drive\'a başarıyla kaydedildi!');
      setConfirmModal(null);
    } catch (error: any) {
      console.error('Drive upload error:', error);

      // If token expired (401) and not already retrying, auto-renew token seamlessly and retry once
      if ((error.status === 401 || error.isTokenExpired) && !isRetry) {
        clearStoredAccessToken();
        const freshToken = await getOrRenewToken(true);
        if (freshToken) {
          try {
            const currentData = getCurrentAppData();
            const updatedMeta = await uploadDriveBackupFile(
              freshToken, 
              currentData, 
              driveFileInfo?.id
            );
            setDriveFileInfo(updatedMeta);
            const nowStr = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
            setLastSyncTime(nowStr);
            localStorage.setItem('kuantum_drive_last_sync', nowStr);
            showToast('Google Drive\'a başarıyla kaydedildi!');
            setConfirmModal(null);
            return;
          } catch (retryErr: any) {
            console.error('Retry upload error:', retryErr);
          }
        }
      }

      setDriveApiError({
        name: error.name || 'UploadError',
        message: error.message || 'Drive\'a kaydetme başarısız oldu.',
        status: error.status,
        code: error.code,
        rawMessage: error.rawMessage,
        isApiDisabled: error.isApiDisabled,
        isScopeInsufficient: error.isScopeInsufficient,
        isTokenExpired: error.isTokenExpired,
        helpLink: error.helpLink
      });
      showToast(error.message || 'Drive\'a kaydetme başarısız oldu.', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Perform Download from Google Drive with automatic retry on token expiry
  const executeDownload = async (isRetry = false) => {
    setDriveApiError(null);
    setLoading(true);

    const token = await getOrRenewToken();
    if (!token) {
      setLoading(false);
      setConfirmModal(null);
      return;
    }

    if (!driveFileInfo?.id) {
      showToast('İndirilecek bir Drive yedek dosyası bulunamadı.', 'warning');
      setLoading(false);
      setConfirmModal(null);
      return;
    }

    try {
      const cloudData = await downloadDriveBackupFile(token, driveFileInfo.id);
      onApplyCloudData(cloudData);

      const nowStr = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
      setLastSyncTime(nowStr);
      localStorage.setItem('kuantum_drive_last_sync', nowStr);

      showToast('Google Drive\'daki veriler başarıyla cihazınıza yüklendi!');
      setConfirmModal(null);
      onClose();
    } catch (error: any) {
      console.error('Drive download error:', error);

      // If token expired (401) and not already retrying, auto-renew token seamlessly and retry once
      if ((error.status === 401 || error.isTokenExpired) && !isRetry) {
        clearStoredAccessToken();
        const freshToken = await getOrRenewToken(true);
        if (freshToken) {
          try {
            const cloudData = await downloadDriveBackupFile(freshToken, driveFileInfo.id);
            onApplyCloudData(cloudData);
            const nowStr = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
            setLastSyncTime(nowStr);
            localStorage.setItem('kuantum_drive_last_sync', nowStr);
            showToast('Google Drive\'daki veriler başarıyla cihazınıza yüklendi!');
            setConfirmModal(null);
            onClose();
            return;
          } catch (retryErr: any) {
            console.error('Retry download error:', retryErr);
          }
        }
      }

      setDriveApiError({
        name: error.name || 'DownloadError',
        message: error.message || 'Drive\'dan veri çekme başarısız oldu.',
        status: error.status,
        code: error.code,
        rawMessage: error.rawMessage,
        isApiDisabled: error.isApiDisabled,
        isScopeInsufficient: error.isScopeInsufficient,
        isTokenExpired: error.isTokenExpired,
        helpLink: error.helpLink
      });
      showToast(error.message || 'Drive\'dan veri çekme başarısız oldu.', 'error');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#141926]/55 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 20 }}
        transition={{ duration: 0.18 }}
        className="bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-[#E6E3DC] w-full max-w-xl max-h-[94dvh] sm:max-h-[90dvh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="w-full flex justify-center pt-2.5 pb-1 sm:hidden shrink-0 touch-none bg-white" onClick={onClose}>
          <div className="w-10 h-1 bg-[#D5D0C5] rounded-full" />
        </div>

        {/* Modal Header */}
        <div className="bg-white text-[#141926] px-4 sm:px-5 py-3 sm:py-4 flex items-center justify-between gap-2.5 border-b border-[#E6E3DC] shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#EDF0FA] flex items-center justify-center text-[#26356B] border border-[#C7D0EE] shrink-0">
              <Cloud className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-lg font-bold text-[#141926] truncate">
                Google Drive Yedekleme
              </h3>
              <p className="text-xs text-[#717889] font-medium hidden sm:block truncate">
                Bilgisayar ve telefon arasında kesintisiz veri eşitleme
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] rounded-xl flex items-center justify-center text-[#717889] hover:text-[#141926] hover:bg-[#F0EFEA] transition-colors cursor-pointer shrink-0"
            aria-label="Kapat"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 pb-safe-lg sm:pb-6 space-y-5 flex-1 overflow-y-auto scroll-contain custom-scrollbar bg-[#F7F6F2]/40">
          
          {/* Unauthenticated State */}
          {!currentUser ? (
            <div className="space-y-4">
              <div className="bg-white border border-[#E6E3DC] rounded-2xl p-5 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-[#26356B] text-white flex items-center justify-center mx-auto">
                  <Cloud className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="font-bold text-[#141926] text-sm sm:text-base">
                    Google Hesabınızı Bağlayın
                  </h4>
                  <p className="text-xs text-[#4B5263] mt-1 max-w-md mx-auto leading-relaxed">
                    Ders programı ve nöbet listelerinizi kendi Google Drive alanınıza tek tıkla kaydedin. 
                    Telefondan açtığınızda kaldığınız yerden aynı verilerle devam edin.
                  </p>
                </div>

                {/* Official Google Sign-In Button */}
                <div className="pt-2 flex justify-center">
                  <button
                    onClick={() => handleSignIn(false)}
                    disabled={loading}
                    className="btn-tactile inline-flex items-center justify-center gap-3 px-5 py-3 rounded-xl border border-[#D5D0C5] bg-white hover:bg-[#F7F6F2] text-[#141926] font-semibold text-sm shadow-xs transition-all disabled:opacity-60 disabled:cursor-not-allowed touch-manipulation cursor-pointer"
                  >
                    <svg className="w-5 h-5" viewBox="0 0 48 48">
                      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                    </svg>
                    <span>{loading ? 'Giriş Yapılıyor...' : 'Google ile Giriş Yap'}</span>
                  </button>
                </div>

                {/* Auth Error Banner with Actionable Solution */}
                {authError && (
                  <div className="text-left bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-3.5 sm:p-4 space-y-2.5 mt-3">
                    <div className="flex items-start gap-2.5 text-rose-800">
                      <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <div className="text-xs font-bold text-rose-900">{authError.message}</div>
                        <div className="text-[11px] text-rose-700 mt-0.5 leading-relaxed">{authError.details}</div>
                      </div>
                    </div>

                    {authError.code === 'auth/unauthorized-domain' && (
                      <div className="bg-white/90 border border-rose-200 rounded-lg p-3 text-[11px] text-slate-700 space-y-2.5 mt-1">
                        <div className="font-bold text-slate-900 text-xs flex items-center justify-between">
                          <span>🛠️ Çözüm (1 Dakika):</span>
                          <span className="text-[10px] text-indigo-700 font-semibold bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-200">
                            Firebase Yetkisi Gerekli
                          </span>
                        </div>
                        
                        <p className="text-slate-600 leading-relaxed text-[11px]">
                          Google ve Firebase, güvenlik amacıyla canlıya aldığınız Vercel alan adının (<strong>{authError.domain}</strong>) sizin projenize ait olduğunu onaylamanızı ister:
                        </p>

                        <div className="space-y-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] text-slate-500 font-medium">Eklenecek Alan Adı:</span>
                            <button
                              type="button"
                              onClick={() => {
                                if (authError.domain) {
                                  navigator.clipboard.writeText(authError.domain);
                                  setDomainCopied(true);
                                  setTimeout(() => setDomainCopied(false), 2000);
                                  showToast('Alan adı kopyalandı!');
                                }
                              }}
                              className="text-[10px] font-bold text-indigo-700 hover:text-indigo-900 flex items-center gap-1 bg-white px-2 py-0.5 rounded border border-slate-200 hover:border-indigo-300 transition-colors"
                            >
                              {domainCopied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3 text-slate-500" />}
                              <span>{domainCopied ? 'Kopyalandı!' : 'Kopyala'}</span>
                            </button>
                          </div>
                          <code className="block bg-white text-indigo-800 font-mono font-bold text-xs p-1.5 rounded border border-slate-200 select-all break-all">
                            {authError.domain}
                          </code>
                        </div>

                        <ol className="list-decimal list-inside space-y-1.5 font-medium text-slate-700 pl-0.5">
                          <li>
                            <a 
                              href="https://console.firebase.google.com/project/gen-lang-client-0413349668/authentication/settings" 
                              target="_blank" 
                              rel="noreferrer" 
                              className="text-indigo-600 hover:text-indigo-800 underline font-bold inline-flex items-center gap-1"
                            >
                              Firebase Konsolu &gt; Authentication &gt; Settings
                              <ExternalLink className="w-3 h-3 inline" />
                            </a> sayfasına gidin.
                          </li>
                          <li>
                            <strong>"Authorized domains" (Yetkili alan adları)</strong> sekmesindeki <strong>"Add domain" (Alan adı ekle)</strong> butonuna basın.
                          </li>
                          <li>
                            Yukarıda kopyaladığınız adresi (<code>{authError.domain}</code>) yapıştırıp <strong>Ekle</strong> butonuna tıklayın.
                          </li>
                        </ol>

                        <p className="text-[10px] text-slate-500 italic pt-0.5">
                          Ekledikten sonra sayfayı yenileyip tekrar Google ile Giriş Yapabilirsiniz.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Feature Highlights */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                <div className="p-3.5 bg-white rounded-xl border border-[#E6E3DC] flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#EDF6F0] text-[#15694B] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <h5 className="text-xs font-bold text-[#141926]">%100 Güvenli & Size Özel</h5>
                    <p className="text-[11px] text-[#717889] mt-0.5 leading-relaxed">
                      Verileriniz yalnızca kendi Google Drive hesabınızda saklanır, üçüncü taraf sunuculara gitmez.
                    </p>
                  </div>
                </div>

                <div className="p-3.5 bg-white rounded-xl border border-[#E6E3DC] flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#EDF0FA] text-[#26356B] flex items-center justify-center shrink-0">
                    <Smartphone className="w-4 h-4" />
                  </div>
                  <div>
                    <h5 className="text-xs font-bold text-[#141926]">Telefonda Anında Erişim</h5>
                    <p className="text-[11px] text-[#717889] mt-0.5 leading-relaxed">
                      Bilgisayarda hazırlayın, telefondan anında nöbet ve ders programınızı görüntüleyin.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* Authenticated State */
            <div className="space-y-4">
              {/* User Profile Card */}
              <div className="bg-white rounded-xl border border-[#E6E3DC] p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {currentUser.photoURL ? (
                    <img 
                      src={currentUser.photoURL} 
                      alt={currentUser.displayName || ''} 
                      className="w-10 h-10 rounded-full border border-[#C7D0EE] object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-[#26356B] text-white font-bold flex items-center justify-center text-sm">
                      {currentUser.displayName?.[0] || currentUser.email?.[0] || 'U'}
                    </div>
                  )}
                  <div>
                    <div className="font-bold text-[#141926] text-sm flex items-center gap-1.5 flex-wrap">
                      <span>{currentUser.displayName || 'Google Kullanıcısı'}</span>
                      <span className="text-[#D5D0C5]">·</span>
                      <span className="text-[11px] font-semibold text-[#15694B]">
                        Bağlandı
                      </span>
                    </div>
                    <div className="text-xs text-[#717889]">{currentUser.email}</div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-auto">
                  <button
                    onClick={handleSignOut}
                    disabled={loading}
                    className="btn-tactile px-3 py-1.5 rounded-lg border border-[#E6E3DC] bg-[#F7F6F2] hover:bg-[#F0EFEA] text-[#4B5263] text-xs font-semibold flex items-center gap-1.5 transition-colors touch-manipulation cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Çıkış Yap</span>
                  </button>
                </div>
              </div>

              {/* Drive API Diagnostic Banner */}
              {driveApiError && (
                <div className="bg-amber-50/95 border-2 border-amber-300 rounded-xl p-3.5 sm:p-4 text-left space-y-3 shadow-sm animate-in fade-in">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs sm:text-sm font-black text-amber-950 flex items-center justify-between gap-2 flex-wrap">
                        <span>
                          {driveApiError.isApiDisabled 
                            ? 'Google Cloud: Drive API Etkinleştirilmesi Gerekiyor'
                            : driveApiError.isScopeInsufficient
                              ? 'Google Drive Dosya İzni Verilmedi'
                              : driveApiError.isTokenExpired
                                ? 'Drive Oturum Süresi Doldu'
                                : 'Google Drive Bağlantı Uyarısı'}
                        </span>
                        {driveApiError.status && (
                          <span className="text-[10px] font-mono font-bold bg-amber-200 text-amber-900 px-1.5 py-0.5 rounded">
                            HTTP {driveApiError.status}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] sm:text-xs text-amber-900 mt-1 leading-relaxed">
                        {driveApiError.isApiDisabled ? (
                          <>
                            Google ile giriş yaptınız ancak Google Cloud konsolunuzda (<strong>gen-lang-client-0413349668</strong>) <strong>Google Drive API</strong> henüz açık değil. Google, yedek dosyası oluşturabilmeniz için bu servisi 1 kez etkinleştirmenizi şart koşar.
                          </>
                        ) : driveApiError.isScopeInsufficient ? (
                          <>
                            Google giriş penceresinde Kuantum Pro'nun Google Drive dosyalarına erişmesine izin verilmedi. Lütfen aşağıdaki butona tıklayıp Drive izin kutucuğunu onaylayın.
                          </>
                        ) : (
                          driveApiError.message
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Actionable Resolution Steps */}
                  {driveApiError.isApiDisabled && (
                    <div className="bg-white/95 border border-amber-300 rounded-lg p-3 text-[11px] space-y-2 text-slate-800">
                      <div className="font-bold text-xs text-slate-900 flex items-center justify-between">
                        <span>🛠️ Çözüm (Tek Tıkla 30 Saniye):</span>
                        <span className="text-[10px] bg-indigo-50 text-indigo-700 font-bold px-2 py-0.5 rounded border border-indigo-200">
                          Google Cloud Console
                        </span>
                      </div>
                      <ol className="list-decimal list-inside space-y-1.5 text-slate-700 font-medium">
                        <li>
                          Aşağıdaki <strong>"Google Drive API'yi Etkinleştir"</strong> butonuna tıklayarak doğrudan ayar sayfasını açın:
                        </li>
                        <li>
                          Sayfadaki mavi <strong>"ETKİNLEŞTİR" (ENABLE)</strong> butonuna basın.
                        </li>
                        <li>
                          Bu ekrana geri dönüp <strong>"Drive'a Şimdi Kaydet"</strong> butonuna tıklayarak yedeklemenizi tamamlayın!
                        </li>
                      </ol>
                      <div className="pt-1.5 flex items-center gap-2 flex-wrap">
                        <a
                          href={driveApiError.helpLink || "https://console.cloud.google.com/apis/library/drive.googleapis.com?project=gen-lang-client-0413349668"}
                          target="_blank"
                          rel="noreferrer"
                          className="btn-tactile inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#26356B] hover:bg-[#1B2652] text-white rounded-lg text-xs font-semibold transition-colors"
                        >
                          <span>Google Drive API'yi Etkinleştir</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => accessToken && checkDriveStatus(accessToken)}
                          disabled={checkingDrive}
                          className="inline-flex items-center gap-1 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition-colors"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${checkingDrive ? 'animate-spin' : ''}`} />
                          <span>Tekrar Kontrol Et</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {driveApiError.isScopeInsufficient && (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => handleSignIn(true)}
                        disabled={loading}
                        className="btn-tactile inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#26356B] hover:bg-[#1B2652] text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>İzinleri Yeniden İste &amp; Giriş Yap</span>
                      </button>
                    </div>
                  )}

                  {driveApiError.isTokenExpired && (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={async () => {
                          const renewed = await getOrRenewToken(true);
                          if (renewed) {
                            checkDriveStatus(renewed);
                          }
                        }}
                        disabled={loading}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold shadow-xs transition-colors"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Oturumu Yenile</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Drive File Status */}
              <div className="bg-white rounded-xl border border-[#E6E3DC] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CloudCheck className="w-4 h-4 text-[#15694B]" />
                    <span className="text-xs font-bold text-[#141926] uppercase tracking-wide">
                      Drive Bulut Durumu
                    </span>
                  </div>
                  <button
                    onClick={() => accessToken && checkDriveStatus(accessToken)}
                    disabled={checkingDrive}
                    className="text-xs text-[#26356B] hover:text-[#1B2652] font-semibold flex items-center gap-1 cursor-pointer"
                    title="Yenile"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${checkingDrive ? 'animate-spin' : ''}`} />
                    <span>Kontrol Et</span>
                  </button>
                </div>

                {driveFileInfo ? (
                  <div className="bg-[#EDF6F0] border border-[#CFE7D8] rounded-xl p-3 text-xs text-[#15694B] space-y-1">
                    <div className="font-semibold flex items-center justify-between gap-2">
                      <span className="truncate">{driveFileInfo.name}</span>
                      <span className="text-[11px] font-mono shrink-0">Hazır</span>
                    </div>
                    <div className="text-[11px] text-[#15694B]/90 flex items-center gap-1.5 tabular-nums">
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Son Kayıt:{' '}
                        {new Date(driveFileInfo.modifiedTime).toLocaleString('tr-TR', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="bg-[#FEF7EC] border border-[#F5DEC0] rounded-xl p-3 text-xs text-[#92400E]">
                    Google Drive hesabınızda henüz kayıtlı bir Kuantum Pro yedeği bulunamadı. 
                    Aşağıdaki <strong>"Drive'a Şimdi Kaydet"</strong> butonuna basarak ilk yedeğinizi oluşturabilirsiniz.
                  </div>
                )}

                {lastSyncTime && (
                  <div className="text-[11px] text-[#717889] flex items-center justify-between px-1 tabular-nums">
                    <span>Bu cihazda son işlem saati</span>
                    <span className="font-semibold text-[#141926]">{lastSyncTime}</span>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {/* Save to Drive */}
                <button
                  onClick={() => {
                    const currentData = getCurrentAppData();
                    const hasTeachers = Array.isArray(currentData?.teachers) && currentData.teachers.length > 0;
                    const hasSchedules = currentData?.schedules && Object.keys(currentData.schedules).length > 0;
                    const hasUnplaced = Array.isArray(currentData?.unplacedCourses) && currentData.unplacedCourses.length > 0;
                    const isEmpty = !hasTeachers && !hasSchedules && !hasUnplaced;

                    setConfirmModal({
                      type: 'upload',
                      title: "Google Drive'a Kaydet",
                      description: isEmpty
                        ? "DİKKAT: Mevcut çalışma alanınızda henüz ders veya öğretmen verisi bulunmuyor. Boş bir çalışma alanını Google Drive'a kaydetmek istediğinizden emin misiniz?"
                        : driveFileInfo
                          ? "Google Drive'daki mevcut yedek dosyasının üzerine güncel program ve nöbet verileriniz yazılacaktır. Devam etmek istiyor musunuz?"
                          : "Mevcut ders ve nöbet verileriniz Google Drive hesabınıza yeni bir dosya olarak kaydedilecektir."
                    });
                  }}
                  disabled={loading}
                  className="btn-tactile px-4 py-3 rounded-xl bg-[#26356B] hover:bg-[#1B2652] text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 touch-manipulation cursor-pointer"
                >
                  <CloudUpload className="w-4 h-4 shrink-0" />
                  <span>Drive'a Şimdi Kaydet</span>
                </button>

                {/* Load from Drive */}
                <button
                  onClick={() => {
                    if (!driveFileInfo) {
                      showToast("Google Drive'da yüklenecek bir dosya bulunmuyor.", 'warning');
                      return;
                    }
                    setConfirmModal({
                      type: 'download',
                      title: "Google Drive'dan Yükle",
                      description: "DİKKAT: Google Drive'daki en son veriler indirilecek ve bu cihazdaki mevcut çalışma alanınızın üzerine yazılacaktır. Devam etmek istiyor musunuz?"
                    });
                  }}
                  disabled={loading || !driveFileInfo}
                  className="btn-tactile px-4 py-3 rounded-xl bg-[#15694B] hover:bg-[#10533B] text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 touch-manipulation cursor-pointer"
                >
                  <CloudDownload className="w-4 h-4 shrink-0" />
                  <span>Drive'dan Şimdi Yükle</span>
                </button>
              </div>

              {/* Auto Sync Switch */}
              <div className="p-3.5 bg-white rounded-xl border border-[#E6E3DC] flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-[#141926]">
                    Otomatik Senkronizasyon
                  </div>
                  <div className="text-[11px] text-[#717889]">
                    Değişiklik yapıldığında arka planda Drive'a otomatik yedekler
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={autoSyncEnabled}
                    onChange={(e) => handleToggleAutoSync(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-[#D5D0C5] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-[#E6E3DC] after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#26356B]"></div>
                </label>
              </div>

              {/* Multi-Device Instructions Guide */}
              <div className="p-3.5 bg-[#EDF0FA]/60 border border-[#C7D0EE] rounded-xl text-xs space-y-2 text-[#141926]">
                <div className="font-bold flex items-center gap-2 text-[#26356B]">
                  <Laptop className="w-4 h-4" />
                  <span>+</span>
                  <Smartphone className="w-4 h-4" />
                  <span>Telefon ve Bilgisayarı Nasıl Eşitlersiniz?</span>
                </div>
                <ol className="list-decimal list-inside space-y-1 text-[11px] text-[#4B5263] leading-relaxed">
                  <li>
                    <strong className="text-[#141926]">Bilgisayarda:</strong> Programı hazırladıktan sonra <em>"Drive'a Şimdi Kaydet"</em> butonuna basın.
                  </li>
                  <li>
                    <strong className="text-[#141926]">Telefonda:</strong> Web bağlantınızı açıp aynı Google hesabınızla giriş yapın.
                  </li>
                  <li>
                    <strong className="text-[#141926]">Telefonda:</strong> <em>"Drive'dan Şimdi Yükle"</em> butonuna basarak tüm verileri saniyeler içinde aktarın.
                  </li>
                </ol>
              </div>

            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="bg-white px-4 py-3 border-t border-[#E6E3DC] flex items-center justify-between text-xs text-[#717889]">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#15694B]" />
            <span>Google Drive API v3</span>
          </span>
          <button
            onClick={onClose}
            className="btn-tactile px-4 py-2 rounded-lg bg-[#F0EFEA] hover:bg-[#E6E3DC] font-semibold text-[#141926] transition-colors cursor-pointer"
          >
            Kapat
          </button>
        </div>

        {/* Mandatory User Confirmation Dialog for Destructive / Mutating Actions */}
        <AnimatePresence>
          {confirmModal && (
            <div
              className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#141926]/60 backdrop-blur-xs"
              onClick={() => !loading && setConfirmModal(null)}
            >
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 18 }}
                className="bg-white rounded-t-3xl sm:rounded-2xl p-5 pb-safe-lg sm:pb-5 max-w-sm w-full shadow-2xl border border-[#E6E3DC] space-y-4"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="w-full flex justify-center sm:hidden -mt-2 mb-1">
                  <div className="w-10 h-1 bg-[#D5D0C5] rounded-full" />
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#FEF7EC] border border-[#F5DEC0] flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-5 h-5 text-[#B45309]" />
                  </div>
                  <div>
                    <h4 className="font-bold text-[#141926] text-sm">
                      {confirmModal.title}
                    </h4>
                    <span className="text-[11px] text-[#717889]">Onay Gerekiyor</span>
                  </div>
                </div>

                <p className="text-xs text-[#4B5263] leading-relaxed">
                  {confirmModal.description}
                </p>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E6E3DC]">
                  <button
                    type="button"
                    onClick={() => setConfirmModal(null)}
                    disabled={loading}
                    className="min-h-[44px] sm:min-h-[38px] px-4 py-2 rounded-xl text-xs font-semibold text-[#4B5263] bg-white border border-[#E6E3DC] hover:bg-[#F0EFEA] transition-colors cursor-pointer"
                  >
                    Vazgeç
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (confirmModal.type === 'upload') {
                        executeUpload();
                      } else {
                        executeDownload();
                      }
                    }}
                    disabled={loading}
                    className={`btn-tactile min-h-[44px] sm:min-h-[38px] flex-1 sm:flex-initial justify-center px-4 py-2 rounded-xl text-xs font-semibold text-white transition-colors flex items-center gap-1.5 cursor-pointer ${
                      confirmModal.type === 'download' 
                        ? 'bg-[#15694B] hover:bg-[#10533B]' 
                        : 'bg-[#26356B] hover:bg-[#1B2652]'
                    }`}
                  >
                    {loading && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                    <span>{confirmModal.type === 'download' ? 'İndir ve Uygula' : 'Drive\'a Yaz'}</span>
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

      </motion.div>
    </div>
  );
};
