import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AdminConsoleLayout from '../../admin/components/AdminConsoleLayout';
import ProductImage from '../../client/components/ProductImage';
import categoryApi from '../../../core/api/categoryApi';
import productApi from '../../../core/api/productApi';
import getApiErrorMessage from '../../../core/utils/apiError';
import { videoEmbed } from '../../innovation/model';
import api from '../api';
import { ourProductPath } from '../../../core/utils/slug';
import {
  MAX_OPTIONS, activeOptions, addOption, addValues, assignPhoto, developerNames, emptyForm, formFromRecord, imageSrc, margin, money,
  moveItem, photoOption, photoValue, removeOption, removeValue, renameOption, renameValue, toPayload, updateVariant, variantLabel,
  MAX_STORY_BLOCKS, addStoryBlock, moveStoryBlock, removeStoryBlock, updateStoryBlock,
} from '../model';
import './ourProductsAdmin.css';

const MAX_SLIDER = 15;

function OptionEditor({ option, onRename, onAddValues, onRemoveValue, onRenameValue, onRemove }) {
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState(null);
  const commit = () => { if (draft.trim()) onAddValues(draft); setDraft(''); };
  return <div className="opa-option">
    <div className="opa-option-head">
      <label className="opa-field">Option name<input value={option.name} maxLength={30} onChange={e => onRename(e.target.value)} placeholder="e.g. Color, Size" /></label>
      <button type="button" className="opa-small is-danger" onClick={onRemove}>Remove option</button>
    </div>
    <div className="opa-values" aria-label={`${option.name || 'Option'} values`}>
      {option.values.map(value => editing?.value === value
        ? <input key={value} className="opa-value-edit" autoFocus maxLength={25} value={editing.text} aria-label={`Rename ${value}`}
            onChange={e => setEditing({ value, text: e.target.value })}
            onBlur={() => { onRenameValue(value, editing.text); setEditing(null); }}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } if (e.key === 'Escape') setEditing(null); }} />
        : <span key={value} className="opa-value">
            <button type="button" className="opa-value-name" title="Rename" onClick={() => setEditing({ value, text: value })}>{value}</button>
            <button type="button" aria-label={`Remove ${value}`} onClick={() => onRemoveValue(value)}>✕</button>
          </span>)}
      <input className="opa-value-add" value={draft} maxLength={200} onChange={e => setDraft(e.target.value)} onBlur={commit}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); commit(); } }}
        placeholder={option.values.length ? 'Add another value' : 'Type values, e.g. Black, Red, Yellow'} aria-label={`Add ${option.name || 'option'} values`} />
    </div>
  </div>;
}

export default function OurProductEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState(emptyForm);
  const [record, setRecord] = useState(null);
  const [categories, setCategories] = useState([]);
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(Boolean(id)), [busy, setBusy] = useState(false), [uploading, setUploading] = useState(false);
  const [error, setError] = useState(''), [message, setMessage] = useState('');
  const [uploadFor, setUploadFor] = useState('');

  const set = (key, value) => setForm(f => ({ ...f, [key]: value }));
  const photoProductId = record?.productId;

  useEffect(() => {
    if (!id) return undefined;
    let active = true;
    api.get(id).then(data => {
      if (!active) return;
      setRecord(data);
      setForm(formFromRecord(data));
    }).catch(err => { if (active) setError(getApiErrorMessage(err, 'Unable to load this product.')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    let active = true;
    categoryApi.getAllCategories()
      .then(r => { if (active) setCategories((Array.isArray(r.data?.data) ? r.data.data : []).filter(c => c?.categoryId != null)); })
      .catch(() => { if (active) setError('Unable to load categories. Please retry.'); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!photoProductId) return undefined;
    let active = true;
    productApi.getProductImages(photoProductId).then(r => { if (active) setImages(r.data.data || []); })
      .catch(err => { if (active) setError(getApiErrorMessage(err, 'Unable to load product photos.')); });
    return () => { active = false; };
  }, [photoProductId]);

  const loadImages = useCallback(async () => {
    if (!photoProductId) return;
    try { setImages((await productApi.getProductImages(photoProductId)).data.data || []); }
    catch (err) { setError(getApiErrorMessage(err, 'Unable to load product photos.')); }
  }, [photoProductId]);

  const upload = async event => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length || !photoProductId) return;
    setUploading(true); setError(''); setMessage('');
    try {
      const uploaded = (await productApi.uploadProductImages(photoProductId, files)).data.data || [];
      await loadImages();
      const forValue = photoOption(form) ? uploadFor : '';
      setForm(f => {
        if (forValue) {
          // Photos of one colour are shown when that colour is chosen, not in the general slider.
          let next = f;
          for (const u of uploaded) next = assignPhoto(next, u.uploadId, forValue);
          return { ...next, mainImageId: f.mainImageId || uploaded[0]?.uploadId || '' };
        }
        const gallery = [...f.galleryImageIds];
        for (const u of uploaded) if (gallery.length < MAX_SLIDER && !gallery.includes(u.uploadId)) gallery.push(u.uploadId);
        return { ...f, galleryImageIds: gallery, mainImageId: f.mainImageId || uploaded[0]?.uploadId || '' };
      });
      setMessage(`${uploaded.length} photo${uploaded.length === 1 ? '' : 's'} uploaded${forValue ? ` for ${forValue}` : ' and added to the slider'}. Photos appear once processing finishes; use Refresh photos. Save to keep the changes.`);
    } catch (err) { setError(getApiErrorMessage(err, 'Unable to upload photos.')); }
    finally { setUploading(false); }
  };

  // A banner photo is uploaded straight into its block; it is not added to the slider.
  const uploadStoryImage = async (key, event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !photoProductId) return;
    setUploading(true); setError(''); setMessage('');
    try {
      const uploaded = (await productApi.uploadProductImages(photoProductId, [file])).data.data || [];
      await loadImages();
      if (uploaded[0]) setForm(f => updateStoryBlock(f, key, { imageId: uploaded[0].uploadId }));
      setMessage('Banner photo uploaded. It appears once processing finishes; save to keep the changes.');
    } catch (err) { setError(getApiErrorMessage(err, 'Unable to upload the photo.')); }
    finally { setUploading(false); }
  };

  const deleteImage = async uploadId => {
    if (!window.confirm('Delete this photo permanently?')) return;
    setError('');
    try {
      await productApi.deleteProductImage(photoProductId, uploadId);
      setForm(f => ({
        ...f, galleryImageIds: f.galleryImageIds.filter(x => x !== uploadId), mainImageId: f.mainImageId === uploadId ? '' : f.mainImageId,
        variants: f.variants.map(v => ({ ...v, imageIds: (v.imageIds || []).filter(id => id !== uploadId) })),
        storyBlocks: f.storyBlocks.map(b => b.imageId === uploadId ? { ...b, imageId: '' } : b),
      }));
      await loadImages();
    } catch (err) { setError(getApiErrorMessage(err, 'Unable to delete this photo.')); }
  };

  const toggleSlider = uploadId => {
    if (form.galleryImageIds.includes(uploadId)) { set('galleryImageIds', form.galleryImageIds.filter(x => x !== uploadId)); return; }
    if (form.galleryImageIds.length >= MAX_SLIDER) { setError(`The slider holds up to ${MAX_SLIDER} photos.`); return; }
    set('galleryImageIds', [...form.galleryImageIds, uploadId]);
  };

  const save = async event => {
    event.preventDefault();
    const unnamed = form.options.find(o => o.values.length && !o.name.trim());
    if (unnamed) { setError('Give every option a name, such as Color.'); return; }
    setBusy(true); setError(''); setMessage('');
    try {
      const saved = await api.save(record?.id, toPayload(form));
      setRecord(saved);
      setForm(formFromRecord(saved));
      setMessage(saved.published ? 'Saved and published.' : record?.id ? 'Saved as draft.' : 'Saved as draft. Now add photos, then publish.');
      if (!record?.id) navigate(`/superadmin/our-products/${saved.id}/edit`, { replace: true });
    } catch (err) { setError(getApiErrorMessage(err, 'Unable to save.')); }
    finally { setBusy(false); }
  };

  const imageById = Object.fromEntries(images.map(img => [img.uploadId, img]));
  const developers = developerNames(form.developedBy);
  const videoValid = !form.youtubeUrl.trim() || Boolean(videoEmbed(form.youtubeUrl.trim()));
  const options = activeOptions(form.options);
  const photoKeyOption = photoOption(form);
  const savedVariantCount = record?.variants?.length || 0;
  const removedCount = record ? record.variants.filter(v => !form.variants.some(f => (f.id && f.id === v.id) || (!f.id && f.productId === v.productId))).length : 0;

  return <AdminConsoleLayout activeNav="ourProducts" title={id ? 'Edit our product' : 'Add our product'} subtitle="Products designed and manufactured in-house." topActions={<Link to="/superadmin/our-products" className="opa-link">← All our products</Link>}>
    {loading ? <p role="status">Loading…</p> : <form className="opa opa-form" onSubmit={save}>
      {message && <p role="status" className="opa-success">{message}</p>}
      {error && <p role="alert" className="opa-error">{error}</p>}

      <fieldset className="opa-panel" disabled={busy}>
        <legend>1. Product</legend>
        <p className="opa-hint">Our products are created here and are not bought from a vendor. Prices exclude GST.</p>
        <div className="opa-grid">
          <label className="opa-field">Product name *<input required maxLength={115} value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Villpo Smart Lamp" /></label>
          <label className="opa-field">Category *<select required value={form.categoryId} onChange={e => set('categoryId', e.target.value)}>
            <option value="">Select a category</option>
            {categories.map(c => <option key={c.categoryId} value={c.categoryId}>{c.categoryName}</option>)}
          </select></label>
          <label className="opa-field">GST % *<input required type="number" min="0" max="100" step="0.01" value={form.gstPercentage} onChange={e => set('gstPercentage', e.target.value)} /></label>
          <label className="opa-field">HSN code *<input required inputMode="numeric" pattern="[0-9]{4}|[0-9]{6}|[0-9]{8}" title="4, 6 or 8 digits" value={form.hsnCode} onChange={e => set('hsnCode', e.target.value.replace(/\D/g, '').slice(0, 8))} placeholder="4, 6 or 8 digits" /></label>
        </div>
        <div className="opa-grid is-three">
          <label className="opa-field">Weight (kg)<input type="number" min="0" step="0.001" value={form.weightKg} onChange={e => set('weightKg', e.target.value)} placeholder="Used for delivery charges" /></label>
          <label className="opa-field">Width (cm)<input type="number" min="0" step="0.01" value={form.widthCm} onChange={e => set('widthCm', e.target.value)} /></label>
          <label className="opa-field">Height (cm)<input type="number" min="0" step="0.01" value={form.heightCm} onChange={e => set('heightCm', e.target.value)} /></label>
        </div>
      </fieldset>

      <fieldset className="opa-panel" disabled={busy}>
        <legend>2. Options and variants</legend>
        <p className="opa-hint">Add options such as Color (Black, Red, Yellow) or Size. Every combination becomes a variant with its own price, manufacturing cost and stock. Click a value to rename it.</p>
        {form.options.map(option => <OptionEditor key={option.key} option={option}
          onRename={name => setForm(f => renameOption(f, option.key, name))}
          onAddValues={text => setForm(f => addValues(f, option.key, text))}
          onRemoveValue={value => setForm(f => removeValue(f, option.key, value))}
          onRenameValue={(oldValue, newValue) => setForm(f => renameValue(f, option.key, oldValue, newValue))}
          onRemove={() => setForm(f => removeOption(f, option.key))} />)}
        {form.options.length < MAX_OPTIONS && <div><button type="button" className="opa-small" onClick={() => setForm(addOption)}>+ Add option{form.options.length ? '' : ' (e.g. Color)'}</button></div>}

        <div className="opa-table-wrap">
          <table className="opa-variants">
            <thead><tr>
              <th scope="col">{options.length ? 'Variant' : 'Product'}</th>
              <th scope="col">Selling price ₹ *</th><th scope="col">MRP ₹</th>
              <th scope="col">Manufacturing cost ₹ *<span className="opa-th-hint">per piece, incl. packing</span></th>
              <th scope="col">Margin</th><th scope="col">Stock *</th>
              {photoProductId && <th scope="col">Photos</th>}
              <th scope="col">On sale</th>
            </tr></thead>
            <tbody>{form.variants.map((variant, index) => {
              const m = margin(variant.price, variant.manufacturingCost);
              const change = variant.loadedStock == null ? Number(variant.stockQuantity || 0) : Number(variant.stockQuantity || 0) - variant.loadedStock;
              const label = variantLabel(form.options, variant);
              const patch = value => setForm(f => updateVariant(f, index, value));
              return <tr key={variant.id ?? `${label}-${index}`} className={variant.active ? '' : 'is-off'}>
                <th scope="row">{label}{variant.productId && variant.productId === form.defaultProductId && savedVariantCount > 1 && <span className="opa-tag">Default</span>}</th>
                <td><input required aria-label={`${label} selling price`} type="number" min="0.01" step="0.01" value={variant.price} onChange={e => patch({ price: e.target.value })} /></td>
                <td><input aria-label={`${label} MRP`} type="number" min="0" step="0.01" value={variant.maxPrice} onChange={e => patch({ maxPrice: e.target.value })} placeholder="Optional" /></td>
                <td><input required aria-label={`${label} manufacturing cost`} type="number" min="0" step="0.0001" value={variant.manufacturingCost} onChange={e => patch({ manufacturingCost: e.target.value })} /></td>
                <td className={m && m.amount <= 0 ? 'opa-loss' : 'opa-margin'}>{m ? <>{money(m.amount)}<small>{m.percent}%</small></> : '—'}</td>
                <td>
                  <input required aria-label={`${label} stock`} type="number" min="0" step="1" value={variant.stockQuantity} onChange={e => patch({ stockQuantity: e.target.value })} />
                  {change > 0 && <small className="opa-stock-note">+{change} made{variant.manufacturingCost !== '' ? ` at ${money(variant.manufacturingCost)}` : ''}</small>}
                  {change < 0 && <small className="opa-stock-note is-loss">{change} written off</small>}
                </td>
                {photoProductId && <td><div className="opa-variant-photos" aria-label={`${label} photos`}>
                  {variant.imageIds?.length
                    ? variant.imageIds.slice(0, 3).map(id => <ProductImage key={id} className="opa-variant-thumb" src={imageSrc(imageById[id], 'thumb')} alt="" />)
                    : <small className="opa-hint">General photos</small>}
                  {variant.imageIds?.length > 3 && <small className="opa-hint">+{variant.imageIds.length - 3}</small>}
                </div></td>}
                <td><input type="checkbox" aria-label={`${label} on sale`} checked={variant.active} onChange={e => patch({ active: e.target.checked })} /></td>
              </tr>;
            })}</tbody>
          </table>
        </div>
        <p className="opa-hint">Raising stock records a production batch at the manufacturing cost (used for profit and reports). Lowering it writes the pieces off as a stock loss. Selling price must stay above the manufacturing cost.</p>
        {removedCount > 0 && <p className="opa-warning">{removedCount} saved variant{removedCount === 1 ? '' : 's'} will be removed and taken off sale when you save. Past orders are kept.</p>}
      </fieldset>

      <fieldset className="opa-panel" disabled={busy}>
        <legend>3. Details</legend>
        <label className="opa-field">Developed by<input maxLength={300} value={form.developedBy} onChange={e => set('developedBy', e.target.value)} placeholder="e.g. Asha, Ravi Kumar, Villpo R&D" /></label>
        <p className="opa-hint">Separate names with commas.{developers.length > 0 && <> Shown as: {developers.map(name => <span key={name} className="opa-chip">{name}</span>)}</>}</p>
        <label className="opa-field">About this product<textarea rows={8} maxLength={10000} value={form.about} onChange={e => set('about', e.target.value)} placeholder="What it does, key features, what's in the box…" /></label>
        <p className="opa-hint">{form.about.length}/10000 · Leave a blank line between paragraphs.</p>
      </fieldset>

      <fieldset className="opa-panel" disabled={busy}>
        <legend>4. Photos</legend>
        {!photoProductId ? <p className="opa-hint">Save the product once, then upload photos here.</p> : <>
          <div className="opa-inline-links">
            {photoKeyOption && <label className="opa-field opa-upload-for">Upload photos for<select value={uploadFor} onChange={e => setUploadFor(e.target.value)}>
              <option value="">All {photoKeyOption.name.toLowerCase()}s (general)</option>
              {photoKeyOption.values.map(value => <option key={value} value={value}>{value}</option>)}
            </select></label>}
            <label className="opa-button is-secondary">{uploading ? 'Uploading…' : uploadFor && photoKeyOption ? `Upload ${uploadFor} photos` : 'Upload photos'}<input type="file" hidden accept="image/jpeg,image/png,image/webp" multiple disabled={uploading} onChange={upload} /></label>
            <button type="button" className="opa-small" onClick={loadImages}>Refresh photos</button>
          </div>
          <p className="opa-hint">JPEG, PNG or WebP. {photoKeyOption ? `Give each ${photoKeyOption.name.toLowerCase()} its own photos with “Show for”: customers see them when they pick that ${photoKeyOption.name.toLowerCase()}, and the first one is its picture swatch and cart photo. ` : ''}General photos show for every {photoKeyOption ? photoKeyOption.name.toLowerCase() : 'variant'}; tick “Slider” to include them and choose one main photo.</p>
          {images.length === 0 && <p className="opa-hint">No photos yet.</p>}
          <div className="opa-images">{images.map((img, i) => <div key={img.uploadId} className={`opa-image ${form.galleryImageIds.includes(img.uploadId) ? 'is-selected' : ''}`}>
            <ProductImage src={imageSrc(img, 'thumb')} alt={img.filename || ''} />
            <span className="opa-hint">Photo {i + 1}</span>
            {img.processingStatus !== 'READY' && <span className="opa-badge">{img.processingStatus || 'Processing'}</span>}
            {photoKeyOption && <label className="opa-field opa-photo-for">Show for<select aria-label={`Photo ${i + 1} shown for`} value={photoValue(form, img.uploadId)} onChange={e => setForm(f => assignPhoto(f, img.uploadId, e.target.value))}>
              <option value="">All (general)</option>
              {photoKeyOption.values.map(value => <option key={value} value={value}>{value}</option>)}
            </select></label>}
            {!photoValue(form, img.uploadId) && <label><input type="checkbox" checked={form.galleryImageIds.includes(img.uploadId)} onChange={() => toggleSlider(img.uploadId)} /> Slider</label>}
            <label><input type="radio" name="opa-main" checked={form.mainImageId === img.uploadId} onChange={() => set('mainImageId', img.uploadId)} /> Main photo</label>
            <button type="button" className="opa-link-danger" onClick={() => deleteImage(img.uploadId)}>Delete</button>
          </div>)}</div>
          {form.galleryImageIds.length > 0 && <>
            <h3 className="opa-subhead">Slider order ({form.galleryImageIds.length}/{MAX_SLIDER})</h3>
            <ol className="opa-order">{form.galleryImageIds.map((uploadId, index) => <li key={uploadId}>
              <ProductImage src={imageSrc(imageById[uploadId], 'thumb')} alt="" />
              <span>Photo {images.findIndex(img => img.uploadId === uploadId) + 1 || '?'}</span>
              <button type="button" aria-label="Move earlier" disabled={index === 0} onClick={() => set('galleryImageIds', moveItem(form.galleryImageIds, index, -1))}>↑</button>
              <button type="button" aria-label="Move later" disabled={index === form.galleryImageIds.length - 1} onClick={() => set('galleryImageIds', moveItem(form.galleryImageIds, index, 1))}>↓</button>
              <button type="button" aria-label="Remove from slider" onClick={() => toggleSlider(uploadId)}>✕</button>
            </li>)}</ol>
          </>}
        </>}
      </fieldset>

      <fieldset className="opa-panel" disabled={busy}>
        <legend>5. Banner section (after “About this product”)</legend>
        <p className="opa-hint">Like a marketplace’s “From the manufacturer” section: wide photos with a heading and a few lines each, shown one below the other. Use photos of the product in use, close-ups and what’s in the box. A full-width banner can be an image with its text already designed in; make it wide (about 1600 × 600) so it is not too tall on the page.</p>
        <label className="opa-field">Section heading<input maxLength={80} value={form.storyTitle} onChange={e => set('storyTitle', e.target.value)} placeholder="From the makers" /></label>
        {!photoProductId && <p className="opa-hint">Save the product once to add banner photos.</p>}
        {form.storyBlocks.map((block, index) => <div key={block.key} className={`opa-story is-${block.layout.toLowerCase()} is-${block.theme.toLowerCase()}`}>
          <div className="opa-story-photo">
            {block.imageId ? <ProductImage src={imageSrc(imageById[block.imageId], 'medium')} alt="" /> : <span className="opa-hint">No photo</span>}
          </div>
          <div className="opa-story-fields">
            <div className="opa-story-head">
              <strong>Block {index + 1}</strong>
              <div className="opa-story-tools">
                <button type="button" aria-label={`Move block ${index + 1} up`} disabled={index === 0} onClick={() => setForm(f => moveStoryBlock(f, block.key, -1))}>↑</button>
                <button type="button" aria-label={`Move block ${index + 1} down`} disabled={index === form.storyBlocks.length - 1} onClick={() => setForm(f => moveStoryBlock(f, block.key, 1))}>↓</button>
                <button type="button" className="opa-link-danger" onClick={() => setForm(f => removeStoryBlock(f, block.key))}>Remove</button>
              </div>
            </div>
            <div className="opa-grid">
              <label className="opa-field">Layout<select value={block.layout} onChange={e => setForm(f => updateStoryBlock(f, block.key, { layout: e.target.value }))}>
                <option value="IMAGE_LEFT">Photo left, text right</option>
                <option value="IMAGE_RIGHT">Text left, photo right</option>
                <option value="FULL">Full-width banner</option>
              </select></label>
              <label className="opa-field">Colour<select value={block.theme} onChange={e => setForm(f => updateStoryBlock(f, block.key, { theme: e.target.value }))}>
                <option value="LIGHT">Light</option>
                <option value="DARK">Dark</option>
              </select></label>
            </div>
            {photoProductId && <div className="opa-inline-links">
              <label className="opa-field">Photo<select aria-label={`Block ${index + 1} photo`} value={block.imageId} onChange={e => setForm(f => updateStoryBlock(f, block.key, { imageId: e.target.value }))}>
                <option value="">No photo</option>
                {images.map((img, i) => <option key={img.uploadId} value={img.uploadId}>Photo {i + 1}</option>)}
              </select></label>
              <label className="opa-small">{uploading ? 'Uploading…' : 'Upload a new photo'}<input type="file" hidden accept="image/jpeg,image/png,image/webp" disabled={uploading} onChange={e => uploadStoryImage(block.key, e)} /></label>
            </div>}
            <label className="opa-field">Heading{block.layout === 'FULL' ? ' (optional)' : ''}<input aria-label={`Block ${index + 1} heading`} maxLength={120} value={block.title} onChange={e => setForm(f => updateStoryBlock(f, block.key, { title: e.target.value }))} placeholder="e.g. Bright, even light" /></label>
            <label className="opa-field">Text<textarea aria-label={`Block ${index + 1} text`} rows={3} maxLength={1000} value={block.text} onChange={e => setForm(f => updateStoryBlock(f, block.key, { text: e.target.value }))} placeholder="Two or three sentences about this feature." /></label>
          </div>
        </div>)}
        {form.storyBlocks.length < MAX_STORY_BLOCKS && <div><button type="button" className="opa-small" onClick={() => setForm(addStoryBlock)}>+ Add banner block</button></div>}
      </fieldset>

      <fieldset className="opa-panel" disabled={busy}>
        <legend>6. Video (optional)</legend>
        <p className="opa-hint">Shown first in the slider.</p>
        <label className="opa-field">YouTube link<input value={form.youtubeUrl} onChange={e => set('youtubeUrl', e.target.value)} placeholder="https://www.youtube.com/watch?v=… or https://youtube.com/shorts/…" aria-invalid={!videoValid} /></label>
        {!videoValid && <p className="opa-error">Use a YouTube link such as https://youtu.be/VIDEO_ID</p>}
        <div className="opa-radios" role="radiogroup" aria-label="Video orientation">
          <label><input type="radio" name="opa-orientation" checked={form.videoOrientation === 'HORIZONTAL'} onChange={() => set('videoOrientation', 'HORIZONTAL')} /> Horizontal (16:9)</label>
          <label><input type="radio" name="opa-orientation" checked={form.videoOrientation === 'VERTICAL'} onChange={() => set('videoOrientation', 'VERTICAL')} /> Vertical (9:16, Shorts)</label>
        </div>
      </fieldset>

      <fieldset className="opa-panel" disabled={busy}>
        <legend>7. Visibility</legend>
        <div className="opa-grid">
          <label className="opa-field">Display order<input type="number" min="0" max="9999" value={form.displayOrder} onChange={e => set('displayOrder', e.target.value)} placeholder="Lower shows first" /></label>
          <label className="opa-check"><input type="checkbox" checked={form.published} disabled={!photoProductId} onChange={e => set('published', e.target.checked)} /> Published: show on the home screen, the Our Products page and in search</label>
          <label className="opa-check"><input type="checkbox" checked={form.comingSoon} disabled={!photoProductId} onChange={e => set('comingSoon', e.target.checked)} /> Coming soon: visible on its page but customers cannot add it to the cart or buy it</label>
          {form.comingSoon && <label className="opa-check"><input type="checkbox" checked={form.showPriceWhenComingSoon} onChange={e => set('showPriceWhenComingSoon', e.target.checked)} /> Show the price while it is coming soon</label>}
        </div>
        {!photoProductId && <p className="opa-hint">You can publish after saving and adding photos.</p>}
      </fieldset>

      <div className="opa-footer">
        <button type="submit" className="opa-button" disabled={busy || !videoValid}>{busy ? 'Saving…' : 'Save'}</button>
        {record?.published && <Link to={ourProductPath(record)} target="_blank" rel="noopener noreferrer" className="opa-link">View live ↗</Link>}
      </div>
    </form>}
  </AdminConsoleLayout>;
}
