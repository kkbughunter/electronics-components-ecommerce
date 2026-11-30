import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import ClientTopNav from '../client/components/ClientTopNav';
import StoreFooter from '../client/components/StoreFooter';
import api from './api';
import Showcase from './Showcase';

export default function InnovationDetail({ preview = false }) {
  const { slug, id } = useParams();
  const [data, setData] = useState(null), [error, setError] = useState('');
  const key = preview ? id : slug;
  useEffect(() => { let active = true; (preview ? api.preview(id) : api.detail(slug)).then(result => { if (active) { setData({ ...result, requestKey: key }); setError(''); } }).catch(err => { if (active) setError(err.response?.status === 404 ? 'This innovation is not available.' : 'Unable to load this innovation. Please try again.'); }); return () => { active = false; }; }, [slug, id, preview, key]);
  useEffect(() => {
    if (!data || data.requestKey !== key) return;
    const previousTitle = document.title;
    document.title = `${data.content.title} — Innovation | Villpo`;
    const description = document.createElement('meta'); description.name = 'description'; description.content = data.content.summary || ''; document.head.append(description);
    const canonical = document.createElement('link'); canonical.rel = 'canonical'; canonical.href = `${window.location.origin}/innovation/${data.slug}`; document.head.append(canonical);
    return () => { document.title = previousTitle; description.remove(); canonical.remove(); };
  }, [data, key]);
  return <div className="storefront innovation-page"><ClientTopNav /><main id="main-content">{error ? <div className="innovation-empty"><h1>{error}</h1><Link to="/innovation">Explore innovations →</Link></div> : data?.requestKey === key ? <Showcase key={key} data={data} preview={preview} /> : <p role="status" className="innovation-empty">Loading innovation…</p>}</main><StoreFooter /></div>;
}
