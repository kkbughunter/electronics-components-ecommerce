export const money = value => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(value || 0));
export const sectionTypes = { 'image-text': 'Image beside text', 'wide-image': 'Wide image', text: 'Text story', features: 'Feature grid', video: 'Video', specifications: 'Specifications', components: 'Components used' };
export const emptyContent = () => ({ schemaVersion: 1, themeColor: '#245e57', title: '', summary: '', coverImageId: '', coverAlt: '', heroImageId: '', heroAlt: '', makerName: '', makerBio: '', makerImageId: '', makerUrl: '', permissionConfirmed: false, topics: [], featuredOrder: null, sections: [] });
export const newSection = type => ({ type, heading: '', body: '', imageId: '', alt: '', placement: 'left', fit: 'contain', focal: 'center', videoUrl: '', items: [] });
export function videoEmbed(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
    if (['vimeo.com', 'www.vimeo.com'].includes(url.hostname) && /^\/\d{1,15}$/.test(url.pathname)) return `https://player.vimeo.com/video${url.pathname}`;
    if (!['youtube.com', 'www.youtube.com', 'youtu.be'].includes(url.hostname)) return null;
    const id = url.hostname === 'youtu.be' ? url.pathname.slice(1) : url.pathname === '/watch' ? url.searchParams.get('v') : /^\/(embed|shorts)\//.test(url.pathname) ? url.pathname.split('/')[2] : '';
    return /^[a-zA-Z0-9_-]{11}$/.test(id || '') ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  } catch { return null; }
}
export function safeReturnPath(value) {
  if (typeof value !== 'string') return null;
  // "/our-products/<name>-<id>" (or a bare id), optionally with the chosen variant.
  if (/^\/our-products\/(?:[a-z0-9]+-)*\d{1,18}(?:\?variant=\d{1,18})?$/.test(value)) return value;
  if (!/^\/innovation\/[a-z0-9]+(?:-[a-z0-9]+)*(?:\?quantity=\d{1,5})?$/.test(value)) return null;
  return value;
}
export const selectedCartIds = (ids, excluded, buyNowId) => ids.filter(id => !excluded.includes(id) && (!buyNowId || String(id) === String(buyNowId)));
export const imageUrl = (media, id) => media?.[id]?.largeUrl || media?.[id]?.mediumUrl || media?.[id]?.thumbnailUrl;

export const DEFAULT_THEME_COLOR = '#245e57';
export function themeStyle(value) {
  const color = /^#[0-9a-f]{6}$/i.test(value || '') ? value : DEFAULT_THEME_COLOR;
  const rgb = [1, 3, 5].map(index => parseInt(color.slice(index, index + 2), 16));
  const tint = amount => `rgb(${rgb.map(channel => Math.round(channel + (255 - channel) * amount)).join(', ')})`;
  const linear = rgb.map(channel => {
    const s = channel / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  const luminance = linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
  return { '--accent': color, '--accent-text': luminance > 0.179 ? '#000000' : '#ffffff', '--paper': tint(0.95), '--theme-soft': tint(0.88), '--theme-strong': tint(0.76) };
}
