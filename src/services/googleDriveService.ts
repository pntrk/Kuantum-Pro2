import { initializeApp, getApps } from 'firebase/app';
import { 
  getAuth, 
  signInWithPopup, 
  GoogleAuthProvider, 
  onAuthStateChanged, 
  User, 
  signOut as fbSignOut,
  setPersistence,
  browserLocalPersistence
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

// Initialize Firebase App lazily and safely
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
const auth = getAuth(app);

// Enforce browser-local persistence so user session survives tab closing and reloads
setPersistence(auth, browserLocalPersistence).catch((err) => {
  console.warn('Firebase persistence warning:', err);
});

// In-memory caching for OAuth access token
let cachedAccessToken: string | null = null;
let isSigningIn = false;
let activeSignInPromise: Promise<{ user: User; accessToken: string } | null> | null = null;

export const isPopupCancelledError = (error: any): boolean => {
  const code = error?.code || '';
  return (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request'
  );
};

const TOKEN_STORAGE_KEY = 'kuantum_google_drive_token';
const TOKEN_EXPIRY_KEY = 'kuantum_google_drive_token_expiry';
const USER_EMAIL_KEY = 'kuantum_google_drive_user_email';
const USER_CACHE_KEY = 'kuantum_google_drive_user_cache';

type AuthListener = (user: User | null, token: string | null) => void;
const listeners = new Set<AuthListener>();

export const notifyAuthListeners = (user: User | null, token: string | null) => {
  listeners.forEach(fn => {
    try {
      fn(user, token);
    } catch (e) {
      console.warn('Auth listener execution error:', e);
    }
  });
};

export interface DriveFileInfo {
  id: string;
  name: string;
  modifiedTime: string;
  size?: string;
}

export interface GoogleDriveApiError extends Error {
  status?: number;
  code?: string | number;
  rawMessage?: string;
  isApiDisabled?: boolean;
  isScopeInsufficient?: boolean;
  isTokenExpired?: boolean;
  helpLink?: string;
}

// In-memory expiry timestamp for the cached OAuth access token (never persisted to localStorage)
let cachedTokenExpiry = 0;

/**
 * Check if the in-memory access token is still valid (not expired)
 */
export const isTokenValid = (): boolean => {
  if (!cachedAccessToken) return false;
  if (!cachedTokenExpiry) return true;
  // Consider token valid if at least 90 seconds remain before expiration
  return Date.now() < (cachedTokenExpiry - 90 * 1000);
};

/**
 * Retrieve cached token from memory (verifying expiration when requested)
 */
export const getStoredAccessToken = (onlyIfValid = false): string | null => {
  if (onlyIfValid && !isTokenValid()) return null;
  return cachedAccessToken;
};

/**
 * Retrieve cached user profile from localStorage if available
 */
export const getCachedDriveUser = (): User | null => {
  try {
    const raw = localStorage.getItem(USER_CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
};

/**
 * Cache access token strictly in memory and purge any legacy localStorage token entries
 */
export const saveAccessToken = (token: string, expiresInSeconds: number = 3600) => {
  cachedAccessToken = token;
  cachedTokenExpiry = Date.now() + Math.max(300, expiresInSeconds) * 1000;
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(TOKEN_EXPIRY_KEY);
  } catch {
    // ignore
  }
};

/**
 * Clear cached access token
 */
export const clearStoredAccessToken = () => {
  cachedAccessToken = null;
  cachedTokenExpiry = 0;
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(TOKEN_EXPIRY_KEY);
  } catch {
    // ignore
  }
};

// Auto-refresh timer reference (kept for clean teardown)
let refreshTimer: any = null;

export const scheduleTokenRefresh = (_expiresInSeconds: number = 3600) => {
  if (refreshTimer) clearTimeout(refreshTimer);
};

/**
 * Deprecated GIS token client initializer kept as a safe no-op.
 * Direct GIS initTokenClient fails with 400 origin_mismatch on dynamic preview origins;
 * all Google Drive authentication is routed through Firebase Auth (signInWithPopup).
 */
export const initGisTokenClient = () => null;

/**
 * Safe compatibility wrapper kept for callers; returns current valid in-memory token if any,
 * without invoking GIS initTokenClient (which causes origin_mismatch).
 */
export const refreshAccessTokenSilently = async (): Promise<string | null> => {
  return isTokenValid() ? cachedAccessToken : null;
};

/**
 * Ensure a valid access token exists.
 * IMPORTANT: When allowInteractive is false (startup, background sync, focus),
 * this NEVER opens any popup window—it strictly checks the in-memory token validity.
 */
export const ensureValidAccessToken = async (allowInteractive = false): Promise<string | null> => {
  // 1. If currently cached token is still valid, return it immediately without any popup
  if (isTokenValid() && cachedAccessToken) {
    return cachedAccessToken;
  }

  // Token is missing or expired — clear stale token
  clearStoredAccessToken();

  // 2. If non-interactive (startup / background), NEVER open a popup
  if (!allowInteractive) {
    const activeUser = auth.currentUser || getCachedDriveUser();
    notifyAuthListeners(activeUser, null);
    return null;
  }

  // 3. Interactive renewal via Firebase Auth signInWithPopup (uses authorized Firebase authDomain)
  try {
    const result = await signInWithGoogle(false, false);
    return result?.accessToken ?? null;
  } catch (e) {
    console.warn('Etkileşimli token yenileme uyarısı:', e);
  }

  return null;
};

/**
 * Parse Google Drive API error responses with actionable guidance
 */
export const parseGoogleDriveError = async (res: Response): Promise<GoogleDriveApiError> => {
  let errData: any = null;
  try {
    errData = await res.json();
  } catch (e) {
    // response was not JSON
  }

  const status = res.status;
  const rawMessage = errData?.error?.message || errData?.message || `HTTP ${status}`;
  const rawReason = errData?.error?.errors?.[0]?.reason || errData?.error?.status || '';

  // 1. Check if Google Drive API is disabled in the Google Cloud project
  const isApiDisabled = 
    rawReason === 'accessNotConfigured' || 
    rawReason === 'SERVICE_DISABLED' ||
    rawMessage.toLowerCase().includes('has not been used in project') ||
    rawMessage.toLowerCase().includes('disabled');

  // 2. Token expired or invalid
  const isTokenExpired = 
    status === 401 || 
    rawReason === 'authError' || 
    rawMessage.toLowerCase().includes('invalid credentials');

  // 3. Insufficient scope / permission denied
  const isScopeInsufficient = 
    status === 403 && 
    (rawReason === 'insufficientPermissions' || 
     rawMessage.toLowerCase().includes('insufficient') || 
     rawMessage.toLowerCase().includes('not granted'));

  let userFriendlyMessage = rawMessage;
  let helpLink: string | undefined = undefined;

  if (isApiDisabled) {
    userFriendlyMessage = 'Google Drive API projenizde henüz etkinleştirilmemiş.';
    helpLink = `https://console.cloud.google.com/apis/library/drive.googleapis.com?project=${firebaseConfig.projectId || 'gen-lang-client-0413349668'}`;
  } else if (isTokenExpired) {
    userFriendlyMessage = 'Google Drive oturum anahtarının süresi doldu.';
  } else if (isScopeInsufficient) {
    userFriendlyMessage = 'Google Drive dosya erişim izni verilmedi. Giriş yaparken izin penceresindeki kutucuğu onaylayın.';
  }

  const err: GoogleDriveApiError = new Error(userFriendlyMessage);
  err.status = status;
  err.code = rawReason || status;
  err.rawMessage = rawMessage;
  err.isApiDisabled = isApiDisabled;
  err.isScopeInsufficient = isScopeInsufficient;
  err.isTokenExpired = isTokenExpired;
  err.helpLink = helpLink;
  return err;
};

/**
 * Initialize auth state listener completely silently without opening any popups.
 */
export const initDriveAuth = (
  onAuthChange: (user: User | null, token: string | null) => void
) => {
  listeners.add(onAuthChange);

  const unsubscribe = onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (user.email) {
        try {
          localStorage.setItem(USER_EMAIL_KEY, user.email);
          localStorage.setItem(USER_CACHE_KEY, JSON.stringify({
            displayName: user.displayName,
            email: user.email,
            photoURL: user.photoURL,
            uid: user.uid
          }));
        } catch {}
      }

      const validToken = isTokenValid() ? getStoredAccessToken() : null;
      if (!validToken) {
        clearStoredAccessToken();
      }

      onAuthChange(user, validToken);
    } else {
      const cachedUser = getCachedDriveUser();
      const validToken = isTokenValid() ? getStoredAccessToken() : null;
      if (!validToken) {
        clearStoredAccessToken();
      }
      if (cachedUser) {
        onAuthChange(cachedUser, validToken);
      } else {
        onAuthChange(null, null);
      }
    }
  });

  return () => {
    listeners.delete(onAuthChange);
    unsubscribe();
  };
};

/**
 * Sign in with Google Popup.
 * IMPORTANT: By default, does NOT force account selection if already signed in,
 * and sets login_hint to prevent repeated "select account" prompts.
 */
export const signInWithGoogle = async (
  forceConsent = false,
  forceSelectAccount = false
): Promise<{ user: User; accessToken: string } | null> => {
  if (activeSignInPromise) {
    return activeSignInPromise;
  }

  const runSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
    try {
      isSigningIn = true;
      const email = auth.currentUser?.email || localStorage.getItem(USER_EMAIL_KEY);

      const authProvider = new GoogleAuthProvider();
      authProvider.addScope('https://www.googleapis.com/auth/drive.file');

      const customParams: Record<string, string> = {};

      if (forceConsent) {
        customParams.prompt = 'consent';
        customParams.access_type = 'offline';
      } else if (forceSelectAccount) {
        customParams.prompt = 'select_account';
      } else {
        // Seamless re-authentication without annoying account chooser
        if (email) {
          customParams.login_hint = email;
        }
      }

      if (Object.keys(customParams).length > 0) {
        authProvider.setCustomParameters(customParams);
      }

      const result = await signInWithPopup(auth, authProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      
      if (!credential?.accessToken) {
        throw new Error('Google Drive erişim belirteci alınamadı. Lütfen açılır penceredeki izinleri onaylayın.');
      }

      if (result.user.email) {
        try {
          localStorage.setItem(USER_EMAIL_KEY, result.user.email);
          localStorage.setItem(USER_CACHE_KEY, JSON.stringify({
            displayName: result.user.displayName,
            email: result.user.email,
            photoURL: result.user.photoURL,
            uid: result.user.uid
          }));
        } catch {}
      }

      saveAccessToken(credential.accessToken);
      notifyAuthListeners(result.user, credential.accessToken);

      return { user: result.user, accessToken: credential.accessToken };
    } catch (error: any) {
      if (isPopupCancelledError(error)) {
        // User closed or cancelled the sign-in popup — treat gracefully without logging an app error
        return null;
      }
      console.warn('Google Sign In uyarısı:', error?.code || error?.message || error);
      throw error;
    } finally {
      isSigningIn = false;
      activeSignInPromise = null;
    }
  };

  activeSignInPromise = runSignIn();
  return activeSignInPromise;
};

/**
 * Sign out and clear cached token and persistent cache
 */
export const signOutFromGoogle = async (): Promise<void> => {
  try {
    if (refreshTimer) clearTimeout(refreshTimer);
    await fbSignOut(auth);
    clearStoredAccessToken();
    try {
      localStorage.removeItem(USER_EMAIL_KEY);
      localStorage.removeItem(USER_CACHE_KEY);
    } catch {}
    notifyAuthListeners(null, null);
  } catch (error) {
    console.error('Google Sign Out Hatası:', error);
    throw error;
  }
};

/**
 * Get currently cached access token
 */
export const getDriveAccessToken = (): string | null => {
  return getStoredAccessToken();
};

/**
 * Wrapper for Google Drive API requests that automatically handles 401 token expiry
 * by seamlessly refreshing the token and retrying the request.
 */
const fetchWithRetry = async (
  url: string,
  options: RequestInit,
  token: string
): Promise<Response> => {
  let activeToken = token;
  let res = await fetch(url, {
    ...options,
    headers: {
      ...options.headers,
      Authorization: `Bearer ${activeToken}`
    }
  });

  if (res.status === 401) {
    console.warn('Google Drive 401 aldı, otomatik arka plan yenilemesi deneniyor...');
    const freshToken = await ensureValidAccessToken(false);
    if (freshToken && freshToken !== activeToken) {
      activeToken = freshToken;
      res = await fetch(url, {
        ...options,
        headers: {
          ...options.headers,
          Authorization: `Bearer ${activeToken}`
        }
      });
    }
  }

  return res;
};

/**
 * Search for existing backup file in Google Drive (with auto-retry on 401)
 */
export const findDriveBackupFile = async (token: string): Promise<DriveFileInfo | null> => {
  try {
    const q = encodeURIComponent("name = 'kuantum_pro_program.json' and trashed = false");
    const res = await fetchWithRetry(
      `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime,size)&spaces=drive`,
      {
        cache: 'no-store'
      },
      token
    );

    if (!res.ok) {
      throw await parseGoogleDriveError(res);
    }

    const data = await res.json();
    if (data.files && data.files.length > 0) {
      return data.files[0] as DriveFileInfo;
    }
    return null;
  } catch (error) {
    console.error('findDriveBackupFile hatası:', error);
    throw error;
  }
};

/**
 * Download and parse backup JSON file from Google Drive (with auto-retry on 401)
 */
export const downloadDriveBackupFile = async (token: string, fileId: string): Promise<any> => {
  try {
    const res = await fetchWithRetry(
      `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media&t=${Date.now()}`,
      {
        cache: 'no-store'
      },
      token
    );

    if (!res.ok) {
      throw await parseGoogleDriveError(res);
    }

    const text = await res.text();
    if (!text || text.trim() === '') {
      throw new Error('Google Drive üzerindeki yedek dosyası boş (0 bayt).');
    }

    try {
      const parsed = JSON.parse(text);
      if (typeof parsed === 'string') {
        try {
          return JSON.parse(parsed);
        } catch {
          return parsed;
        }
      }
      return parsed;
    } catch (parseError) {
      console.error('Drive JSON parse error:', parseError);
      throw new Error('Google Drive üzerindeki yedek dosyası geçerli bir JSON verisi içermiyor.');
    }
  } catch (error) {
    console.error('downloadDriveBackupFile hatası:', error);
    throw error;
  }
};

/**
 * Upload or update backup file in Google Drive (with auto-retry on 401)
 */
export const uploadDriveBackupFile = async (
  token: string, 
  data: any, 
  existingFileId?: string | null
): Promise<DriveFileInfo> => {
  try {
    const payload = JSON.stringify(data, null, 2);
    const metadata = {
      name: 'kuantum_pro_program.json',
      mimeType: 'application/json',
      description: 'Kuantum Pro2 Ders Dağıtım ve Nöbet Programı Otomatik Yedek Dosyası'
    };

    const boundary = '-------314159265358979323846';
    const delimiter = "\r\n--" + boundary + "\r\n";
    const close_delim = "\r\n--" + boundary + "--";

    const multipartRequestBody =
      delimiter +
      'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
      JSON.stringify(metadata) +
      delimiter +
      'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
      payload +
      close_delim;

    let requestUrl = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart';
    let requestMethod = 'POST';

    if (existingFileId) {
      // Check if file exists first
      try {
        const checkRes = await fetchWithRetry(
          `https://www.googleapis.com/drive/v3/files/${existingFileId}?fields=id`,
          {},
          token
        );
        if (checkRes.ok) {
          requestUrl = `https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=multipart`;
          requestMethod = 'PATCH';
        }
      } catch (e) {
        // ignore check error, defaults to POST
      }
    }

    const res = await fetchWithRetry(
      requestUrl,
      {
        method: requestMethod,
        headers: {
          'Content-Type': `multipart/related; boundary=${boundary}`
        },
        body: multipartRequestBody
      },
      token
    );

    if (!res.ok) {
      throw await parseGoogleDriveError(res);
    }

    const responseData = await res.json();

    return {
      id: responseData.id || existingFileId,
      name: responseData.name || 'kuantum_pro_program.json',
      modifiedTime: new Date().toISOString()
    };
  } catch (error) {
    console.error('uploadDriveBackupFile hatası:', error);
    throw error;
  }
};
