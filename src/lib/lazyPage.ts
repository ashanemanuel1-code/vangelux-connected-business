import { lazy, type ComponentType } from 'react';

/**
 * Loads a page only when it is opened (keeps the app fast).
 * If the page's file is missing — usually because a newer version was just published and this
 * device still runs the old one — it throws a clear "missing file" error. The ErrorBoundary then
 * shows "Updating to the latest version…" and loads the fresh copy, instead of crashing.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyPage<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
  return lazy(async () => {
    const m = await load();
    if (!m || typeof m.default !== 'function' && typeof m.default !== 'object') {
      throw new Error('Failed to fetch dynamically imported module: a page of the app is missing (new version published)');
    }
    return m;
  });
}
