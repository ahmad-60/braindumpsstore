/**
 * Lazy loader for the per-vendor catalog chunks.
 *
 * Vite turns every JSON file matched by import.meta.glob into its own
 * code-split chunk, so the initial bundle only carries the compact exam index.
 */
const catalogModules = import.meta.glob('./catalog/*.json');

const cache = new Map();

const modulePath = (vendorSlug) => `./catalog/${vendorSlug}.json`;

export function hasCatalogChunk(vendorSlug) {
  return Boolean(catalogModules[modulePath(vendorSlug)]);
}

export function getLoadedCatalog(vendorSlug) {
  const entry = cache.get(vendorSlug);
  return entry?.data || null;
}

export function loadVendorCatalog(vendorSlug) {
  const path = modulePath(vendorSlug);
  const loader = catalogModules[path];
  if (!loader) {
    return Promise.reject(new Error(`No catalog data for vendor "${vendorSlug}"`));
  }
  if (cache.has(vendorSlug)) return cache.get(vendorSlug).promise;

  const promise = loader()
    .then((mod) => {
      const data = mod.default || mod;
      cache.set(vendorSlug, { data, promise: Promise.resolve(data) });
      return data;
    })
    .catch((error) => {
      cache.delete(vendorSlug);
      throw error;
    });

  cache.set(vendorSlug, { data: null, promise });
  return promise;
}
