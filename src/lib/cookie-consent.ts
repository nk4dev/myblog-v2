import type { UIKey } from "../i18n/ui";

export const CONSENT_STORAGE_KEY = "cookie-consent-v1";
export const CONSENT_VERSION = 1 as const;
export const CONSENT_UPDATED_EVENT = "cookie-consent-updated";
export const CONSENT_OPEN_EVENT = "open-cookie-consent";

export type OptionalConsentKey = "analytics" | "advertising";
export type ConsentCategoryKey = "necessary" | OptionalConsentKey;

export interface CookieConsentState {
  version: typeof CONSENT_VERSION;
  necessary: true;
  analytics: boolean;
  advertising: boolean;
  updatedAt: string;
}

export interface ConsentCategoryConfig {
  key: ConsentCategoryKey;
  required: boolean;
  defaultValue: boolean;
  titleKey: UIKey;
  descriptionKey: UIKey;
}

/**
 * Single source of truth for consent categories.
 * Add new optional categories here (and matching keys in src/i18n/ui.ts).
 */
export const CONSENT_CATEGORIES: readonly ConsentCategoryConfig[] = [
  {
    key: "necessary",
    required: true,
    defaultValue: true,
    titleKey: "cookie.category.necessary.title",
    descriptionKey: "cookie.category.necessary.desc",
  },
  {
    key: "analytics",
    required: false,
    defaultValue: false,
    titleKey: "cookie.category.analytics.title",
    descriptionKey: "cookie.category.analytics.desc",
  },
  {
    key: "advertising",
    required: false,
    defaultValue: false,
    titleKey: "cookie.category.advertising.title",
    descriptionKey: "cookie.category.advertising.desc",
  },
] as const;

export const parseStoredConsent = (
  raw: string | null,
): CookieConsentState | null => {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const record = parsed as Record<string, unknown>;
    if (record.version !== CONSENT_VERSION) return null;
    if (record.necessary !== true) return null;
    if (typeof record.analytics !== "boolean") return null;
    if (typeof record.advertising !== "boolean") return null;
    if (typeof record.updatedAt !== "string") return null;
    return {
      version: CONSENT_VERSION,
      necessary: true,
      analytics: record.analytics,
      advertising: record.advertising,
      updatedAt: record.updatedAt,
    };
  } catch {
    return null;
  }
};

export const readStoredConsent = (): CookieConsentState | null => {
  try {
    return parseStoredConsent(localStorage.getItem(CONSENT_STORAGE_KEY));
  } catch {
    return null;
  }
};

export const createConsentState = (
  optional: Record<OptionalConsentKey, boolean>,
): CookieConsentState => ({
  version: CONSENT_VERSION,
  necessary: true,
  analytics: Boolean(optional.analytics),
  advertising: Boolean(optional.advertising),
  updatedAt: new Date().toISOString(),
});

export const writeStoredConsent = (consent: CookieConsentState): void => {
  try {
    localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(consent));
  } catch {
    // Ignore storage errors (e.g. private browsing restrictions)
  }
};

/**
 * Safely forward consent changes to Google Consent Mode v2 when gtag is present.
 */
export const updateGtagConsent = (
  consent: CookieConsentState,
  gaOptedOut = false,
): void => {
  const win = window as Window & {
    gtag?: (...args: unknown[]) => void;
  };
  if (typeof win.gtag !== "function") return;

  const adState = consent.advertising ? "granted" : "denied";
  win.gtag("consent", "update", {
    analytics_storage: consent.analytics && !gaOptedOut ? "granted" : "denied",
    ad_storage: adState,
    ad_user_data: adState,
    ad_personalization: adState,
  });
};
