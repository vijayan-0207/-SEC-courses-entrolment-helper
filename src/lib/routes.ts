import type { ViewTab } from '../types/course';

export const ROUTE_PATHS: Record<ViewTab, string> = {
  catalog: '/course-catalog',
  enrolled: '/my-courses',
  popular: '/popular',
  about: '/about',
  help: '/help',
};

export const ROUTE_TITLES: Record<ViewTab, string> = {
  catalog: 'Course Catalog — CourseDesk',
  enrolled: 'My Courses — CourseDesk',
  popular: 'Most Enrolled — CourseDesk',
  about: 'About — CourseDesk',
  help: 'Help & Guide — CourseDesk',
};

export const ROUTE_LABELS: Record<ViewTab, string> = {
  catalog: 'Course Catalog',
  enrolled: 'My Courses',
  popular: 'Most Enrolled',
  about: 'About',
  help: 'Help',
};

/**
 * Parses a browser pathname into the matching ViewTab.
 * Handles canonical hyphenated paths as well as spaced or legacy aliases
 * (e.g. "/course catalog", "/course%20catalog", "/my courses", "/").
 */
export function parseRoutePath(pathname: string): {
  tab: ViewTab;
  canonicalPath: string;
  needsCanonicalRedirect: boolean;
} {
  let decoded = pathname;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    decoded = pathname;
  }

  const normalized = decoded.trim().toLowerCase().replace(/\/+$/, '') || '/';

  if (
    normalized === '/' ||
    normalized === '/course-catalog' ||
    normalized === '/course catalog' ||
    normalized === '/catalog'
  ) {
    return {
      tab: 'catalog',
      canonicalPath: ROUTE_PATHS.catalog,
      needsCanonicalRedirect: pathname !== ROUTE_PATHS.catalog,
    };
  }

  if (
    normalized === '/my-courses' ||
    normalized === '/my courses' ||
    normalized === '/enrolled'
  ) {
    return {
      tab: 'enrolled',
      canonicalPath: ROUTE_PATHS.enrolled,
      needsCanonicalRedirect: pathname !== ROUTE_PATHS.enrolled,
    };
  }

  if (normalized === '/popular' || normalized === '/most-enrolled' || normalized === '/most enrolled') {
    return {
      tab: 'popular',
      canonicalPath: ROUTE_PATHS.popular,
      needsCanonicalRedirect: pathname !== ROUTE_PATHS.popular,
    };
  }

  if (normalized === '/about') {
    return {
      tab: 'about',
      canonicalPath: ROUTE_PATHS.about,
      needsCanonicalRedirect: pathname !== ROUTE_PATHS.about,
    };
  }

  if (normalized === '/help' || normalized === '/faq' || normalized === '/guide') {
    return {
      tab: 'help',
      canonicalPath: ROUTE_PATHS.help,
      needsCanonicalRedirect: pathname !== ROUTE_PATHS.help,
    };
  }

  return {
    tab: 'catalog',
    canonicalPath: ROUTE_PATHS.catalog,
    needsCanonicalRedirect: true,
  };
}

export function getInitialTabFromLocation(): ViewTab {
  if (typeof window === 'undefined') return 'catalog';
  const parsed = parseRoutePath(window.location.pathname);
  return parsed.tab;
}

export function navigateToTab(tab: ViewTab, replace = false): void {
  if (typeof window === 'undefined') return;
  const target = ROUTE_PATHS[tab];
  if (window.location.pathname === target) return;
  try {
    if (replace) {
      window.history.replaceState({ tab }, '', target);
    } else {
      window.history.pushState({ tab }, '', target);
    }
  } catch {
    // Ignore history API errors inside restricted sandboxes
  }
}
