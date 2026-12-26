# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Villpo Store: an Indian e-commerce store for electronic components, with a customer storefront, an admin / super-admin console and a backoffice (vendors, purchasing, offline sales, finance). Two independent apps live here: `backend/` (Spring Boot) and `frontend/` (React + Vite). Note: `backend/README.md` lists Next.js and Redux; the frontend actually uses Vite, React 19, React Router 7, Tailwind 4 and axios.

## Commands

Backend (`backend/`, Java 21, Gradle wrapper; on Windows use `gradlew.bat` or `./gradlew` from Git Bash):

```bash
./gradlew bootRun                                   # needs PostgreSQL; config from env or backend/.env (see .env.example)
./gradlew test                                      # all tests (H2 in PostgreSQL mode, no external services)
./gradlew test --tests "*OurProductApiTests"        # one test class
./gradlew test --tests "*InnovationApiTests.publicBrowsingAndAdminPermissions"   # one method
```

Results land in `build/test-results/test/TEST-*.xml` (useful when `-q` output is truncated by Spring logs).

Frontend (`frontend/`):

```bash
npm run dev            # Vite dev server
npm run lint           # eslint (react-hooks + React Compiler rules)
npm run build
npm test               # node --test: runs the *.test.js unit tests next to source files
node --test src/features/our-products/model.test.js   # one test file
```

Browser checks (`frontend/tests/*.browser.mjs`) are Playwright scripts that mock every `/api/**` call and assert on a running dev server. Start `npm run dev -- --host 127.0.0.1`, then `STOREFRONT_URL=http://127.0.0.1:5173 node tests/<name>.browser.mjs`. They default to the installed Microsoft Edge (`PLAYWRIGHT_CHANNEL=chrome` to change) and write screenshots to the OS temp dir. `frontend/tests/README.md` describes each script. When writing one: only fulfil requests whose pathname starts with `/api/` (Vite serves source files such as `/src/core/api/*.js` that a `**/api/**` glob also matches), and fake a login with `localStorage.accessToken = "x.<base64url JSON payload with roles/exp>.x"` plus `localStorage.rememberMe = "true"`.

The frontend codebase has some existing `react-hooks/set-state-in-effect` lint errors; don't add new ones (fetch in effects with an `active` flag and set state only in promise callbacks, or derive state from a request key).

## Backend architecture

`com.astraval.ecommercebackend`: `config/` (security, CORS), `common/` (exceptions, `ApiResponse`/`ApiResponseFactory`, `SecurityUtil`), and `modules/<domain>/` each holding entity, repository, service, controller and `dto/`. The `backoffice/` module has sub-packages (`vendor`, `purchasing`, `inventory`, `sales`, `pricing`, `finance`, `company`, `customer`, `billing`).

- **Responses** are wrapped by `ApiResponseFactory` (`{ data, message, ... }`); the frontend reads `response.data.data`.
- **Security**: stateless JWT. Path rules live in `config/SecurityConfig.java` (public GETs for catalog, innovation, our-products and similar must be added there), and method-level checks use `@PreAuthorize("hasRole('SUPER_ADMIN')")`. Roles: `USER` (customer), `ADMIN` (orders, offline sales, customers) and `SUPER_ADMIN` (everything).
- **Schema**: Hibernate `ddl-auto: update` creates new tables and columns. Data backfills and constraints are hand-written SQL in `backend/docs/migrations/` and `src/main/resources/db/manual/`, applied manually (see `backend/docs/BACKOFFICE.md`). `data.sql` seeds email templates (`SQL_INIT_MODE`).
- **Products are the commerce core.** Price, stock, GST, category, reviews and purchaser counts live on `product.Product` and `product/review`. `innovation` links 1:1 to an existing `Product` instead of duplicating commerce data, so cart, checkout and reviews keep working unchanged. Deactivating a product (`PATCH /api/products/{id}/deactivate`) hides it from the store and returns 404 to everyone except super admins.
- **Our Products** (`ourproduct`) are created in their own editor, not picked from the catalog, and have no vendor. Options (up to 3, such as Color) produce `OurProductVariant` rows, each backed by its own hidden `Product` (named "Name (Red / XL)"), so cart, checkout, invoices, reviews and FIFO finance work per variant. The manufacturing cost is the variant product's purchase cost; stock added in the editor becomes a `PRODUCTION` stock lot at that cost. `OurProduct.product` is the default variant: it owns the photos (upload `relatedId`) and cannot be removed. Each variant has an ordered photo list (`imageIds`, assigned per value of the first option, e.g. per colour); the store page shows the chosen variant's photos first, hides other colours' photos, and uses the first one as the picture swatch and cart thumbnail. `Product.catalogHidden` keeps all but one variant of a published page out of storefront listings and search (backoffice lists still show them). Pages saved before variants existed get their linked product as the only variant on first save (`ownsProduct=false`: removing it returns the product to the catalog instead of deactivating it).
- **Images**: `upload/` stores files in Cloudflare R2 via the S3 SDK (`r2.enabled`; disabled in tests) and an async `ImageProcessingWorker` produces thumbnail, medium and large WebP variants. An `Upload` row has `uploadType` (`PRODUCT_IMAGE`, `INNOVATION_IMAGE`) plus a `relatedId`, and its URLs stay null until `processingStatus` is `READY`. Product image deletion is blocked while an Innovation showcase references the image.
- **Catalog reads** for the storefront go through `catalog/CatalogQueryService`, with an optional Redis cache (`REDIS_ENABLED`) that `CatalogCacheInvalidator` (a JPA entity listener on `Product`) invalidates.
- **Delivery charges** (`backoffice/company/DeliveryPricingService`): one fixed charge per order by shipping state: a standard charge plus optional per-state charges (seeded as Tamil Nadu 65, others 85), and a max order weight that blocks checkout only. Weight and item count never change the price. `States.code` maps free-typed state names and abbreviations ("TN", "Tamilnadu") to GST codes for both delivery and GST place of supply.
- **Shipment tracking**: an order stores `courier` (`order/Courier` enum: ST Courier, Professional Courier, Delhivery, XpressBees, each with its tracking page URL) and `awbNumber`, set together from the admin status update (`PATCH /api/admin/orders/{id}/status`). Online orders need both to move to `SHIPPED`; offline (`BACKOFFICE`) sales do not. The tracking link is derived from the courier, never stored. The frontend mirror is `core/utils/couriers.js`, and `core/components/ShipmentTracking` shows it on the admin and customer order pages. Manual SQL: `db/manual/V20261221__order_courier_awb.sql`.
- **Backoffice rules** (documented in `backend/docs/BACKOFFICE.md`): the purchase-cost policy (`HIGHEST` / `LATEST` / `AVERAGE`) is a floor that every sale price, including discounts, must stay strictly above, and unknown costs block sales. Product GST is the combined rate and prices exclude GST. Inventory is batch/FIFO-based for finance and reports.
- **Payments**: Razorpay and Cashfree, with webhooks at `/api/payments/*/webhook` (unauthenticated POSTs).
- **Tests** are `@SpringBootTest` with inline H2 properties (`ddl-auto=create-drop`, `r2.enabled=false`) and MockMvc with `user("1").roles("SUPER_ADMIN")`; see `modules/innovation/InnovationApiTests.java` for the pattern.

## Frontend architecture

`frontend/README.md` defines the rules; the important ones:
- **Layout**: feature folders under `src/features/<name>/` (views, hooks, components, `routes.jsx`), app-wide code in `src/core/` (api, auth, config, utils, assets), and shared wrappers in `src/layouts/`. All routes are assembled in `src/router.jsx`.
- **API calls** go through `core/api/apiClient.js` (axios with a bearer token and refresh interceptor; the base URL comes from `VITE_BASE_URL`, default `/api`). Map errors with `core/utils/apiError.js`. Newer features keep a small `api.js` in the feature folder that unwraps `r.data.data`.
- **Roles** are read only from the `accessToken` JWT payload (`core/auth/session.js`: `hasAnyRole`, `getHomePathByRole`) and are never stored separately. Guard routes with `core/auth/ProtectedRoute`.

Console structure:
- `features/admin/routes.jsx` builds `/superadmin/*` (SUPER_ADMIN) from a `superAdminPages` list, plus a small `/admin/*` set for ADMIN. It also redirects `/admin/<page>` to `/superadmin/<page>` for super admins. Backoffice pages live in `features/backoffice/` but are routed there too.
- Every console page renders inside `features/admin/components/AdminConsoleLayout.jsx` (`activeNav`, `title`, `topActions`, optional search). Its `NAV_GROUPS` is the single menu definition: new console pages need a nav entry there, and ADMIN sees only the items filtered in `filterNavGroupsByRole`.
- Below 1024px the sidebar becomes a slide-in drawer, with a top bar and a bottom tab bar (`TAB_KEYS`). Styles are in `core/assets/css/admin-console.css`, which scopes its rules under `.admin-console`. Its `.admin-console label { display: block }` outranks single-class rules, so feature CSS needs an extra class for specificity.
- `tests/admin-mobile.browser.mjs` fails if any console page overflows sideways at phone width.

Storefront:
- Product pages are `features/product/views/ProductDetailView.jsx`. The super-admin editor `/superadmin/products/:id/edit` is `features/admin/product-workspace/`: summary cards, quick price / stock / status actions and tabs (`?tab=`) for details (the product page with `initialEditMode embedded`), tax & billing (`/admin/products/{id}/billing`), vendor mapping and stock / price history. Quick actions resend the whole product via `updatePayload` because `PUT /api/products/{id}` replaces every field.
- That page redirects to `/innovation/:slug` or `/our-products/:productId` when the product has a published showcase.
- Login can return customers to a page via `?returnTo=`, but only paths allowed by `safeReturnPath` in `features/innovation/model.js`.

Seasonal themes (`features/site-theme/`, backend `sitetheme`):
- Each festival is its own folder, `themes/<key>/`, listed in `registry.js` and lazy-loaded only while it is on. It imports its own CSS, with every rule scoped to `:root[data-site-theme="<key>"]`, and default-exports a component for any extra layer (Christmas: snowfall and Santa with a gift in the bottom-right corner; Pongal: a petal shower and an animated pongal-pot scene in that corner). Adding one needs no backend change; switching back to Default removes everything.
- Themes dress the customer store only: `SiteThemeLayer` (mounted in `router.jsx`) never applies them on `/admin` or `/superadmin` pages.
- Keep themes off the main thread, or page changes slow down. Full-screen particles are a scene (`resize`/`step`/`draw`) drawn by `effects/ThemeCanvas` in a worker on an OffscreenCanvas (`themes/<key>/*.worker.js`), with the page as the fallback. CSS animations on SVG parts can't be composited, so the corner scenes take a `paused` prop: `SiteThemeLayer` sets it from the start of each page change (Navigation API `navigate`, or link clicks and `popstate`) until 1.2 s after the new location shows, and theme CSS holds them with `.is-paused *`. Static art is hoisted to a module constant so route changes don't re-render it.
- The super admin picks the theme and an optional last day at `/superadmin/site-theme` (`GET/PUT /api/admin/site-theme`). The public `GET /api/site-theme` returns `default` once that day has passed (Asia/Kolkata), so the store reverts on its own.
