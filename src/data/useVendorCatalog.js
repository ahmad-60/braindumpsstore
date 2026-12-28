import { useEffect, useState } from 'react';
import { getLoadedCatalog, hasCatalogChunk, loadVendorCatalog } from './catalog.js';
import { vendorExists } from './index.js';

/**
 * status:
 *  - "missing": the slug is not a vendor in the live catalog
 *  - "empty":   the vendor exists on the live site but currently lists no exams
 *  - "loading" / "ready" / "error": catalog chunk state
 */
export function useVendorCatalog(vendorSlug) {
  const resolveInitial = () => {
    if (!vendorSlug || !vendorExists(vendorSlug)) return { status: 'missing', catalog: null };
    if (!hasCatalogChunk(vendorSlug)) return { status: 'empty', catalog: null };
    const loaded = getLoadedCatalog(vendorSlug);
    if (loaded) return { status: 'ready', catalog: loaded };
    return { status: 'loading', catalog: null };
  };

  const [state, setState] = useState(resolveInitial);

  useEffect(() => {
    if (!vendorSlug || !vendorExists(vendorSlug)) {
      setState({ status: 'missing', catalog: null });
      return undefined;
    }
    if (!hasCatalogChunk(vendorSlug)) {
      setState({ status: 'empty', catalog: null });
      return undefined;
    }
    const loaded = getLoadedCatalog(vendorSlug);
    if (loaded) {
      setState({ status: 'ready', catalog: loaded });
      return undefined;
    }

    let active = true;
    setState({ status: 'loading', catalog: null });
    loadVendorCatalog(vendorSlug).then(
      (catalog) => {
        if (active) setState({ status: 'ready', catalog });
      },
      () => {
        if (active) setState({ status: 'error', catalog: null });
      }
    );
    return () => {
      active = false;
    };
  }, [vendorSlug]);

  return state;
}
