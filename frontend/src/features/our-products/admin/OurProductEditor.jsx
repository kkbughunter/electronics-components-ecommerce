import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AdminConsoleLayout from '../../admin/components/AdminConsoleLayout';
import ProductImage from '../../client/components/ProductImage';
import productApi from '../../../core/api/productApi';
import getApiErrorMessage from '../../../core/utils/apiError';
import { videoEmbed } from '../../innovation/model';
import api from '../api';
import { developerNames, emptyForm, imageSrc, money, moveItem, toPayload } from '../model';
import './ourProductsAdmin.css';

const MAX_SLIDER = 15;

export default function OurProductEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState(emptyForm);
  const [record, setRecord] = useState(null);
  const [search, setSearch] = useState(''), [products, setProducts] = useState([]), [product, setProduct] = useState(null);
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(Boolean(id)), [busy, setBusy] = useState(false), [uploading, setUploading] = useState(false);
  const [error, setError] = useState(''), [message, setMessage] = useState('');

  const set = (key, value) => setForm(f => ({ ...f, [key]: value }));

  useEffect(() => {
    if (!id) return undefined;
    let active = true;
    api.get(id).then(data => {
      if (!active) return;
      setRecord(data);
      setForm({ productId: String(data.productId), developedBy: data.developedBy || '', about: data.about || '', mainImageId: data.mainImageId || '', galleryImageIds: data.galleryImageIds || [], youtubeUrl: data.youtubeUrl || '', videoOrientation: data.videoOrientation || 'HORIZONTAL', displayOrder: data.displayOrder ?? '', published: data.published });
    }).catch(err => { if (active) setError(getApiErrorMessage(err, 'Unable to load this product.')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      productApi.getAdminProducts({ q: search, page: 0, size: 30 })
        .then(r => { if (active) setProducts(r.data.data?.content || []); })
        .catch(() => { if (active) setError('Unable to load products. Please retry.'); });
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [search]);

  const loadImages = useCallback(async productId => {
    if (!productId) { setImages([]); return; }
    try { setImages((await productApi.getProductImages(productId)).data.data || []); }
    catch (err) { setError(getApiErrorMessage(err, 'Unable to load product photos.')); }
  }, []);

  useEffect(() => {
    if (!form.productId) return undefined;
    let active = true;
    productApi.getProductDetails(form.productId).then(r => { if (active) setProduct(r.data.data); }).catch(() => { if (active) setProduct(null); });
    productApi.getProductImages(form.productId).then(r => { if (active) setImages(r.data.data || []); })
      .catch(err => { if (active) setError(getApiErrorMessage(err, 'Unable to load product photos.')); });
    return () => { active = false; };
  }, [form.productId]);

  const changeProduct = value => {
    setProduct(null); setImages([]);
    setForm(f => ({ ...f, productId: value, mainImageId: '', galleryImageIds: [] }));
  };

  const upload = async event => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length || !form.productId) return;
    setUploading(true); setError(''); setMessage('');
    try {
      const uploaded = (await productApi.uploadProductImages(form.productId, files)).data.data || [];
      await loadImages(form.productId);
      setForm(f => {
        const gallery = [...f.galleryImageIds];
        for (const u of uploaded) if (gallery.length < MAX_SLIDER && !gallery.includes(u.uploadId)) gallery.push(u.uploadId);
        return { ...f, galleryImageIds: gallery, mainImageId: f.mainImageId || uploaded[0]?.uploadId || '' };
      });
      setMessage(`${uploaded.length} photo${uploaded.length === 1 ? '' : 's'} uploaded and added to the slider. Photos appear once processing finishes; use Refresh photos.`);
    } catch (err) { setError(getApiErrorMessage(err, 'Unable to upload photos.')); }
    finally { setUploading(false); }
  };

  const deleteImage = async uploadId => {
    if (!window.confirm('Delete this photo from the product permanently?')) return;
    setError('');
    try {
      await productApi.deleteProductImage(form.productId, uploadId);
      setForm(f => ({ ...f, galleryImageIds: f.galleryImageIds.filter(x => x !== uploadId), mainImageId: f.mainImageId === uploadId ? '' : f.mainImageId }));
      await loadImages(form.productId);
    } catch (err) { setError(getApiErrorMessage(err, 'Unable to delete this photo.')); }
  };

  const toggleSlider = uploadId => {
    if (form.galleryImageIds.includes(uploadId)) { set('galleryImageIds', form.galleryImageIds.filter(x => x !== uploadId)); return; }
    if (form.galleryImageIds.length >= MAX_SLIDER) { setError(`The slider holds up to ${MAX_SLIDER} photos.`); return; }
    set('galleryImageIds', [...form.galleryImageIds, uploadId]);
  };

  const save = async event => {
    event.preventDefault();
    setBusy(true); setError(''); setMessage('');
    try {
      const saved = await api.save(record?.id, toPayload(form));
      setRecord(saved);
      setMessage(saved.published ? 'Saved and published.' : 'Saved as draft.');
      if (!record?.id) navigate(`/superadmin/our-products/${saved.id}/edit`, { replace: true });
    } catch (err) { setError(getApiErrorMessage(err, 'Unable to save.')); }
    finally { setBusy(false); }
  };

  const imageById = Object.fromEntries(images.map(img => [img.uploadId, img]));
  const developers = developerNames(form.developedBy);
  const videoValid = !form.youtubeUrl.trim() || Boolean(videoEmbed(form.youtubeUrl.trim()));

  return <AdminConsoleLayout activeNav="ourProducts" title={id ? 'Edit our product' : 'Add our product'} subtitle="Products designed and manufactured in-house." topActions={<Link to="/superadmin/our-products" className="opa-link">← All our products</Link>}>
    {loading ? <p role="status">Loading…</p> : <form className="opa opa-form" onSubmit={save}>
      {message && <p role="status" className="opa-success">{message}</p>}
      {error && <p role="alert" className="opa-error">{error}</p>}

      <fieldset className="opa-panel" disabled={busy}>
        <legend>1. Product</legend>
        <p className="opa-hint">Price, stock, category and checkout come from the catalog product. Create the product first if it doesn’t exist yet.</p>
        <div className="opa-grid">
          <label className="opa-field">Find a product<input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name" /></label>
          <label className="opa-field">Linked product *<select required value={form.productId} onChange={e => changeProduct(e.target.value)}>
            <option value="">Select a product</option>
            {form.productId && !products.some(p => String(p.productId) === form.productId) && <option value={form.productId}>{product?.name || record?.product?.name || `Product #${form.productId}`}</option>}
            {products.map(p => <option key={p.productId} value={p.productId}>{p.name} — {money(p.price)}</option>)}
          </select></label>
        </div>
        {product && <p className="opa-summary"><strong>{product.name}</strong> · {money(product.price)} · {product.stockQuantity} in stock · {product.categoryName || 'No category'} · {product.isActive ? 'Active' : 'Inactive'}</p>}
        <div className="opa-inline-links">
          <Link to="/superadmin/products/new" target="_blank" rel="noopener noreferrer">+ Create a new catalog product ↗</Link>
          {form.productId && <Link to={`/superadmin/products/${form.productId}/edit`} target="_blank" rel="noopener noreferrer">Edit price, stock & category ↗</Link>}
        </div>
      </fieldset>

      <fieldset className="opa-panel" disabled={busy}>
        <legend>2. Details</legend>
        <label className="opa-field">Developed by<input maxLength={300} value={form.developedBy} onChange={e => set('developedBy', e.target.value)} placeholder="e.g. Asha, Ravi Kumar, Villpo R&D" /></label>
        <p className="opa-hint">Separate names with commas.{developers.length > 0 && <> Shown as: {developers.map(name => <span key={name} className="opa-chip">{name}</span>)}</>}</p>
        <label className="opa-field">About this product<textarea rows={8} maxLength={10000} value={form.about} onChange={e => set('about', e.target.value)} placeholder="What it does, key features, what's in the box…" /></label>
        <p className="opa-hint">{form.about.length}/10000 · Leave a blank line between paragraphs.</p>
      </fieldset>

      <fieldset className="opa-panel" disabled={busy}>
        <legend>3. Photos</legend>
        {!form.productId ? <p className="opa-hint">Select a product to upload photos.</p> : <>
          <div className="opa-inline-links">
            <label className="opa-button is-secondary">{uploading ? 'Uploading…' : 'Upload photos'}<input type="file" hidden accept="image/jpeg,image/png,image/webp" multiple disabled={uploading} onChange={upload} /></label>
            <button type="button" className="opa-small" onClick={() => loadImages(form.productId)}>Refresh photos</button>
            <small className="opa-hint">JPEG, PNG or WebP. Tick “Slider” to show a photo in the slider; choose one main photo (icon).</small>
          </div>
          {images.length === 0 && <p className="opa-hint">No photos yet.</p>}
          <div className="opa-images">{images.map(img => <div key={img.uploadId} className={`opa-image ${form.galleryImageIds.includes(img.uploadId) ? 'is-selected' : ''}`}>
            <ProductImage src={imageSrc(img, 'thumb')} alt={img.filename || ''} />
            {img.processingStatus !== 'READY' && <span className="opa-badge">{img.processingStatus || 'Processing'}</span>}
            <label><input type="checkbox" checked={form.galleryImageIds.includes(img.uploadId)} onChange={() => toggleSlider(img.uploadId)} /> Slider</label>
            <label><input type="radio" name="opa-main" checked={form.mainImageId === img.uploadId} onChange={() => set('mainImageId', img.uploadId)} /> Main photo</label>
            <button type="button" className="opa-link-danger" onClick={() => deleteImage(img.uploadId)}>Delete</button>
          </div>)}</div>
          {form.galleryImageIds.length > 0 && <>
            <h3 className="opa-subhead">Slider order ({form.galleryImageIds.length}/{MAX_SLIDER})</h3>
            <ol className="opa-order">{form.galleryImageIds.map((uploadId, index) => <li key={uploadId}>
              <ProductImage src={imageSrc(imageById[uploadId], 'thumb')} alt="" />
              <span>Photo {index + 1}</span>
              <button type="button" aria-label="Move earlier" disabled={index === 0} onClick={() => set('galleryImageIds', moveItem(form.galleryImageIds, index, -1))}>↑</button>
              <button type="button" aria-label="Move later" disabled={index === form.galleryImageIds.length - 1} onClick={() => set('galleryImageIds', moveItem(form.galleryImageIds, index, 1))}>↓</button>
              <button type="button" aria-label="Remove from slider" onClick={() => toggleSlider(uploadId)}>✕</button>
            </li>)}</ol>
          </>}
        </>}
      </fieldset>

      <fieldset className="opa-panel" disabled={busy}>
        <legend>4. Video (optional)</legend>
        <p className="opa-hint">Shown first in the slider.</p>
        <label className="opa-field">YouTube link<input value={form.youtubeUrl} onChange={e => set('youtubeUrl', e.target.value)} placeholder="https://www.youtube.com/watch?v=… or https://youtube.com/shorts/…" aria-invalid={!videoValid} /></label>
        {!videoValid && <p className="opa-error">Use a YouTube link such as https://youtu.be/VIDEO_ID</p>}
        <div className="opa-radios" role="radiogroup" aria-label="Video orientation">
          <label><input type="radio" name="opa-orientation" checked={form.videoOrientation === 'HORIZONTAL'} onChange={() => set('videoOrientation', 'HORIZONTAL')} /> Horizontal (16:9)</label>
          <label><input type="radio" name="opa-orientation" checked={form.videoOrientation === 'VERTICAL'} onChange={() => set('videoOrientation', 'VERTICAL')} /> Vertical (9:16, Shorts)</label>
        </div>
      </fieldset>

      <fieldset className="opa-panel" disabled={busy}>
        <legend>5. Visibility</legend>
        <div className="opa-grid">
          <label className="opa-field">Display order<input type="number" min="0" max="9999" value={form.displayOrder} onChange={e => set('displayOrder', e.target.value)} placeholder="Lower shows first" /></label>
          <label className="opa-check"><input type="checkbox" checked={form.published} onChange={e => set('published', e.target.checked)} /> Published: show on the home screen and the Our Products page</label>
        </div>
      </fieldset>

      <div className="opa-footer">
        <button type="submit" className="opa-button" disabled={busy || !videoValid}>{busy ? 'Saving…' : 'Save'}</button>
        {record?.published && <Link to={`/our-products/${record.productId}`} target="_blank" rel="noopener noreferrer" className="opa-link">View live ↗</Link>}
      </div>
    </form>}
  </AdminConsoleLayout>;
}
