import { useEffect, useState } from 'react';
import api from './api';

// Loaded once per visit and shared by every product card on the page.
let cache = null;
let pending = null;

function load() {
  if (cache) return Promise.resolve(cache);
  if (!pending) {
    pending = api.list({ limit: 48 })
      .then(items => {
        const byProduct = {};
        for (const item of items || []) {
          byProduct[item.productId] = item;
          for (const v of item.variants || []) byProduct[v.productId] = item;
        }
        cache = byProduct;
        return cache;
      })
      .catch(() => { pending = null; return {}; });
  }
  return pending;
}

/** Map of product id (any variant) → its Our Product, so catalog and search cards can show it as one in-house item. */
export default function useOurProductLinks() {
  const [links, setLinks] = useState(cache || {});
  useEffect(() => {
    if (cache) return undefined;
    let active = true;
    load().then(result => { if (active) setLinks(result); });
    return () => { active = false; };
  }, []);
  return links;
}
