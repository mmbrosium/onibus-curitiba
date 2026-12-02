// Ônibus Curitiba — interface (v0.14). A lógica de rota está em js/roteador.js.
"use strict";

const $ = s => document.querySelector(s);
const pad2 = n => String(n).padStart(2, "0");
const hm = m => { m = Math.round(m); return pad2(Math.floor(m / 60) % 24) + ":" + pad2(((m % 60) + 60) % 60); };
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const norm = s => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const ic = (id, cls = "ic") => `<svg class="${cls}"><use href="#i-${id}"/></svg>`;
const fmtData = d => d && d.length === 8 ? d.slice(6, 8) + "/" + d.slice(4, 6) : "";
const CENTRO = [-25.4284, -49.2733];

const LS = {
  get(k, def) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* modo privado */ } },
};

let REDE = null;
const HORARIOS = {}, TRACADOS = {};
const estado = {
  origem: LS.get("oc_origem", null),
  destino: LS.get("oc_destino", null),
  quando: null,                       // null = agora
  perfil: LS.get("oc_perfil", "menos_caminhada"),
};
let ULTIMO = null;
const NOMES_PERFIL = { menos_caminhada: "Menos caminhada", mais_rapido: "Mais rápido", menos_baldeacao: "Menos baldeações" };

// ---------------------------------------------------------------- favoritos / recentes
function fav(tipo) {
  const r = LS.get("oc_" + tipo, null);       // aceita o formato antigo {label, endereco, lat, lon}
  if (!r || r.lat == null) return null;
  return { nome: r.nome || r.label || r.endereco, lat: r.lat, lon: r.lon, tipo };
}
function salvaFav(tipo, l) { LS.set("oc_" + tipo, { nome: l.nome, label: l.nome, endereco: l.sub || l.nome, lat: l.lat, lon: l.lon }); }
function recentes() { return LS.get("oc_recentes", []); }
function addRecente(l) {
  if (l.gps) return;
  const r = recentes().filter(x => !(Math.abs(x.lat - l.lat) < 1e-4 && Math.abs(x.lon - l.lon) < 1e-4));
  r.unshift({ nome: l.nome, sub: l.sub || "", lat: l.lat, lon: l.lon });
  LS.set("oc_recentes", r.slice(0, 6));
}

// ---------------------------------------------------------------- dados
async function carrega() {
  try {
    const r = await fetch("dados/rede.json");
    REDE = new Roteador.Rede(await r.json());
    const m = REDE.meta;
    $("#infoDados").innerHTML = `Tabela horária da URBS (GTFS, válida ${fmtData(m.feed_inicio)}–${fmtData(m.feed_fim)}). ` +
      `Horários com <b>~</b> são estimados entre os pontos de regulação da tabela.`;
    montaIndiceLugares();
    renderLinhas("");
    planeja();
  } catch (e) {
    $("#resultados").innerHTML = `<div class="vazio">Não consegui carregar a rede de ônibus.<br>Abra pelo endereço do GitHub Pages (não pelo arquivo solto).</div>`;
  }
}
async function horariosDo(svc) {
  if (!HORARIOS[svc]) HORARIOS[svc] = await (await fetch(`dados/horarios_${svc}.json`)).json();
  return HORARIOS[svc];
}
async function preparaServico(data) {
  const svc = Roteador.servicoDoDia(data, REDE.meta.feriados);
  const h = await horariosDo(svc);
  if (REDE.servico !== svc) REDE.usaHorarios(h);
  return svc;
}
async function tracado(linhaIdx) {
  const id = REDE.linhas[linhaIdx].id;
  if (!TRACADOS[id]) TRACADOS[id] = fetch(`dados/tracados/${encodeURIComponent(id)}.json`).then(r => r.json()).catch(() => []);
  return TRACADOS[id];
}

// ---------------------------------------------------------------- peças visuais
function chip(li, extra = "") {
  const L = REDE.linhas[li], c = REDE.categorias[L.cat] || { cor: "#555", txt: "#fff" };
  return `<span class="chip" style="background:${c.cor};color:${c.txt}">${ic("onibus")}${esc(L.id)}${extra}</span>`;
}
function chipAlt(perna) {
  const alts = REDE.alternativas(perna).filter(x => x !== perna.linha).slice(0, 2);
  const extra = alts.length ? `<span class="alt">&nbsp;/ ${alts.map(a => esc(REDE.linhas[a].id)).join(" / ")}</span>` : "";
  return chip(perna.linha, extra);
}
const corLinha = li => (REDE.categorias[REDE.linhas[li].cat] || {}).cor || "#555";
const nomeP = s => REDE.pnome[s];
const sentido = pi => { const p = REDE.padroes[pi]; return nomeP(p.s[p.s.length - 1]); };
const minTxt = m => { m = Math.max(1, Math.round(m)); return m >= 60 ? `${Math.floor(m / 60)} h ${pad2(m % 60)} min` : `${m} min`; };

// ---------------------------------------------------------------- tela inicial / campos
function pintaCampos() {
  const p = (id, l, ph) => { $(id).innerHTML = l ? esc(l.nome) : `<span class="ph">${ph}</span>`; };
  p("#campoO", estado.origem, "De onde você sai?");
  p("#campoD", estado.destino, "Para onde vai?");
  $("#txtPerfil").textContent = NOMES_PERFIL[estado.perfil];
  const q = estado.quando;
  if (!q) $("#txtHora").textContent = "Sair agora";
  else {
    const hoje = new Date().toDateString() === q.toDateString();
    const dia = hoje ? "" : " · " + q.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" });
    $("#txtHora").textContent = `Sair às ${pad2(q.getHours())}:${pad2(q.getMinutes())}${dia}`;
  }
}

function mostraInicio() {
  const casa = fav("casa"), trab = fav("trabalho");
  let h = "";
  if (casa && trab) {
    h += `<div class="secao">Atalhos</div><div class="atalhos">
      <button class="atalho" data-at="ct">${ic("casa")}<div class="tx"><b>Casa → Trabalho</b><span>${esc(trab.nome)}</span></div>${ic("seta")}</button>
      <button class="atalho" data-at="tc">${ic("trabalho")}<div class="tx"><b>Trabalho → Casa</b><span>${esc(casa.nome)}</span></div>${ic("seta")}</button></div>`;
  }
  h += `<div class="secao">Lugares</div><div class="atalhos">
    <button class="atalho" data-at="casa">${ic("casa")}<div class="tx"><b>Casa</b><span>${casa ? esc(casa.nome) : "Toque pra definir"}</span></div></button>
    <button class="atalho" data-at="trabalho">${ic("trabalho")}<div class="tx"><b>Trabalho</b><span>${trab ? esc(trab.nome) : "Toque pra definir"}</span></div></button>`;
  recentes().slice(0, 4).forEach((r, i) => {
    h += `<button class="atalho" data-at="r${i}">${ic("recente")}<div class="tx"><b>${esc(r.nome)}</b><span>${esc(r.sub || "")}</span></div></button>`;
  });
  h += `</div><p class="nota">Rotas com as linhas da URBS, calculadas pela tabela horária oficial. Prioriza ônibus na porta em vez de caminhada longa.</p>`;
  $("#resultados").innerHTML = h;
  $("#resultados").querySelectorAll("[data-at]").forEach(b => b.onclick = () => {
    const a = b.dataset.at;
    if (a === "ct") { estado.origem = casa; estado.destino = trab; }
    else if (a === "tc") { estado.origem = trab; estado.destino = casa; }
    else if (a === "casa" || a === "trabalho") {
      const f = fav(a);
      if (!f) return abreLugar("fav:" + a);
      estado.destino = f;
      if (!estado.origem) return abreLugar("origem");
    } else {
      estado.destino = recentes()[+a.slice(1)];
      if (!estado.origem) return abreLugar("origem");
    }
    salvaEstado(); planeja();
  });
}
function salvaEstado() {
  LS.set("oc_origem", estado.origem && !estado.origem.gps ? estado.origem : null);
  LS.set("oc_destino", estado.destino && !estado.destino.gps ? estado.destino : null);
}

// ---------------------------------------------------------------- planejar + resultados
async function planeja() {
  pintaCampos();
  const box = $("#resultados");
  if (!estado.origem || !estado.destino) return mostraInicio();
  if (!REDE) { box.innerHTML = `<div class="carregando">Carregando as linhas…</div>`; return; }
  box.innerHTML = `<div class="carregando">Procurando as melhores rotas…</div>`;
  const quando = estado.quando || new Date();
  const t0 = quando.getHours() * 60 + quando.getMinutes();
  try {
    await preparaServico(quando);
  } catch (e) {
    box.innerHTML = `<div class="vazio">Não consegui carregar os horários. Verifique a conexão.</div>`; return;
  }
  await new Promise(r => setTimeout(r, 30));
  const res = REDE.planejar(estado.origem, estado.destino, t0, { perfil: estado.perfil });
  ULTIMO = { res, t0, agora: !estado.quando };
  renderResultados();
}

function cadeia(j) {
  const it = [];
  j.pernas.forEach(p => {
    if (p.tipo === "andar" && p.min >= 1) it.push(`<span class="pe">${ic("andar")}${Math.round(p.min)}</span>`);
    else if (p.tipo === "baldeacao" && !p.integrada && p.min >= 2) it.push(`<span class="pe">${ic("andar")}${Math.round(p.min)}</span>`);
    else if (p.tipo === "onibus") it.push(chipAlt(p));
  });
  return it.join(`<svg class="sep"><use href="#i-seta"/></svg>`);
}

function rodapeCartao(j) {
  const { t0, agora } = ULTIMO;
  const b = j.pernas.find(p => p.tipo === "onibus");
  const falta = Math.round(j.saiDeCasa - t0);
  let txt = `Ônibus às <b>${hm(b.sai)}</b> em <b>${esc(nomeP(b.de))}</b>`;
  if (agora) txt = (falta <= 0 ? `<span class="em">Saia agora</span> · ` : `<span class="em">Saia em ${falta} min</span> · `) + txt;
  else txt = `Saia às <b>${hm(j.saiDeCasa)}</b> · ` + txt;
  const onibus = j.pernas.filter(p => p.tipo === "onibus");
  const esperas = [];
  onibus.slice(1).forEach((o, i) => { if (j.esperas[i] >= 1) esperas.push(`espera ~${j.esperas[i]} min em ${esc(nomeP(o.de))}`); });
  if (esperas.length) txt += `<span class="prox">${esperas.join(" · ")}</span>`;
  if (j.proximas && j.proximas.length) txt += `<span class="prox">Também dá saindo às ${j.proximas.map(hm).join(", ")}</span>`;
  return txt;
}

function renderResultados() {
  const { res } = ULTIMO;
  const box = $("#resultados");
  let h = "";
  if (res.opcoes.length) {
    h += `<div class="secao">Ônibus URBS</div>`;
    res.opcoes.forEach((j, i) => {
      const selo = j.passagens === 1 ? `<span class="selo ok">1 passagem</span>` : `<span class="selo aviso">${j.passagens} passagens</span>`;
      h += `<button class="cartao" data-op="${i}">
        <div class="cTopo"><span class="cDur">${minTxt(j.dur)}</span><span class="cChega">· chega ~${hm(j.chega)}</span><span class="selos">${selo}</span></div>
        <div class="cadeia">${cadeia(j)}</div>
        <div class="cRodape">${rodapeCartao(j)}</div></button>`;
    });
  } else {
    h += `<div class="vazio">${ic("onibus")}<br>Não achei rota de ônibus nesse horário.<br>Tente outro horário ou um ponto mais perto de uma linha.</div>`;
  }
  h += `<div class="secao">Outras opções</div>
    <button class="outro" data-outro="andar">${ic("andar")}<div><b>${minTxt(res.andar.min)}</b> <span>a pé · ${(res.andar.m / 1000).toFixed(1)} km</span></div></button>
    <button class="outro" data-outro="bike">${ic("bike")}<div><b>${minTxt(res.bike.min)}</b> <span>de bicicleta · ${(res.bike.m / 1000).toFixed(1)} km</span></div></button>
    <p class="nota">Tempos com ~ são estimados pela tabela da URBS (não é tempo real). Linhas metropolitanas (Metrocard) ainda não entram. Caminhada e bicicleta são estimativas em linha reta corrigida.</p>`;
  box.innerHTML = h;
  box.querySelectorAll("[data-op]").forEach(b => b.onclick = () => abreRota(res.opcoes[+b.dataset.op]));
  box.querySelectorAll("[data-outro]").forEach(b => b.onclick = () => abreDireto(b.dataset.outro));
}

// ---------------------------------------------------------------- escolher lugar
let alvoLugar = null, INDICE = [];
function montaIndiceLugares() {
  const vistos = new Set();
  INDICE = [];
  REDE.estacoes.forEach(e => {
    const k = norm(e.nome); if (vistos.has(k)) return; vistos.add(k);
    INDICE.push({ nome: e.nome, sub: e.tipo === "terminal" ? "Terminal de ônibus" : "Estação-tubo", lat: e.lat, lon: e.lon, peso: e.tipo === "terminal" ? 0 : 1, n: k });
  });
  for (let s = 0; s < REDE.n; s++) {
    if (REDE.est[s] >= 0) continue;
    const nome = REDE.pnome[s], k = norm(nome); if (vistos.has(k)) continue; vistos.add(k);
    INDICE.push({ nome, sub: "Ponto de ônibus", lat: REDE.lat[s], lon: REDE.lon[s], peso: 2, n: k });
  }
}
function abreLugar(alvo) {
  alvoLugar = alvo;
  const inp = $("#lugarInput");
  inp.value = "";
  inp.placeholder = alvo === "origem" ? "De onde você sai?" : alvo === "destino" ? "Para onde vai?" : alvo === "fav:casa" ? "Endereço de casa" : "Endereço do trabalho";
  $("#lugarDica").textContent = alvo.startsWith("fav:") ? "Fica salvo só neste aparelho." : "";
  listaLugar("");
  abreTela("telaLugar");
  setTimeout(() => inp.focus(), 80);
}
function itemLugar(icone, nome, sub, acao, extra = "") {
  return `<button class="lugar" data-ac="${esc(acao)}">${icone}<div class="tx"><b>${esc(nome)}</b>${sub ? `<span>${esc(sub)}</span>` : ""}</div>${extra}</button>`;
}
let LUGARES_ATUAIS = [];
function listaLugar(q, enderecos) {
  const box = $("#lugarLista");
  LUGARES_ATUAIS = [];
  const add = l => { LUGARES_ATUAIS.push(l); return "l" + (LUGARES_ATUAIS.length - 1); };
  let h = "";
  const fm = alvoLugar.startsWith("fav:");
  if (!q) {
    h += itemLugar(ic("gps", "ic ac"), "Minha localização", "Usar o GPS do celular", "gps");
    h += itemLugar(ic("mapa"), "Escolher no mapa", "", "mapa");
    if (!fm) {
      ["casa", "trabalho"].forEach(t => {
        const f = fav(t), nm = t === "casa" ? "Casa" : "Trabalho";
        h += f ? itemLugar(ic(t), nm, f.nome, add(f), `<span class="icBtn edit" data-edit="${t}">${ic("editar")}</span>`)
               : itemLugar(ic(t), nm, "Toque pra definir", "fav:" + t);
      });
      const rc = recentes();
      if (rc.length) { h += `<div class="grupoTit">Recentes</div>`; rc.forEach(r => h += itemLugar(ic("recente"), r.nome, r.sub, add(r))); }
    }
  } else {
    if (q.length >= 3) h += itemLugar(ic("busca", "ic ac"), `Buscar endereço “${q}”`, "Rua e número, lugar, bairro…", "nominatim");
    if (enderecos) {
      h += `<div class="grupoTit">Endereços</div>`;
      if (!enderecos.length) h += `<p class="nota">Nada encontrado. Tente "Rua, número, bairro".</p>`;
      enderecos.forEach(e => h += itemLugar(ic("pino"), e.nome, e.sub, add(e)));
    }
    const toks = norm(q).split(/\s+/).filter(Boolean);
    const achados = INDICE.filter(x => toks.every(t => x.n.includes(t)))
      .sort((a, b) => a.peso - b.peso || (b.n.startsWith(toks[0]) - a.n.startsWith(toks[0])) || a.nome.length - b.nome.length).slice(0, 12);
    if (achados.length) {
      h += `<div class="grupoTit">Terminais, tubos e pontos</div>`;
      achados.forEach(a => h += itemLugar(ic(a.peso < 2 ? "onibus" : "pino"), a.nome, a.sub, add(a)));
    }
  }
  box.innerHTML = h;
  box.querySelectorAll(".lugar").forEach(b => b.onclick = ev => {
    const ed = ev.target.closest("[data-edit]");
    if (ed) { ev.stopPropagation(); return abreLugar("fav:" + ed.dataset.edit); }
    escolheAcao(b.dataset.ac);
  });
}
async function buscaEndereco(q) {
  $("#lugarLista").innerHTML = `<div class="carregando">Buscando endereço…</div>`;
  let out = [];
  try {
    const u = "https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6&countrycodes=br" +
      "&viewbox=-49.65,-25.15,-48.95,-25.75&bounded=1&q=" + encodeURIComponent(q);
    const j = await (await fetch(u, { headers: { "Accept-Language": "pt-BR" } })).json();
    out = (Array.isArray(j) ? j : []).map(x => {
      const a = x.address || {};
      const rua = [a.road || a.pedestrian || x.name, a.house_number].filter(Boolean).join(", ");
      const nome = x.name && x.name !== a.road ? x.name : (rua || x.display_name.split(",")[0]);
      const sub = [x.name && x.name !== a.road ? rua : "", a.suburb || a.neighbourhood, a.city || a.town].filter(Boolean).join(" · ");
      return { nome, sub, lat: +x.lat, lon: +x.lon };
    });
  } catch (e) { out = []; }
  listaLugar($("#lugarInput").value.trim(), out);
}
function escolheAcao(ac) {
  if (ac === "gps") return usaGps();
  if (ac === "mapa") return abrePick();
  if (ac === "nominatim") return buscaEndereco($("#lugarInput").value.trim());
  if (ac.startsWith("fav:")) return abreLugar(ac);
  if (ac[0] === "l") return defineLugar(LUGARES_ATUAIS[+ac.slice(1)]);
}
function defineLugar(l) {
  const lugar = { nome: l.nome, sub: l.sub || "", lat: l.lat, lon: l.lon, gps: !!l.gps };
  if (alvoLugar.startsWith("fav:")) {
    salvaFav(alvoLugar.slice(4), lugar);
  } else {
    estado[alvoLugar] = lugar;
    addRecente(lugar);
    salvaEstado();
  }
  fechaTela();
  planeja();
}
function usaGps() {
  if (!navigator.geolocation) return alert("Este navegador não dá acesso à localização.");
  $("#lugarLista").innerHTML = `<div class="carregando">Pegando sua localização…</div>`;
  navigator.geolocation.getCurrentPosition(
    pos => defineLugar({ nome: "Minha localização", lat: pos.coords.latitude, lon: pos.coords.longitude, gps: true }),
    () => { listaLugar(""); alert("Não consegui sua localização. Libere a permissão de localização pro site."); },
    { enableHighAccuracy: true, timeout: 12000 });
}
let mapaPick = null;
function abrePick() {
  abreTela("telaPick");
  if (!mapaPick) {
    mapaPick = L.map("mapaPick", { zoomControl: false }).setView(CENTRO, 14);
    tiles(mapaPick);
  }
  const ref = estado.origem || estado.destino;
  setTimeout(() => { mapaPick.invalidateSize(); if (ref) mapaPick.setView([ref.lat, ref.lon], 15); }, 60);
}
$("#pickOk").onclick = () => {
  const c = mapaPick.getCenter();
  const perto = REDE ? REDE.perto(c.lat, c.lng, 300)[0] : null;
  const nome = perto ? "Perto de " + REDE.pnome[perto[0]] : "Ponto no mapa";
  fechaTela();
  defineLugar({ nome, sub: "Escolhido no mapa", lat: c.lat, lon: c.lng });
};
let tLugar;
$("#lugarInput").addEventListener("input", e => { clearTimeout(tLugar); tLugar = setTimeout(() => listaLugar(e.target.value.trim()), 120); });
$("#lugarInput").addEventListener("keydown", e => { if (e.key === "Enter" && e.target.value.trim().length >= 3) buscaEndereco(e.target.value.trim()); });

// ---------------------------------------------------------------- mapa do detalhe
let mapa = null, camada = null;
function tiles(m) {
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(m);
}
function preparaMapa() {
  if (!mapa) {
    mapa = L.map("mapa", { zoomControl: false }).setView(CENTRO, 13);
    tiles(mapa);
    camada = L.layerGroup().addTo(mapa);
  }
  camada.clearLayers();
  setTimeout(() => mapa.invalidateSize(), 50);
}
const mkIcone = (cls, style = "") => L.divIcon({ className: "mk", html: `<div class="${cls}" style="${style}"></div>`, iconSize: [18, 18], iconAnchor: [9, 9] });
const ptP = s => [REDE.lat[s], REDE.lon[s]];
function linhaOnibus(pts, cor) {
  L.polyline(pts, { color: "#fff", weight: 9, opacity: .95, lineCap: "round", lineJoin: "round" }).addTo(camada);
  return L.polyline(pts, { color: cor, weight: 5.5, opacity: 1, lineCap: "round", lineJoin: "round" }).addTo(camada);
}
const linhaPe = pts => L.polyline(pts, { color: "#2563eb", weight: 4, opacity: .9, dashArray: "1,9", lineCap: "round" }).addTo(camada);
function enquadra(pts) {
  if (!pts.length) return;
  setTimeout(() => { mapa.invalidateSize(); mapa.fitBounds(L.latLngBounds(pts).pad(0.15), { paddingBottomRight: [0, 0] }); }, 80);
}

// ---------------------------------------------------------------- detalhe da rota
async function abreRota(j) {
  abreTela("telaDetalhe");
  $("#painel").classList.remove("alto");
  preparaMapa();
  const o = [estado.origem.lat, estado.origem.lon], d = [estado.destino.lat, estado.destino.lon];
  const todos = [o, d];
  L.marker(o, { icon: mkIcone("mkPonta o"), interactive: false }).addTo(camada);
  L.marker(d, { icon: mkIcone("mkPonta d"), interactive: false }).addTo(camada);
  renderPassos(j);
  for (let i = 0; i < j.pernas.length; i++) {
    const p = j.pernas[i];
    if (p.tipo === "andar") linhaPe([p.de === "origem" ? o : ptP(p.de), p.ate === "destino" ? d : ptP(p.ate)]);
    else if (p.tipo === "baldeacao" && !p.integrada) linhaPe([ptP(p.de), ptP(p.ate)]);
    else if (p.tipo === "onibus") {
      const tr = await tracado(p.linha), cor = corLinha(p.linha);
      for (const t of p.trechos) {
        const reg = tr.find(x => x.p === t.p);
        const pts = reg ? reg.shape.slice(reg.si[t.de], reg.si[t.ate] + 1) : REDE.padroes[t.p].s.slice(t.de, t.ate + 1).map(ptP);
        linhaOnibus(pts, cor); todos.push(...pts);
      }
      [p.de, p.ate].forEach(s => L.marker(ptP(s), { icon: mkIcone("mkParada", `--cor:${cor}`), interactive: false }).addTo(camada));
    }
  }
  enquadra(todos);
}

function paradasDoTrecho(p) {
  const out = [];
  p.trechos.forEach((t, k) => {
    const pad = REDE.padroes[t.p];
    for (let i = t.de + (k > 0 ? 1 : 0); i <= t.ate; i++) out.push({ s: pad.s[i], h: REDE.horaNa(t.p, i, t.dep), reg: pad.reg.has(i) });
  });
  return out;
}

function renderPassos(j) {
  const o = estado.origem, d = estado.destino;
  const selo = j.passagens === 1 ? `<span class="selo ok">1 passagem</span>` : `<span class="selo aviso">${j.passagens} passagens</span>`;
  let h = `<div class="resumo"><div class="cTopo"><span class="cDur">${minTxt(j.dur)}</span><span class="cChega">· ${hm(j.saiDeCasa)} → ~${hm(j.chega)}</span><span class="selos">${selo}</span></div>
    <div class="cadeia">${cadeia(j)}</div></div><ol class="passos">`;
  h += `<li class="passo ponta"><div class="hr">${hm(j.saiDeCasa)}</div><div class="eixo" style="--cor:#14171f"><span class="no"></span></div>
    <div class="ct"><b>${esc(o.nome)}</b><div class="d">Saída</div></div></li>`;
  let nOn = 0;
  j.pernas.forEach((p, idx) => {
    if (p.tipo === "andar") {
      if (p.min < 1 && p.ate !== "destino") return;
      const alvo = p.ate === "destino" ? esc(d.nome) : esc(nomeP(p.ate));
      const m = Math.round(p.min * Roteador.ANDAR);
      h += `<li class="passo andar"><div class="hr"></div><div class="eixo"></div>
        <div class="ct"><div class="d">${ic("andar", "ic sm")} Ande ~${minTxt(p.min)} (${m} m) até <b>${alvo}</b></div></div></li>`;
    } else if (p.tipo === "baldeacao") {
      const prox = j.pernas.slice(idx + 1).find(x => x.tipo === "onibus");
      const esp = j.esperas[nOn - 1];
      if (p.integrada) {
        h += `<li class="passo baldeia"><div class="hr"></div><div class="eixo"></div><div class="ct">
          <b>Baldeação em ${esc(nomeP(p.ate))}</b><div class="d">Troque de plataforma${esp >= 1 ? ` · espera ~${esp} min` : ""}</div>
          <span class="selo ok">sem pagar de novo</span></div></li>`;
      } else {
        h += `<li class="passo andar"><div class="hr"></div><div class="eixo"></div><div class="ct">
          <div class="d">${ic("andar", "ic sm")} Ande ~${minTxt(p.min)} até <b>${esc(nomeP(p.ate))}</b>${esp >= 1 ? ` · espera ~${esp} min` : ""}</div>
          <span class="selo aviso">fora do terminal: nova passagem</span></div></li>`;
      }
      void prox;
    } else if (p.tipo === "onibus") {
      const cor = corLinha(p.linha), L = REDE.linhas[p.linha];
      const par = paradasDoTrecho(p);
      const alts = REDE.alternativas(p).filter(x => x !== p.linha);
      const altTxt = alts.length ? `<div class="alts">Pega a que vier: ${alts.slice(0, 5).map(a => chip(a)).join(" ")}</div>` : "";
      const espAntes = nOn > 0 && j.pernas[idx - 1] && j.pernas[idx - 1].tipo === "onibus" && j.esperas[nOn - 1] >= 1
        ? `<div class="d">Mesmo ponto · espera ~${j.esperas[nOn - 1]} min</div>` : "";
      h += `<li class="passo" style="--cor:${cor}"><div class="hr ${p.regSai ? "" : "est"}">${p.regSai ? "" : "~"}${hm(p.sai)}</div><div class="eixo"><span class="no"></span></div>
        <div class="ct"><b>${esc(nomeP(p.de))}</b>${espAntes}
          <div>${chip(p.linha)} <span class="d">${esc(L.nome)}</span></div>
          <div class="d">Sentido ${esc(sentido(p.trechos[p.trechos.length - 1].p))} · ${par.length - 1} paradas · ~${minTxt(p.chega - p.sai)}</div>
          ${altTxt}
          <button class="verParadas" data-par="${idx}">Ver paradas ${ic("baixo", "ic sm")}</button>
          <ol class="paradasLista" id="par${idx}">${par.slice(1, -1).map(x => `<li><span class="h">~${hm(x.h)}</span>${esc(nomeP(x.s))}</li>`).join("")}</ol>
        </div></li>
        <li class="passo" style="--cor:${cor}"><div class="hr est">~${hm(p.chega)}</div><div class="eixo"><span class="no"></span></div>
        <div class="ct"><b>Desça em ${esc(nomeP(p.ate))}</b></div></li>`;
      nOn++;
    }
  });
  h += `<li class="passo fim"><div class="hr est">~${hm(j.chega)}</div><div class="eixo" style="--cor:var(--acento)"><span class="no"></span></div>
    <div class="ct"><b>${esc(d.nome)}</b><div class="d">Chegada</div></div></li></ol>
    <p class="estimado">Horários sem ~ são da tabela oficial da URBS (ponto de regulação). Os com ~ são estimados pela distância e pela velocidade da própria tabela — o ônibus pode adiantar ou atrasar.</p>`;
  $("#painelCorpo").innerHTML = h;
  $("#painelCorpo").scrollTop = 0;
  $("#painelCorpo").querySelectorAll("[data-par]").forEach(b => b.onclick = () => $("#par" + b.dataset.par).classList.toggle("on"));
}

function abreDireto(modo) {
  const o = estado.origem, d = estado.destino, r = ULTIMO.res[modo === "bike" ? "bike" : "andar"];
  abreTela("telaDetalhe");
  preparaMapa();
  const po = [o.lat, o.lon], pd = [d.lat, d.lon];
  L.marker(po, { icon: mkIcone("mkPonta o"), interactive: false }).addTo(camada);
  L.marker(pd, { icon: mkIcone("mkPonta d"), interactive: false }).addTo(camada);
  linhaPe([po, pd]);
  enquadra([po, pd]);
  $("#painelCorpo").innerHTML = `<div class="resumo"><div class="cTopo"><span class="cDur">${minTxt(r.min)}</span>
    <span class="cChega">${modo === "bike" ? "de bicicleta" : "a pé"} · ${(r.m / 1000).toFixed(1)} km</span></div></div>
    <p class="estimado">Estimativa pela distância em linha reta (+30% pelas ruas). Ainda não traçamos o caminho rua a rua.</p>`;
}

// ---------------------------------------------------------------- linhas
function renderLinhas(q) {
  if (!REDE) return;
  const t = norm(q.trim());
  const lst = REDE.linhas.map((l, i) => ({ l, i })).filter(({ l }) => !t || norm(l.id).includes(t) || norm(l.nome).includes(t));
  $("#listaLinhas").innerHTML = lst.map(({ l, i }) => `<button class="itemLinha" data-l="${i}">${chip(i)}
    <div class="tx"><b>${esc(l.nome)}</b><span>${esc((REDE.categorias[l.cat] || {}).nome || "")}</span></div>${ic("seta")}</button>`).join("")
    || `<div class="vazio">Nenhuma linha com “${esc(q)}”.</div>`;
  $("#listaLinhas").querySelectorAll("[data-l]").forEach(b => b.onclick = () => abreLinha(+b.dataset.l));
}
$("#buscaLinha").addEventListener("input", e => renderLinhas(e.target.value));

async function abreLinha(li) {
  abreTela("telaDetalhe");
  $("#painel").classList.remove("alto");
  preparaMapa();
  const agora = new Date();
  await preparaServico(agora);
  const t = agora.getHours() * 60 + agora.getMinutes();
  const pads = REDE.padroes.map((p, i) => i).filter(i => REDE.padroes[i].l === li)
    .sort((a, b) => (REDE.partidas[b] || []).length - (REDE.partidas[a] || []).length);
  // um botão por destino (sentido)
  const vistos = new Set(), dirs = [];
  pads.forEach(pi => { const s = sentido(pi); if (!vistos.has(s)) { vistos.add(s); dirs.push(pi); } });
  const tr = await tracado(li);
  const L0 = REDE.linhas[li], cor = corLinha(li);
  const mostra = pi => {
    camada.clearLayers();
    const p = REDE.padroes[pi];
    const reg = tr.find(x => x.p === pi);
    const pts = reg ? reg.shape : p.s.map(ptP);
    linhaOnibus(pts, cor);
    p.s.forEach((s, i) => L.circleMarker(ptP(s), { radius: p.reg.has(i) ? 5 : 3.5, color: cor, weight: 2, fillColor: "#fff", fillOpacity: 1 })
      .bindTooltip(esc(nomeP(s))).addTo(camada));
    enquadra(pts);
    const ts = (REDE.partidas[pi] || []).filter(x => x < 1440 + 240);
    const unicos = [...new Set(ts.map(x => x % 1440))].sort((a, b) => a - b);
    const prox = REDE.proxViagem(pi, p.b, t);
    const base = p.s[p.b];
    const sts = unicos.map(x => `<span class="${prox !== null && x === prox % 1440 ? "prox" : ""}">${hm(x)}</span>`).join("");
    const dep = prox;
    $("#painelCorpo").innerHTML = `<div class="linhaCab">${chip(li)}<div><b>${esc(L0.nome)}</b><span>${esc((REDE.categorias[L0.cat] || {}).nome || "")}</span></div></div>
      ${dirs.length > 1 ? `<div class="segm" id="segDir">${dirs.map(d => `<button data-pi="${d}" class="${d === pi ? "on" : ""}">→ ${esc(sentido(d))}</button>`).join("")}</div>` : ""}
      <div class="tit3">Saídas hoje de ${esc(nomeP(base))}</div>
      <div class="saidas">${sts || `<span>sem saídas hoje</span>`}</div>
      <div class="tit3">Paradas${dep !== null ? ` · próxima viagem (${hm(dep)})` : ""}</div>
      <ol class="paradasLinha" style="--cor:${cor}">${p.s.map((s, i) => `<li class="${p.reg.has(i) ? "reg" : ""}"><span class="bola"></span>${esc(nomeP(s))}
        <span class="h">${dep !== null ? (p.reg.has(i) ? "" : "~") + hm(REDE.horaNa(pi, i, dep)) : ""}</span></li>`).join("")}</ol>
      <p class="estimado">Bolinha cheia = ponto de regulação (horário de tabela). As outras têm horário estimado.</p>`;
    const sd = $("#segDir");
    if (sd) sd.querySelectorAll("button").forEach(b => b.onclick = () => mostra(+b.dataset.pi));
  };
  if (dirs.length) mostra(dirs[0]);
}

// ---------------------------------------------------------------- telas, folhas, navegação
const pilha = [];
let popsIgnorar = 0;  // history.back() feito pelo próprio app não deve fechar outra tela
const voltaHist = () => { popsIgnorar++; history.back(); };
function abreTela(id) {
  const el = document.getElementById(id);
  if (pilha[pilha.length - 1] === id) return;
  el.classList.add("on"); pilha.push(id);
  history.pushState({ tela: id }, "");
}
function fechaTela(viaHistorico) {
  const id = pilha.pop(); if (!id) return;
  document.getElementById(id).classList.remove("on");
  if (!viaHistorico) voltaHist();
}
window.addEventListener("popstate", () => { if (popsIgnorar > 0) { popsIgnorar--; return; } if (folhaAberta) return fechaFolha(true); if (pilha.length) fechaTela(true); });
document.querySelectorAll("[data-fecha]").forEach(b => b.onclick = () => fechaTela());
$("#painelAlca").onclick = () => $("#painel").classList.toggle("alto");

let folhaAberta = null;
function abreFolha(id) {
  folhaAberta = id; $("#veu").classList.add("on"); document.getElementById(id).classList.add("on");
  history.pushState({ folha: id }, "");
}
function fechaFolha(viaHistorico) {
  if (!folhaAberta) return;
  document.getElementById(folhaAberta).classList.remove("on"); $("#veu").classList.remove("on");
  folhaAberta = null;
  if (!viaHistorico) voltaHist();
}
$("#veu").onclick = () => fechaFolha();

$("#abas").addEventListener("click", e => {
  const v = e.target.closest("button")?.dataset.v; if (!v) return;
  document.querySelectorAll("#abas button").forEach(b => b.classList.toggle("on", b.dataset.v === v));
  document.querySelectorAll(".vista").forEach(s => s.classList.toggle("on", s.id === "v-" + v));
});
$("#campoO").onclick = () => abreLugar("origem");
$("#campoD").onclick = () => abreLugar("destino");
$("#btnTrocar").onclick = () => { [estado.origem, estado.destino] = [estado.destino, estado.origem]; salvaEstado(); planeja(); };
$("#btnInfo").onclick = () => abreFolha("folhaInfo");

// quando
let modoHora = "agora";
function pintaHora() {
  document.querySelectorAll("#segHora button").forEach(b => b.classList.toggle("on", b.dataset.m === modoHora));
  $("#formHora").classList.toggle("off", modoHora === "agora");
}
$("#btnHora").onclick = () => {
  const q = estado.quando || new Date();
  modoHora = estado.quando ? "sair" : "agora";
  $("#inData").value = `${q.getFullYear()}-${pad2(q.getMonth() + 1)}-${pad2(q.getDate())}`;
  $("#inHora").value = `${pad2(q.getHours())}:${pad2(q.getMinutes())}`;
  pintaHora(); abreFolha("folhaHora");
};
$("#segHora").onclick = e => { const m = e.target.closest("button")?.dataset.m; if (m) { modoHora = m; pintaHora(); } };
$("#okHora").onclick = () => {
  if (modoHora === "agora") estado.quando = null;
  else {
    const [y, mo, d] = ($("#inData").value || "").split("-").map(Number);
    const [h, mi] = ($("#inHora").value || "").split(":").map(Number);
    estado.quando = (y && h >= 0) ? new Date(y, mo - 1, d, h, mi || 0) : null;
  }
  fechaFolha(); planeja();
};
// preferência
$("#btnPerfil").onclick = () => {
  document.querySelectorAll("#opcoesPerfil button").forEach(b => b.classList.toggle("on", b.dataset.p === estado.perfil));
  abreFolha("folhaPerfil");
};
$("#opcoesPerfil").onclick = e => {
  const p = e.target.closest("button")?.dataset.p; if (!p) return;
  estado.perfil = p; LS.set("oc_perfil", p); fechaFolha(); planeja();
};

if (location.hash === "#linhas") $("#abas button[data-v=linhas]").click();
pintaCampos();
mostraInicio();
carrega();
