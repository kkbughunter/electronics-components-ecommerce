import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import AdminConsoleLayout from '../../admin/components/AdminConsoleLayout';
import productApi from '../../../core/api/productApi';
import getApiErrorMessage from '../../../core/utils/apiError';
import api from '../api';
import { emptyContent, newSection, sectionTypes, money, DEFAULT_THEME_COLOR } from '../model';
import MediaPicker from './MediaPicker';
import SectionEditor from './SectionEditor';
import './editor.css';

export default function InnovationEditor() {
  const { id } = useParams();
  return <Editor key={id || 'new'} id={id} />;
}
function Editor({ id }) {
  const navigate = useNavigate(); const [params] = useSearchParams();
  const [project, setProject] = useState(null), [content, setContent] = useState(emptyContent), [slug, setSlug] = useState(''), [productId, setProductId] = useState(params.get('productId') || '');
  const [product, setProduct] = useState(null), [search, setSearch] = useState(''), [products, setProducts] = useState([]);
  const [media, setMedia] = useState([]), [loading, setLoading] = useState(Boolean(id)), [busy, setBusy] = useState(false), [dirty, setDirty] = useState(false);
  const [error, setError] = useState(''), [message, setMessage] = useState(''), [sectionType, setSectionType] = useState('image-text');
  const [preview, setPreview] = useState(null), [previewWidth, setPreviewWidth] = useState('desktop');
  const accept = value => { setProject(value); setContent({ ...emptyContent(), ...value.content, themeColor: value.content.themeColor || DEFAULT_THEME_COLOR, sections: value.content.sections || [], topics: value.content.topics || [] }); setSlug(value.slug); setProductId(String(value.product.productId)); setProduct(value.product); setDirty(false); };
  useEffect(() => { if (!id) return; let active = true; Promise.all([api.get(id), api.media(id)]).then(([p, m]) => { if (active) { accept(p); setMedia(m); } }).catch(err => { if (active) setError(getApiErrorMessage(err, 'Unable to load this project.')); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, [id]);
  useEffect(() => { let active = true; const timer = setTimeout(() => { productApi.getAdminProducts({ q: search, page: 0, size: 30 }).then(r => { if (active) setProducts(r.data.data?.content || []); }).catch(() => { if (active) setError('Unable to load products. Please retry.'); }); }, 250); return () => { active = false; clearTimeout(timer); }; }, [search]);
  useEffect(() => { if (!productId) return; let active = true; productApi.getProductDetails(productId).then(r => { if (active) setProduct(r.data.data); }).catch(err => { if (active) { setProduct(null); setError(getApiErrorMessage(err, 'Unable to load the linked product.')); } }); return () => { active = false; }; }, [productId]);
  useEffect(() => { const warn = e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } }; window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn); }, [dirty]);
  const change = (key, value) => { setContent(c => ({ ...c, [key]: value })); setDirty(true); };
  const save = async () => {
    if (!productId || !slug) throw new Error('Choose a product and enter a URL slug first.');
    if (!/^#[0-9a-f]{6}$/i.test(content.themeColor)) throw new Error('Enter a theme color as a six-digit hex code, such as #245e57.');
    const result = await api.save(id || project?.id, { productId: Number(productId), slug, version: project?.version, content }); accept(result); return result;
  };
  const action = async type => {
    setBusy(true); setError(''); setMessage('');
    try {
      if (type === 'unpublish') { const result = await api.unpublish(id, project.version); setProject(result); setMessage('Innovation deactivated and hidden from the homepage and gallery. Its product remains available while active.'); }
      else {
        const saved = await save();
        if (type === 'publish') { accept(await api.publish(saved.id, saved.version)); setMessage('Showcase published.'); }
        else if (type === 'preview') { setPreview({ ...(await api.preview(saved.id)), revision: saved.version }); }
        else setMessage('Draft saved.');
        if (!id) navigate(`/superadmin/innovation/${saved.id}/edit`, { replace: true });
      }
    } catch (err) { setError(getApiErrorMessage(err, err.message || 'Unable to save this showcase.')); }
    finally { setBusy(false); }
  };
  const refreshMedia = async () => { try { setMedia(await api.media(id || project?.id)); setMessage('Media refreshed.'); } catch (err) { setError(getApiErrorMessage(err, 'Unable to refresh media.')); } };
  const upload = async e => {
    const input = e.target;
    const files = Array.from(input.files || []);
    if (!files.length) return;
    if (files.length > 8) { setError('Choose up to 8 images at a time.'); input.value = ''; return; }
    setBusy(true); setError(''); setMessage('');
    try {
      // A draft gives the images an owner, including when an upload needs retrying.
      const owner = id || (await save()).id;
      await api.upload(owner, files);
      setMedia(await api.media(owner));
      setMessage('Images uploaded. Refresh media after processing finishes, then select your cover and hero images.');
      if (!id) navigate(`/superadmin/innovation/${owner}/edit`, { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, err.message || 'Unable to upload images.'));
    } finally { setBusy(false); input.value = ''; }
  };
  const move = (index, offset) => { const sections = [...content.sections]; [sections[index], sections[index + offset]] = [sections[index + offset], sections[index]]; change('sections', sections); };
  if (loading) return <AdminConsoleLayout activeNav="innovation" title="Innovation"><p role="status">Loading editor…</p></AdminConsoleLayout>;
  return <AdminConsoleLayout activeNav="innovation" title={id ? 'Edit showcase' : 'Create showcase'} subtitle="Build a page as original as the gadget behind it." topActions={<Link to="/superadmin/innovation">All innovations</Link>}>
    <div className="innovation-admin innovation-editor">
      <div className="innovation-editor-actions"><span>{project?.status === 'PUBLISHED' ? 'Published' : project?.everPublished ? 'Inactive' : 'Draft'}{dirty ? ' · Unsaved changes' : ''}</span><div><button type="button" disabled={busy} onClick={() => action('save')}>Save draft</button><button type="button" disabled={busy || !id} onClick={() => action('preview')}>Save & preview</button><button className="innovation-button" type="button" disabled={busy || !id} onClick={() => action('publish')}>{busy ? 'Working…' : 'Publish showcase'}</button></div></div>
      {error && <p role="alert" className="innovation-error">{error} {id && <button onClick={() => window.location.reload()}>Reload saved version</button>}</p>}{message && <p role="status" className="innovation-success">{message}</p>}
      <fieldset disabled={busy} className="innovation-editor-panel"><legend>01 / The gadget</legend><p>Price and stock belong to your store product. Changes to them take effect immediately.</p>
        <div className="innovation-editor-grid"><label className="innovation-field">Find a product<input value={search} disabled={project?.everPublished} onChange={e => setSearch(e.target.value)} placeholder="Search by product name" /></label><label className="innovation-field">Linked product<select value={productId} disabled={project?.everPublished} onChange={e => { setProductId(e.target.value); setDirty(true); }}><option value="">Select a product</option>{productId && !products.some(p => String(p.productId) === productId) && <option value={productId}>{product?.name || `Product #${productId}`}</option>}{products.map(p => <option value={p.productId} key={p.productId}>{p.name} — {money(p.price)}</option>)}</select></label></div>
        <div className="innovation-product-summary">{product && <p><strong>{product.name} · {money(product.price)}</strong><span>{product.stockQuantity} in stock · {product.isActive ? 'Active' : 'Inactive'}</span></p>}<div><Link to="/superadmin/products/new?innovation=1" target="_blank" rel="noopener noreferrer">+ Add a new gadget ↗</Link>{productId && <Link to={`/superadmin/products/${productId}/edit`} target="_blank" rel="noopener noreferrer">Edit price, stock & product details ↗</Link>}<button type="button" onClick={async () => { try { const r = await productApi.getAdminProducts({ q: search, page: 0, size: 30 }); setProducts(r.data.data?.content || []); if (productId) setProduct((await productApi.getProductDetails(productId)).data.data); } catch { setError('Unable to refresh product details.'); } }}>Refresh products</button></div></div>
      </fieldset>
      <fieldset disabled={busy} className="innovation-editor-panel"><legend>02 / First impression</legend><div className="innovation-editor-grid"><label className="innovation-field">Project title<input maxLength={200} value={content.title} onChange={e => change('title', e.target.value)} /></label><label className="innovation-field">Page URL /innovation/<input disabled={project?.everPublished} maxLength={120} value={slug} onChange={e => { setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-')); setDirty(true); }} placeholder="smart-garden-controller" /></label></div><label className="innovation-field">Short introduction<textarea maxLength={600} rows="3" value={content.summary} onChange={e => change('summary', e.target.value)} /></label><div className="innovation-editor-grid"><label className="innovation-field">Topics (comma separated)<input value={(content.topics || []).join(', ')} onChange={e => change('topics', e.target.value.split(',').map(t => t.trimStart()))} onBlur={() => change('topics', content.topics.map(t => t.trim()).filter(Boolean))} placeholder="IoT, Smart home" /></label><label className="innovation-field">Featured priority (optional; lowest comes first)<input type="number" min="0" max="9999" value={content.featuredOrder ?? ''} onChange={e => change('featuredOrder', e.target.value === '' ? null : Number(e.target.value))} /></label></div>
        <div className="innovation-editor-grid"><label className="innovation-field">Theme color<input type="color" value={/^#[0-9a-f]{6}$/i.test(content.themeColor) ? content.themeColor : DEFAULT_THEME_COLOR} onChange={e => change('themeColor', e.target.value)} /></label><label className="innovation-field">Color code<input maxLength={7} value={content.themeColor} onChange={e => change('themeColor', e.target.value)} placeholder="#245e57" spellCheck={false} /></label></div>
        {<><p className="innovation-editor-hint">Choose a product and enter a URL slug before uploading. Your first upload automatically saves a draft. Upload up to 8 JPEG, PNG or WebP images.</p><div className="innovation-media-tools"><label className="innovation-small-button">Upload images<input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy || !productId || !slug} onChange={upload} /></label><button type="button" className="innovation-small-button" disabled={!id && !project?.id} onClick={refreshMedia}>Refresh media</button><small>{media.length} images · Images must show READY before publishing.</small></div><div className="innovation-editor-grid"><MediaPicker label="Gallery cover" value={content.coverImageId} onChange={v => change('coverImageId', v)} media={media} /><label className="innovation-field">Cover image description<input maxLength={300} value={content.coverAlt} onChange={e => change('coverAlt', e.target.value)} /></label><MediaPicker label="Opening hero image" value={content.heroImageId} onChange={v => change('heroImageId', v)} media={media} /><label className="innovation-field">Hero image description<input maxLength={300} value={content.heroAlt} onChange={e => change('heroAlt', e.target.value)} /></label></div></>}
      </fieldset>
      <fieldset disabled={busy} className="innovation-editor-panel"><legend>03 / Tell the story</legend><p>Mix wide photographs, square images, demonstrations and details. Use **bold text** for emphasis.</p>{content.sections.map((section, index) => <SectionEditor key={index} section={section} index={index} count={content.sections.length} media={media} onChange={s => change('sections', content.sections.map((old, i) => i === index ? s : old))} onMove={offset => move(index, offset)} onDuplicate={() => change('sections', content.sections.flatMap((s, i) => i === index ? [s, structuredClone(s)] : [s]))} onRemove={() => change('sections', content.sections.filter((_, i) => i !== index))} />)}<div className="innovation-add-section"><label>Section type<select aria-label="Section type" value={sectionType} onChange={e => setSectionType(e.target.value)}>{Object.entries(sectionTypes).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label><button type="button" className="innovation-button secondary" disabled={content.sections.length >= 40} onClick={() => change('sections', [...content.sections, newSection(sectionType)])}>+ Add section</button></div></fieldset>
      <fieldset disabled={busy} className="innovation-editor-panel"><legend>04 / Meet the maker</legend><div className="innovation-editor-grid"><label className="innovation-field">Maker display name<input maxLength={120} value={content.makerName} onChange={e => change('makerName', e.target.value)} /></label><label className="innovation-field">Public website or profile (HTTPS)<input type="url" value={content.makerUrl} onChange={e => change('makerUrl', e.target.value)} /></label></div><label className="innovation-field">Their story<textarea rows="4" maxLength={5000} value={content.makerBio} onChange={e => change('makerBio', e.target.value)} /></label><MediaPicker label="Maker portrait (optional)" media={media} value={content.makerImageId} onChange={v => change('makerImageId', v)} /><label className="innovation-permission"><input type="checkbox" checked={Boolean(content.permissionConfirmed)} onChange={e => change('permissionConfirmed', e.target.checked)} />I have the maker’s permission to publish their story and media.</label></fieldset>
      {project?.status === 'PUBLISHED' && <div className="innovation-editor-panel"><h2>Publication</h2><p>Deactivating hides this innovation from the homepage and gallery. To stop selling the gadget, deactivate its product separately. Publish the showcase again to reactivate it.</p><button type="button" disabled={busy} className="innovation-small-button" onClick={() => action('unpublish')}>Deactivate innovation</button></div>}
      {preview && <section className="innovation-editor-preview"><div><h2>Saved draft preview</h2><label>Width<select value={previewWidth} onChange={e => setPreviewWidth(e.target.value)}><option value="desktop">Desktop</option><option value="mobile">Mobile</option></select></label><button onClick={() => setPreview(null)}>Close preview</button></div><iframe key={preview.revision} title="Innovation draft preview" src={`/superadmin/innovation/${id}/preview`} style={{ width: previewWidth === 'mobile' ? '390px' : '100%', maxWidth: '100%', height: '800px' }} /></section>}
    </div>
  </AdminConsoleLayout>;
}
