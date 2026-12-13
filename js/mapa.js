// Camada fina de mapa do Ônibus Curitiba.
// O app só fala com esta interface (coordenadas sempre [lat, lon]). Por baixo:
//   • MapLibre GL + OpenFreeMap (vetorial): gira com dois dedos, inclina, bússola;
//   • Leaflet + OSM raster como reserva (aparelho sem WebGL ou se o MapLibre falhar).
(function (raiz) {
  "use strict";
  const carrega = src => new Promise((ok, erro) => {
    const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = erro; document.head.appendChild(s);
  });
  const css = href => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = href; document.head.appendChild(l); };
  function temWebGL() {
    try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch (e) { return false; }
  }
  // segue a escolha do app (claro/escuro) e, no automático, o aparelho
  const escuro = () => { const m = document.documentElement.dataset.modo; return m ? m === "escuro" : matchMedia("(prefers-color-scheme: dark)").matches; };
  const ATRIB_GL = '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
  // estilo mínimo (sem internet): fundo liso, pra rota continuar aparecendo
  const LISO = () => ({ version: 8, sources: {}, layers: [{ id: "fundo", type: "background", paint: { "background-color": escuro() ? "#1b1f27" : "#eceef1" } }] });

  let libGL = null, libLeaflet = null;
  function carregaGL() {
    if (!libGL) libGL = (async () => {
      if (!temWebGL()) throw new Error("sem WebGL");
      css("libs/maplibre/maplibre-gl.css");
      await carrega("libs/maplibre/maplibre-gl.js");
    })();
    return libGL;
  }
  function carregaLeaflet() {
    if (!libLeaflet) libLeaflet = (async () => { if (!raiz.L) { css("libs/leaflet/leaflet.css"); await carrega("libs/leaflet/leaflet.js"); } })();
    return libLeaflet;
  }

  // -------------------------------------------------------------------- MapLibre
  class MapaGL {
    constructor(el, o) {
      this.gira = true; this.n = 0; this.itens = {}; this.fila = [];
      this.m = new maplibregl.Map({
        container: el, style: `https://tiles.openfreemap.org/styles/${escuro() ? "dark" : "positron"}`,
        center: [o.centro[1], o.centro[0]], zoom: o.zoom || 13, attributionControl: { compact: true, customAttribution: ATRIB_GL },
        maxPitch: 60, dragRotate: true, touchPitch: true, pitchWithRotate: true, fadeDuration: 0,
      });
      this.m.touchZoomRotate.enableRotation();
      const pronto = () => { if (this.ok) return; this.ok = true; this.fila.splice(0).forEach(f => f()); };
      this.m.on("load", pronto);
      // sem internet o estilo não chega: usa o fundo liso pra não travar o desenho
      this.m.on("error", () => { if (!this.ok) { this.m.setStyle(LISO()); this.m.once("styledata", pronto); } });
      setTimeout(() => { if (!this.ok) { this.m.setStyle(LISO()); this.m.once("styledata", pronto); } }, 7000);
    }
    _vez(f) { if (this.ok) f(); else this.fila.push(f); }
    _g(grupo) { return this.itens[grupo] || (this.itens[grupo] = []); }
    limpa(grupo = "base") {
      for (const it of this._g(grupo)) it.remove();
      this.itens[grupo] = [];
    }
    linha(pts, o = {}, grupo = "base") {
      const id = "l" + (++this.n), m = this.m;
      const dados = p => ({ type: "Feature", geometry: { type: "LineString", coordinates: p.map(([la, lo]) => [lo, la]) } });
      let atual = pts, vivo = true;
      this._vez(() => {
        if (!vivo) return;
        m.addSource(id, { type: "geojson", data: dados(atual) });
        // por baixo dos nomes de ruas/bairros (como no Google), pra rota não apagar os rótulos
        const rot = (m.getStyle().layers || []).find(l => l.type === "symbol"), antes = rot && rot.id;
        const lay = { "line-cap": "round", "line-join": "round" };
        if (o.contorno) m.addLayer({ id: id + "c", type: "line", source: id, layout: lay, paint: { "line-color": "#fff", "line-width": (o.largura || 5) + 3.5, "line-opacity": .95 } }, antes);
        const paint = { "line-color": o.cor || "#2563eb", "line-width": o.largura || 5, "line-opacity": o.opacidade ?? 1 };
        if (o.pontilhado) paint["line-dasharray"] = [0, 2];
        m.addLayer({ id, type: "line", source: id, layout: lay, paint }, antes);
      });
      const it = {
        pontos: p => { atual = p; const s = m.getSource(id); if (s) s.setData(dados(p)); },
        remove: () => { vivo = false; if (m.getLayer(id)) m.removeLayer(id); if (m.getLayer(id + "c")) m.removeLayer(id + "c"); if (m.getSource(id)) m.removeSource(id); },
      };
      this._g(grupo).push(it); return it;
    }
    // marcador de HTML (as mesmas classes CSS do app)
    marca(pt, html, o = {}, grupo = "base") {
      const el = document.createElement("div"); el.className = "mk"; el.innerHTML = html;
      if (o.z) el.style.zIndex = o.z;
      if (o.titulo) { el.title = o.titulo; el.style.cursor = "pointer"; }
      const mk = new maplibregl.Marker({ element: el, anchor: "center" }).setLngLat([pt[1], pt[0]]).addTo(this.m);
      if (o.titulo) el.addEventListener("click", ev => { ev.stopPropagation(); this._balao(pt, o.titulo); });
      const it = { move: p => mk.setLngLat([p[1], p[0]]), remove: () => mk.remove() };
      this._g(grupo).push(it); return it;
    }
    bolinha(pt, o = {}, grupo = "base") {
      const r = o.raio || 4;
      return this.marca(pt, `<div class="mkBola" style="width:${2 * r + 4}px;height:${2 * r + 4}px;border-color:${o.cor || "#fff"};background:${o.fundo || "#fff"}"></div>`, o, grupo);
    }
    _balao(pt, txt) {
      if (this.pop) this.pop.remove();
      this.pop = new maplibregl.Popup({ closeButton: false, offset: 10, className: "balao" }).setLngLat([pt[1], pt[0]]).setText(txt).addTo(this.m);
    }
    enquadra(pts, folga, maxZoom = 17) {
      let a = 90, b = 180, c = -90, d = -180;
      for (const [la, lo] of pts) { a = Math.min(a, la); c = Math.max(c, la); b = Math.min(b, lo); d = Math.max(d, lo); }
      this.m.fitBounds([[b, a], [d, c]], { padding: folga, maxZoom, bearing: this.m.getBearing(), pitch: this.m.getPitch(), duration: 450 });
    }
    vai(pt, zoom, folga) {
      const o = { center: [pt[1], pt[0]], zoom: zoom ?? this.m.getZoom(), duration: 500 };
      if (folga) o.padding = folga;
      this.m.easeTo(o);
    }
    visivel(pt, margem = 0) {
      const p = this.m.project([pt[1], pt[0]]), c = this.m.getContainer();
      return p.x > margem && p.y > margem && p.x < c.clientWidth - margem && p.y < c.clientHeight - margem;
    }
    centro() { const c = this.m.getCenter(); return [c.lat, c.lng]; }
    redimensiona() { this.m.resize(); }
    destroi() { this.m.remove(); }
    rumo() { return this.m.getBearing(); }
    inclinacao() { return this.m.getPitch(); }
    norte() { this.m.easeTo({ bearing: 0, pitch: 0, duration: 400 }); }
    aoClicar(f) { this.m.on("click", f); }
    aoGirar(f) { this.m.on("rotate", f); this.m.on("pitch", f); }
    // só gestos da pessoa (não os movimentos que o próprio app faz)
    aoMexer(f) { ["dragstart", "zoomstart", "rotatestart", "pitchstart"].forEach(ev => this.m.on(ev, e => { if (e.originalEvent) f(); })); }
  }

  // -------------------------------------------------------------------- Leaflet (reserva)
  class MapaLeaflet {
    constructor(el, o) {
      this.gira = false; this.itens = {};
      this.m = L.map(el, { zoomControl: false }).setView(o.centro, o.zoom || 13);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(this.m);
    }
    _g(grupo) { return this.itens[grupo] || (this.itens[grupo] = L.layerGroup().addTo(this.m)); }
    limpa(grupo = "base") { this._g(grupo).clearLayers(); }
    linha(pts, o = {}, grupo = "base") {
      const g = this._g(grupo), cap = { lineCap: "round", lineJoin: "round" };
      const c = o.contorno ? L.polyline(pts, { ...cap, color: "#fff", weight: (o.largura || 5) + 3.5, opacity: .95 }).addTo(g) : null;
      const l = L.polyline(pts, { ...cap, color: o.cor || "#2563eb", weight: o.largura || 5, opacity: o.opacidade ?? 1, dashArray: o.pontilhado ? "1,9" : null }).addTo(g);
      return { pontos: p => { l.setLatLngs(p); if (c) c.setLatLngs(p); }, remove: () => { g.removeLayer(l); if (c) g.removeLayer(c); } };
    }
    marca(pt, html, o = {}, grupo = "base") {
      const t = o.tam || 18;
      const mk = L.marker(pt, { interactive: !!o.titulo, zIndexOffset: o.z || 0,
        icon: L.divIcon({ className: "mk", html, iconSize: [t, t], iconAnchor: [t / 2, t / 2] }) }).addTo(this._g(grupo));
      if (o.titulo) mk.bindTooltip(o.titulo);
      return { move: p => mk.setLatLng(p), remove: () => mk.remove() };
    }
    bolinha(pt, o = {}, grupo = "base") {
      const c = L.circleMarker(pt, { radius: o.raio || 4, color: o.cor || "#fff", weight: 2, fillColor: o.fundo || "#fff", fillOpacity: 1 }).addTo(this._g(grupo));
      if (o.titulo) c.bindTooltip(o.titulo);
      return { move: p => c.setLatLng(p), remove: () => c.remove() };
    }
    enquadra(pts, folga, maxZoom = 17) {
      this.m.fitBounds(L.latLngBounds(pts), { paddingTopLeft: [folga.left, folga.top], paddingBottomRight: [folga.right, folga.bottom], maxZoom });
    }
    vai(pt, zoom) { if (zoom != null) this.m.setView(pt, zoom); else this.m.panTo(pt); }
    visivel(pt, margem = 0) {
      const p = this.m.latLngToContainerPoint(pt), s = this.m.getSize();
      return p.x > margem && p.y > margem && p.x < s.x - margem && p.y < s.y - margem;
    }
    centro() { const c = this.m.getCenter(); return [c.lat, c.lng]; }
    redimensiona() { this.m.invalidateSize(); }
    destroi() { this.m.remove(); }
    rumo() { return 0; }
    inclinacao() { return 0; }
    norte() {}
    aoClicar(f) { this.m.on("click", f); }
    aoGirar() {}
    aoMexer(f) {
      // no Leaflet os eventos não dizem se foi gesto; marca quando o movimento começa com o dedo/mouse no mapa
      let gesto = false; const el = this.m.getContainer();
      ["pointerdown", "wheel", "touchstart"].forEach(ev => el.addEventListener(ev, () => { gesto = true; setTimeout(() => gesto = false, 800); }, { passive: true }));
      this.m.on("movestart zoomstart", () => { if (gesto) f(); });
    }
  }

  async function cria(el, o) {
    try {
      await Promise.race([carregaGL(), new Promise((_, e) => setTimeout(() => e(new Error("demorou")), 8000))]);
      return new MapaGL(el, o);
    } catch (e) {
      await carregaLeaflet();
      return new MapaLeaflet(el, o);
    }
  }
  raiz.Mapa = { cria, preCarrega: () => carregaGL().catch(() => {}), temWebGL };
})(window);
