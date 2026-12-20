import { useEffect, useState } from "react";
import AdminConsoleLayout from "../../admin/components/AdminConsoleLayout";
import getApiErrorMessage from "../../../core/utils/apiError";
import siteThemeApi from "../api";
import { SITE_THEMES } from "../registry";
import { DEFAULT_THEME, SITE_THEME_EVENT, describeLiveTheme, formatThemeDate, todayIso } from "../model";

const CHOICES = [
  {
    key: DEFAULT_THEME,
    label: "Default",
    description: "The everyday Villpo look, with no seasonal decoration.",
    preview: "linear-gradient(160deg, #ffffff 0%, #eef1f6 100%)",
  },
  ...SITE_THEMES,
];

export default function SiteThemeAdmin() {
  const [settings, setSettings] = useState(null);
  const [theme, setTheme] = useState(DEFAULT_THEME);
  const [endsOn, setEndsOn] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const today = todayIso();
  const seasonal = theme !== DEFAULT_THEME;

  useEffect(() => {
    let active = true;
    siteThemeApi.settings().then((data) => {
      if (!active) return;
      setSettings(data);
      setTheme(typeof data?.theme === "string" ? data.theme : DEFAULT_THEME);
      setEndsOn(!data?.expired && typeof data?.endsOn === "string" ? data.endsOn : "");
    }).catch((err) => {
      if (active) setError(getApiErrorMessage(err, "Unable to load the theme setting."));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const save = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    if (seasonal && endsOn && endsOn < today) {
      setError("The end date has already passed. Choose today or a later date.");
      return;
    }
    setSaving(true);
    try {
      const data = await siteThemeApi.save(theme, seasonal ? endsOn : null);
      setSettings(data);
      setEndsOn(data?.endsOn || "");
      // Remember it in this tab at once (the console itself is never themed); customers get it on their next page load.
      window.dispatchEvent(new CustomEvent(SITE_THEME_EVENT, { detail: { theme: data?.activeTheme, endsOn: data?.endsOn } }));
      const label = CHOICES.find((choice) => choice.key === data?.theme)?.label || "The theme";
      setMessage(data?.theme === DEFAULT_THEME
        ? "Saved. The default theme is back for everyone."
        : `Saved. ${label} is live on the store${data?.endsOn ? ` until ${formatThemeDate(data.endsOn)}` : ""}; customers see it on their next page load.`);
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to save the theme."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminConsoleLayout
      activeNav="siteTheme"
      title="Seasonal theme"
      subtitle="Dress up the customer store for a festival, then return to the default look."
    >
      {error && <p role="alert" className="mb-4 text-sm text-red-600">{error}</p>}
      {message && <p role="status" className="mb-4 text-sm text-emerald-700">{message}</p>}
      {loading ? <p>Loading theme setting...</p> : (
        <form onSubmit={save} className="space-y-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Live now</h2>
            <p className="mt-2 text-base font-medium text-slate-800">{describeLiveTheme(settings, SITE_THEMES, today)}</p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <fieldset>
              <legend className="text-lg font-semibold">Theme</legend>
              <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {CHOICES.map((choice) => {
                  const selected = theme === choice.key;
                  return (
                    <label
                      key={choice.key}
                      className={`block cursor-pointer rounded-xl border-2 p-3 transition ${selected ? "border-blue-600 bg-blue-50/60" : "border-slate-200 bg-white hover:border-slate-300"}`}
                    >
                      <span aria-hidden="true" className="block h-20 rounded-lg border border-slate-200" style={{ background: choice.preview }} />
                      <span className="mt-3 flex items-start gap-2">
                        <input
                          type="radio"
                          name="site-theme"
                          value={choice.key}
                          checked={selected}
                          onChange={() => setTheme(choice.key)}
                          className="mt-1"
                        />
                        <span>
                          <span className="block font-semibold text-slate-800">{choice.label}</span>
                          <span className="block text-sm text-slate-600">{choice.description}</span>
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <label htmlFor="site-theme-ends-on" className="text-lg font-semibold">Switch back to default after</label>
            <input
              id="site-theme-ends-on"
              type="date"
              min={today}
              value={seasonal ? endsOn : ""}
              disabled={!seasonal}
              onChange={(event) => setEndsOn(event.target.value)}
              className="mt-3 w-full max-w-xs rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100 disabled:text-slate-400"
            />
            <p className="mt-2 text-sm text-slate-600">
              {seasonal
                ? "The theme shows through this date and the default look returns the next day. Leave it empty to keep the theme on until you switch it off."
                : "Choose a seasonal theme to set an end date."}
            </p>
          </section>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save theme"}
            </button>
            <p className="text-sm text-slate-500">Applies to the customer store only. This console keeps its normal look.</p>
          </div>
        </form>
      )}
    </AdminConsoleLayout>
  );
}
