import ProductImage from '../../client/components/ProductImage';

export default function MediaPicker({ label, value, onChange, media = [] }) {
  const selected = media.find(m => m.uploadId === value);
  return <label className="innovation-field innovation-media-picker"><span>{label}</span><div><select aria-label={label} value={value || ''} onChange={e => onChange(e.target.value)}><option value="">Choose an image</option>{media.map(m => <option key={m.uploadId} value={m.uploadId}>{m.filename} — {m.processingStatus}</option>)}</select>{selected && <ProductImage src={selected.thumbnailUrl || selected.mediumUrl} alt={selected.filename} />}</div></label>;
}
