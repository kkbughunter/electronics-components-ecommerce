import client from "../../core/api/apiClient";

const unwrap = (promise) => promise.then((r) => r.data.data);

const siteThemeApi = {
  /** Public: the theme visitors should see right now ({ theme, endsOn }). */
  active: () => unwrap(client.get("/site-theme")),
  settings: () => unwrap(client.get("/admin/site-theme")),
  save: (theme, endsOn) => unwrap(client.put("/admin/site-theme", { theme, endsOn: endsOn || null })),
};

export default siteThemeApi;
