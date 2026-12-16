// Cache the entire app shell, but never intercept local inference requests.
const CACHE_NAME = "offline-maps-shell-v8";
const BASE = new URL("./", self.location.href);
const ASSETS = [
  "./", "index.html", "styles/main.css", "src/main.js",
  "src/ui/fileLoader.js", "src/map/osmParser.js", "src/map/poiExtractor.js",
  "src/map/poiCategories.js", "src/map/spatialIndex.js", "src/geo/projection.js",
  "src/render/mapRenderer.js", "src/render/viewFit.js", "src/worker/osmParseWorker.js",
  "src/ai/client.js", "src/ai/actions.js", "src/ai/assistant.js",
].map(path => new URL(path, BASE).href);
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS)));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith("offline-maps-shell-") && key !== CACHE_NAME)
    .map(key => caches.delete(key)))));
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || !ASSETS.includes(request.url)) return;
  event.respondWith(caches.open(CACHE_NAME).then(async cache =>
    (await cache.match(request)) || fetch(request)));
});
