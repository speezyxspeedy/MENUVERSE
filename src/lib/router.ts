import { useCallback, useEffect, useState } from 'react';

export interface ParsedRoute {
  pathname: string;
  search: URLSearchParams;
  view:
    | 'landing'
    | 'public_menu'
    | 'order_tracking'
    | 'dashboard'
    | 'demo_dashboard'
    | 'onboarding'
    | 'admin';
  slug?: string;
  orderId?: string;
}

export function parseLocation(pathname: string, searchStr: string): ParsedRoute {
  const cleanPath = pathname.replace(/\/+$/, '') || '/';
  const search = new URLSearchParams(searchStr);

  if (cleanPath === '/admin') {
    return { pathname: cleanPath, search, view: 'admin' };
  }
  if (cleanPath === '/onboarding') {
    return { pathname: cleanPath, search, view: 'onboarding' };
  }
  if (cleanPath === '/demo/dashboard') {
    return { pathname: cleanPath, search, view: 'demo_dashboard' };
  }
  if (cleanPath === '/dashboard') {
    return { pathname: cleanPath, search, view: 'dashboard' };
  }
  if (cleanPath === '/demo') {
    return { pathname: cleanPath, search, view: 'public_menu', slug: 'cafe-bliss' };
  }

  const orderMatch = cleanPath.match(/^\/r\/([a-z0-9-]+)\/order\/([a-zA-Z0-9_-]+)$/);
  if (orderMatch) {
    return {
      pathname: cleanPath,
      search,
      view: 'order_tracking',
      slug: orderMatch[1],
      orderId: orderMatch[2],
    };
  }

  const menuMatch = cleanPath.match(/^\/r\/([a-z0-9-]+)$/);
  if (menuMatch) {
    return {
      pathname: cleanPath,
      search,
      view: 'public_menu',
      slug: menuMatch[1],
    };
  }

  return { pathname: '/', search, view: 'landing' };
}

export function useSpaRouter() {
  const [route, setRoute] = useState<ParsedRoute>(() =>
    parseLocation(window.location.pathname, window.location.search)
  );

  useEffect(() => {
    const onPop = () => {
      setRoute(parseLocation(window.location.pathname, window.location.search));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((to: string) => {
    const url = new URL(to, window.location.origin);
    window.history.pushState({}, '', `${url.pathname}${url.search}`);
    setRoute(parseLocation(url.pathname, url.search));
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  return { route, navigate };
}
