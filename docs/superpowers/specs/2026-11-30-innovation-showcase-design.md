# Innovation Showcase and Sales Design

Date: 2026-11-30
Status: Approved by the user with the proceed instruction; implemented locally. See the implementation plan for verification and deployment notes.

## Intent and confirmed direction

Add an Innovation tab where the store showcases and sells gadgets made by collaborating hobbyists and professional makers. Each creation receives a visually rich page, creator attribution, a price, and purchasing actions.

The user selected a flexible section editor connected to the existing product and checkout system. Super admins manage the products and content. Visual inspiration is https://www.arduino.cc/product-uno-q/: long-form storytelling with wide images and square images beside explanatory text. Use the store's own branding and original/authorized media.

Success means a super admin can publish a new gadget without code changes, and a customer can discover it, understand it, and buy it through the existing order flow.

## Approaches

1. Fixed showcase template: simplest editor, but every creation follows the same sequence and layout.
2. Flexible, predefined sections linked to a catalog product (selected): enough freedom for distinctive pages while preserving consistent design, validated content, and existing commerce behavior.

A general-purpose HTML/page builder is outside scope. It adds substantial editing and maintenance complexity without serving the requested layouts better.

## Initial scope and proposed defaults

- Public Innovation gallery and individual showcase pages.
- Super-admin project editor, media selection, section ordering, preview, publishing, and unpublishing.
- One existing sellable Product per showcase; no duplicate pricing or stock ledger.
- Store-operated payment, fulfillment, support, and returns using current workflows. Makers receive attribution; they do not get seller accounts or automatic payouts.
- Ready-stock sales only. No preorder, crowdfunding, made-to-order promises, or variant configurator in this release. Different configurations can be separate products/showcases.
- Existing customer sign-in requirement remains. Anonymous visitors can browse.
- Public maker applications, collaboration inbox, commissions, revenue sharing, and a maker dashboard are later work.
- These scope defaults are design recommendations, not additional requirements explicitly supplied by the user.

## Existing application constraints

- Frontend: React/Vite and React Router; integrate an `innovation` feature through `frontend/src/router.jsx`.
- Backend: Spring Boot modules under `backend/src/main/java/com/astraval/ecommercebackend/modules`.
- `Product` owns price, maxPrice, GST, stock, category, shipping dimensions/weight, image, and active status.
- Product creation also requires HSN and vendor/purchase-unit information. Innovation must reuse these validations and supplier workflows rather than create incomplete sellable records.
- `ClientTopNav` is the shared customer navigation. `AdminConsoleLayout` and admin routes already distinguish SUPER_ADMIN access.
- Existing cart operations accept product IDs and quantities; checkout accepts selected product IDs and uses existing payment and quote services.
- Product images use asynchronous processing and expose READY images. Build on storage/processing infrastructure rather than assume a new upload is immediately available.
- Existing schema configuration defaults to Hibernate update; provide a documented additive SQL change consistent with `backend/docs` for managed deployments.

## Customer experience

### Navigation and gallery: `/innovation`

Add Innovation to desktop and mobile customer navigation with an active state. Browsing requires no login. Use the normal site header/footer and give the page a distinct, spacious visual treatment.

Gallery includes a brief introduction, one featured creation, and image-led cards. Each card shows cover image, project name, creator, short description, current price, stock availability, and an Explore action. Selecting a card opens its showcase.

Support paginated project browsing and an optional topic filter. Topics such as robotics and smart home are editorial tags, independent of store accounting/category requirements. Featured position and ordering are admin controlled; ties use stable IDs. The first featured project is the hero; avoid repeating it in the first grid page. Empty, loading, and request-failure states must be explicit.

### Project page: `/innovation/:slug`

Default sequence, editable in the middle:

1. Hero: product name, short promise, large image, creator credit, current price, availability, and purchase controls.
2. Problem and solution: explanation beside a square image.
3. Wide photograph showing the gadget in use.
4. Feature highlights and alternating image/text sections.
5. Optional demonstration video.
6. Specifications and optional components used.
7. Meet the maker: portrait, biography, and approved public links.
8. Final purchase prompt and link to existing delivery/returns information.

Hero, maker attribution, and purchase controls are structured page elements. Content sections are optional/reorderable. Empty sections never produce blank placeholders. The editor starts with a useful example sequence, without invented claims or published sample products.

On mobile, side-by-side sections stack, typography remains readable, and a bottom purchase bar shows price and the primary buying action. Account for the site's existing mobile navigation and safe area so neither obscures content. Wide images use configurable fit/focal positioning; images of hardware must not be unintentionally cropped.

### Purchasing behavior

- Show currency and tax treatment using the existing product pricing conventions. Optional crossed-out maxPrice appears only under the existing discount rules.
- Quantity is a positive integer subject to stock checks. Disable purchases for out-of-stock products while leaving their showcase visible.
- Add to Cart adds the selected quantity to the normal cart with visible success/error feedback.
- Buy Now adds the selected quantity, waits for success, then opens the existing cart/checkout view with only that product selected. Other cart items remain untouched. If the same product is already in the cart, the selected quantity is added to its existing quantity and the resulting total is shown before payment.
- Neither button charges the customer directly. Delivery, coupons, GST, gateway fees, and final totals are calculated by the existing checkout.
- Require login for purchasing. Return the visitor to the same showcase after login; retain their requested quantity, but require a fresh purchase click rather than silently adding/charging after authentication. Non-customer staff accounts retain current role behavior.
- Revalidate product activity, current price, and stock on the server through existing cart/checkout paths. Cached showcase content must never supply authoritative transaction prices.
- Existing orders/invoices continue to reference the underlying product even if a showcase is later unpublished.

### Relationship with the ordinary shop

Proposed default: linked products remain eligible for existing shop search/category discovery. Where a published showcase exists, public product cards and product-detail links should prefer the Innovation page and display an Innovation badge. Historical orders keep their product identity and remain usable.

This gives the gadget a distinct presentation without introducing separate inventories or removing it from search. An unpublished showcase falls back to ordinary product presentation if the product remains active. Unpublishing content does not stop product sales; the admin must separately deactivate the product to stop selling. Explain these two actions in the admin UI.

## Super admin experience

Routes: `/superadmin/innovation`, `/superadmin/innovation/new`, `/superadmin/innovation/:id/edit`, and an authenticated preview route.

The list shows project, linked product, current price/stock, publication state, pending draft changes, and featured position. Actions: create, edit, preview, publish/update publication, and unpublish.

Editor groups:

- Product: select an existing product or use the existing product creation form with a return to the showcase editor. Show current commerce fields and provide access to existing validated price/stock editing. Price and stock changes are live product changes, distinct from saving editorial drafts.
- Project: title, unique URL slug, summary, cover/hero, editorial topics, and featured ordering.
- Maker: public display name, biography, optional portrait and approved public links. Record internal permission-to-publish confirmation separately from public content. Keep vendor costs and private contact information private.
- Story: add/remove/duplicate/reorder sections; move-up/down controls work with keyboard and touch. Drag-and-drop is optional, not required.
- Preview and publish: desktop/mobile previews use the actual public renderer. Preview purchasing controls are disabled.

Supported story blocks:

| Block | Editable content |
| --- | --- |
| Wide image | Image, alt text, optional caption, fit/focal setting |
| Image with text | Heading, body, square image, alt text, left/right placement |
| Text | Heading and limited formatted body |
| Feature grid | Small set of titled descriptions, optional images |
| Video | Approved provider URL, title, optional poster; no arbitrary iframe code |
| Specifications | Label/value rows |
| Components used | Optional existing product references and quantities |

Component links are informational and individually purchasable through the normal shop; no automatic kit/cart bundle. Hide public links to inactive components while preserving the admin reference.

## Publication and data model

Store an Innovation project with ID, unique product reference, stable unique slug, draft content, nullable published content snapshot, publication state/timestamp, audit fields, and optimistic version. One product may have at most one project, including drafts. A project cannot be reassigned to a different product after first publication.

Use versioned, validated structured JSON for editorial content, including maker fields and ordered typed sections. A version-1 schema enables safe validation and future evolution; exact Java/DB representation is left to implementation. Do not persist rendered HTML as the source of truth.

- Save Draft changes only editorial draft content. Existing public content remains unchanged.
- Publish validates and atomically replaces the published snapshot, including gallery fields and featured settings. Public gallery/detail APIs read only that snapshot plus live public product data.
- Price, stock, and active status always come from Product, including while editorial draft changes are pending.
- Unpublish removes the public showcase and its gallery entry without deleting the product or orders.
- Inactive or missing linked products suppress public showcases; zero stock does not suppress them.
- Keep a slug stable after its first publication to avoid broken links. Editable slug is allowed before first publication, with uniqueness enforced on save/publish.
- No revision-history UI or hard deletion in the initial release. Optimistic concurrency returns a conflict when another admin has saved newer changes.

Publication requires an active linked product with a positive selling price and valid commerce configuration; title, summary, maker name, creator permission confirmation, and READY cover/hero media. Stock may be zero. Validate required fields for each included block, safe links, bounds on text/section counts, and referenced products/media. Failed validation leaves the existing published version intact.

Public API proposal: paginated `GET /api/innovation` and `GET /api/innovation/{slug}`. Unknown/unpublished/inactive-product showcases return 404. Admin API under `/api/admin/innovation` supports list/read/create/save draft/preview/publish/unpublish, all enforced server-side as SUPER_ADMIN. Use dedicated public DTOs that exclude draft data, internal permission notes, vendor details, and costs.

## Media, security, and sharing

Reuse image storage/resize processing with dedicated Innovation media ownership so unpublished editorial images do not appear in an ordinary product gallery. Uploads may be publicly accessible assets under the existing storage model; drafts are not a confidential file vault. Public metadata APIs must still never expose draft-only media references.

Allow selecting/reusing existing authorized product images. Track references from both draft and published snapshots and prevent deleting referenced images; extend existing deletion checks where necessary. A new image being processed gets a progress/failure state; required images must be READY before publication. Do not add large video-file hosting in this release; use validated YouTube/Vimeo links with click-to-play embeds.

Use limited safe text formatting, reject arbitrary HTML/scripts, restrict URL schemes and video providers, enforce request/media limits, and use existing upload protections. Customer previews cannot fetch admin draft data. Creator consent is an internal admin checkbox, not a public legal agreement generator.

Set page title/description and canonical showcase URL. Reuse the existing product share controller pattern if social crawlers need server-readable metadata; validate actual share previews before claiming support. Serve responsive image sizes, lazy-load below-the-fold media, reserve dimensions, support alt text and keyboard navigation, and avoid autoplay video or mandatory motion.

## Delivery sequence

1. Foundation: schema, project/content validation, publication snapshots, role-protected APIs, public queries, and media ownership/reference handling.
2. Storefront: navigation, gallery, reusable section renderer, maker presentation, responsive layouts, and public routing.
3. Admin: product linking/creation handoff, price/stock editing access, section editor, media controls, preview, publish/unpublish, and conflict handling.
4. Commerce integration: quantity/add-to-cart, Buy Now selection handoff, login return, product-to-showcase discovery links, and availability handling.
5. Verification and release preparation: tests, mobile/desktop review, sharing metadata, SQL/deployment notes, and creation of real content by the admin.

## Acceptance and verification

- A super admin can create a gadget with required supplier/commerce details, add its price and stock, compose a showcase, preview it, and publish it without developer changes.
- At least two projects with different section sequences render correctly on desktop and mobile.
- Saving a draft edit cannot change the currently published page; publish makes all editorial changes visible together.
- Ordinary ADMIN/customer/anonymous accounts cannot mutate projects or read drafts. Direct API access must enforce this.
- Unpublished or inactive-product showcases cannot leak through list/detail APIs, search mappings, or preview routes.
- Product price changes appear consistently on gallery/detail/cart; checkout rejects stale availability and never trusts client prices.
- Buy Now preserves other cart items and only selects the intended gadget. Failed add-to-cart does not navigate to a successful-looking checkout.
- Mixed component/gadget carts use existing tax, delivery, coupon, payment, stock, and order behavior. Verify an order lifecycle through sandbox/mocked payments; no live purchases during development.
- Required image processing failures, invalid URLs, slug conflicts, concurrent edits, unpublish, zero stock, login return, and deleted/inactive related components have explicit coverage.
- Run focused backend integration tests, existing relevant cart/product/checkout regressions, frontend tests/build/lint, and browser checks at mobile/desktop widths. Record pre-existing failures separately.

## Builder discretion and boundaries

Implementation may choose component names, precise visual styling within current branding, JSON serialization details, reasonable documented input limits, and pagination sizes. Reuse established repository conventions and avoid unrelated refactors.

Actual maker names, product claims, prices, stock, supplier agreements, photographs, and biographies must be supplied by the store. No public demo products or fabricated collaborations. The companion implementation plan records the delivered code and verification; production deployment remains a separate step.
