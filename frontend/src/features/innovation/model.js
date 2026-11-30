export const money = value => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(value || 0));
export const sectionTypes = { 'image-text': 'Image beside text', 'wide-image': 'Wide image', text: 'Text story', features: 'Feature grid', video: 'Video', specifications: 'Specifications', components: 'Components used' };
export const emptyContent = () => ({ schemaVersion: 1, title: '', summary: '', coverImageId: '', coverAlt: '', heroImageId: '', heroAlt: '', makerName: '', makerBio: '', makerImageId: '', makerUrl: '', permissionConfirmed: false, topics: [], featuredOrder: null, sections: [] });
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
  if (typeof value !== 'string' || !/^\/innovation\/[a-z0-9]+(?:-[a-z0-9]+)*(?:\?quantity=\d{1,5})?$/.test(value)) return null;
  return value;
}
export const selectedCartIds = (ids, excluded, buyNowId) => ids.filter(id => !excluded.includes(id) && (!buyNowId || String(id) === String(buyNowId)));
export const imageUrl = (media, id) => media?.[id]?.largeUrl || media?.[id]?.mediumUrl || media?.[id]?.thumbnailUrl;
