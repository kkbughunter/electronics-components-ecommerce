import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AdminConsoleLayout from '../../admin/components/AdminConsoleLayout';
import api from '../api';
import getApiErrorMessage from '../../../core/utils/apiError';
import { money } from '../model';
import '../innovation.css';
import './editor.css';

export default function InnovationAdmin() {
  const [projects, setProjects] = useState(null), [error, setError] = useState('');
  const [busy, setBusy] = useState(null), [message, setMessage] = useState('');
  const deactivate = async project => {
    setBusy(project.id); setError(''); setMessage('');
    try {
      const updated = await api.unpublish(project.id, project.version);
      setProjects(items => items.map(item => item.id === updated.id ? updated : item));
      setMessage('Innovation deactivated. It is hidden from the homepage and gallery; its product remains available.');
    } catch (err) { setError(getApiErrorMessage(err, 'Unable to deactivate this innovation.')); }
    finally { setBusy(null); }
  };
  useEffect(() => { let active = true; api.adminList().then(data => { if (active) setProjects(data); }).catch(() => { if (active) setError('Unable to load Innovation projects.'); }); return () => { active = false; }; }, []);
  return <AdminConsoleLayout activeNav="innovation" title="Innovation" subtitle="Give independent creations a story. Make them available to the world." topActions={<Link to="/superadmin/innovation/new" className="innovation-button">+ Create showcase</Link>}>
    <div className="innovation-admin"><div className="innovation-admin-intro"><p className="innovation-kicker">THE MAKER COLLECTION</p><h2>Ideas deserve a stage.</h2><p>Link a gadget, tell its story, and publish a page customers can shop.</p></div>
      {message && <p role="status" className="innovation-success">{message}</p>}{error && <p role="alert" className="innovation-error">{error}</p>}{!projects && !error && <p role="status">Loading projects…</p>}
      {projects?.length === 0 && <div className="innovation-empty"><h2>Your first innovation starts here.</h2><p>Create a showcase for an existing gadget, or add a product first.</p><Link to="/superadmin/innovation/new" className="innovation-button">Create your first showcase</Link></div>}
      <div className="innovation-admin-list">{projects?.map(p => <article key={p.id}><div><span className={`innovation-status ${p.status === 'PUBLISHED' ? 'is-live' : ''}`}>{p.status === 'PUBLISHED' ? 'Published' : p.everPublished ? 'Inactive' : 'Draft'}</span>{p.hasDraftChanges && p.status === 'PUBLISHED' && <small> · Unpublished changes</small>}<h2>{p.content.title || 'Untitled showcase'}</h2><p>{p.content.makerName || 'Maker not added'} · {p.product.name}</p><strong>{money(p.product.price)}</strong><small> · {p.product.stockQuantity} in stock {!p.product.isActive && ' · Product inactive'}</small></div><div className="innovation-admin-links"><Link to={`/superadmin/innovation/${p.id}/edit`}>Edit showcase →</Link><Link to={`/superadmin/innovation/${p.id}/preview`}>Preview</Link>{p.status === 'PUBLISHED' && <><Link to={`/innovation/${p.slug}`}>View live</Link><button type="button" className="innovation-small-button" disabled={busy !== null} onClick={() => deactivate(p)}>{busy === p.id ? 'Deactivating?' : 'Deactivate innovation'}</button></>}</div></article>)}</div>
    </div>
  </AdminConsoleLayout>;
}
