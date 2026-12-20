// Every seasonal theme the super admin can switch on. Each one is a self-contained folder under
// ./themes/<key>/ and is downloaded only while it is active, so the default site carries none of it.
// A theme module imports its own CSS (every rule scoped to :root[data-site-theme="<key>"]) and
// default-exports a component for any extra layer it draws, such as falling snow.
// To add a festival: create ./themes/<key>/index.js and list it here. The backend needs no change.

export const SITE_THEMES = [
  {
    key: "christmas",
    label: "Christmas",
    description: "Snow falls across the customer store and settles on cards and buttons, and Santa waves from the corner with a gift.",
    preview: "linear-gradient(160deg, #19365c 0%, #2b5383 55%, #dbe8f5 100%)",
    load: () => import("./themes/christmas/index.js"),
  },
  {
    key: "pongal",
    label: "Pongal",
    description: "Marigold petals drift down, mango-leaf thoranams hang from the header and cards, and a pongal pot boils over in the corner.",
    preview: "linear-gradient(160deg, #fde047 0%, #f97316 50%, #15803d 100%)",
    load: () => import("./themes/pongal/index.js"),
  },
];

export const SITE_THEME_KEYS = SITE_THEMES.map((theme) => theme.key);
