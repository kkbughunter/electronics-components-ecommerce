import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  getHomePathByRole,
  hasAnyRole,
  isAuthenticated,
} from "../../../core/auth/session";
import mainBannerApi from "../../../core/api/mainBannerApi";
import homeSliderApi from "../../../core/api/homeSliderApi";
import ClientTopNav from "../components/ClientTopNav";
import StoreFooter from "../components/StoreFooter";
import StoreIcon from "../components/StoreIcon";
import ProductImage from "../components/ProductImage";
import ProductCard from "../components/ProductCard";
import CategoryBrowser from "../components/CategoryBrowser";
import PromotionCarousel from "../components/PromotionCarousel";
import useClientCategories from "../hooks/useClientCategories";
import useClientProducts from "../hooks/useClientProducts";
import useCart from "../hooks/useCart";
import CardRail from "../components/CardRail";
import innovationApi from "../../innovation/api";
import { imageUrl, money, themeStyle } from "../../innovation/model";
import ourProductsApi from "../../our-products/api";
import OurProductTile from "../../our-products/OurProductTile";
import useSeo from "../../../core/seo/useSeo";

const normalizeBanners = (payload) =>
  Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.content)
      ? payload.content
      : payload?.mainBannerId
        ? [payload]
        : [];
const scrollToProducts = () =>
  document
    .getElementById("products")
    ?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
      block: "start",
    });

export default function ClientHomeView() {
  const navigate = useNavigate();
  const location = useLocation();
  const authenticated = isAuthenticated();
  const customer = authenticated && hasAnyRole(["USER"]);
  const {
    filters,
    products,
    pageMeta,
    isLoading,
    error,
    updateCategory,
    clearFilters,
    goToPage,
    refresh,
  } = useClientProducts();
  const { categories, isLoading: loadingCategories } = useClientCategories();
  const {
    cartCount,
    isMutatingCart,
    error: cartError,
    success: cartSuccess,
    addToCart,
  } = useCart({ enabled: customer });
  const [innovations, setInnovations] = useState([]);
  const [ourProducts, setOurProducts] = useState([]);
  const [banners, setBanners] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [showAllCollections, setShowAllCollections] = useState(false);
  const filtered = Boolean(filters.q || filters.categoryId);
  const isSearchPage = location.pathname === "/search";
  const category = categories.find(
    (item) => String(item.categoryId) === filters.categoryId,
  );
  const rootCategories = categories.filter(item => item.parentCategoryId == null);
  const hasSubcategories = Boolean(category && categories.some(item => String(item.parentCategoryId) === String(category.categoryId)));

  // Home and category pages are indexed; search results and the signed-in home are not.
  const pageSuffix = filters.page ? `&page=${filters.page}` : "";
  useSeo(
    location.pathname.startsWith("/client") || filters.q
      ? { noindex: true, ...(filters.q ? { title: `Search results for “${filters.q}” | Villpo Store` } : {}) }
      : filters.categoryId
        ? category
          ? {
            title: `Buy ${category.categoryName} Online in India at Best Price | Villpo Store`,
            description: `Shop ${category.categoryName} online at the best prices from Villpo Store. Genuine parts for makers, students and industries with delivery across India.`,
            path: `/search?category=${category.categoryId}${pageSuffix}`,
          }
          : null
        : location.pathname === "/search"
          ? { title: "All Electronic Components – Buy Online in India | Villpo Store", path: `/search${pageSuffix ? `?${pageSuffix.slice(1)}` : ""}` }
          : { path: "/" },
  );

  useEffect(() => {
    if (filtered || isSearchPage) return;
    let active = true;
    innovationApi.list({ page: 0, size: 12 }).then(data => {
      if (active) setInnovations(data.items || []);
    }).catch(() => { if (active) setInnovations([]); });
    ourProductsApi.list({ limit: 12 }).then(items => {
      if (active) setOurProducts(items || []);
    }).catch(() => { if (active) setOurProducts([]); });
    return () => { active = false; };
  }, [filtered, isSearchPage]);

  // Pinned categories' product rails come first, in pin order; other rails keep their order.
  const pinRank = new Map(categories.filter(item => item.pinOrder != null).map(item => [String(item.categoryId), item.pinOrder]));
  const collections = Object.values(products.reduce((groups, product) => {
    const key = product.categoryId || product.categoryName || 'components';
    if (!groups[key]) groups[key] = { title: product.categoryName || 'Explore components', categoryId: product.categoryId, products: [] };
    groups[key].products.push(product);
    return groups;
  }, {}))
    .sort((a, b) => (pinRank.get(String(a.categoryId)) ?? Infinity) - (pinRank.get(String(b.categoryId)) ?? Infinity))
    .slice(0, 2);
  const collectionRow = index => {
    const collection = collections[index];
    if (filtered || isSearchPage || isLoading || error || !collection) return null;
    return <CardRail title={collection.title} eyebrow="FIND YOUR NEXT COMPONENT" href={collection.categoryId ? `/search?category=${collection.categoryId}` : '/search'}>
      {collection.products.map(product => <ProductCard key={product.productId} product={product} />)}
    </CardRail>;
  };

  useEffect(() => {
    let active = true;
    const load = async () => {
      const [main, sliders] = await Promise.allSettled([
        mainBannerApi.getActiveMainBanners(),
        homeSliderApi.getActiveSliders(),
      ]);
      let next =
        main.status === "fulfilled"
          ? normalizeBanners(main.value?.data?.data)
          : [];
      if (!next.length) {
        try {
          const response = await mainBannerApi.getActiveMainBanner();
          next = normalizeBanners(response?.data?.data);
        } catch {
          /* Optional campaigns don't block shopping. */
        }
      }
      if (!active) return;
      setBanners(next.filter((item) => item.isActive !== false));
      setCampaigns(
        sliders.status === "fulfilled" &&
          Array.isArray(sliders.value?.data?.data)
          ? sliders.value.data.data.filter((item) => item.isActive !== false)
          : [],
      );
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  // Changing the category, page or filters removes the hero, banners and collections above the
  // catalog, so scroll once that render is on screen: a scroll started on click aims at the old
  // position and lands at the bottom of the now shorter page.
  const scrollAfterChange = useRef(false);
  const showProducts = () => { scrollAfterChange.current = true; };
  useEffect(() => {
    if (!scrollAfterChange.current) return;
    scrollAfterChange.current = false;
    scrollToProducts();
  }, [filters.categoryId, filters.page, filters.q]);

  useEffect(() => {
    if (!location.hash) return;
    const timer = window.setTimeout(
      () =>
        document
          .getElementById(location.hash.slice(1))
          ?.scrollIntoView({ block: "start" }),
      100,
    );
    return () => window.clearTimeout(timer);
  }, [location.hash]);

  const add = async (id) => {
    if (!customer) {
      navigate(authenticated ? getHomePathByRole() : "/login");
      return;
    }
    await addToCart(id);
  };
  const openCampaign = (target) => {
    const url = String(target || "").trim();
    if (/^https?:\/\//i.test(url)) {
      window.location.assign(url);
      return;
    }
    if (url.startsWith("/") && !url.startsWith("//")) {
      navigate(url);
      return;
    }
    scrollToProducts();
  };
  const selectCategory = (id) => {
    // Re-selecting the current category changes nothing, so scroll right away.
    if ((id == null ? "" : String(id)) === filters.categoryId) scrollToProducts();
    else showProducts();
    updateCategory(id == null ? "" : String(id));
  };

  return (
    <div className="storefront">
      <ClientTopNav
        showSearch
        searchValue={filters.q}
        onSearchSubmit={(query) => navigate(query ? `/search?q=${encodeURIComponent(query)}` : "/search")}
        cartCount={customer ? cartCount : null}
      />
      <main id="main-content" className="store-container" tabIndex="-1">
        {!filtered && !isSearchPage && (banners.length > 0 ? (
          <PromotionCarousel hero onOpen={openCampaign} slides={banners.map((item) => ({
            id: item.mainBannerId,
            imageUrl: item.imageUrl,
            eyebrow: item.badgeText || item.subheadline,
            title: item.headline,
            description: item.description,
            ctaLabel: item.primaryCtaLabel,
            targetUrl: item.primaryCtaUrl,
            secondaryCtaLabel: item.secondaryCtaLabel,
            secondaryCtaUrl: item.secondaryCtaUrl,
          }))} />
        ) : (
          <section className="store-hero" aria-label="Welcome to Villpo">
            <div className="store-hero-copy">
              <p className="store-eyebrow"><span />FOR THE MAKERS. THE THINKERS. THE BUILDERS.</p>
              <h1>Your next big idea.<br /><em>Starts with a small part.</em></h1>
              <p className="store-hero-description">
                Boards, sensors, modules and everything in between. Bring your next project to life, one component at a time.
              </p>
              <div className="store-hero-actions">
                <button type="button" className="store-button" onClick={scrollToProducts}>
                  Explore components<StoreIcon name="arrow" />
                </button>
                <a href="#categories" className="store-text-link">Browse categories</a>
              </div>
            </div>
            <div className="store-hero-visual">
              <div className="store-circuit" aria-hidden="true">
                <div className="store-circuit-ring ring-one" />
                <div className="store-circuit-ring ring-two" />
                <div className="store-circuit-line line-one" />
                <div className="store-circuit-line line-two" />
                <span className="store-circuit-label label-one">CREATE. CONNECT. BUILD.</span>
                <div className="store-chip"><StoreIcon name="chip" /><span>IDEAS<br />START HERE</span></div>
                <span className="store-circuit-label label-two"><span /> READY FOR YOUR NEXT PROJECT</span>
              </div>
            </div>
          </section>
        ))}

        {!filtered && !isSearchPage && innovations.length > 0 && <CardRail title="Explore Innovation" eyebrow="ORIGINAL IDEAS. BUILT BY MAKERS." href="/innovation">
          {innovations.map(project => <Link className="store-innovation-card" style={themeStyle(project.content.themeColor)} key={project.id} to={`/innovation/${project.slug}`}>
            <ProductImage src={imageUrl(project.media, project.content.coverImageId)} alt={project.content.coverAlt || project.content.title} width="400" height="300" />
            <div className="store-innovation-card-copy"><small>By {project.content.makerName}</small><h3>{project.content.title}</h3><p>{project.content.summary}</p><strong>{money(project.product.price)}</strong><span>{project.product.stockQuantity > 0 ? 'Explore project ?' : 'Out of stock ? Explore project'}</span></div>
          </Link>)}
        </CardRail>}

        {!filtered && !isSearchPage && ourProducts.length > 0 && <CardRail title="Our Products" eyebrow="DESIGNED & MANUFACTURED BY US" href="/our-products">
          {ourProducts.flatMap(item => (item.variants?.length > 1
            ? item.variants.map(v => <OurProductTile key={`${item.id}-${v.productId}`} item={item} variant={v} />)
            : [<OurProductTile key={item.id} item={item} />]))}
        </CardRail>}

        {!isSearchPage && !filters.categoryId && <section id="categories" className="store-section store-categories">
          <div className="store-section-heading">
            <div>
              <p className="store-eyebrow">FIND YOUR BUILDING BLOCKS</p>
              <h2>Our collections</h2>
            </div>
            <button type="button" className="store-text-link" onClick={() => setShowAllCollections(!showAllCollections)} aria-expanded={showAllCollections}>
              {showAllCollections ? "Show less" : "View all"} <StoreIcon name="arrow" />
            </button>
          </div>
          <div className="store-collections" aria-busy={loadingCategories}>
            <button type="button" className="store-collection store-all-products" aria-pressed={!filters.categoryId} onClick={() => selectCategory(null)}>
              <span className="store-collection-art"><StoreIcon name="grid" /></span>
              <span>All Products</span>
            </button>
            {loadingCategories ? Array.from({ length: 5 }, (_, index) => <div key={index} className="store-collection-skeleton" />) :
              (showAllCollections ? rootCategories : rootCategories.slice(0, 5)).map((item, index) => (
                <button type="button" key={item.categoryId ?? item.categoryName} className="store-collection" aria-pressed={String(item.categoryId) === filters.categoryId} onClick={() => selectCategory(item.categoryId)}>
                  <span className={`store-collection-art collection-color-${index % 6}`}>
                    {item.categoryImageUrl ? <ProductImage src={item.categoryImageUrl} alt="" /> : <StoreIcon name={/sensor|wireless/i.test(item.categoryName) ? "bolt" : /tool|hardware/i.test(item.categoryName) ? "box" : /craft/i.test(item.categoryName) ? "grid" : "chip"} />}
                  </span>
                  <span>{item.categoryName}</span>
                </button>
              ))}
          </div>
          {!loadingCategories && !categories.length && <p className="store-collection-empty">Our collections are being updated. Explore all components below.</p>}
        </section>}

        {collectionRow(0)}

        <section id="products" className="store-section store-catalog">
          {filters.categoryId && <CategoryBrowser categories={categories} category={category} loading={loadingCategories} />}
          <div className="store-section-heading">
            <div>
              <h2>
                {filters.q
                  ? `Results for “${filters.q}”`
                  : category ? `Products in ${category.categoryName}` : "Small parts. Big possibilities."}
              </h2>
            </div>
            <span className="store-result-count" aria-live="polite">
              {isLoading
                ? "Finding components…"
                : error
                  ? "Catalog unavailable"
                  : `${pageMeta.totalElements} products`}
            </span>
          </div>
          <div className="store-catalog-toolbar">
            <div>
              <StoreIcon name="grid" />
              <span>{category?.categoryName || "All components"}</span>
              {filtered && (
                <button
                  type="button"
                  className="store-clear-filters"
                  onClick={clearFilters}
                >
                  Clear filters <StoreIcon name="close" />
                </button>
              )}
            </div>
            <span>{filters.q ? "Best matches first" : "Find it. Build it. Make it yours."}</span>
          </div>
          {(cartError || cartSuccess) && (
            <p
              role={cartError ? "alert" : "status"}
              className={`store-notice ${cartError ? "is-error" : ""}`}
            >
              {cartError || cartSuccess}
              {cartSuccess && (
                <Link to="/client/cart">
                  View cart <StoreIcon name="arrow" />
                </Link>
              )}
            </p>
          )}
          {isLoading ? (
            <div
              className="store-product-grid"
              aria-label="Loading products"
              aria-busy="true"
            >
              {Array.from({ length: 8 }, (_, i) => (
                <div className="store-product-skeleton" key={i}>
                  <div />
                  <span />
                  <span />
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="store-empty" role="alert">
              <StoreIcon name="help" />
              <h3>We couldn’t load the catalog</h3>
              <p>{error}</p>
              <button className="store-button" type="button" onClick={refresh}>
                Try again <StoreIcon name="arrow" />
              </button>
            </div>
          ) : products.length ? (
            <div className="store-product-grid">
              {products.map((product) => (
                <ProductCard
                  key={product.productId}
                  product={product}
                  onAddToCart={add}
                  isAddingToCart={isMutatingCart}
                />
              ))}
            </div>
          ) : hasSubcategories && !filters.q ? (
            <p className="rounded-xl bg-slate-50 p-5 text-sm text-slate-600">Choose a subcategory above to browse its products.</p>
          ) : (
            <div className="store-empty">
              <StoreIcon name="search" />
              <h3>
                {filtered
                  ? "No components found"
                  : "The next build is on its way"}
              </h3>
              <p>
                {filtered
                  ? "Try a shorter part name, fewer keywords, or clear the category filter."
                  : "Our catalog is being updated. Check back soon."}
              </p>
              <button
                type="button"
                className="store-button"
                onClick={filtered ? clearFilters : refresh}
              >
                {filtered ? "Clear filters" : "Refresh catalog"}
                <StoreIcon name="arrow" />
              </button>
            </div>
          )}
          {!isLoading && !error && pageMeta.totalPages > 1 && (
            <nav className="store-pagination" aria-label="Product pages">
              <button
                type="button"
                disabled={pageMeta.first}
                onClick={() => {
                  showProducts();
                  goToPage(filters.page - 1);
                }}
              >
                Previous
              </button>
              <span>
                Page {pageMeta.page + 1} of {pageMeta.totalPages}
              </span>
              <button
                type="button"
                disabled={pageMeta.last}
                onClick={() => {
                  showProducts();
                  goToPage(filters.page + 1);
                }}
              >
                Next <StoreIcon name="arrow" />
              </button>
            </nav>
          )}
        </section>

        {collectionRow(1)}

        <section id="featured" className="store-section">
          {campaigns.length > 0 && (
            <PromotionCarousel onOpen={openCampaign} slides={campaigns.map((item) => ({
              id: item.homeSliderId,
              imageUrl: item.imageUrl,
              eyebrow: item.subtitle,
              title: item.title,
              description: item.description,
              ctaLabel: item.ctaLabel || "Explore collection",
              targetUrl: item.targetUrl,
            }))} />
          )}
          <div className="store-project-callout">
            <span className="store-project-icon">
              <StoreIcon name="bolt" />
            </span>
            <div>
              <p className="store-eyebrow">FROM “WHAT IF” TO “IT WORKS”</p>
              <h2>Your workbench is waiting.</h2>
              <p>Find the components for your next bright idea.</p>
            </div>
            <button
              type="button"
              className="store-button"
              onClick={() => {
                if (filtered) {
                  showProducts();
                  clearFilters();
                } else scrollToProducts();
              }}
            >
              Let’s build something <StoreIcon name="arrow" />
            </button>
          </div>
        </section>
      </main>
      <StoreFooter />
    </div>
  );
}
