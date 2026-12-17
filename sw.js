/* Service Worker — ybc (정적 에셋만 캐시 · 외부/동적 API는 캐시하지 않고 네트워크 통과) */
'use strict';
var VERSION = 'bg-pwa-ybc-20261217b-7f41c9e2-og1';
var PRECACHE = ["./", "./index.html", "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png"];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) {
    return Promise.all(PRECACHE.map(function (u) {
      return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
    }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf('bg-pwa-ybc-') === 0 && k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function isApiPath(pathname) {
  return /\/api(\/|$)/.test(pathname);
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (!req || req.method !== 'GET') return;                 /* POST 등은 그대로 통과 */
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;          /* 외부 환율 API · 보드게임 서버 · 폼은 캐시하지 않음 */
  if (isApiPath(url.pathname)) return;                      /* 동적 API 경로는 항상 네트워크로 */

  if (req.mode === 'navigate') {
    /* 페이지 이동: network-first → 오프라인이면 캐시된 index.html */
    e.respondWith(fetch(req).then(function (r) {
      if (r && r.ok) { var cp = r.clone(); caches.open(VERSION).then(function (c) { c.put(req, cp); }); }
      return r;
    }).catch(function () {
      return caches.match(req, { ignoreSearch: true }).then(function (m) {
        return m || caches.match('./index.html') || caches.match('./');
      });
    }));
    return;
  }

  /* 정적 에셋: stale-while-revalidate */
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(function (cached) {
    var net = fetch(req).then(function (r) {
      if (r && r.ok && r.type === 'basic') { var cp = r.clone(); caches.open(VERSION).then(function (c) { c.put(req, cp); }); }
      return r;
    }).catch(function () { return cached; });
    return cached || net;
  }));
});
