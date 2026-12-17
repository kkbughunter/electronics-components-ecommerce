import { videoEmbed } from '../innovation/model.js';

export const money = value => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(value || 0));

export const imageSrc = (image, size = 'large') => {
  if (!image) return undefined;
  const order = size === 'thumb' ? ['thumbnailUrl', 'mediumUrl', 'largeUrl'] : size === 'medium' ? ['mediumUrl', 'largeUrl', 'thumbnailUrl'] : ['largeUrl', 'mediumUrl', 'thumbnailUrl'];
  for (const key of order) if (image[key]) return image[key];
  return undefined;
};

/** "Asha, Ravi Kumar ,, " -> ["Asha", "Ravi Kumar"] */
export const developerNames = text => (text || '').split(',').map(name => name.trim()).filter(Boolean);

/** Play Store-style purchase counts: 7 -> "7", 1234 -> "1K+", 56000 -> "50K+" */
export function compactCount(value) {
  const n = Math.max(0, Math.floor(Number(value) || 0));
  if (n < 1000) return String(n);
  const steps = [[1e7, 'Cr'], [1e5, 'L'], [1e3, 'K']];
  for (const [unit, suffix] of steps) {
    if (n >= unit) {
      const whole = Math.floor(n / unit);
      const rounded = whole >= 10 ? Math.floor(whole / 10) * 10 : whole;
      return `${rounded}${suffix}+`;
    }
  }
  return String(n);
}

/** Slider items: optional video first, then photos in the saved order. */
export function mediaItems(data) {
  const items = [];
  const embed = data?.youtubeUrl ? videoEmbed(data.youtubeUrl) : null;
  if (embed) items.push({ type: 'video', key: 'video', embed, orientation: data.videoOrientation === 'VERTICAL' ? 'vertical' : 'horizontal' });
  for (const image of data?.gallery || []) items.push({ type: 'image', key: image.uploadId, image });
  return items;
}

export const emptyForm = () => ({ productId: '', developedBy: '', about: '', mainImageId: '', galleryImageIds: [], youtubeUrl: '', videoOrientation: 'HORIZONTAL', displayOrder: '', published: false });

export const toPayload = form => ({
  productId: form.productId ? Number(form.productId) : null,
  developedBy: form.developedBy,
  about: form.about,
  mainImageId: form.mainImageId || null,
  galleryImageIds: form.galleryImageIds,
  youtubeUrl: form.youtubeUrl?.trim() || null,
  videoOrientation: form.videoOrientation,
  displayOrder: form.displayOrder === '' || form.displayOrder == null ? null : Number(form.displayOrder),
  published: Boolean(form.published),
});

export function moveItem(list, index, offset) {
  const target = index + offset;
  if (target < 0 || target >= list.length) return list;
  const next = [...list];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}
