// It's the Climb: lets the site be installed on a phone and open without a connection.
// Rule: when the phone is online it always gets the newest files from the site, and this only
// keeps a copy for when it is offline. So a new version shows up on the next visit, with nothing
// to bump by hand. Scores and the league database are never stored here; they are always live.
const CACHE = 'itc-shell-v4';
const SHELL = ['./', 'index.html', 'css/site.css', 'js/config.js', 'js/eggs.js', 'js/sleeper.js', 'js/feed.js', 'js/values.js', 'js/docs.js', 'js/ledger.js', 'js/dropmath.js', 'js/draftmath.js', 'js/drops.js', 'js/draft.js', 'js/offseason.js', 'js/app.js',
    'icons/badge.png', 'icons/icon-192.png', 'img/hero.svg', 'site.webmanifest'];

self.addEventListener('install', event => {
    event.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
    event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
        .then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
    const url = new URL(event.request.url);
    if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;   // Sleeper, database: left alone
    if (url.pathname.indexOf('/duet/') >= 0 || /desk\.html$/.test(url.pathname)) return;
    event.respondWith(
        fetch(event.request).then(res => {
            if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(event.request, copy)); }
            return res;
        }).catch(() => caches.match(event.request, { ignoreSearch: true }).then(hit => hit || caches.match('index.html')))
    );
});
