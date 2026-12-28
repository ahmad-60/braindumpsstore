import { useEffect, useState } from 'react';
import { getLoadedCatalog, loadVendorCatalog } from './catalog.js';
import { getExamBySlug } from './index.js';

/**
 * Resolve a full exam record (intro, prices, quiz) from its slug.
 *
 * The slug is looked up in the lightweight catalog index first; the full
 * record is then read from the vendor's lazy catalog chunk.
 *
 * status: "missing" | "loading" | "ready" | "error"
 */
function resolveExam(examSlug) {
  const summary = getExamBySlug(examSlug);
  if (!summary) return { status: 'missing', exam: null, summary: null };
  const catalog = getLoadedCatalog(summary.vendorSlug);
  const exam = catalog?.exams?.find((item) => item.slug === examSlug) || null;
  if (exam) return { status: 'ready', exam, summary };
  return { status: 'loading', exam: null, summary };
}

export function useExam(examSlug) {
  const [state, setState] = useState(() => resolveExam(examSlug));

  useEffect(() => {
    const summary = getExamBySlug(examSlug);
    if (!summary) {
      setState({ status: 'missing', exam: null, summary: null });
      return undefined;
    }
    const loaded = getLoadedCatalog(summary.vendorSlug)?.exams?.find(
      (item) => item.slug === examSlug
    );
    if (loaded) {
      setState({ status: 'ready', exam: loaded, summary });
      return undefined;
    }

    let active = true;
    setState({ status: 'loading', exam: null, summary });
    loadVendorCatalog(summary.vendorSlug).then(
      (catalog) => {
        if (!active) return;
        const exam = catalog.exams.find((item) => item.slug === examSlug);
        if (exam) setState({ status: 'ready', exam, summary });
        else setState({ status: 'error', exam: null, summary });
      },
      () => {
        if (active) setState({ status: 'error', exam: null, summary });
      }
    );
    return () => {
      active = false;
    };
  }, [examSlug]);

  return state;
}
