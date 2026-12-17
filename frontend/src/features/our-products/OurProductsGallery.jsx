import { useEffect, useState } from 'react';
import ClientTopNav from '../client/components/ClientTopNav';
import StoreFooter from '../client/components/StoreFooter';
import api from './api';
import { OurProductTile } from './OurProductDetail';
import './ourProducts.css';

export default function OurProductsGallery() {
  const [items, setItems] = useState(null), [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    api.list({ limit: 48 }).then(list => { if (active) setItems(list || []); }).catch(() => { if (active) setError('Unable to load our products. Please try again.'); });
    return () => { active = false; };
  }, []);
  return <div className="storefront op-root"><ClientTopNav /><main id="main-content" className="op-page">
    <p className="op-eyebrow">DESIGNED & MANUFACTURED BY US</p>
    <h1 className="op-gallery-title">Our Products</h1>
    {error && <p role="alert" className="op-error">{error}</p>}
    {!items && !error && <p role="status" className="op-muted">Loading…</p>}
    {items?.length === 0 && <p className="op-muted">New in-house products are coming soon.</p>}
    {items?.length > 0 && <div className="op-grid">{items.map(item => <OurProductTile key={item.id} item={item} />)}</div>}
  </main><StoreFooter /></div>;
}
