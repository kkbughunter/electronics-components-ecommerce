import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import siteThemeApi from "./api";
import { SITE_THEMES, SITE_THEME_KEYS } from "./registry";
import { DEFAULT_THEME, SITE_THEME_EVENT, cacheTheme, isConsolePath, readCachedTheme, resolveThemeKey } from "./model";

// How long a theme's animations hold still after each page change, while the new page loads and renders.
// Moving decorations cost the main thread a little every frame; holding them leaves it all to the page.
const PAGE_SETTLE_MS = 1200;

/**
 * Calls `onStart` the moment a page change begins. React Router renders the new page in a transition, so
 * its location only changes once that page is ready; the Navigation API (or, where it is missing, a link
 * click or the back button) says so straight away. Returns the unsubscribe function.
 */
function onPageChangeStart(onStart) {
  const navigation = window.navigation;
  if (typeof navigation?.addEventListener === "function") {
    navigation.addEventListener("navigate", onStart);
    return () => navigation.removeEventListener("navigate", onStart);
  }
  const onClick = (event) => {
    if (event.target instanceof Element && event.target.closest("a[href]")) onStart();
  };
  document.addEventListener("click", onClick, true);
  window.addEventListener("popstate", onStart);
  return () => {
    document.removeEventListener("click", onClick, true);
    window.removeEventListener("popstate", onStart);
  };
}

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
 * From the start of each page change until a moment after it, the layer is `paused`, so the new page
 * opens about as fast as on the default theme.
 */
export default function SiteThemeLayer() {
  const { pathname, key: locationKey } = useLocation();
  const [settledKey, setSettledKey] = useState(locationKey);
  const [changing, setChanging] = useState(false);
  const paused = changing || settledKey !== locationKey;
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

  useEffect(() => onPageChangeStart(() => setChanging(true)), []);

  // Hold until PAGE_SETTLE_MS after the new location is shown; another page change starts the wait again.
  useEffect(() => {
    if (!paused) return undefined;
    const timer = window.setTimeout(() => {
      setChanging(false);
      setSettledKey(locationKey);
    }, PAGE_SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [locationKey, paused]);

  const Effects = loaded.key === shownKey ? loaded.Effects : null;
  return Effects ? <Effects paused={paused} /> : null;
}
