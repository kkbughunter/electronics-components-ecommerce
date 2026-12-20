import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ClientTopNav from '../client/components/ClientTopNav';
import StoreFooter from '../client/components/StoreFooter';
import useSeo from '../../core/seo/useSeo';
import api from './api';
import OurProductTile from './OurProductTile';
import './ourProducts.css';

const SEO = {
  title: 'Our Products – Electronics Designed & Made In-House | Villpo Store',
  description: 'Gadgets and electronics designed, built and tested in-house by Villpo in Tamil Nadu. Buy online with delivery across India.',
  path: '/our-products',
};

export default function OurProductsGallery() {
  useSeo(SEO);
  const [items, setItems] = useState(null), [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    api.list({ limit: 48 }).then(list => { if (active) setItems(list || []); }).catch(() => { if (active) setError('Unable to load our products. Please try again.'); });
    return () => { active = false; };
  }, []);
  return <div className="storefront op-root"><ClientTopNav /><main id="main-content" className="store-container store-page-content op-page">
    <nav aria-label="Breadcrumb" className="op-breadcrumb"><ol><li><Link to="/">Home</Link></li><li><span aria-hidden="true">›</span><span aria-current="page">Our Products</span></li></ol></nav>
    <header className="op-gallery-head">
      <p className="store-eyebrow">DESIGNED & MANUFACTURED BY US</p>
      <h1 className="op-gallery-title">Our Products</h1>
      <p className="op-muted">Products we design and make ourselves.</p>
    </header>
    {error && <p role="alert" className="op-error">{error}</p>}
    {!items && !error && <p role="status" className="op-muted">Loading…</p>}
    {items?.length === 0 && <p className="op-muted">New in-house products are coming soon.</p>}
    {items?.length > 0 && <div className="store-product-grid">{items.map(item => <OurProductTile key={item.id} item={item} />)}</div>}
  </main><StoreFooter /></div>;
}
