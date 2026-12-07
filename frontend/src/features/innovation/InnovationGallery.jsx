import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import ClientTopNav from '../client/components/ClientTopNav';
import StoreFooter from '../client/components/StoreFooter';
import ProductImage from '../client/components/ProductImage';
import api from './api';
import { imageUrl, money, themeStyle } from './model';
import './innovation.css';

export default function InnovationGallery() {
  const [params, setParams] = useSearchParams();
  const page = Math.max(0, Number(params.get('page')) || 0), topic = params.get('topic') || '';
  const [result, setResult] = useState(null), [error, setError] = useState('');
  useEffect(() => { let active = true; document.title = 'Innovation — Maker-built gadgets | Villpo'; api.list({ page, size: 12, topic }).then(data => { if (active) { setResult({ ...data, requestKey: `${page}/${topic}` }); setError(''); } }).catch(() => { if (active) setError('Unable to load innovations. Please try again.'); }); return () => { active = false; }; }, [page, topic]);
  const loading = result?.requestKey !== `${page}/${topic}`;
  const featured = page === 0 && !loading && result?.items?.[0]?.content?.featuredOrder != null ? result.items[0] : null;
  const items = !loading ? (result?.items || []).filter(p => p.id !== featured?.id) : [];
  return <div className="storefront innovation-page"><ClientTopNav /><main id="main-content">
    <header className="innovation-intro"><div><p className="innovation-kicker">THE MAKER COLLECTION</p><h1>Small beginnings.<br /><em>Extraordinary possibilities.</em></h1><p>Discover original gadgets built by independent makers. Explore their stories. Bring their inventions home.</p></div><span className="innovation-orbit" aria-hidden="true">✳</span></header>
    <div className="innovation-gallery-body">
      <div className="innovation-gallery-heading"><h2>Explore Innovation</h2><label>Discover by topic<select value={topic} onChange={e => setParams(e.target.value ? { topic: e.target.value } : {})}><option value="">All creations</option>{(result?.topics || []).map(t => <option key={t}>{t}</option>)}</select></label></div>
      {error ? <p role="alert" className="innovation-error">{error} <button onClick={() => window.location.reload()}>Retry</button></p> : loading ? <p role="status" className="innovation-empty">Loading creations…</p> : <>
        {featured && <Link to={`/innovation/${featured.slug}`} className="innovation-featured" style={themeStyle(featured.content.themeColor)}><div><span className="innovation-kicker">Featured innovation</span><h2>{featured.content.title}</h2><p>{featured.content.summary}</p><small>By {featured.content.makerName}</small><strong>{money(featured.product.price)}</strong><span className="innovation-button">Discover the project ↗</span></div><ProductImage src={imageUrl(featured.media, featured.content.coverImageId)} alt={featured.content.coverAlt} loading="eager" /></Link>}
        <div className="innovation-grid">{items.map(project => <Link to={`/innovation/${project.slug}`} className="innovation-card" style={themeStyle(project.content.themeColor)} key={project.id}><div className="innovation-card-image"><ProductImage src={imageUrl(project.media, project.content.coverImageId)} alt={project.content.coverAlt} /><span>{project.content.topics?.[0] || 'Maker built'}</span></div><div className="innovation-card-copy"><small>By {project.content.makerName}</small><h3>{project.content.title}</h3><p>{project.content.summary}</p><div><strong>{money(project.product.price)}</strong><span>{project.product.stockQuantity > 0 ? 'Explore project ↗' : 'Out of stock'}</span></div></div></Link>)}</div>
        {!result?.items?.length && <div className="innovation-empty"><span aria-hidden="true">✳</span><h2>{topic ? 'No creations in this topic yet.' : 'The next great idea starts here.'}</h2><p>Maker-built gadgets and the stories behind them are coming soon.</p><Link to="/">Explore electronic components →</Link></div>}
        {result?.totalPages > 1 && <nav className="innovation-pagination" aria-label="Innovation pages"><button disabled={page === 0} onClick={() => setParams({ ...(topic ? { topic } : {}), page: page - 1 })}>Previous</button><span>Page {page + 1} of {result.totalPages}</span><button disabled={page + 1 >= result.totalPages} onClick={() => setParams({ ...(topic ? { topic } : {}), page: page + 1 })}>Next</button></nav>}
      </>}
    </div></main><StoreFooter /></div>;
}
