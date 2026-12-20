import { useEffect } from 'react';

// Per-page <head> for search engines and link previews: title, description, canonical URL, Open Graph,
// Twitter card, product price tags and JSON-LD. Leaving a page puts the site defaults from index.html back.

const JSON_LD_ID = 'page-structured-data';

const TAGS = [
  ['name', 'description', s => s.description],
  ['name', 'robots', s => (s.noindex ? 'noindex, follow' : null)],
  ['property', 'og:type', s => s.type],
  ['property', 'og:title', s => s.title],
  ['property', 'og:description', s => s.description],
  ['property', 'og:url', s => s.url],
  ['property', 'og:image', s => s.image],
  ['property', 'og:image:alt', s => (s.image ? s.imageAlt || s.title : null)],
  // The defaults describe the site banner; a page photo has other dimensions, so they are dropped ('' removes a tag).
  ['property', 'og:image:width', s => (s.image ? '' : null)],
  ['property', 'og:image:height', s => (s.image ? '' : null)],
  ['property', 'product:price:amount', s => s.price],
  ['property', 'product:price:currency', s => (s.price != null ? 'INR' : null)],
  ['property', 'product:availability', s => (s.availability ? s.availability : null)],
  ['name', 'twitter:title', s => s.title],
  ['name', 'twitter:description', s => s.description],
  ['name', 'twitter:image', s => s.image],
];

let defaults = null;
function snapshotDefaults() {
  if (defaults || typeof document === 'undefined') return;
  defaults = { title: document.title, tags: {} };
  for (const [attr, key] of TAGS) {
    defaults.tags[`${attr}:${key}`] = document.head.querySelector(`meta[${attr}="${key}"]`)?.getAttribute('content') ?? null;
  }
}

export const absoluteUrl = path => (path ? new URL(path, window.location.origin).href : null);

function setMeta(attr, key, value) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (value == null || value === '') { el?.remove(); return; }
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.appendChild(el); }
  el.setAttribute('content', String(value));
}

function setCanonical(href) {
  let el = document.head.querySelector('link[rel="canonical"]');
  if (!href) { el?.remove(); return; }
  if (!el) { el = document.createElement('link'); el.rel = 'canonical'; document.head.appendChild(el); }
  el.href = href;
}

function setJsonLd(data) {
  let el = document.getElementById(JSON_LD_ID);
  if (!data) { el?.remove(); return; }
  if (!el) { el = document.createElement('script'); el.type = 'application/ld+json'; el.id = JSON_LD_ID; document.head.appendChild(el); }
  // "<" is escaped so text from product descriptions can never close the script tag.
  el.textContent = JSON.stringify(data).replace(/</g, '\\u003c');
}

export function applySeo(seo) {
  snapshotDefaults();
  if (!seo) {
    document.title = defaults.title;
    for (const [attr, key] of TAGS) setMeta(attr, key, defaults.tags[`${attr}:${key}`]);
    setCanonical(null);
    setJsonLd(null);
    return;
  }
  const page = { ...seo, url: absoluteUrl(seo.path) };
  if (seo.title) document.title = seo.title;
  for (const [attr, key, pick] of TAGS) setMeta(attr, key, pick(page) ?? defaults.tags[`${attr}:${key}`]);
  setCanonical(page.noindex ? null : page.url);
  setJsonLd(seo.jsonLd || null);
}

/**
 * Sets the page head while the component is shown. Pass null until the data has loaded.
 * seo: { title, description, path (canonical, site-relative), image, imageAlt, type, price, availability, noindex, jsonLd }
 */
export default function useSeo(seo) {
  const key = seo ? JSON.stringify(seo) : '';
  useEffect(() => {
    if (!key) return undefined;
    applySeo(JSON.parse(key));
    return () => applySeo(null);
  }, [key]);
}

/** Cuts plain text at a word boundary. */
export function clip(text, max = 160) {
  const plain = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (plain.length <= max) return plain;
  const cut = plain.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:–-]+$/, '')}…`;
}

/** Plain-text summary of a (markdown) description for meta tags, cut at a word boundary. */
export function summary(text, max = 160) {
  return clip(String(text ?? '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`#>|]+/g, ' ')
    .replace(/^\s*[-+]\s+/gm, ' ')
    .replace(/^\s*\d+\.\s+/gm, ' '), max);
}

/** Joins sentences for a meta description, adding the full stops a description may lack. */
export function sentences(...parts) {
  return parts.map(p => String(p ?? '').trim()).filter(Boolean).map(p => (/[.!?…]$/.test(p) ? p : `${p}.`)).join(' ');
}
