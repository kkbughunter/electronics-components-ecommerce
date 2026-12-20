import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import useSeo, { absoluteUrl, clip, sentences, summary } from '../../core/seo/useSeo';
import { IN_HOUSE_BRAND, breadcrumbJsonLd, graph, productGroupJsonLd, productJsonLd } from '../../core/seo/structuredData';
import { idFromSlug, ourProductPath } from '../../core/utils/slug';
import ClientTopNav from '../client/components/ClientTopNav';
import StoreFooter from '../client/components/StoreFooter';
import ProductImage from '../client/components/ProductImage';
import ProductCard from '../client/components/ProductCard';
import CardRail from '../client/components/CardRail';
import LowStockNotice from '../client/components/LowStockNotice';
import StoreIcon from '../client/components/StoreIcon';
import cartApi from '../../core/api/cartApi';
import productApi from '../../core/api/productApi';
import { getHomePathByRole, hasAnyRole, isAuthenticated } from '../../core/auth/session';
import getApiErrorMessage from '../../core/utils/apiError';
import api from './api';
import { chooseValue, compactCount, imageSrc, mediaItems, money, pickVariant, savePercent, swatchImage, valueState, variantGallery } from './model';
import OurProductTile from './OurProductTile';
import './ourProducts.css';

function Stars({ value, size = 14 }) {
  const rating = Math.max(0, Math.min(5, Number(value) || 0));
  return <span className="op-stars" style={{ '--op-star-size': `${size}px` }} aria-label={`${rating.toFixed(1)} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map(star => <span key={star} aria-hidden="true" className={rating >= star - 0.25 ? 'is-on' : rating >= star - 0.75 ? 'is-half' : ''}>★</span>)}
  </span>;
}

function Paragraphs({ text }) {
  return (text || '').split(/\n\s*\n/).filter(Boolean).map((para, i) => <p key={i}>{para}</p>);
}

/** Large stage with arrows and a thumbnail strip, like the store's product gallery; the video is one of the thumbnails. */
function ProductGallery({ items, name, resetKey, badge }) {
  const images = items.filter(item => item.type === 'image');
  const firstPhoto = Math.max(0, items.findIndex(item => item.type === 'image'));
  // Showing a new variant goes back to its first photo without an effect.
  const [pick, setPick] = useState({ key: resetKey, index: null });
  const [playing, setPlaying] = useState(null);
  const [viewer, setViewer] = useState(null);
  const index = pick.key === resetKey && pick.index != null && pick.index < items.length ? pick.index : firstPhoto;
  const show = next => { setPick({ key: resetKey, index: (next + items.length) % items.length }); setPlaying(null); };
  const current = items[index];

  useEffect(() => {
    if (viewer == null) return undefined;
    const onKey = event => {
      if (event.key === 'Escape') setViewer(null);
      if (event.key === 'ArrowRight') setViewer(i => (i + 1) % images.length);
      if (event.key === 'ArrowLeft') setViewer(i => (i - 1 + images.length) % images.length);
    };
    window.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = previousOverflow; };
  }, [viewer, images.length]);

  return <div className="op-gallery">
    <div className={`op-stage ${current?.type === 'video' ? 'is-video' : ''}`}>
      {!current && <div className="op-stage-empty"><ProductImage src={undefined} alt="" /></div>}
      {current?.type === 'image' && <button type="button" className="op-stage-photo" onClick={() => setViewer(images.indexOf(current))} aria-label={`Enlarge photo ${images.indexOf(current) + 1} of ${images.length}`}>
        <ProductImage src={imageSrc(current.image)} alt={`${name} photo ${images.indexOf(current) + 1}`} loading="eager" />
      </button>}
      {current?.type === 'video' && <div className={`op-video is-${current.orientation}`}>
        {playing === current.key
          ? <iframe src={`${current.embed}?autoplay=1`} title={`${name} video`} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
          : <button type="button" onClick={() => setPlaying(current.key)} aria-label={`Play ${name} video`}>
              {images[0] && <ProductImage src={imageSrc(images[0].image, 'medium')} alt="" />}
              <span className="op-play" aria-hidden="true">▶</span>
            </button>}
      </div>}
      {badge && <span className="op-stage-badge">{badge}</span>}
      {items.length > 1 && <>
        <button type="button" className="op-stage-arrow is-left" aria-label="Previous" onClick={() => show(index - 1)}>‹</button>
        <button type="button" className="op-stage-arrow is-right" aria-label="Next" onClick={() => show(index + 1)}>›</button>
        <p className="op-stage-count">{index + 1} / {items.length}</p>
      </>}
    </div>
    {items.length > 1 && <div className="op-thumbs" role="group" aria-label="Product photos and video">
      {items.map((item, i) => <button key={item.key} type="button" aria-pressed={i === index} onClick={() => show(i)}
        className={`op-thumb ${item.type === 'video' ? 'is-video' : ''}`}
        aria-label={item.type === 'video' ? 'Show video' : `Show photo ${images.indexOf(item) + 1}`}>
        <ProductImage src={imageSrc(item.type === 'video' ? images[0]?.image : item.image, 'thumb')} alt="" />
        {item.type === 'video' && <span className="op-thumb-play" aria-hidden="true">▶</span>}
      </button>)}
    </div>}

    {viewer != null && images[viewer] && <div className="op-viewer" role="dialog" aria-modal="true" aria-label={`${name} photos`} onClick={() => setViewer(null)}>
      <button type="button" className="op-viewer-close" aria-label="Close" onClick={() => setViewer(null)}>✕</button>
      {images.length > 1 && <button type="button" className="op-viewer-nav is-left" aria-label="Previous photo" onClick={e => { e.stopPropagation(); setViewer((viewer - 1 + images.length) % images.length); }}>‹</button>}
      <img src={imageSrc(images[viewer].image)} alt={`${name} photo ${viewer + 1}`} onClick={e => e.stopPropagation()} />
      {images.length > 1 && <button type="button" className="op-viewer-nav is-right" aria-label="Next photo" onClick={e => { e.stopPropagation(); setViewer((viewer + 1) % images.length); }}>›</button>}
      <p className="op-viewer-count">{viewer + 1} / {images.length}</p>
    </div>}
  </div>;
}

/** Marketplace-style banner section ("From the manufacturer"): wide photos with a heading and text. */
function StorySection({ title, blocks, name }) {
  if (!blocks?.length) return null;
  return <section className="op-section op-story" aria-labelledby="op-story-heading">
    <h2 id="op-story-heading">{title}</h2>
    <div className="op-story-blocks">{blocks.map((block, i) => {
      const photo = block.image && <div className="op-story-photo"><ProductImage src={imageSrc(block.image)} alt={block.title || `${name}, feature ${i + 1}`} /></div>;
      const copy = (block.title || block.text) && <div className="op-story-copy">
        {block.title && <h3>{block.title}</h3>}
        {block.text && <p>{block.text}</p>}
      </div>;
      return <article key={i} className={`op-story-block is-${String(block.layout).toLowerCase()} is-${String(block.theme).toLowerCase()} ${photo ? '' : 'no-photo'}`}>
        {photo}{copy}
      </article>;
    })}</div>
  </section>;
}

function VariantPicker({ options, variants, selected, onSelect }) {
  if (!options?.length || !selected) return null;
  return <div className="op-variants">{options.map((option, index) => {
    // Values with photos (usually colours) show a picture swatch, like a marketplace.
    const swatches = option.values.map(value => swatchImage(variants, selected, index, value));
    const pictures = swatches.some(Boolean);
    return <fieldset key={option.name} className="op-option">
      <legend>{option.name}: <strong>{selected.values[index]}</strong></legend>
      <div className={`op-option-values ${pictures ? 'has-pictures' : ''}`}>{option.values.map((value, i) => {
        const state = value === selected.values[index] ? 'available' : valueState(variants, selected, index, value);
        return <button key={value} type="button" aria-pressed={value === selected.values[index]}
          className={`op-option-value ${pictures ? 'is-picture' : ''} ${state === 'available' ? '' : `is-${state}`}`}
          title={state === 'soldout' ? 'Out of stock' : state === 'missing' ? `Not available with the current ${options.filter((_, j) => j !== index).map(o => o.name).join(' and ') || 'choice'}` : undefined}
          onClick={() => onSelect(chooseValue(variants, selected, index, value))}>
          {pictures && <span className="op-swatch-image" aria-hidden="true">
            {swatches[i] ? <ProductImage src={imageSrc(swatches[i], 'thumb')} alt="" /> : <span className="op-swatch-none">{value.slice(0, 2)}</span>}
          </span>}
          <span className="op-swatch-label">{value}</span>
        </button>;
      })}</div>
    </fieldset>;
  })}</div>;
}

function Reviews({ product, variantName, returnPath, onSaved }) {
  const customer = hasAnyRole(['USER']);
  const canRead = hasAnyRole(['USER', 'SUPER_ADMIN']);
  const [data, setData] = useState(null), [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [form, setForm] = useState({ rating: 5, title: '', description: '' });
  const [saving, setSaving] = useState(false), [message, setMessage] = useState('');
  const [showAll, setShowAll] = useState(false);
  const loading = canRead && !data && !error;

  useEffect(() => {
    if (!canRead) return undefined;
    let active = true;
    productApi.getProductReviews(product.productId).then(r => {
      if (!active) return;
      const result = r.data.data;
      setData(result); setError('');
      if (result?.currentUserReview) setForm({ rating: result.currentUserReview.rating, title: result.currentUserReview.title, description: result.currentUserReview.description });
    }).catch(err => { if (active) setError(getApiErrorMessage(err, 'Unable to load reviews.')); });
    return () => { active = false; };
  }, [canRead, product.productId, reloadKey]);

  const submit = async event => {
    event.preventDefault();
    setSaving(true); setError(''); setMessage('');
    try {
      await productApi.saveProductReview(product.productId, { rating: Number(form.rating), title: form.title.trim(), description: form.description.trim() });
      setMessage('Thanks! Your review has been saved.');
      setReloadKey(k => k + 1); onSaved?.();
    } catch (err) { setError(getApiErrorMessage(err, 'Unable to save your review.')); }
    finally { setSaving(false); }
  };

  const reviews = data?.reviews || [];
  const count = Number(product.reviewCount || 0);
  const visible = showAll ? reviews : reviews.slice(0, 4);
  return <section className="op-section op-reviews" id="reviews" aria-labelledby="op-reviews-heading">
    <aside className="op-rating-summary">
      <h2 id="op-reviews-heading">Customer reviews</h2>
      {variantName && <p className="op-muted op-review-variant">For {variantName}</p>}
      {count
        ? <div className="op-rating-big"><strong>{Number(product.averageRating || 0).toFixed(1)}</strong><div><Stars value={product.averageRating} size={18} /><small>{count.toLocaleString('en-IN')} {count === 1 ? 'review' : 'reviews'}</small></div></div>
        : <p className="op-muted op-no-rating">No ratings yet. Be the first to review after buying.</p>}
      {reviews.length > 0 && <div className="op-rating-bars">{[5, 4, 3, 2, 1].map(star => {
        const n = reviews.filter(r => Number(r.rating) === star).length;
        const pct = reviews.length ? Math.round(n / reviews.length * 100) : 0;
        return <div key={star} className="op-rating-bar"><span>{star} ★</span><div><i style={{ width: `${pct}%` }} /></div><span>{pct}%</span></div>;
      })}</div>}
    </aside>
    <div className="op-review-body">
      {!canRead && <p className="op-muted"><Link to={`/login?returnTo=${encodeURIComponent(returnPath)}`} className="op-link">Sign in</Link> to read verified customer reviews.</p>}
      {loading && <p role="status" className="op-muted">Loading reviews…</p>}
      {error && <p role="alert" className="op-error">{error}</p>}
      {message && <p role="status" className="op-success">{message}</p>}
      {canRead && !loading && !reviews.length && !error && <p className="op-muted">No reviews yet.{customer && !data?.canReview && ' Reviews open to customers who bought this product.'}</p>}
      <div className="op-review-list">{visible.map(review => <article key={review.reviewId} className="op-review">
        <header><span className="op-avatar" aria-hidden="true">{(review.reviewerLabel || 'C').slice(0, 1).toUpperCase()}</span><strong>{review.reviewerLabel || 'Customer'}</strong><span className="op-verified">Verified purchase</span></header>
        <div className="op-review-meta"><Stars value={review.rating} size={13} /><time>{review.createdDt ? new Date(review.createdDt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : ''}</time></div>
        <h3>{review.title}</h3><p>{review.description}</p>
      </article>)}</div>
      {reviews.length > 4 && <button type="button" className="op-link-button" onClick={() => setShowAll(!showAll)}>{showAll ? 'Show fewer reviews' : `See all ${reviews.length} reviews`}</button>}
      {data?.canReview && <form className="op-review-form" onSubmit={submit}>
        <h3>{data.currentUserReview ? 'Update your review' : 'Rate this product'}</h3>
        <div className="op-star-input" role="radiogroup" aria-label="Your rating">{[1, 2, 3, 4, 5].map(star => <label key={star} className={star <= Number(form.rating) ? 'is-on' : ''}><input type="radio" name="op-rating" value={star} checked={Number(form.rating) === star} onChange={() => setForm(f => ({ ...f, rating: star }))} /><span aria-hidden="true">★</span><span className="sr-only">{star} stars</span></label>)}</div>
        <input required maxLength={120} placeholder="Review title" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
        <textarea required maxLength={2000} rows={4} placeholder="Describe your experience" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
        <button type="submit" className="op-submit" disabled={saving}>{saving ? 'Saving…' : 'Post review'}</button>
      </form>}
    </div>
  </section>;
}

export default function OurProductDetail() {
  // The URL is "/our-products/<name>-<id>" (older links are just the id); the id may be any variant's product id.
  const { productId: productParam } = useParams();
  const productId = idFromSlug(productParam) ?? productParam;
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [shareNote, setShareNote] = useState('');
  const [response, setResponse] = useState({ key: null, data: null, error: '' });
  const [others, setOthers] = useState([]), [relatedState, setRelatedState] = useState({ key: null, items: [] });
  const [busy, setBusy] = useState(false), [cartError, setCartError] = useState(''), [cartSuccess, setCartSuccess] = useState('');
  const [expanded, setExpanded] = useState(false);

  const current = response.key === productId;
  const data = current ? response.data : null;
  const error = current ? response.error : '';
  const reload = useCallback(() => api.detail(productId).then(result => setResponse({ key: productId, data: result, error: '' })).catch(() => {}), [productId]);

  useEffect(() => {
    let active = true;
    api.detail(productId).then(result => { if (active) setResponse({ key: productId, data: result, error: '' }); })
      .catch(err => { if (active) setResponse({ key: productId, data: null, error: err.response?.status === 404 ? 'This product is not available.' : 'Unable to load this product. Please try again.' }); });
    api.list({ limit: 13 }).then(list => { if (active) setOthers(list || []); }).catch(() => { if (active) setOthers([]); });
    return () => { active = false; };
  }, [productId]);

  const categoryId = data?.product?.categoryId;
  useEffect(() => {
    if (!categoryId) return undefined;
    let active = true;
    productApi.getActiveProductsByCategory(categoryId, { page: 0, size: 13 })
      .then(r => { if (active) setRelatedState({ key: categoryId, items: r.data.data?.content || [] }); })
      .catch(() => { if (active) setRelatedState({ key: categoryId, items: [] }); });
    return () => { active = false; };
  }, [categoryId]);
  const related = relatedState.key === categoryId ? relatedState.items : [];

  const product = data?.product;
  const variants = data?.variants || [];
  // A link to a specific variant (cart, catalog redirect) preselects it; the page's own link picks the first in stock.
  const selected = pickVariant(variants, searchParams.get('variant'), data && productId !== String(data.productId) ? productId : null);
  const selectVariant = variant => {
    setCartError(''); setCartSuccess('');
    setSearchParams(params => { const next = new URLSearchParams(params); next.set('variant', variant.productId); return next; }, { replace: true, preventScrollReset: true });
  };
  const hasOptions = (data?.options?.length || 0) > 0;
  const stock = Number(selected ? selected.stockQuantity : product?.stockQuantity) || 0;
  const available = (selected ? selected.isActive !== false : product?.isActive) && stock > 0;
  const comingSoon = Boolean(data?.comingSoon);
  const orderable = available && !comingSoon;
  const buyProductId = selected?.productId ?? product?.productId;
  const canonicalPath = data ? ourProductPath(data) : null;
  const returnPath = canonicalPath ? `${canonicalPath}${hasOptions && buyProductId != null ? `?variant=${buyProductId}` : ''}` : '';
  const anchorId = data?.productId;

  // Old "/our-products/<id>" links (and renamed products) move to the readable URL, keeping the chosen variant.
  useEffect(() => {
    if (!canonicalPath || location.pathname === canonicalPath) return;
    const params = new URLSearchParams(location.search);
    if (String(productId) !== String(anchorId) && !params.has('variant')) params.set('variant', productId);
    const query = params.toString();
    navigate(`${canonicalPath}${query ? `?${query}` : ''}${location.hash}`, { replace: true, preventScrollReset: true });
  }, [canonicalPath, location.pathname, location.search, location.hash, productId, anchorId, navigate]);

  // Search engines and link previews: the shown variant's price and photo, plus every variant in the JSON-LD.
  let seo = null;
  if (data && canonicalPath) {
    const origin = window.location.origin;
    const url = absoluteUrl(canonicalPath);
    const name = product.name;
    const shownPrice = comingSoon ? null : selected?.price ?? product.price;
    const priceLabel = shownPrice != null ? money(shownPrice).replace(/\.00$/, '') : null;
    const photos = variantGallery(data, selected);
    const images = (photos.length ? photos : [data.mainImage]).map(img => imageSrc(img)).filter(Boolean).slice(0, 6);
    const about = data.about || product.description || '';
    const longDescription = summary(about, 5000) || name;
    const crumbs = breadcrumbJsonLd(origin, [{ name: 'Home', path: '/' }, { name: 'Our Products', path: '/our-products' }, { name, path: canonicalPath }]);
    const productNode = variants.length > 1
      ? productGroupJsonLd({
        origin, url, name, description: longDescription, images, groupId: data.productId, category: product.categoryName,
        brand: IN_HOUSE_BRAND, options: data.options, averageRating: product.averageRating, reviewCount: product.reviewCount,
        variants: variants.map(v => ({ ...v, price: comingSoon ? null : v.price, image: imageSrc(v.image) })),
        variantUrl: v => absoluteUrl(`${canonicalPath}?variant=${v.productId}`),
      })
      : productJsonLd({
        origin, url, name, description: longDescription, images, sku: buyProductId, category: product.categoryName,
        brand: IN_HOUSE_BRAND, price: shownPrice, inStock: orderable, averageRating: product.averageRating, reviewCount: product.reviewCount,
      });
    seo = {
      title: `${name}${comingSoon ? ' – Coming Soon' : priceLabel ? ` – Buy Online at ${priceLabel}` : ''} | Villpo Store`,
      description: clip(sentences(
        `${name}${priceLabel ? ` – buy online in India at ${priceLabel}` : ''}`,
        'Designed and made in-house by Villpo',
        summary(about, 220),
      ), 160),
      path: canonicalPath,
      type: 'product',
      image: images[0],
      imageAlt: name,
      price: shownPrice != null ? Number(shownPrice).toFixed(2) : null,
      availability: comingSoon ? null : orderable ? 'in stock' : 'out of stock',
      jsonLd: graph(productNode, crumbs),
    };
  }
  useSeo(seo);

  // One share link for every product: /api/products/<id>/share gives WhatsApp & co. the photo, name and price.
  const share = async () => {
    const url = `${window.location.origin}/api/products/${buyProductId}/share`;
    setShareNote('');
    try {
      if (navigator.share) await navigator.share({ title: product.name, url });
      else { await navigator.clipboard.writeText(url); setShareNote('Link copied. Paste it in WhatsApp or any app.'); }
    } catch (err) {
      if (err?.name !== 'AbortError') setShareNote('Unable to share this product.');
    }
  };

  const purchase = async buyNow => {
    if (busy || !orderable) return;
    if (!hasAnyRole(['USER'])) {
      navigate(isAuthenticated() ? getHomePathByRole() : `/login?returnTo=${encodeURIComponent(returnPath)}`);
      return;
    }
    setBusy(true); setCartError(''); setCartSuccess('');
    try {
      await cartApi.addItem({ productId: buyProductId, quantity: 1 });
      if (buyNow) navigate(`/client/cart?buyNow=${buyProductId}`);
      else setCartSuccess(hasOptions ? `${selected.values.join(' / ')} added to your cart.` : 'Added to your cart.');
    } catch (err) { setCartError(getApiErrorMessage(err, 'Unable to add this product to your cart.')); }
    finally { setBusy(false); }
  };

  let body;
  if (error) body = <div className="op-empty"><h1>{error}</h1><Link to="/our-products" className="op-link">Browse our products →</Link></div>;
  else if (!data) body = <p role="status" className="op-empty">Loading…</p>;
  else {
    const developers = data.developers || [];
    const about = data.about || product.description || '';
    const longAbout = about.length > 600;
    const price = selected?.price ?? product.price, maxPrice = selected?.maxPrice ?? product.maxPrice;
    const save = savePercent(price, maxPrice);
    const colourGallery = variantGallery(data, selected);
    const gallery = colourGallery.length ? colourGallery : [data.mainImage].filter(Boolean);
    const variantName = hasOptions && variants.length > 1 ? selected.values.join(' / ') : null;
    const otherItems = others.filter(item => item.id !== data.id).slice(0, 12);
    const relatedItems = related.filter(p => !variants.some(v => String(v.productId) === String(p.productId))).slice(0, 12);
    const reviewProduct = selected ? { ...product, productId: selected.productId, averageRating: selected.averageRating, reviewCount: selected.reviewCount } : product;
    const weight = Number(product.weightKg);
    const reviewCount = Number(product.reviewCount || 0);

    body = <>
      <nav aria-label="Breadcrumb" className="op-breadcrumb">
        <ol>
          <li><Link to="/">Home</Link></li>
          <li><span aria-hidden="true">›</span><Link to="/our-products">Our Products</Link></li>
          <li><span aria-hidden="true">›</span><span aria-current="page">{product.name}</span></li>
        </ol>
      </nav>

      <div className="op-main">
        <ProductGallery items={mediaItems({ ...data, gallery })} name={product.name} resetKey={selected?.productId ?? 'main'} badge={comingSoon ? 'Coming soon' : 'Made in-house'} />

        <div className="op-info">
          <p className="op-eyebrow">Our Products · Designed &amp; made in-house</p>
          <h1>{product.name}</h1>
          {developers.length > 0 && <p className="op-developers">Developed by {developers.map((name, i) => <span key={name + i}><span className="op-dev-name">{name}</span>{i < developers.length - 1 ? ', ' : ''}</span>)}</p>}
          <div className="op-proof">
            <a href="#reviews" className="op-proof-rating"><Stars value={product.averageRating} /><strong>{reviewCount ? Number(product.averageRating || 0).toFixed(1) : 'New'}</strong><span>{reviewCount.toLocaleString('en-IN')} {reviewCount === 1 ? 'review' : 'reviews'}</span></a>
            {Number(product.purchaserCount) > 0 && <span className="op-proof-bought"><strong>{compactCount(product.purchaserCount)}</strong> bought</span>}
            <button type="button" className="op-share" onClick={share} aria-label={`Share ${product.name}`}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a3 3 0 1 0-2.83-4 3 3 0 0 0 .08.68L8.91 8.35a3 3 0 1 0 0 7.3l6.34 3.67A3 3 0 1 0 16.25 18l-6.34-3.67a3.04 3.04 0 0 0 0-4.66l6.34-3.67A3 3 0 0 0 18 8z" /></svg>
              Share
            </button>
          </div>
          {shareNote && <p role="status" className="op-muted op-share-note">{shareNote}</p>}

          <div className="store-purchase-panel op-panel">
            <div className="op-price" aria-live="polite">
              {price != null
                ? <div><strong>{money(price)}</strong>{Number(maxPrice) > Number(price) && <del>{money(maxPrice)}</del>}{save > 0 && <span className="op-save">Save {save}%</span>}</div>
                : <div><strong>Price to be announced</strong></div>}
              <p className="op-tax">Inclusive of all taxes (GST {Number(product.gstPercentage || 0)}%)</p>
              {comingSoon
                ? <p className="op-stock is-out"><span aria-hidden="true" />Coming soon. You can't order it yet.</p>
                : available && stock <= 5
                  ? <div className="op-stock-low"><LowStockNotice quantity={stock} /></div>
                  : <p className={`op-stock ${available ? '' : 'is-out'}`}><span aria-hidden="true" />{available ? 'In stock' : 'Currently out of stock'}</p>}
            </div>

            <VariantPicker options={data.options} variants={variants} selected={selected} onSelect={selectVariant} />

            <div className="op-actions">
              <button type="button" className="store-detail-add" disabled={busy || !orderable} onClick={() => purchase(false)}><StoreIcon name="cart" />{busy ? 'Adding…' : comingSoon ? 'Coming Soon' : available ? 'Add to Cart' : 'Out of Stock'}</button>
              <button type="button" className="op-buy" disabled={busy || !orderable} onClick={() => purchase(true)}>Buy now</button>
            </div>
            {cartError && <p role="alert" className="op-error">{cartError}</p>}
            {cartSuccess && <p role="status" className="op-success">{cartSuccess} <Link to="/client/cart" className="op-link">View cart →</Link></p>}
            <p className="store-purchase-note">Shipping and order total calculated at checkout.</p>
            <Link className="store-policy-link" to="/legal/returns">Returns &amp; support</Link>
          </div>

          <dl className="op-facts">
            <div><dt>Made by</dt><dd>Villpo, in-house</dd></div>
            {developers.length > 0 && <div><dt>Developed by</dt><dd>{developers.join(', ')}</dd></div>}
            {product.categoryName && <div><dt>Category</dt><dd><Link to={`/search?category=${product.categoryId}`}>{product.categoryName}</Link></dd></div>}
            {(data.options || []).map(option => <div key={option.name}><dt>{option.name}</dt><dd>{option.values.join(', ')}</dd></div>)}
            {weight > 0 && <div><dt>Weight</dt><dd>{weight < 1 ? `${Math.round(weight * 1000)} g` : `${weight} kg`}</dd></div>}
          </dl>
        </div>
      </div>

      <section className="op-section" aria-labelledby="op-about-heading">
        <h2 id="op-about-heading">About this product</h2>
        <div className={`op-about ${longAbout && !expanded ? 'is-clamped' : ''}`}><Paragraphs text={about} /></div>
        {longAbout && <button type="button" className="op-link-button" onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>{expanded ? 'Show less' : 'Read more'}</button>}
      </section>

      <StorySection title={data.storyTitle} blocks={data.storyBlocks} name={product.name} />

      <Reviews key={reviewProduct.productId} product={reviewProduct} variantName={variantName} returnPath={returnPath} onSaved={reload} />

      {relatedItems.length > 0 && <div className="op-rail-section">
        <CardRail title="Similar products" eyebrow={`MORE IN ${String(product.categoryName || 'THIS CATEGORY').toUpperCase()}`} href={`/search?category=${categoryId}`}>
          {relatedItems.map(p => <ProductCard key={p.productId} product={p} />)}
        </CardRail>
      </div>}

      {otherItems.length > 0 && <div className="op-rail-section">
        <CardRail title="More from us" eyebrow="DESIGNED & MADE IN-HOUSE" href="/our-products">
          {otherItems.map(item => <OurProductTile key={item.id} item={item} />)}
        </CardRail>
      </div>}
    </>;
  }

  return <div className="storefront op-root"><ClientTopNav />
    <main id="main-content" className="store-container store-page-content op-page">{body}</main>
    <StoreFooter /></div>;
}
