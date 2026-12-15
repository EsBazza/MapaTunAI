import { NextResponse, type NextRequest } from 'next/server';
import { LANG_COOKIE } from '@/i18n/config';

/**
 * Languages without changing English URLs:
 * - /fil and /fil/... are served as they are (app/[lang] with lang = "fil");
 * - /en/... is redirected to the prefix-less URL, the one English address;
 * - every other page URL is rewritten internally to /en/....
 * There is no redirect based on the browser's language. The only remembered
 * choice: someone who picked Filipino with the switch lands on /fil from "/".
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname === '/fil' || pathname.startsWith('/fil/')) return NextResponse.next();

  // Next writes share-image URLs with the route's /en prefix: serve them without a redirect hop.
  if (pathname.startsWith('/en/') && /\/(opengraph|twitter)-image$/.test(pathname)) return NextResponse.next();

  if (pathname === '/en' || pathname.startsWith('/en/')) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.slice(3) || '/';
    return NextResponse.redirect(url, 308);
  }

  if (pathname === '/' && request.cookies.get(LANG_COOKIE)?.value === 'fil' && !search) {
    const url = request.nextUrl.clone();
    url.pathname = '/fil';
    return NextResponse.redirect(url, 307);
  }

  const url = request.nextUrl.clone();
  url.pathname = `/en${pathname === '/' ? '' : pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  // Pages only: not API routes, Next's own files, or files in public/ (anything with an extension).
  matcher: ['/((?!api/|_next/|_vercel/|.*\\.[^/]+$).*)'],
};
