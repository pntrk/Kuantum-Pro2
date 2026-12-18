import { useEffect, useState, useCallback } from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';

export type MatrixDensity = 'compact' | 'standard' | 'comfortable';
export type MatrixFontSize = 'sm' | 'md' | 'lg';
export type SubjectColorPreset = 'pastel' | 'corporate' | 'contrast' | 'monochrome';

export interface MatrixDisplayPrefs {
  density: MatrixDensity;
  fontSize: MatrixFontSize;
  showRoom: boolean;
  showShortNames: boolean;
  showBellTimes: boolean;
  colorPreset: SubjectColorPreset;
  customSubjectColors: Record<string, number>;
}

export type PrintThemePreset = 'corporate' | 'bw' | 'colorful' | 'minimal';

export interface PrintStudioPrefs {
  theme: PrintThemePreset;
  fontScale: 'sm' | 'md' | 'lg';
  cellPadding: 'tight' | 'normal' | 'spacious';
  zebraStriping: boolean;
  showBellTimes: boolean;
  showRoom: boolean;
  showLogo: boolean;
  logoPosition: 'left' | 'center' | 'right';
  customSubtitle: string;
  approvalNote: string;
  leftSignerTitle: string;
  leftSignerName: string;
  rightSignerTitle: string;
  rightSignerName: string;
}

export interface AppPreferencesState {
  themeMode: ThemeMode;
  matrix: MatrixDisplayPrefs;
  printStudio: PrintStudioPrefs;
}

const STORAGE_KEY = 'kuantum_app_preferences_v1';
const THEME_STORAGE_KEY = 'kuantum_theme_mode_v1';
const CHANGE_EVENT = 'kuantum-app-prefs-updated';

export const DEFAULT_MATRIX_PREFS: MatrixDisplayPrefs = {
  density: 'standard',
  fontSize: 'md',
  showRoom: true,
  showShortNames: false,
  showBellTimes: true,
  colorPreset: 'pastel',
  customSubjectColors: {},
};

export const DEFAULT_PRINT_STUDIO_PREFS: PrintStudioPrefs = {
  theme: 'corporate',
  fontScale: 'md',
  cellPadding: 'normal',
  zebraStriping: true,
  showBellTimes: true,
  showRoom: true,
  showLogo: true,
  logoPosition: 'left',
  customSubtitle: '',
  approvalNote: 'Uygundur.',
  leftSignerTitle: 'Müdür Yardımcısı',
  leftSignerName: '',
  rightSignerTitle: 'Okul Müdürü',
  rightSignerName: '',
};

export const DEFAULT_APP_PREFERENCES: AppPreferencesState = {
  themeMode: 'light',
  matrix: DEFAULT_MATRIX_PREFS,
  printStudio: DEFAULT_PRINT_STUDIO_PREFS,
};

export function readStoredPreferences(): AppPreferencesState {
  if (typeof localStorage === 'undefined') return DEFAULT_APP_PREFERENCES;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const themeRaw = localStorage.getItem(THEME_STORAGE_KEY) as ThemeMode | null;
    if (!raw) {
      return {
        ...DEFAULT_APP_PREFERENCES,
        themeMode: themeRaw && ['light', 'dark', 'system'].includes(themeRaw) ? themeRaw : 'light',
      };
    }
    const parsed = JSON.parse(raw) as Partial<AppPreferencesState>;
    return {
      themeMode:
        parsed.themeMode && ['light', 'dark', 'system'].includes(parsed.themeMode)
          ? parsed.themeMode
          : themeRaw && ['light', 'dark', 'system'].includes(themeRaw)
            ? themeRaw
            : 'light',
      matrix: {
        ...DEFAULT_MATRIX_PREFS,
        ...(parsed.matrix || {}),
        customSubjectColors: {
          ...(parsed.matrix?.customSubjectColors || {}),
        },
      },
      printStudio: {
        ...DEFAULT_PRINT_STUDIO_PREFS,
        ...(parsed.printStudio || {}),
      },
    };
  } catch {
    return DEFAULT_APP_PREFERENCES;
  }
}

export function applyThemeModeToDom(mode: ThemeMode): boolean {
  if (typeof document === 'undefined') return false;
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = mode === 'dark' || (mode === 'system' && prefersDark);
  document.documentElement.classList.toggle('dark', isDark);
  document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
  return isDark;
}

function persistPreferences(next: AppPreferencesState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    localStorage.setItem(THEME_STORAGE_KEY, next.themeMode);
  } catch {
    // ignore quota errors
  }
  applyThemeModeToDom(next.themeMode);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: next }));
  }
}

export function useAppPreferences() {
  const [prefs, setPrefs] = useState<AppPreferencesState>(() => readStoredPreferences());
  const [resolvedDark, setResolvedDark] = useState<boolean>(() => applyThemeModeToDom(readStoredPreferences().themeMode));

  useEffect(() => {
    setResolvedDark(applyThemeModeToDom(prefs.themeMode));
  }, [prefs.themeMode]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onCustomChange = (ev: Event) => {
      const detail = (ev as CustomEvent<AppPreferencesState>).detail;
      if (detail) {
        setPrefs(detail);
        setResolvedDark(applyThemeModeToDom(detail.themeMode));
      } else {
        const fresh = readStoredPreferences();
        setPrefs(fresh);
        setResolvedDark(applyThemeModeToDom(fresh.themeMode));
      }
    };
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const onMediaChange = () => {
      const current = readStoredPreferences();
      if (current.themeMode === 'system') {
        setResolvedDark(applyThemeModeToDom('system'));
      }
    };
    window.addEventListener(CHANGE_EVENT, onCustomChange);
    mql.addEventListener?.('change', onMediaChange);
    return () => {
      window.removeEventListener(CHANGE_EVENT, onCustomChange);
      mql.removeEventListener?.('change', onMediaChange);
    };
  }, []);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setPrefs((prev) => {
      const next: AppPreferencesState = { ...prev, themeMode: mode };
      persistPreferences(next);
      return next;
    });
  }, []);

  const cycleThemeMode = useCallback(() => {
    setPrefs((prev) => {
      const order: ThemeMode[] = ['light', 'dark', 'system'];
      const nextMode = order[(order.indexOf(prev.themeMode) + 1) % order.length];
      const next: AppPreferencesState = { ...prev, themeMode: nextMode };
      persistPreferences(next);
      return next;
    });
  }, []);

  const updateMatrixPrefs = useCallback((patch: Partial<MatrixDisplayPrefs>) => {
    setPrefs((prev) => {
      const next: AppPreferencesState = {
        ...prev,
        matrix: { ...prev.matrix, ...patch },
      };
      persistPreferences(next);
      return next;
    });
  }, []);

  const setSubjectCustomColor = useCallback((subjectName: string, paletteIndex: number | null) => {
    const key = subjectName.toLocaleLowerCase('tr-TR').trim();
    if (!key) return;
    setPrefs((prev) => {
      const nextMap = { ...prev.matrix.customSubjectColors };
      if (paletteIndex === null) {
        delete nextMap[key];
      } else {
        nextMap[key] = paletteIndex;
      }
      const next: AppPreferencesState = {
        ...prev,
        matrix: { ...prev.matrix, customSubjectColors: nextMap },
      };
      persistPreferences(next);
      return next;
    });
  }, []);

  const resetMatrixPrefs = useCallback(() => {
    setPrefs((prev) => {
      const next: AppPreferencesState = {
        ...prev,
        matrix: { ...DEFAULT_MATRIX_PREFS, customSubjectColors: {} },
      };
      persistPreferences(next);
      return next;
    });
  }, []);

  const updatePrintStudioPrefs = useCallback((patch: Partial<PrintStudioPrefs>) => {
    setPrefs((prev) => {
      const next: AppPreferencesState = {
        ...prev,
        printStudio: { ...prev.printStudio, ...patch },
      };
      persistPreferences(next);
      return next;
    });
  }, []);

  const resetPrintStudioPrefs = useCallback(() => {
    setPrefs((prev) => {
      const next: AppPreferencesState = {
        ...prev,
        printStudio: { ...DEFAULT_PRINT_STUDIO_PREFS },
      };
      persistPreferences(next);
      return next;
    });
  }, []);

  return {
    prefs,
    isDark: resolvedDark,
    themeMode: prefs.themeMode,
    setThemeMode,
    cycleThemeMode,
    matrixPrefs: prefs.matrix,
    updateMatrixPrefs,
    setSubjectCustomColor,
    resetMatrixPrefs,
    printStudioPrefs: prefs.printStudio,
    updatePrintStudioPrefs,
    resetPrintStudioPrefs,
  };
}
