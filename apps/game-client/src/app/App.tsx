import { useAuthStore } from '@/features/auth/store/auth.store';
import { useEffect } from 'react';
import { publicPage, pageTitle, SITE_ORIGIN } from '@code-to-escape/shared';
import { BrowserRouter, useLocation } from 'react-router-dom';
import { AppRouter } from './router/AppRouter';
import { ErrorBoundary } from '@/shared/components/ErrorBoundary';

function PageMetadata() {
  const { pathname } = useLocation();
  useEffect(() => {
    const page = publicPage(pathname);
    const title = page ? pageTitle(page) : 'Code to Escape';
    document.title = title;
    for (const [selector, value] of [
      ['meta[name="description"]', page?.description ?? 'Code to Escape player workspace.'],
      ['meta[property="og:description"]', page?.description ?? 'Code to Escape player workspace.'],
      ['meta[name="twitter:description"]', page?.description ?? 'Code to Escape player workspace.'],
      ['meta[property="og:title"]', title],
      ['meta[name="twitter:title"]', title],
    ] as const)
      document.querySelector(selector)?.setAttribute('content', value);
    let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    let og = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (page) {
      link ??= document.head.appendChild(document.createElement('link'));
      link.rel = 'canonical';
      link.href = SITE_ORIGIN + page.path;
      og ??= document.head.appendChild(document.createElement('meta'));
      og.setAttribute('property', 'og:url');
      og.content = link.href;
    } else {
      link?.remove();
      og?.remove();
    }
  }, [pathname]);
  return null;
}

export function App() {
  useEffect(() => {
    void useAuthStore.getState().loadUser();
  }, []);
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <PageMetadata />
        <ErrorBoundary>
          <AppRouter />
        </ErrorBoundary>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
