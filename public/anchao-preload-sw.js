/* Only explicitly preloaded, verified files are stored. Never cache navigation or populate on demand. */
const workerUrl = new URL(self.location.href);
const version = workerUrl.searchParams.get('version');
const baseUrl = new URL('./', workerUrl);
const cacheName = `anchao-preload:${encodeURIComponent(baseUrl.href)}:${version}`;

async function serveByteRange(stored, range) {
  const [, first, last] = range;
  const file = await stored.blob();
  const start = first === '' ? Math.max(0, file.size - Number(last)) : Number(first);
  const end = first === '' || last === '' ? file.size - 1 : Math.min(file.size - 1, Number(last));
  const headers = new Headers(stored.headers);
  headers.delete('Content-Encoding');
  headers.set('Accept-Ranges', 'bytes');
  if (start > end) {
    headers.set('Content-Range', `bytes */${file.size}`);
    headers.set('Content-Length', '0');
    return new Response(null, { status: 416, headers });
  }
  headers.set('Content-Range', `bytes ${start}-${end}/${file.size}`);
  headers.set('Content-Length', String(end - start + 1));
  return new Response(file.slice(start, end + 1), { status: 206, headers });
}

self.addEventListener('install', (event) => { event.waitUntil(self.skipWaiting()); });
self.addEventListener('activate', (event) => { event.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.headers?.get('X-Anchao-Preload') === '1') return;
  if (!/^[a-f0-9]{64}$/.test(version || '') || request.method !== 'GET' || request.mode === 'navigate'
    || url.origin !== baseUrl.origin || !url.pathname.startsWith(baseUrl.pathname) || url.search
    || ['index.html', 'anchao-preload-manifest.json', 'anchao-preload-sw.js'].includes(url.pathname.slice(baseUrl.pathname.length))) return;

  const rangeHeader = request.headers?.get('Range');
  const range = rangeHeader?.trim().match(/^bytes=(\d*)-(\d*)$/i);
  // Let the origin handle multiple ranges or conditional requests.
  if (rangeHeader && (!range || (!range[1] && !range[2]) || request.headers.has('If-Range'))) return;

  event.respondWith((async () => {
    try {
      const stored = await (await caches.open(cacheName)).match(request);
      if (stored && !range) return stored;
      if (stored?.status === 200 && range) return await serveByteRange(stored, range);
    }
    catch { /* CacheStorage can fail in private mode or under storage pressure. */ }
    return fetch(request);
  })());
});
