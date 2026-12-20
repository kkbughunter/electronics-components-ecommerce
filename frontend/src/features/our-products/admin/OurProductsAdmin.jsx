import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AdminConsoleLayout from '../../admin/components/AdminConsoleLayout';
import ProductImage from '../../client/components/ProductImage';
import getApiErrorMessage from '../../../core/utils/apiError';
import api from '../api';
import { imageSrc, money } from '../model';
import { ourProductPath } from '../../../core/utils/slug';
import './ourProductsAdmin.css';

const variantSummary = item => {
  const count = item.variants?.length || 1;
  if (count === 1) return '1 variant';
  const names = (item.options || []).map(o => o.name).join(' × ');
  return `${count} variants${names ? ` (${names})` : ''}`;
};

export default function OurProductsAdmin() {
  const [items, setItems] = useState(null), [error, setError] = useState(''), [message, setMessage] = useState('');
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    let active = true;
    api.adminList().then(data => { if (active) setItems(data); }).catch(err => { if (active) setError(getApiErrorMessage(err, 'Unable to load our products.')); });
    return () => { active = false; };
  }, []);

  const toggle = async item => {
    setBusy(item.id); setError(''); setMessage('');
    try {
      const updated = await api.setStatus(item.id, !item.published);
      setItems(list => list.map(x => x.id === updated.id ? updated : x));
      setMessage(updated.published ? `${updated.product.name} is now live.` : `${updated.product.name} is hidden from the store.`);
    } catch (err) { setError(getApiErrorMessage(err, 'Unable to change the status.')); }
    finally { setBusy(null); }
  };

  const remove = async item => {
    if (!window.confirm(`Remove "${item.product.name}"? Its variants are taken off sale; past orders, stock records and photos are kept.`)) return;
    setBusy(item.id); setError(''); setMessage('');
    try {
      await api.remove(item.id);
      setItems(list => list.filter(x => x.id !== item.id));
      setMessage('Removed from Our Products.');
    } catch (err) { setError(getApiErrorMessage(err, 'Unable to remove this product.')); }
    finally { setBusy(null); }
  };

  return <AdminConsoleLayout activeNav="ourProducts" title="Our Products" subtitle="Products designed and manufactured in-house, shown with an app-store style page." topActions={<Link to="/superadmin/our-products/new" className="opa-button">+ Add our product</Link>}>
    <div className="opa">
      {message && <p role="status" className="opa-success">{message}</p>}
      {error && <p role="alert" className="opa-error">{error}</p>}
      {!items && !error && <p role="status">Loading…</p>}
      {items?.length === 0 && <div className="opa-empty"><h2>Showcase what you build.</h2><p>Add a product you make, its options (such as Color) with price, manufacturing cost and stock, who developed it, photos and an optional video.</p><Link to="/superadmin/our-products/new" className="opa-button">Add your first product</Link></div>}
      <div className="opa-list">{items?.map(item => <article key={item.id} className="opa-row">
        <div className="opa-thumb"><ProductImage src={imageSrc(item.mainImage, 'thumb')} alt="" /></div>
        <div className="opa-row-main">
          <span className={`opa-status ${item.published ? 'is-live' : ''}`}>{item.published ? (item.comingSoon ? 'Coming soon' : 'Published') : 'Draft'}</span>
          <h2>{item.product.name}</h2>
          <p>{item.developedBy ? `Developed by ${item.developedBy}` : 'Developers not added'}</p>
          <small>{item.product.priceVaries ? 'From ' : ''}{money(item.product.price)} · {variantSummary(item)} · {item.product.stockQuantity} in stock · {item.gallery.length} photos{item.youtubeUrl ? ' · video' : ''}{!item.product.isActive ? ' · Nothing on sale' : ''}</small>
        </div>
        <div className="opa-row-actions">
          <Link to={`/superadmin/our-products/${item.id}/edit`}>Edit →</Link>
          {item.published && <Link to={ourProductPath(item)} target="_blank" rel="noopener noreferrer">View live ↗</Link>}
          <button type="button" className="opa-small" disabled={busy !== null} onClick={() => toggle(item)}>{busy === item.id ? '…' : item.published ? 'Unpublish' : 'Publish'}</button>
          <button type="button" className="opa-small is-danger" disabled={busy !== null} onClick={() => remove(item)}>Remove</button>
        </div>
      </article>)}</div>
    </div>
  </AdminConsoleLayout>;
}
