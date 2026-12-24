import path from 'node:path';
// Kept identical to the web CSP in vercel.json, apart from
// upgrade-insecure-requests, which means nothing on wordnest:// (see tests).
export const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'none'",
  "media-src 'none'",
  "object-src 'none'",
  "frame-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
  "manifest-src 'self'",
].join('; ');
// True only for the app's own page. The fragment is the in-app route
// (wordnest://app/#/library), so it is the one part allowed to vary.
export function isAppPage(rawUrl) {
  try {
    const url = new URL(rawUrl);
    return (
      url.protocol === 'wordnest:' &&
      url.host === 'app' &&
      url.pathname === '/' &&
      !url.search &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}
export function resolveAsset(rawUrl, root) {
  try {
    const url = new URL(rawUrl);
    if (
      url.protocol !== 'wordnest:' ||
      url.hostname !== 'app' ||
      url.port ||
      url.username ||
      url.password
    )
      return null;
    const decoded = decodeURIComponent(url.pathname);
    if (
      decoded.includes('\\') ||
      decoded.includes('\0') ||
      decoded.split('/').includes('..')
    )
      return null;
    const target = path.resolve(
      root,
      '.' + (decoded === '/' ? '/index.html' : decoded),
    );
    const relative = path.relative(root, target);
    return relative && !relative.startsWith('..') && !path.isAbsolute(relative)
      ? target
      : null;
  } catch {
    return null;
  }
}
export function contentType(file) {
  return (
    {
      '.html': 'text/html;charset=utf-8',
      '.js': 'text/javascript;charset=utf-8',
      '.css': 'text/css;charset=utf-8',
      '.svg': 'image/svg+xml',
      '.png': 'image/png',
      '.ico': 'image/x-icon',
      '.txt': 'text/plain;charset=utf-8',
      '.woff2': 'font/woff2',
    }[path.extname(file)] || 'application/octet-stream'
  );
}
