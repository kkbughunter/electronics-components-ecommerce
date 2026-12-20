import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import siteThemeApi from "./api";
import { SITE_THEMES, SITE_THEME_KEYS } from "./registry";
import { DEFAULT_THEME, SITE_THEME_EVENT, cacheTheme, isConsolePath, readCachedTheme, resolveThemeKey } from "./model";

const storage = () => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

/**
 * Applies the super admin's seasonal theme to the customer store: marks <html data-site-theme="...">,
 * loads that theme's CSS on demand and renders its decorative layer. Renders nothing on the default
 * theme or inside the admin / super-admin console, which always keeps its normal look.
 */
export default function SiteThemeLayer() {
  const { pathname } = useLocation();
  const [themeKey, setThemeKey] = useState(() => readCachedTheme(storage(), SITE_THEME_KEYS));
  const [loaded, setLoaded] = useState({ key: DEFAULT_THEME, Effects: null });
  const shownKey = isConsolePath(pathname) ? DEFAULT_THEME : themeKey;

  useEffect(() => {
    let active = true;
    siteThemeApi.active().then((data) => {
      if (!active) return;
      cacheTheme(storage(), data);
      setThemeKey(resolveThemeKey(data?.theme, SITE_THEME_KEYS));
    }).catch(() => {
      // Keep the remembered (or default) look; the theme is decoration and must never block the store.
    });
    const onChange = (event) => {
      cacheTheme(storage(), event.detail);
      setThemeKey(resolveThemeKey(event.detail?.theme, SITE_THEME_KEYS));
    };
    window.addEventListener(SITE_THEME_EVENT, onChange);
    return () => {
      active = false;
      window.removeEventListener(SITE_THEME_EVENT, onChange);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const theme = SITE_THEMES.find((item) => item.key === shownKey);
    if (!theme) {
      delete root.dataset.siteTheme;
      return undefined;
    }
    root.dataset.siteTheme = theme.key;
    let active = true;
    theme.load().then((module) => {
      if (active) setLoaded({ key: theme.key, Effects: module.default || null });
    }).catch(() => {
      if (active && root.dataset.siteTheme === theme.key) delete root.dataset.siteTheme;
    });
    return () => {
      active = false;
    };
  }, [shownKey]);

  const Effects = loaded.key === shownKey ? loaded.Effects : null;
  return Effects ? <Effects /> : null;
}
