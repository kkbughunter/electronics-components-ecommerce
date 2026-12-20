// Pure helpers for the seasonal site theme (no React, no DOM) so they run under `node --test`.

export const DEFAULT_THEME = "default";
// Fired on window when the theme changes in this tab (after a super admin saves), so it applies at once.
export const SITE_THEME_EVENT = "villpo:site-theme";
const CACHE_KEY = "siteTheme";
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const pad = (value) => String(value).padStart(2, "0");

/** Today's date as YYYY-MM-DD in the browser's time zone. */
export const todayIso = (now = new Date()) =>
  `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

/** True once the last day the theme should show has passed. A theme with no end date never ends. */
export const hasEnded = (endsOn, today = todayIso()) =>
  typeof endsOn === "string" && ISO_DATE.test(endsOn) && endsOn < today;

/** Seasonal themes dress the customer store only; the admin and super-admin console keeps its normal look. */
export const isConsolePath = (pathname) => /^\/(admin|superadmin)(\/|$)/.test(pathname || "");

/** A theme this build knows how to draw, or the default look for anything else. */
export const resolveThemeKey = (value, knownKeys) =>
  typeof value === "string" && knownKeys.includes(value) ? value : DEFAULT_THEME;

/** The theme remembered from the last visit, so returning visitors see it before the request finishes. */
export function readCachedTheme(storage, knownKeys, today = todayIso()) {
  try {
    const saved = JSON.parse(storage?.getItem(CACHE_KEY) || "null");
    if (!saved || hasEnded(saved.endsOn, today)) return DEFAULT_THEME;
    return resolveThemeKey(saved.theme, knownKeys);
  } catch {
    return DEFAULT_THEME;
  }
}

export function cacheTheme(storage, active) {
  try {
    if (!active?.theme || active.theme === DEFAULT_THEME) storage?.removeItem(CACHE_KEY);
    else storage?.setItem(CACHE_KEY, JSON.stringify({ theme: active.theme, endsOn: active.endsOn ?? null }));
  } catch {
    // Storage can be unavailable (private mode, quota); the theme still loads from the server.
  }
}

/** "26 Dec 2026" for an ISO date, or "" when there is none. */
export function formatThemeDate(iso) {
  if (typeof iso !== "string" || !ISO_DATE.test(iso)) return "";
  const [year, month, day] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" })
    .format(new Date(year, month - 1, day));
}

/** One line for the settings page describing what customers see right now. */
export function describeLiveTheme(settings, themes, today = todayIso()) {
  const label = (key) => key === DEFAULT_THEME ? "Default" : themes.find((theme) => theme.key === key)?.label || key;
  const saved = typeof settings?.theme === "string" ? settings.theme : DEFAULT_THEME;
  if (saved === DEFAULT_THEME) return "Customers see the default theme.";
  if (settings?.expired || hasEnded(settings?.endsOn, today)) {
    return `${label(saved)} ended on ${formatThemeDate(settings.endsOn)}. Customers see the default theme again.`;
  }
  if (!themes.some((theme) => theme.key === saved)) {
    return `The saved theme "${saved}" is not available in this version, so customers see the default theme.`;
  }
  return settings?.endsOn
    ? `Customers see the ${label(saved)} theme until ${formatThemeDate(settings.endsOn)}, then the default theme returns.`
    : `Customers see the ${label(saved)} theme until you switch it off.`;
}
