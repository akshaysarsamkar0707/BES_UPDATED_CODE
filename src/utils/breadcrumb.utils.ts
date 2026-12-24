import { BREADCRUMB_QUERY_PARAMS, BREADCRUMB_ROUTES } from '@/constants/breadcrumbs';
import type { BreadcrumbItem } from '@/types/breadcrumb.type';

export function getBreadcrumbItems(pathname: string): BreadcrumbItem[] {
  const route = BREADCRUMB_ROUTES[pathname];
  if (!route || route.label === 'Home') return [{ label: 'Home', path: '/dashboard' }];
  return [{ label: 'Home', path: '/dashboard' }, ...(route.parents ?? []), { label: route.label }];
}

export function getBreadcrumbPath(path: string, search: string): string {
  const current = new URLSearchParams(search);
  const next = new URLSearchParams();
  for (const key of BREADCRUMB_QUERY_PARAMS[path] ?? []) {
    const value = current.get(key);
    if (value) next.set(key, value);
  }
  const query = next.toString();
  return query ? `${path}?${query}` : path;
}
