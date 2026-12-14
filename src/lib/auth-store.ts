const ADMIN_KEY_STORAGE = "drnet_admin_key";
const BASE_URL_STORAGE = "drnet_api_base_url";
const REMEMBER_STORAGE = "drnet_remember_key";
const THEME_STORAGE = "drnet_theme";

export interface StoredAuth {
  adminKey: string;
  baseUrl: string;
  remember: boolean;
}

export function loadStoredAuth(): StoredAuth | null {
  try {
    const remembered = localStorage.getItem(REMEMBER_STORAGE) === "true";
    const key =
      sessionStorage.getItem(ADMIN_KEY_STORAGE) ||
      (remembered ? localStorage.getItem(ADMIN_KEY_STORAGE) : null);

    if (!key) {
      return null;
    }

    const baseUrl =
      sessionStorage.getItem(BASE_URL_STORAGE) ??
      localStorage.getItem(BASE_URL_STORAGE) ??
      import.meta.env.VITE_API_BASE_URL ??
      "";

    return {
      adminKey: key,
      baseUrl,
      remember: remembered,
    };
  } catch {
    return null;
  }
}

export function saveStoredAuth(auth: StoredAuth): void {
  try {
    sessionStorage.setItem(ADMIN_KEY_STORAGE, auth.adminKey);
    sessionStorage.setItem(BASE_URL_STORAGE, auth.baseUrl);

    if (auth.remember) {
      localStorage.setItem(ADMIN_KEY_STORAGE, auth.adminKey);
      localStorage.setItem(BASE_URL_STORAGE, auth.baseUrl);
      localStorage.setItem(REMEMBER_STORAGE, "true");
    } else {
      localStorage.removeItem(ADMIN_KEY_STORAGE);
      localStorage.setItem(BASE_URL_STORAGE, auth.baseUrl);
      localStorage.setItem(REMEMBER_STORAGE, "false");
    }
  } catch {
    // storage disabled (private browsing)
  }
}

export function clearStoredAuth(): void {
  try {
    sessionStorage.removeItem(ADMIN_KEY_STORAGE);
    localStorage.removeItem(ADMIN_KEY_STORAGE);
    localStorage.removeItem(REMEMBER_STORAGE);
  } catch {
    // ignore
  }
}

export function loadSavedBaseUrl(): string {
  try {
    return (
      sessionStorage.getItem(BASE_URL_STORAGE) ??
      localStorage.getItem(BASE_URL_STORAGE) ??
      import.meta.env.VITE_API_BASE_URL ??
      ""
    );
  } catch {
    return import.meta.env.VITE_API_BASE_URL ?? "";
  }
}

export type ThemeMode = "dark" | "light";

export function loadStoredTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE);
    if (saved === "light" || saved === "dark") {
      return saved;
    }
  } catch {
    // ignore
  }
  return "dark";
}

export function saveStoredTheme(theme: ThemeMode): void {
  try {
    localStorage.setItem(THEME_STORAGE, theme);
  } catch {
    // ignore
  }
}
