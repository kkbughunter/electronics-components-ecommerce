# Storefront browser checks

`node tests/search.browser.mjs` checks partial/spaced/hyphenated query submission, backend result rendering, relevance guidance, category URLs, mobile width and the no-results state. It uses API fixtures; actual matching, typo fallback and pagination are covered by backend `ProductSearchTests`.

`node tests/innovation.browser.mjs` checks the Innovation gallery and showcase at desktop/mobile widths, guest login return, failed cart additions, Buy Now selecting only the intended item, admin draft saving, section reordering, repeated previews, and publication. Set `STOREFRONT_URL` to your frontend URL (default for this script: `http://127.0.0.1:5175`). All requests and media are fixtures; no real products or payments are changed. Screenshots are saved as `innovation-*.png` in the OS temporary directory.

`storefront.browser.mjs` checks responsive layouts, product image containment and broken-image fallbacks, guest browsing/auth redirects, out-of-stock actions, search races, category pagination, API failures, banner contracts, image galleries, cart interactions, and account editing.

All API requests and image fixtures are intercepted in the browser. The script does not place real orders or modify the backend.

1. Start the frontend with `npm run dev -- --host 127.0.0.1`.
2. Make Playwright available locally with `npm install --no-save --package-lock=false playwright`, or set `PLAYWRIGHT_MODULE` to an existing Playwright `index.mjs` file. This is optional verification tooling, not an application dependency.
3. Run `node tests/storefront.browser.mjs` in the frontend directory.

The default browser is installed Microsoft Edge. Set `PLAYWRIGHT_CHANNEL=chrome` to use installed Chrome. `STOREFRONT_URL` overrides the default `http://127.0.0.1:5173`.

Run `node tests/promotions.browser.mjs` with the same setup to check the default hero, inactive banners, full-image overlays at three viewport widths, banner and slider navigation, hidden-slide accessibility, reduced motion, and CTA links. Screenshots are saved as `villpo-promotion-*.png` in the OS temporary directory.

Screenshots use test-only catalog data and are saved to `villpo-storefront-qa` in the OS temporary directory. Production catalog data is never replaced by these fixtures.

## Admin and super-admin drawers

Run `node tests/admin.browser.mjs` with the same setup to check nine console pages at four viewport widths, eight drawer workflows, keyboard focus, background scroll locking, edit values, product drafts, direct URLs, and pending/failed category saves. Requests are mocked; no real catalog or customer records are modified. Screenshots are written to `villpo-admin-qa` in the OS temporary directory.

`node tests/innovation-home.browser.mjs` checks uploads directly from the new innovation form, failed-upload retry without duplicate drafts or lost edits, failed/successful deactivation, homepage publication visibility, three scrolling card rows, arrow navigation, mobile overflow, and search isolation. Uses the same fixture-only setup and port as the innovation browser checks above. Screenshots are saved as `innovation-home-mobile.png` and `innovation-home-desktop.png` in the OS temporary directory.

## Admin and super-admin on phones

`node tests/admin-mobile.browser.mjs` opens 27 admin and super-admin console pages at 390px and fails if any page or content area overflows sideways or throws. It also checks the phone menu drawer (opens on the current page's group, takes focus, closes on Escape and after navigating), the bottom tab bar, tablet width, and that desktop keeps the sidebar without phone chrome. Requests are mocked. Screenshots go to `villpo-admin-mobile` in the OS temporary directory.

## Product workspace

`node tests/product-workspace.browser.mjs` opens `/superadmin/products/113/edit` at desktop and phone widths and checks the summary cards, the "Needs attention" list, every tab (Details & photos, Tax & billing, Vendors, Stock & history, kept in `?tab=`) and that nothing overflows sideways. On desktop it adds 5 to stock (the request resends every product field with `expectedStockQuantity`), saves an HSN code and a 12% GST rate, switches a vendor off and adds a new vendor, asserting each request body. Requests are mocked. Screenshots go to `villpo-product-workspace` in the OS temporary directory.

## SEO and link previews

`node tests/seo.browser.mjs` checks readable product URLs and what Google and link previews read: old `/products/<id>` and `/our-products/<variant id>` links move to `/products/<name>-<id>` (keeping the chosen colour), each product page sets one canonical URL, title, description, Open Graph price and photo, and schema.org `Product` / `ProductGroup` JSON-LD with every colour's price; switching colour updates the price tags, leaving a page restores the site defaults, search results are `noindex`, and category pages share one canonical URL. Requests are mocked.

## Seasonal theme

`node tests/site-theme.browser.mjs` checks the Christmas theme on the store at desktop and phone widths: falling snow that never blocks clicks, snow caps on cards, buttons, the logo, the search bar and the main banner image, Santa with a gift in the bottom-right corner (above the phone tab bar and the innovation Buy Now bar, no close button), no sideways overflow, reduced motion (caps only, no falling snow), and the default look when the theme is off, unknown, expired or its request fails. It also switches the theme from `/superadmin/site-theme` and checks that the admin console itself is never themed. It does the same for Pongal (petal shower, thoranam garlands on the header and cards, marigold beads on buttons and banners, the pongal-pot scene in the corner) and checks that nothing from Christmas is left over, that the petals are drawn by a worker (off the main thread) and that the scene holds still while a page opens. Requests are mocked. Screenshots go to `villpo-site-theme` in the OS temporary directory.

`node tests/delivery-charges.browser.mjs` checks the delivery charge settings at `/superadmin/company#delivery-charges`: the Tamil Nadu 65 / other states 85 defaults, the "Customers pay" summary following the draft, adding a state charge (states already listed are not offered again), blocking a row without a state, removing every state charge, the saved request, server error messages, the Setup menu link, and no sideways overflow at phone width. Requests are mocked. Screenshots go to `villpo-delivery-charges` in the OS temporary directory.

`node tests/order-shipment.browser.mjs` checks courier and AWB numbers on orders: shipping an online order from the admin order page asks for the courier (the customer's checkout choice listed first) and AWB number, shows the courier's tracking link as soon as one is picked, rejects malformed AWB numbers and sends the cleaned number; the order page, the admin order list (searchable by AWB) and the customer's order page then show the courier, the AWB number with a copy button and a "Track on <courier>" link, without sideways overflow on phones. Requests are mocked. Screenshots go to `villpo-order-shipment` in the OS temporary directory.
