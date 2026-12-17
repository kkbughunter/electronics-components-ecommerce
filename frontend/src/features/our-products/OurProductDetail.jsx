import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ClientTopNav from '../client/components/ClientTopNav';
import StoreFooter from '../client/components/StoreFooter';
import ProductImage from '../client/components/ProductImage';
import ProductCard from '../client/components/ProductCard';
import cartApi from '../../core/api/cartApi';
import productApi from '../../core/api/productApi';
import { getHomePathByRole, hasAnyRole, isAuthenticated } from '../../core/auth/session';
import getApiErrorMessage from '../../core/utils/apiError';
import api from './api';
import { compactCount, imageSrc, mediaItems, money } from './model';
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

function MediaSlider({ items, name }) {
  const track = useRef(null);
  const [viewer, setViewer] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [edges, setEdges] = useState({ start: true, end: true });
  const images = items.filter(item => item.type === 'image');

  useEffect(() => {
    const el = track.current;
    if (!el) return undefined;
    const update = () => setEdges({ start: el.scrollLeft <= 1, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 1 });
    update();
    el.addEventListener('scroll', update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => { el.removeEventListener('scroll', update); observer.disconnect(); };
  }, [items.length]);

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

  if (!items.length) return null;
  const scroll = direction => track.current?.scrollBy({ left: direction * track.current.clientWidth * 0.8, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });

  return <section className="op-media" aria-label="Product photos and video">
    {!edges.start && <button type="button" className="op-media-arrow is-left" aria-label="Previous photos" onClick={() => scroll(-1)}>‹</button>}
    <div className="op-media-track" ref={track} tabIndex={0}>
      {items.map(item => item.type === 'video'
        ? <div key={item.key} className={`op-media-item op-video is-${item.orientation}`}>
            {playing
              ? <iframe src={`${item.embed}?autoplay=1`} title={`${name} video`} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
              : <button type="button" onClick={() => setPlaying(true)} aria-label={`Play ${name} video`}>
                  {images[0] && <ProductImage src={imageSrc(images[0].image, 'medium')} alt="" />}
                  <span className="op-play" aria-hidden="true">▶</span>
                </button>}
          </div>
        : <button key={item.key} type="button" className="op-media-item op-photo" onClick={() => setViewer(images.indexOf(item))} aria-label={`View photo ${images.indexOf(item) + 1} of ${images.length}`}>
            <ProductImage src={imageSrc(item.image, 'medium')} alt={`${name} photo ${images.indexOf(item) + 1}`} />
          </button>)}
    </div>
    {!edges.end && <button type="button" className="op-media-arrow is-right" aria-label="Next photos" onClick={() => scroll(1)}>›</button>}

    {viewer != null && images[viewer] && <div className="op-viewer" role="dialog" aria-modal="true" aria-label={`${name} photos`} onClick={() => setViewer(null)}>
      <button type="button" className="op-viewer-close" aria-label="Close" onClick={() => setViewer(null)}>✕</button>
      {images.length > 1 && <button type="button" className="op-viewer-nav is-left" aria-label="Previous photo" onClick={e => { e.stopPropagation(); setViewer((viewer - 1 + images.length) % images.length); }}>‹</button>}
      <img src={imageSrc(images[viewer].image)} alt={`${name} photo ${viewer + 1}`} onClick={e => e.stopPropagation()} />
      {images.length > 1 && <button type="button" className="op-viewer-nav is-right" aria-label="Next photo" onClick={e => { e.stopPropagation(); setViewer((viewer + 1) % images.length); }}>›</button>}
      <p className="op-viewer-count">{viewer + 1} / {images.length}</p>
    </div>}
  </section>;
}

function Reviews({ product, onSaved }) {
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
  const visible = showAll ? reviews : reviews.slice(0, 3);
  return <section className="op-section" id="reviews" aria-labelledby="op-reviews-heading">
    <h2 id="op-reviews-heading">Ratings and reviews</h2>
    <div className="op-rating-summary">
      <div className="op-rating-big"><strong>{count ? Number(product.averageRating || 0).toFixed(1) : '—'}</strong><Stars value={product.averageRating} /><small>{count.toLocaleString('en-IN')} {count === 1 ? 'review' : 'reviews'}</small></div>
      {reviews.length > 0 && <div className="op-rating-bars">{[5, 4, 3, 2, 1].map(star => {
        const n = reviews.filter(r => Number(r.rating) === star).length;
        const pct = reviews.length ? Math.round(n / reviews.length * 100) : 0;
        return <div key={star} className="op-rating-bar"><span>{star}</span><div><i style={{ width: `${pct}%` }} /></div></div>;
      })}</div>}
    </div>
    {!canRead && <p className="op-muted"><Link to={`/login?returnTo=${encodeURIComponent(`/our-products/${product.productId}`)}`} className="op-link">Sign in</Link> to read verified customer reviews.</p>}
    {loading && <p role="status" className="op-muted">Loading reviews…</p>}
    {error && <p role="alert" className="op-error">{error}</p>}
    {message && <p role="status" className="op-success">{message}</p>}
    {canRead && !loading && !reviews.length && !error && <p className="op-muted">No reviews yet.{customer && !data?.canReview && ' Reviews open to customers who bought this product.'}</p>}
    <div className="op-review-list">{visible.map(review => <article key={review.reviewId} className="op-review">
      <header><span className="op-avatar" aria-hidden="true">{(review.reviewerLabel || 'C').slice(0, 1).toUpperCase()}</span><strong>{review.reviewerLabel || 'Customer'}</strong></header>
      <div className="op-review-meta"><Stars value={review.rating} size={12} /><time>{review.createdDt ? new Date(review.createdDt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : ''}</time></div>
      <h3>{review.title}</h3><p>{review.description}</p>
    </article>)}</div>
    {reviews.length > 3 && <button type="button" className="op-link-button" onClick={() => setShowAll(!showAll)}>{showAll ? 'Show fewer reviews' : `See all ${reviews.length} reviews`}</button>}
    {data?.canReview && <form className="op-review-form" onSubmit={submit}>
      <h3>{data.currentUserReview ? 'Update your review' : 'Rate this product'}</h3>
      <div className="op-star-input" role="radiogroup" aria-label="Your rating">{[1, 2, 3, 4, 5].map(star => <label key={star} className={star <= Number(form.rating) ? 'is-on' : ''}><input type="radio" name="op-rating" value={star} checked={Number(form.rating) === star} onChange={() => setForm(f => ({ ...f, rating: star }))} /><span aria-hidden="true">★</span><span className="sr-only">{star} stars</span></label>)}</div>
      <input required maxLength={120} placeholder="Review title" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
      <textarea required maxLength={2000} rows={4} placeholder="Describe your experience" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
      <button type="submit" className="op-btn is-primary" disabled={saving}>{saving ? 'Saving…' : 'Post review'}</button>
    </form>}
  </section>;
}

export default function OurProductDetail() {
  const { productId } = useParams();
  const navigate = useNavigate();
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
    api.list({ limit: 13 }).then(list => { if (active) setOthers((list || []).filter(item => String(item.productId) !== String(productId)).slice(0, 12)); }).catch(() => { if (active) setOthers([]); });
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
  const related = relatedState.key === categoryId ? relatedState.items.filter(p => String(p.productId) !== String(productId)).slice(0, 12) : [];

  useEffect(() => {
    if (!data) return undefined;
    const previous = document.title;
    document.title = `${data.product.name} | Villpo`;
    return () => { document.title = previous; };
  }, [data]);

  const product = data?.product;
  const available = product?.isActive && Number(product?.stockQuantity) > 0;
  const purchase = async buyNow => {
    if (busy || !available) return;
    if (!hasAnyRole(['USER'])) {
      navigate(isAuthenticated() ? getHomePathByRole() : `/login?returnTo=${encodeURIComponent(`/our-products/${product.productId}`)}`);
      return;
    }
    setBusy(true); setCartError(''); setCartSuccess('');
    try {
      await cartApi.addItem({ productId: product.productId, quantity: 1 });
      if (buyNow) navigate(`/client/cart?buyNow=${product.productId}`);
      else setCartSuccess('Added to your cart.');
    } catch (err) { setCartError(getApiErrorMessage(err, 'Unable to add this product to your cart.')); }
    finally { setBusy(false); }
  };

  let body;
  if (error) body = <div className="op-empty"><h1>{error}</h1><Link to="/our-products" className="op-link">Browse our products →</Link></div>;
  else if (!data) body = <p role="status" className="op-empty">Loading…</p>;
  else {
    const developers = data.developers || [];
    const about = data.about || product.description || '';
    const longAbout = about.length > 420;
    body = <article className="op-page">
      <header className="op-head">
        <div className="op-icon"><ProductImage src={imageSrc(data.mainImage)} alt={product.name} loading="eager" /></div>
        <div className="op-title">
          <h1>{product.name}</h1>
          {developers.length > 0 && <p className="op-developers"><span className="op-muted">Developed by </span>{developers.map((name, i) => <span key={name + i}><span className="op-dev-name">{name}</span>{i < developers.length - 1 ? ', ' : ''}</span>)}</p>}
          <p className="op-price"><strong>{money(product.price)}</strong>{Number(product.maxPrice) > Number(product.price) && <del>{money(product.maxPrice)}</del>}<small>{available ? 'In stock' : 'Out of stock'} · Incl. GST</small></p>
        </div>
      </header>

      <div className="op-actions">
        <button type="button" className="op-btn" disabled={busy || !available} onClick={() => purchase(false)}>Add to Cart</button>
        <button type="button" className="op-btn is-primary" disabled={busy || !available} onClick={() => purchase(true)}>{busy ? 'Adding…' : available ? 'Buy now' : 'Out of stock'}</button>
      </div>
      {cartError && <p role="alert" className="op-error">{cartError}</p>}
      {cartSuccess && <p role="status" className="op-success">{cartSuccess} <Link to="/client/cart" className="op-link">View cart →</Link></p>}

      <dl className="op-stats">
        <div><dt><a href="#reviews">{Number(product.reviewCount) ? <>{Number(product.averageRating || 0).toFixed(1)} <span aria-hidden="true">★</span></> : 'New'}</a></dt><dd>{Number(product.reviewCount || 0).toLocaleString('en-IN')} reviews</dd></div>
        <div><dt>{compactCount(product.purchaserCount)}</dt><dd>Purchases</dd></div>
        {product.categoryName && <div><dt><Link to={`/search?category=${product.categoryId}`} className="op-category">{product.categoryImageUrl ? <img src={product.categoryImageUrl} alt="" /> : <span aria-hidden="true">▦</span>}</Link></dt><dd><Link to={`/search?category=${product.categoryId}`}>{product.categoryName}</Link></dd></div>}
      </dl>

      <MediaSlider items={mediaItems(data)} name={product.name} />

      <section className="op-section" aria-labelledby="op-about-heading">
        <h2 id="op-about-heading">About this product</h2>
        <div className={`op-about ${longAbout && !expanded ? 'is-clamped' : ''}`}><Paragraphs text={about} /></div>
        {longAbout && <button type="button" className="op-link-button" onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>{expanded ? 'Show less' : 'Read more'}</button>}
      </section>

      <Reviews key={product.productId} product={product} onSaved={reload} />

      {others.length > 0 && <section className="op-section" aria-labelledby="op-others-heading">
        <div className="op-section-head"><h2 id="op-others-heading">More from us</h2><Link to="/our-products" className="op-link">See all →</Link></div>
        <div className="op-rail">{others.map(item => <OurProductTile key={item.id} item={item} />)}</div>
      </section>}

      {related.length > 0 && <section className="op-section" aria-labelledby="op-related-heading">
        <div className="op-section-head"><h2 id="op-related-heading">Related components</h2><Link to={`/search?category=${categoryId}`} className="op-link">See all →</Link></div>
        <div className="op-rail is-cards">{related.map(p => <ProductCard key={p.productId} product={p} />)}</div>
      </section>}
    </article>;
  }

  return <div className="storefront op-root"><ClientTopNav /><main id="main-content">{body}</main><StoreFooter /></div>;
}

export function OurProductTile({ item }) {
  const p = item.product;
  return <Link to={`/our-products/${p.productId}`} className="op-tile">
    <div className="op-tile-image"><ProductImage src={imageSrc(item.mainImage, 'medium')} alt={p.name} /></div>
    <strong>{p.name}</strong>
    {item.developers?.length > 0 && <small className="op-muted">{item.developers.join(', ')}</small>}
    <span className="op-tile-meta">{Number(p.reviewCount) ? <>{Number(p.averageRating || 0).toFixed(1)} ★ · </> : ''}{money(p.price)}</span>
  </Link>;
}
