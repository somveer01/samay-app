import { useEffect, useState } from 'react';

/** Tiny hash router: '#/lesson/2' → { name: 'lesson', param: '2' }. Hash routes keep the
 *  phone back button working and need no server rewrites. */
export interface Route {
  name: string;
  param?: string;
}

function parse(): Route {
  const [name = 'home', param] = window.location.hash.replace(/^#\/?/, '').split('/');
  return { name: name || 'home', param };
}

export function useRoute(): Route {
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const on = () => {
      setRoute(parse());
      document.querySelector('main')?.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

export function go(path: string) {
  window.location.hash = `/${path}`;
}
