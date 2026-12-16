// Service worker do Ônibus Curitiba: deixa o app instalável e funcionando sem internet.
// Troque VERSAO a cada versão publicada (igual ao #versao do index.html).
const VERSAO = "v0.23.0";
const CACHE = "oc-" + VERSAO;

// "Casca" do app + dados principais: baixados na instalação.
const ESSENCIAL = [
  "./", "index.html", "privacidade.html", "manifest.webmanifest",
  "css/estilo.css", "js/roteador.js", "js/mapa.js", "js/enderecos.js", "js/lugares.js", "js/app.js",
  "libs/leaflet/leaflet.css", "libs/leaflet/leaflet.js",
  "libs/leaflet/images/marker-icon.png", "libs/leaflet/images/marker-icon-2x.png",
  "libs/leaflet/images/marker-shadow.png", "libs/leaflet/images/layers.png",
  "icones/icone-192.png", "icones/icone-32.png",
  "dados/rede.json", "dados/horarios_dias_uteis.json",
  "dados/horarios_sabado.json", "dados/horarios_domingo.json", "dados/tempos_gps.json", "dados/atrasos.json",
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ESSENCIAL.map(u => new Request(u, { cache: "reload" })))));
  self.skipWaiting();
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith("oc-") && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Dados (horários, rede, traçados): tenta a rede primeiro (pega atualização do GTFS);
// sem internet ou rede lenta (>4 s), usa a cópia guardada.
async function redePrimeiro(req) {
  const c = await caches.open(CACHE);
  const daRede = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; });
  const limite = new Promise(res => setTimeout(res, 4000));
  try {
    const r = await Promise.race([daRede, limite]);
    if (r) return r;
  } catch (_) { /* sem rede */ }
  const guardado = await c.match(req);
  return guardado || daRede;
}

// Casca do app: responde na hora com a cópia guardada e atualiza por trás.
async function guardadoPrimeiro(req) {
  const c = await caches.open(CACHE);
  const guardado = await c.match(req, { ignoreSearch: true });
  const daRede = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => null);
  return guardado || (await daRede) || (req.mode === "navigate" ? c.match("index.html") : Response.error());
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // mapa, endereço (Nominatim), Overpass: direto na rede
  if (url.pathname.includes("/dados/")) e.respondWith(redePrimeiro(req));
  else e.respondWith(guardadoPrimeiro(req));
});
