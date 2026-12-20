import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { hasAnyRole, isAuthenticated, getHomePathByRole } from '../../core/auth/session';
import ENV from '../../core/config/env';
import cartApi from '../../core/api/cartApi';
import getApiErrorMessage from '../../core/utils/apiError';
import ProductImage from '../client/components/ProductImage';
import { imageUrl, money, videoEmbed, themeStyle } from './model';
import { productPath } from '../../core/utils/slug';
import './innovation.css';

function StoryText({ text }) {
  return <div className="innovation-prose">{(text || '').split(/\n\s*\n/).filter(Boolean).map((p, i) => <p key={i}>{p.split(/(\*\*[^*]+\*\*)/g).map((part, j) => part.startsWith('**') ? <strong key={j}>{part.slice(2, -2)}</strong> : part)}</p>)}</div>;
}
function Video({ section, media }) {
  const [playing, setPlaying] = useState(false);
  const embed = videoEmbed(section.videoUrl);
  if (!embed) return null;
  return <section className="innovation-video"><h2>{section.heading}</h2>{playing ? <iframe src={embed} title={section.heading || 'Project demonstration'} allow="fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /> : <button type="button" onClick={() => setPlaying(true)}>{section.imageId && <ProductImage src={imageUrl(media, section.imageId)} alt="" />}<span aria-hidden="true">▶</span> Watch the demonstration<small>Loads video from {embed.includes('vimeo') ? 'Vimeo' : 'YouTube'}</small></button>}</section>;
}
function StorySection({ section: s, media, components }) {
  const picture = s.imageId && <ProductImage src={imageUrl(media, s.imageId)} alt={s.alt || ''} style={{ objectFit: s.fit || 'contain', objectPosition: s.focal || 'center' }} />;
  switch (s.type) {
    case 'wide-image': return picture && <figure className="innovation-wide">{picture}{s.body && <figcaption>{s.body}</figcaption>}</figure>;
    case 'image-text': return <section className={`innovation-split ${s.placement === 'right' ? 'is-reversed' : ''}`}><div className="innovation-square">{picture}</div><div><p className="innovation-kicker">A closer look</p><h2>{s.heading}</h2><StoryText text={s.body} /></div></section>;
    case 'text': return <section className="innovation-text"><h2>{s.heading}</h2><StoryText text={s.body} /></section>;
    case 'features': return <section><h2>{s.heading || 'Made to do more.'}</h2><div className="innovation-features">{(s.items || []).map((item, i) => <article key={i}>{item.imageId && <ProductImage src={imageUrl(media, item.imageId)} alt={item.alt || item.title} />}<span className="innovation-feature-number">{String(i + 1).padStart(2, '0')}</span><h3>{item.title}</h3><StoryText text={item.body} /></article>)}</div></section>;
    case 'video': return <Video section={s} media={media} />;
    case 'specifications': return <section className="innovation-specs"><h2>{s.heading || 'The details.'}</h2><dl>{(s.items || []).map((item, i) => <div key={i}><dt>{item.title}</dt><dd>{item.body}</dd></div>)}</dl></section>;
    case 'components': return <section><h2>{s.heading || 'Inside the innovation.'}</h2><div className="innovation-component-list">{(s.items || []).map((item, i) => { const product = components?.find(p => p.productId === item.productId); return product ? <Link key={i} to={productPath(product)}><span>{product.name}<small>Quantity used: {item.quantity || 1}</small></span><strong>{money(product.price)} ↗</strong></Link> : null; })}</div></section>;
    default: return null;
  }
}
export default function Showcase({ data, preview = false }) {
  const { content: c, product, media, components } = data;
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [quantity, setQuantity] = useState(() => Math.min(9999, Math.max(1, Number(searchParams.get('quantity')) || 1)));
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [success, setSuccess] = useState('');
  const available = product?.isActive && Number(product?.stockQuantity) > 0;
  const purchase = async buyNow => {
    if (preview || busy || !available) return;
    if (!Number.isInteger(Number(quantity)) || Number(quantity) < 1 || Number(quantity) > product.stockQuantity) { setError('Choose a whole quantity within the available stock.'); return; }
    if (!hasAnyRole(['USER'])) { navigate(isAuthenticated() ? getHomePathByRole() : `/login?returnTo=${encodeURIComponent(`/innovation/${data.slug}?quantity=${quantity}`)}`); return; }
    setBusy(true); setError(''); setSuccess('');
    try {
      await cartApi.addItem({ productId: product.productId, quantity: Number(quantity) });
      if (buyNow) navigate(`/client/cart?buyNow=${product.productId}`);
      else setSuccess('Added to your cart.');
    } catch (err) { setError(getApiErrorMessage(err, 'Unable to add this gadget to your cart.')); }
    finally { setBusy(false); }
  };
  const actions = <div className="innovation-actions"><button type="button" className="innovation-button secondary" disabled={preview || busy || !available} onClick={() => purchase(false)}>Add to Cart</button><button type="button" className="innovation-button" disabled={preview || busy || !available} onClick={() => purchase(true)}>{busy ? 'Adding…' : available ? 'Buy Now' : 'Out of stock'}</button></div>;
  return <article style={themeStyle(c.themeColor)} className={`innovation-showcase ${preview ? 'is-preview' : ''}`}>
    {preview && <p className="innovation-preview-note">Draft preview · Purchasing is disabled</p>}
    <section className="innovation-hero">
      <div className="innovation-hero-copy"><Link className="innovation-back" to="/innovation">← All innovations</Link><p className="innovation-kicker">Independent minds. Real inventions.</p><h1>{c.title || 'Your next innovation'}</h1><p className="innovation-summary">{c.summary}</p><a className="innovation-maker-link" href="#meet-the-maker">Created by {c.makerName || 'the maker'} ↗</a>
        <div className="innovation-price"><strong>{money(product?.price)}</strong>{Number(product?.maxPrice) > Number(product?.price) && <del>{money(product.maxPrice)}</del>}<span>{available ? 'In stock · Ready to order' : 'Currently out of stock'}</span></div>
        <p className="innovation-price-note">Inclusive of GST ({product?.gstPercentage || 0}%). Delivery and payment fees are confirmed at checkout.</p>
        <label className="innovation-quantity">Quantity<input type="number" min="1" max={product?.stockQuantity || 1} step="1" value={quantity} disabled={preview || busy || !available} onChange={e => setQuantity(e.target.value)} /></label>{actions}
        {error && <p role="alert" className="innovation-error">{error}</p>}{success && <p role="status" className="innovation-success">{success} <Link to="/client/cart">View cart →</Link></p>}
      </div><div className="innovation-hero-image"><ProductImage src={imageUrl(media, c.heroImageId)} alt={c.heroAlt || c.title} loading="eager" /><span className="innovation-image-label">THE MAKER COLLECTION / VILLPO</span></div>
    </section>
    <div className="innovation-story">{(c.sections || []).map((section, index) => <StorySection key={`${index}-${section.type}`} section={section} media={media} components={components} />)}
      <section id="meet-the-maker" className="innovation-maker">{c.makerImageId && <ProductImage src={imageUrl(media, c.makerImageId)} alt={c.makerName} />}<div><p className="innovation-kicker">The person behind the project</p><h2>Meet {c.makerName || 'the maker'}.</h2><StoryText text={c.makerBio} />{c.makerUrl && <a href={c.makerUrl} target="_blank" rel="noopener noreferrer">Explore the maker’s work ↗</a>}</div></section>
      <section className="innovation-closing"><p className="innovation-kicker">From their workbench to yours</p><h2>Make it part of your world.</h2><p>{c.title} · {money(product?.price)}</p>{actions}<Link to="/legal/returns">Delivery, returns & help →</Link></section>
    </div>
    {!preview && <div className="innovation-mobile-purchase"><div><small>{c.title}</small><strong>{money(product?.price)}</strong></div><button className="innovation-button" disabled={busy || !available} onClick={() => purchase(true)}>{busy ? 'Adding…' : available ? 'Buy Now' : 'Out of stock'}</button></div>}
  </article>;
}
