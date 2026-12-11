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

// linhas favoritas (guarda o código da linha, que não muda quando os dados são regerados)
const linhasFav = () => LS.get("oc_linhas", []);
const ehLinhaFav = li => linhasFav().includes(REDE.linhas[li].id);
function alternaLinhaFav(li) {
  const id = REDE.linhas[li].id, l = linhasFav();
  LS.set("oc_linhas", l.includes(id) ? l.filter(x => x !== id) : [id, ...l].slice(0, 20));
}
const idxLinha = id => REDE ? REDE.linhas.findIndex(l => l.id === id) : -1;

// trajetos salvos (origem + destino)
const trajetos = () => LS.get("oc_trajetos", []);
const mesmoLugar = (a, b) => a && b && Math.abs(a.lat - b.lat) < 1e-4 && Math.abs(a.lon - b.lon) < 1e-4;
const idxTrajeto = (o, d) => trajetos().findIndex(t => mesmoLugar(t.o, o) && mesmoLugar(t.d, d));
function alternaTrajeto(o, d) {
  const t = trajetos(), i = idxTrajeto(o, d);
  if (i >= 0) t.splice(i, 1);
  else t.unshift({ o: { nome: o.nome, lat: o.lat, lon: o.lon }, d: { nome: d.nome, lat: d.lat, lon: d.lon } });
  LS.set("oc_trajetos", t.slice(0, 8));
  return i < 0;
}

// ---------------------------------------------------------------- link compartilhável
// ?de=lat,lon,Nome&para=lat,lon,Nome[&h=HHMM][&c=1]  (c=1: "chegar até")
const lugarTxt = l => `${l.lat.toFixed(5)},${l.lon.toFixed(5)},${l.nome}`;
function linkRota(o, d) {
  const u = new URL(location.href.split(/[?#]/)[0]);
  u.searchParams.set("de", lugarTxt(o)); u.searchParams.set("para", lugarTxt(d));
  if (estado.quando) {
    u.searchParams.set("h", pad2(estado.quando.getHours()) + pad2(estado.quando.getMinutes()));
    if (estado.chegar) u.searchParams.set("c", "1");
  }
  return u.toString();
}
function leLink() {
  const q = new URLSearchParams(location.search);
  const lugar = v => {
    const m = /^(-?\d+\.?\d*),(-?\d+\.?\d*),(.*)$/s.exec(v || ""); if (!m) return null;
    const lat = +m[1], lon = +m[2];
    if (!(lat > -27 && lat < -24 && lon > -51 && lon < -47)) return null;   // só região de Curitiba
    return { nome: (m[3] || "Local").slice(0, 80), lat, lon };
  };
  const o = lugar(q.get("de")), d = lugar(q.get("para"));
  if (!o || !d) return false;
  estado.origem = o; estado.destino = d;
  const h = /^(\d\d)(\d\d)$/.exec(q.get("h") || "");
  if (h && +h[1] < 24 && +h[2] < 60) {
    const q2 = new Date(); q2.setHours(+h[1], +h[2], 0, 0);
    estado.quando = q2; estado.chegar = q.get("c") === "1";
  }
  history.replaceState(null, "", location.pathname);
  return true;
}
async function compartilha(titulo, txt, url, botao) {
  try {
    if (navigator.share) return await navigator.share({ title: titulo, text: txt, url });
    await navigator.clipboard.writeText(txt + "\n" + url);
    if (botao) { const t = botao.querySelector("span"); const a = t.textContent; t.textContent = "Link copiado!"; setTimeout(() => t.textContent = a, 2000); }
  } catch (e) { /* cancelou */ }
}
function textoRota(j, o, d) {
  const on = j.pernas.filter(p => p.tipo === "onibus");
  const passos = on.map((p, i) => `${i ? "depois " : ""}${REDE.linhas[p.linha].id} ${REDE.linhas[p.linha].nome} em ${nomeP(p.de)} às ${hm(p.sai)}, descer em ${nomeP(p.ate)}`);
  return `De ${o.nome} até ${d.nome}: sair às ${hm(j.saiDeCasa)}, pegar ${passos.join("; ")}. Chega ~${hm(j.chega)} (${minTxt(j.dur)}).`;
}

// ---------------------------------------------------------------- avisos: feriado e dados velhos
const isoDia = d => `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}`;
function avisosDia(data) {
  if (!REDE) return "";
  const m = REDE.meta, out = [];
  if ((m.feriados || []).includes(isoDia(data)) && data.getDay() !== 0)
    out.push(`Feriado: usando a tabela de <b>domingo</b> da URBS. Confira se a sua linha tem tabela especial.`);
  // a URBS publica a tabela toda semana; se a nossa venceu há mais de 10 dias, avisa
  if (m.feed_fim) {
    const fim = new Date(+m.feed_fim.slice(0, 4), +m.feed_fim.slice(4, 6) - 1, +m.feed_fim.slice(6, 8));
    if ((new Date() - fim) / 864e5 > 10)
      out.push(`A tabela da URBS que temos venceu em ${fmtData(m.feed_fim)}. Os horários podem ter mudado.`);
  }
  return out.map(t => `<div class="avisoHora avisoDia">${ic("info")}<span>${t}</span></div>`).join("");
}

// ---------------------------------------------------------------- reportar problema
// abre um aviso no GitHub já preenchido. Só vai o que a pessoa vê na tela (linhas, pontos,
// horário) — nunca origem/destino, que podem ser o endereço de casa.
const REPO = "https://github.com/mmbrosium/onibus-curitiba";
function linkProblema(titulo, detalhes) {
  const corpo = `**O que aconteceu?**\n\n(escreva aqui: horário errado, linha que não passa mais, ponto no lugar errado…)\n\n` +
    (detalhes ? `**Rota/linha:**\n${detalhes}\n\n` : "") +
    `---\nVersão ${$("#versao").textContent} · tabela ${REDE ? fmtData(REDE.meta.feed_inicio) + "–" + fmtData(REDE.meta.feed_fim) : "?"} · ${navigator.userAgent.includes("Mobi") ? "celular" : "computador"}`;
  return `${REPO}/issues/new?title=${encodeURIComponent(titulo)}&body=${encodeURIComponent(corpo)}`;
}
function detalhesRota(j) {
  return j.pernas.filter(p => p.tipo === "onibus").map(p =>
    `- ${REDE.linhas[p.linha].id} ${REDE.linhas[p.linha].nome}: ${nomeP(p.de)} ${hm(p.sai)} → ${nomeP(p.ate)} ~${hm(p.chega)}`).join("\n") +
    `\n- Dia: ${(estado.quando || new Date()).toLocaleDateString("pt-BR")}`;
}

// ---------------------------------------------------------------- dados
async function carrega() {
  try {
    const gps = fetch("dados/tempos_gps.json").then(r => r.ok ? r.json() : null).catch(() => null);
    const r = await fetch("dados/rede.json");
    REDE = new Roteador.Rede(await r.json());
    const tg = await gps; if (tg) REDE.usaTemposGPS(tg);
    const m = REDE.meta, G = REDE.gps;
    $("#infoDados").innerHTML = `Tabela horária da URBS (GTFS, válida ${fmtData(m.feed_inicio)}–${fmtData(m.feed_fim)}). ` +
      `Horários com <b>~</b> são estimados entre os pontos de regulação da tabela` +
      (G && G.usados ? `, usando o tempo que os ônibus levaram de verdade entre as paradas (GPS da URBS, ${G.dias.length} dias úteis até ${fmtData(G.dias[G.dias.length - 1])}; ${G.usados} de ${G.total_padroes} percursos).` : ".");
    montaIndiceLugares();
    renderLinhas("");
    planeja();
    renderEnc(true);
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
    $("#txtHora").textContent = `${estado.chegar ? "Chegar até" : "Sair às"} ${pad2(q.getHours())}:${pad2(q.getMinutes())}${dia}`;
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
  h += `</div>`;
  const tjs = trajetos();
  if (tjs.length) h += `<div class="secao">Trajetos salvos</div><div class="atalhos">` + tjs.map((t, i) =>
    `<button class="atalho" data-tj="${i}">${ic("estrela")}<div class="tx"><b>${esc(t.o.nome)} → ${esc(t.d.nome)}</b></div>${ic("seta")}</button>`).join("") + `</div>`;
  const lf = REDE ? linhasFav().map(idxLinha).filter(i => i >= 0) : [];
  if (lf.length) h += `<div class="secao">Suas linhas</div><div class="linhasFav">${lf.map(i => `<button data-lf="${i}">${chip(i)}<span>${esc(REDE.linhas[i].nome)}</span></button>`).join("")}</div>`;
  h += `<div class="secao">Ônibus perto de você</div><div id="perto"></div>
    <p class="nota">Rotas com as linhas da URBS, calculadas pela tabela horária oficial. Prioriza ônibus na porta em vez de caminhada longa.</p>`;
  $("#resultados").innerHTML = h;
  pintaPerto();
  $("#resultados").querySelectorAll("[data-tj]").forEach(b => b.onclick = () => {
    const t = trajetos()[+b.dataset.tj]; estado.origem = t.o; estado.destino = t.d; salvaEstado(); planeja();
  });
  $("#resultados").querySelectorAll("[data-lf]").forEach(b => b.onclick = () => abreLinha(+b.dataset.lf));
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
// ---------------------------------------------------------------- perto de mim (próximos ônibus)
let POS = null;          // última posição do GPS { lat, lon, t }
const agoraMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60; };
const emMin = (h, t) => { const m = Math.round(h - t); return m <= 0 ? "agora" : m >= 60 ? hm(h) : `${m} min`; };
function pegaPosicao(pedir) {
  return new Promise(ok => {
    if (!navigator.geolocation) return ok(null);
    const vai = () => navigator.geolocation.getCurrentPosition(
      p => { POS = { lat: p.coords.latitude, lon: p.coords.longitude, t: Date.now() }; ok(POS); },
      () => ok(null), { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 });
    if (pedir) return vai();
    // sem pedir: só usa se a permissão já foi dada antes
    if (navigator.permissions && navigator.permissions.query)
      navigator.permissions.query({ name: "geolocation" }).then(r => r.state === "granted" ? vai() : ok(null)).catch(() => ok(null));
    else ok(null);
  });
}
async function pintaPerto(pedir = false) {
  const box = $("#perto"); if (!box) return;
  if (!REDE) { box.innerHTML = `<div class="carregando">Carregando as linhas…</div>`; return; }
  let ref = POS && Date.now() - POS.t < 120000 ? POS : null;
  if (!ref) {
    if (pedir) box.innerHTML = `<div class="carregando">Pegando sua localização…</div>`;
    ref = await pegaPosicao(pedir);
  }
  if (!$("#perto")) return;
  let de = "você";
  if (!ref && estado.origem && !estado.origem.gps) { ref = estado.origem; de = estado.origem.nome; }
  if (!ref) {
    box.innerHTML = `<button class="btnSec largo" id="btnPerto">${ic("gps")}Ver os ônibus perto de mim</button>
      <p class="nota">${pedir ? "Não deu pra pegar sua localização. Confira se o GPS está ligado e se o navegador tem permissão — ou digite de onde você sai lá em cima. " : ""}Mostra os pontos mais perto e quando passa o próximo ônibus de cada linha. A localização não sai do aparelho.</p>`;
    $("#btnPerto").onclick = () => pintaPerto(true);
    return;
  }
  await preparaServico(new Date());
  const t = agoraMin();
  const pts = REDE.pontosPerto(ref.lat, ref.lon, 600, 4);
  if (!pts.length) { box.innerHTML = `<p class="nota">Nenhum ponto de ônibus a menos de 600 m de ${esc(de)}.</p>`; return; }
  box.innerHTML = pts.map((p, n) => {
    const ps = REDE.partidasNaParada(p.paradas, t, 60, 2).slice(0, 4);
    const linhas = ps.length ? ps.map(g => `<div class="partida">${chip(g.linha)}<span class="para">${esc(nomeP(g.para))}</span>
        <span class="quando"><b>${emMin(g.horas[0], t)}</b>${g.horas[1] ? ` · ${emMin(g.horas[1], t)}` : ""}</span></div>`).join("")
      : `<div class="partida vaziaP">Sem ônibus na próxima hora</div>`;
    return `<button class="pontoPerto" data-pp="${n}"><div class="ppTopo">${ic(p.tipo === "ponto" ? "pino" : "onibus")}<b>${esc(p.nome)}</b>
      <span>${Math.max(1, Math.round(p.m * 1.3 / 80))} min a pé</span></div>${linhas}</button>`;
  }).join("") + avisosDia(new Date()) + `<p class="nota">Horários da tabela da URBS${de !== "você" ? `, perto de ${esc(de)}` : ""} (estimados, não é tempo real).</p>`;
  box.querySelectorAll("[data-pp]").forEach(b => b.onclick = () => abrePonto(pts[+b.dataset.pp], ref));
}
// atualiza os minutos enquanto a tela inicial está aberta
setInterval(() => { if ($("#perto") && !document.hidden && !pilha.length) pintaPerto(); }, 30000);

async function abrePonto(p, ref) {
  abreTela("telaDetalhe");
  painelEstado("meio", false);
  preparaMapa();
  const pts = p.paradas.map(ptP);
  p.paradas.forEach(s => L.marker(ptP(s), { icon: mkIcone("mkParada"), interactive: false }).addTo(camada));
  if (ref) { L.marker([ref.lat, ref.lon], { icon: mkIcone("mkPonta o"), interactive: false }).addTo(camada); pts.push([ref.lat, ref.lon]); }
  enquadra(pts);
  await preparaServico(new Date());
  const t = agoraMin();
  const ps = REDE.partidasNaParada(p.paradas, t, 120, 4);
  $("#painelCorpo").innerHTML = `<div class="resumo"><div class="cTopo"><span class="encNome grande">${esc(p.nome)}</span></div>
      <div class="cRodape">${p.tipo === "terminal" ? "Terminal" : p.tipo === "tubo" ? "Estação-tubo" : "Ponto de ônibus"} · ${Math.max(1, Math.round(p.m * 1.3 / 80))} min a pé · ${ps.length} linha(s) nas próximas 2 h</div></div>
    <div class="quadro">${ps.map(g => `<button class="partida grande" data-li="${g.linha}">${chip(g.linha)}<span class="para"><b>${esc(REDE.linhas[g.linha].nome)}</b>sentido ${esc(nomeP(g.para))}</span>
      <span class="quando"><b>${emMin(g.horas[0], t)}</b>${g.horas.slice(1).map(h => `<small>${hm(h)}</small>`).join("")}</span></button>`).join("") || `<p class="nota">Nenhum ônibus nas próximas 2 horas.</p>`}</div>
    <p class="estimado">Horários pela tabela da URBS (estimados). Toque numa linha pra ver o traçado e todos os horários.</p>`;
  $("#painelCorpo").scrollTop = 0;
  $("#painelCorpo").querySelectorAll("[data-li]").forEach(b => b.onclick = () => { fechaTela(); setTimeout(() => abreLinha(+b.dataset.li), 120); });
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
  const res = estado.quando && estado.chegar
    ? REDE.planejarChegada(estado.origem, estado.destino, t0, { perfil: estado.perfil })
    : REDE.planejar(estado.origem, estado.destino, t0, { perfil: estado.perfil });
  ULTIMO = { res, t0, agora: !estado.quando, chegar: !!(estado.quando && estado.chegar) };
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

const SELOS = { rapida: ["relogio", "Mais rápida"], andar: ["andar", "Menos caminhada"], baldeacao: ["trocar", "Menos baldeações"] };
function renderResultados() {
  const { res } = ULTIMO;
  const box = $("#resultados");
  const salvo = idxTrajeto(estado.origem, estado.destino) >= 0;
  let h = `<div class="barraRes"><button id="btnSalvaTj" class="${salvo ? "on" : ""}">${ic(salvo ? "estrela" : "estrelaV")}<span>${salvo ? "Trajeto salvo" : "Salvar trajeto"}</span></button>
    <button id="btnCompRota">${ic("compartilhar")}<span>Compartilhar</span></button></div>`;
  h += avisosDia(estado.quando || new Date());
  if (ULTIMO.chegar) h += `<div class="avisoHora">${ic("relogio")}<span>Todas chegam até <b>${hm(ULTIMO.t0)}</b>. A marcada “Sai mais tarde” é a que deixa você sair de casa por último.</span></div>`;
  if (res.opcoes.length) {
    h += `<div class="secao">Ônibus URBS</div>`;
    res.opcoes.forEach((j, i) => {
      const selo = j.passagens === 1 ? `<span class="selo ok">1 passagem</span>` : `<span class="selo aviso">${j.passagens} passagens</span>`;
      const dest = (j.selos || []).map(k => `<span class="destaque d-${k}">${ic(SELOS[k][0])}${k === "rapida" && ULTIMO && ULTIMO.chegar ? "Sai mais tarde" : SELOS[k][1]}</span>`).join("");
      const ape = Math.round(j.andar);
      h += `<button class="cartao${dest ? " temDestaque" : ""}" data-op="${i}">
        ${dest ? `<div class="destaques">${dest}</div>` : ""}
        <div class="cTopo"><span class="cDur">${minTxt(j.dur)}</span><span class="cChega">· chega ~${hm(j.chega)} · ${ape < 1 ? "quase sem andar" : ape + " min a pé"}</span><span class="selos">${selo}</span></div>
        <div class="cadeia">${cadeia(j)}</div>
        <div class="cRodape">${rodapeCartao(j)}</div></button>`;
    });
  } else {
    h += `<div class="vazio">${ic("onibus")}<br>${ULTIMO.chegar ? `Não achei ônibus que chegue até ${hm(ULTIMO.t0)}.<br>Tente um horário mais tarde.` : "Não achei rota de ônibus nesse horário.<br>Tente outro horário ou um ponto mais perto de uma linha."}</div>`;
  }
  h += `<div class="secao">Outras opções</div>
    <button class="outro" data-outro="andar">${ic("andar")}<div><b>${minTxt(res.andar.min)}</b> <span>a pé · ${(res.andar.m / 1000).toFixed(1)} km</span></div></button>
    <button class="outro" data-outro="bike">${ic("bike")}<div><b>${minTxt(res.bike.min)}</b> <span>de bicicleta · ${(res.bike.m / 1000).toFixed(1)} km</span></div></button>
    <p class="nota">Tempos com ~ são estimados pela tabela da URBS (não é tempo real). Linhas metropolitanas (Metrocard) ainda não entram. Caminhada e bicicleta são estimativas em linha reta corrigida.</p>`;
  box.innerHTML = h;
  box.querySelectorAll("[data-op]").forEach(b => b.onclick = () => abreRota(res.opcoes[+b.dataset.op]));
  $("#btnSalvaTj").onclick = () => { alternaTrajeto(estado.origem, estado.destino); renderResultados(); };
  $("#btnCompRota").onclick = e => {
    const j = res.opcoes[0], o = estado.origem, d = estado.destino;
    compartilha("Rota de ônibus", j ? textoRota(j, o, d) : `De ${o.nome} até ${d.nome}`, linkRota(o, d), e.currentTarget);
  };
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
  inp.placeholder = alvo.startsWith("enc:") ? `De onde ${nomePessoa(+alvo.slice(4)).toLowerCase() === "você" ? "você sai" : nomePessoa(+alvo.slice(4)) + " sai"}?` :
    alvo === "origem" ? "De onde você sai?" : alvo === "destino" ? "Para onde vai?" : alvo === "fav:casa" ? "Endereço de casa" : "Endereço do trabalho";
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
  } else if (alvoLugar.startsWith("enc:")) {
    ENC.pessoas[+alvoLugar.slice(4)] = lugar;
    if (!lugar.gps) addRecente(lugar);
    salvaEnc();
    fechaTela();
    return renderEnc(true);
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
// Mapa base: vetorial do OpenFreeMap (gratuito, sem limite de uso, mais nítido e leve por
// tela) via MapLibre, carregado só quando um mapa abre. Sem WebGL ou se falhar: OSM raster.
let VETOR = null;
function temWebGL() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch (e) { return false; }
}
function carregaVetor() {
  if (!VETOR) VETOR = (async () => {
    if (!temWebGL()) throw new Error("sem WebGL");
    const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "libs/maplibre/maplibre-gl.css"; document.head.appendChild(css);
    await carregaScript("libs/maplibre/maplibre-gl.js");
    await carregaScript("libs/maplibre/leaflet-maplibre-gl.js");
  })();
  return VETOR;
}
const escuro = () => matchMedia("(prefers-color-scheme: dark)").matches;
function tiles(m) {
  const raster = () => L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(m);
  const limite = new Promise((_, erro) => setTimeout(() => erro(new Error("demorou")), 8000));
  Promise.race([carregaVetor(), limite]).then(() => {
    m._gl = L.maplibreGL({
      style: `https://tiles.openfreemap.org/styles/${escuro() ? "dark" : "positron"}`,
      attribution: '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    }).addTo(m);
  }).catch(raster);
}

// Caminhada (e bicicleta) pelas ruas: OSRM público do FOSSGIS (routing.openstreetmap.de).
// Desenha a linha reta na hora e troca pelo caminho de verdade quando chegar.
const RUAS = new Map();
function caminhoRua(a, b, modo = "foot") {
  const k = `${modo}:${a[0].toFixed(5)},${a[1].toFixed(5)};${b[0].toFixed(5)},${b[1].toFixed(5)}`;
  if (!RUAS.has(k)) {
    const ctl = new AbortController(); setTimeout(() => ctl.abort(), 6000);
    const url = `https://routing.openstreetmap.de/routed-${modo}/route/v1/${modo === "bike" ? "bike" : "foot"}/${a[1]},${a[0]};${b[1]},${b[0]}?overview=full&geometries=geojson`;
    RUAS.set(k, fetch(url, { signal: ctl.signal }).then(r => r.json()).then(j => {
      const r = j.routes && j.routes[0]; if (!r) return null;
      return { pts: r.geometry.coordinates.map(([lo, la]) => [la, lo]), m: r.distance, s: r.duration };
    }).catch(() => { RUAS.delete(k); return null; }));
  }
  return RUAS.get(k);
}
function linhaPeRua(a, b, modo = "foot") {
  const pl = linhaPe([a, b]);
  if (Roteador.hav(a[0], a[1], b[0], b[1]) < 40) return pl;
  caminhoRua(a, b, modo).then(c => { if (c && c.pts.length > 1) pl.setLatLngs([a, ...c.pts, b]); });
  return pl;
}
function preparaMapa() {
  if (!mapa) {
    mapa = L.map("mapa", { zoomControl: false }).setView(CENTRO, 13);
    tiles(mapa);
    camada = L.layerGroup().addTo(mapa);
    mapa.on("click", () => { if (painelAtual === "alto") painelEstado("meio"); });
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
// enquadra o trajeto na parte do mapa que fica visível acima do painel
let ultEnquadre = null;
function enquadra(pts) {
  if (pts) { if (!pts.length) return; ultEnquadre = L.latLngBounds(pts); }
  if (!ultEnquadre) return;
  setTimeout(() => {
    mapa.invalidateSize();
    const lado = telaLarga();
    const baixo = lado ? 20 : $("#painel").getBoundingClientRect().height + 16;
    mapa.fitBounds(ultEnquadre, { paddingTopLeft: [24, 70], paddingBottomRight: [24, baixo], maxZoom: 17 });
  }, 80);
}

// ---------------------------------------------------------------- painel arrastável (como no Maps)
// 3 alturas: "baixo" (só o resumo, mapa em foco), "meio" (padrão), "alto" (passo a passo inteiro).
const telaLarga = () => matchMedia("(min-width:1000px)").matches;
let painelAtual = "meio";
function alturaPainel(est) {
  const H = $("#telaDetalhe").clientHeight || innerHeight;
  if (est === "alto") return Math.round(H * 0.92);
  if (est === "baixo") {
    const r = $("#painelCorpo").querySelector(".resumo");
    return Math.min(Math.round(H * 0.4), 22 + (r ? r.offsetHeight : 90) + 14);
  }
  return Math.round(H * 0.46);
}
function painelEstado(est, reenquadra = true) {
  painelAtual = est;
  const p = $("#painel");
  p.classList.toggle("alto", est === "alto");
  p.classList.toggle("baixo", est === "baixo");
  if (telaLarga()) { p.style.height = ""; return; }
  p.style.height = alturaPainel(est) + "px";
  $("#painelAlca").setAttribute("aria-label", est === "alto" ? "Recolher" : "Expandir");
  if (reenquadra) setTimeout(() => enquadra(), 260);
}
(function arrastaPainel() {
  const p = $("#painel"), alca = $("#painelAlca");
  let y0 = 0, h0 = 0, t0 = 0, arrastando = false, moveu = false;
  const inicio = e => {
    if (telaLarga()) return;
    // no corpo, só arrasta pelo resumo do topo ou quando a lista já está no começo e o gesto é pra baixo
    if (e.currentTarget.id === "painelCorpo" && !e.target.closest(".resumo")) return;
    arrastando = true; moveu = false; y0 = e.clientY; h0 = p.getBoundingClientRect().height; t0 = Date.now();
    p.classList.add("arrastando");
  };
  const move = e => {
    if (!arrastando) return;
    const dy = e.clientY - y0;
    if (Math.abs(dy) > 6) moveu = true;
    if (!moveu) return;
    const H = $("#telaDetalhe").clientHeight;
    p.style.height = Math.max(alturaPainel("baixo") - 30, Math.min(H * 0.95, h0 - dy)) + "px";
    e.preventDefault();
  };
  const fim = e => {
    if (!arrastando) return;
    arrastando = false; p.classList.remove("arrastando");
    if (!moveu) return;
    const dy = e.clientY - y0, vel = dy / Math.max(1, Date.now() - t0); // px/ms (+ = pra baixo)
    // projeta onde o painel "pararia" com o embalo do dedo e vai pra altura mais perto disso
    const h = p.getBoundingClientRect().height - vel * 220;
    const alvo = ["baixo", "meio", "alto"].reduce((a, b) => Math.abs(alturaPainel(b) - h) < Math.abs(alturaPainel(a) - h) ? b : a);
    painelEstado(alvo);
  };
  [alca, $("#painelCorpo")].forEach(el => el.addEventListener("pointerdown", inicio));
  addEventListener("pointermove", move, { passive: false });
  addEventListener("pointerup", fim); addEventListener("pointercancel", fim);
  // toque na alça: sobe um nível (do alto, volta pro meio)
  alca.onclick = () => { if (moveu) return; painelEstado(painelAtual === "alto" ? "meio" : painelAtual === "meio" ? "alto" : "meio"); };
  addEventListener("resize", () => { if ($("#telaDetalhe").classList.contains("on")) painelEstado(painelAtual, false); });
})();

// ---------------------------------------------------------------- detalhe da rota
async function abreRota(j, lo = estado.origem, ld = estado.destino, extraTopo = "") {
  abreTela("telaDetalhe");
  painelEstado("meio", false);
  preparaMapa();
  const o = [lo.lat, lo.lon], d = [ld.lat, ld.lon];
  L.marker(o, { icon: mkIcone("mkPonta o"), interactive: false }).addTo(camada);
  L.marker(d, { icon: mkIcone("mkPonta d"), interactive: false }).addTo(camada);
  renderPassos(j, lo, ld, extraTopo);
  enquadra(await desenhaJornada(j, o, d));
}

// desenha as pernas de uma jornada no mapa; devolve os pontos pra enquadrar
async function desenhaJornada(j, o, d) {
  const todos = [o, d];
  for (let i = 0; i < j.pernas.length; i++) {
    const p = j.pernas[i];
    if (p.tipo === "andar") linhaPeRua(p.de === "origem" ? o : ptP(p.de), p.ate === "destino" ? d : ptP(p.ate));
    else if (p.tipo === "baldeacao" && !p.integrada) linhaPeRua(ptP(p.de), ptP(p.ate));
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
  return todos;
}

function paradasDoTrecho(p) {
  const out = [];
  p.trechos.forEach((t, k) => {
    const pad = REDE.padroes[t.p];
    for (let i = t.de + (k > 0 ? 1 : 0); i <= t.ate; i++) out.push({ s: pad.s[i], h: REDE.horaNa(t.p, i, t.dep), reg: pad.reg.has(i) });
  });
  return out;
}

function renderPassos(j, o = estado.origem, d = estado.destino, extraTopo = "") {
  const selo = j.passagens === 1 ? `<span class="selo ok">1 passagem</span>` : `<span class="selo aviso">${j.passagens} passagens</span>`;
  let h = extraTopo + `<div class="resumo"><div class="cTopo"><span class="cDur">${minTxt(j.dur)}</span><span class="cChega">· ${hm(j.saiDeCasa)} → ~${hm(j.chega)}</span><span class="selos">${selo}</span></div>
    <div class="cadeia">${cadeia(j)}</div></div>
    <div class="barraRes det"><button id="btnGuia" class="prim">${ic("navegar")}<span>Iniciar</span></button>
      <button id="btnCompOp">${ic("compartilhar")}<span>Compartilhar</span></button></div><ol class="passos">`;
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
    <p class="estimado">Horários sem ~ são da tabela oficial da URBS (ponto de regulação). Os com ~ são estimativas (tempo medido pelo GPS dos ônibus nos dias anteriores, ou pela distância) — o ônibus pode adiantar ou atrasar.</p>
    <a class="reportar" href="${linkProblema("Problema numa rota", detalhesRota(j))}" target="_blank" rel="noopener">${ic("info", "ic sm")}Algo errado nesta rota? Avise</a>`;
  $("#painelCorpo").innerHTML = h;
  $("#painelCorpo").scrollTop = 0;
  $("#btnCompOp").onclick = e => compartilha("Rota de ônibus", textoRota(j, o, d), linkRota(o, d), e.currentTarget);
  $("#btnGuia").onclick = () => iniciaGuia(j, o, d);
  const vt = $("#painelCorpo").querySelector("[data-volta-enc]");
  if (vt) vt.onclick = () => abreEncontro(+vt.dataset.voltaEnc, true);
  $("#painelCorpo").querySelectorAll("[data-par]").forEach(b => b.onclick = () => $("#par" + b.dataset.par).classList.toggle("on"));
}

function abreDireto(modo) {
  const o = estado.origem, d = estado.destino, r = ULTIMO.res[modo === "bike" ? "bike" : "andar"];
  abreTela("telaDetalhe");
  preparaMapa();
  const po = [o.lat, o.lon], pd = [d.lat, d.lon];
  L.marker(po, { icon: mkIcone("mkPonta o"), interactive: false }).addTo(camada);
  L.marker(pd, { icon: mkIcone("mkPonta d"), interactive: false }).addTo(camada);
  const m = modo === "bike" ? "bike" : "foot";
  linhaPeRua(po, pd, m);
  enquadra([po, pd]);
  const pinta = (min, km, nota) => {
    $("#painelCorpo").innerHTML = `<div class="resumo"><div class="cTopo"><span class="cDur">${minTxt(min)}</span>
      <span class="cChega">${modo === "bike" ? "de bicicleta" : "a pé"} · ${km.toFixed(1)} km</span></div></div><p class="estimado">${nota}</p>`;
  };
  pinta(r.min, r.m / 1000, "Calculando o caminho pelas ruas…");
  caminhoRua(po, pd, m).then(c => {
    if (!$("#telaDetalhe").classList.contains("on")) return;
    if (!c) return pinta(r.min, r.m / 1000, "Estimativa pela distância em linha reta (+30% pelas ruas): não consegui o caminho rua a rua agora.");
    // tempo: o do OSRM, mas no nosso ritmo de caminhada (mais conservador) quando a pé
    const min = m === "foot" ? Math.max(c.s / 60, c.m / Roteador.ANDAR) : c.s / 60;
    pinta(min, c.m / 1000, `Caminho pelas ruas (OpenStreetMap). ${m === "bike" ? "Prefira ciclovias e cuidado no trânsito." : "Tempo num ritmo tranquilo de caminhada."}`);
    if (ultEnquadre) { enquadra(c.pts); }
  });
}

// ---------------------------------------------------------------- ponto de encontro
// Cada pessoa diz de onde sai; o roteador acha o lugar em que a viagem MAIS LONGA
// do grupo é a menor possível (justo pra todo mundo) e mostra a rota de cada um.
const CORES_PESSOA = ["#2563eb", "#db2777", "#7c3aed", "#0891b2", "#ca8a04", "#16a34a"];
const ENC = { pessoas: [], res: null, t0: 0 };
ENC.pessoas = (LS.get("oc_encontro", null) || [null, null]).map(x => x && x.lat != null ? x : null);
while (ENC.pessoas.length < 2) ENC.pessoas.push(null);
const nomePessoa = i => i === 0 ? "Você" : `Amigo ${i}`;
const salvaEnc = () => LS.set("oc_encontro", ENC.pessoas.map(p => p && !p.gps ? p : null));
const bolaP = (i, sm = "") => `<span class="bolaP ${sm}" style="background:${CORES_PESSOA[i % CORES_PESSOA.length]}">${i + 1}</span>`;
const TIPOS_LUGAR = { cafe: "Café", restaurant: "Restaurante", bar: "Bar", pub: "Bar", fast_food: "Lanchonete",
  ice_cream: "Sorveteria", food_court: "Praça de alimentação", mall: "Shopping" };
let encSeq = 0;

function renderEnc(calcular) {
  $("#encPessoas").innerHTML = ENC.pessoas.map((p, i) => `<div class="pessoa">${bolaP(i)}
    <button class="campo" data-enc="${i}">${p ? esc(p.nome) : `<span class="ph">De onde ${i === 0 ? "você sai" : nomePessoa(i) + " sai"}?</span>`}</button>
    ${ENC.pessoas.length > 2 ? `<button class="icBtn tira" data-tira="${i}" aria-label="Remover pessoa">${ic("fechar")}</button>` : `<span class="icBtn"></span>`}</div>`).join("");
  $("#encPessoas").querySelectorAll("[data-enc]").forEach(b => b.onclick = () => abreLugar("enc:" + b.dataset.enc));
  $("#encPessoas").querySelectorAll("[data-tira]").forEach(b => b.onclick = () => {
    ENC.pessoas.splice(+b.dataset.tira, 1); salvaEnc(); renderEnc(true);
  });
  $("#btnAddPessoa").disabled = ENC.pessoas.length >= 6;
  $("#txtHoraEnc").textContent = $("#txtHora").textContent;
  if (calcular) calculaEnc();
}
$("#btnAddPessoa").onclick = () => { if (ENC.pessoas.length < 6) { ENC.pessoas.push(null); renderEnc(false); abreLugar("enc:" + (ENC.pessoas.length - 1)); } };
$("#btnHoraEnc").onclick = () => $("#btnHora").click();

const minPe = (a, b) => Roteador.hav(a.lat, a.lon, b.lat, b.lon) * Roteador.SINUOSO / Roteador.ANDAR;

async function calculaEnc() {
  const box = $("#encResultados");
  const ps = ENC.pessoas.map((p, i) => ({ p, i })).filter(x => x.p);
  if (ps.length < 2) {
    box.innerHTML = `<div class="vazio">${ic("grupo")}<br>Coloque de onde cada pessoa sai.<br>O app procura o lugar em que <b>ninguém</b> precisa atravessar a cidade sozinho — a viagem mais longa do grupo fica a menor possível.</div>`;
    return;
  }
  if (!REDE) { box.innerHTML = `<div class="carregando">Carregando as linhas…</div>`; return; }
  const seq = ++encSeq;
  box.innerHTML = `<div class="carregando">Procurando o lugar mais justo pra todo mundo…</div>`;
  const quando = estado.quando || new Date();
  let t0 = quando.getHours() * 60 + quando.getMinutes();
  const tLimite = estado.quando && estado.chegar ? t0 : null;
  try { await preparaServico(quando); } catch (e) { box.innerHTML = `<div class="vazio">Não consegui carregar os horários.</div>`; return; }
  await new Promise(r => setTimeout(r, 30));
  if (seq !== encSeq) return;
  let r = REDE.encontro(ps.map(x => x.p), tLimite !== null ? tLimite - 90 : t0, { max: 4 });
  if (tLimite !== null && r.pontos.length) {
    // "chegar até": todo mundo sai junto, o mais tarde possível pra chegar no melhor ponto a tempo
    t0 = Math.round(tLimite - Math.min(...r.pontos.map(p => p.pior)) - 10);
    r = REDE.encontro(ps.map(x => x.p), t0, { max: 4 });
  }
  if (r.semAcesso.length) {
    const quem = r.semAcesso.map(k => nomePessoa(ps[k].i)).join(", ");
    box.innerHTML = `<div class="vazio">${esc(quem)} está a mais de 900 m de qualquer ponto de ônibus. Escolha um ponto mais perto de uma linha.</div>`;
    return;
  }
  // rota de verdade (a mesma da aba Rotas) de cada pessoa até cada ponto
  ENC.t0 = t0; ENC.limite = tLimite;
  ENC.res = r.pontos.map(pt => {
    const lugar = { nome: pt.nome, sub: pt.tipo === "terminal" ? "Terminal" : pt.tipo === "tubo" ? "Estação-tubo" : "Ponto de ônibus", lat: pt.lat, lon: pt.lon };
    const rotas = ps.map(x => {
      const pe = minPe(x.p, pt);
      const j = REDE.planejar(x.p, pt, t0, { perfil: estado.perfil, max: 1 }).opcoes[0] || null;
      // perto o bastante: a pé ganha do ônibus
      if (!j || pe <= j.chega - t0) return { i: x.i, pessoa: x.p, j: null, pe, chega: t0 + pe, dur: pe };
      return { i: x.i, pessoa: x.p, j, pe, chega: j.chega, dur: j.chega - t0 };
    });
    const ultimo = Math.max(...rotas.map(x => x.chega));
    return { pt, lugar, rotas, ultimo, pior: Math.max(...rotas.map(x => x.dur)), soma: rotas.reduce((a, x) => a + x.dur, 0) };
  }).sort((a, b) => a.pior - b.pior || a.soma - b.soma);
  renderEncResultados();
}

function cadeiaMini(r) {
  if (!r.j) return `<span class="pe">${ic("andar")}${Math.max(1, Math.round(r.pe))}</span>`;
  return r.j.pernas.filter(p => p.tipo === "onibus").map(p => chip(p.linha)).join("");
}

function renderEncResultados() {
  const box = $("#encResultados");
  if (!ENC.res.length) { box.innerHTML = `<div class="vazio">Não achei um ponto que todo mundo alcance nesse horário.</div>`; return; }
  box.innerHTML = `<div class="secao">Onde se encontrar</div>` + ENC.res.map((e, k) => `<button class="cartao" data-enc-op="${k}">
    <div class="cTopo"><span class="encNome">${ic(e.pt.tipo === "parada" ? "pino" : "onibus")}${esc(e.pt.nome)}</span>
      <span class="selos">${k === 0 ? `<span class="selo ok">mais justo</span>` : ""}</span></div>
    <div class="cRodape">Todo mundo chega até <b>~${hm(e.ultimo)}</b> · viagem mais longa: <b>${minTxt(e.pior)}</b></div>
    <ul class="encLista">${e.rotas.map(r => `<li>${bolaP(r.i, "sm")}<span class="nomeP">${esc(nomePessoa(r.i))}</span>
      <span class="cadeia mini">${cadeiaMini(r)}</span><span class="tmin">${minTxt(r.dur)}</span></li>`).join("")}</ul>
  </button>`).join("") +
    `<p class="nota">"Mais justo" = o lugar em que a pessoa que mais demora leva o menor tempo. ${ENC.limite !== null && ENC.limite !== undefined ? `Pra chegar até ${hm(ENC.limite)}: todo mundo saindo às ${hm(ENC.t0)}.` : `Tempos contados a partir de ${hm(ENC.t0)}.`} Horários da tabela da URBS (estimados).</p>`;
  box.querySelectorAll("[data-enc-op]").forEach(b => b.onclick = () => abreEncontro(+b.dataset.encOp));
}

async function abreEncontro(k, jaAberta) {
  const e = ENC.res[k];
  if (!jaAberta) abreTela("telaDetalhe");
  painelEstado("meio", false);
  preparaMapa();
  const pt = [e.pt.lat, e.pt.lon], todos = [pt];
  for (const r of e.rotas) {
    const o = [r.pessoa.lat, r.pessoa.lon];
    if (r.j) todos.push(...await desenhaJornada(r.j, o, pt));
    else { linhaPeRua(o, pt); todos.push(o); }
  }
  e.rotas.forEach(r => L.marker([r.pessoa.lat, r.pessoa.lon], { interactive: false,
    icon: L.divIcon({ className: "mk", html: bolaP(r.i), iconSize: [24, 24], iconAnchor: [12, 12] }) }).addTo(camada));
  L.marker(pt, { interactive: false, icon: L.divIcon({ className: "mk", html: `<div class="mkEncontro">${ic("grupo")}</div>`, iconSize: [34, 34], iconAnchor: [17, 17] }) }).addTo(camada);
  enquadra(todos);
  $("#painelCorpo").innerHTML = `<div class="resumo"><div class="cTopo"><span class="encNome grande">${esc(e.pt.nome)}</span></div>
      <div class="cRodape">${esc(e.lugar.sub)} · todo mundo chega até <b>~${hm(e.ultimo)}</b></div></div>
    <ul class="encLista det">${e.rotas.map((r, n) => `<li><button data-rota="${n}">${bolaP(r.i)}<span class="nomeP"><b>${esc(nomePessoa(r.i))}</b><span>sai de ${esc(r.pessoa.nome)}</span></span>
      <span class="tmin">${minTxt(r.dur)}<small>chega ~${hm(r.chega)}</small></span>${ic("seta", "ic sm")}</button>
      <div class="cadeia mini">${r.j ? cadeia(r.j) : `<span class="pe">${ic("andar")}${Math.max(1, Math.round(r.pe))} min a pé</span>`}</div></li>`).join("")}</ul>
    <div class="acoesEnc">
      <button class="btnSec" id="btnCompartilhar">${ic("compartilhar")} Mandar pros amigos</button>
      <button class="btnSec" id="btnPerto">${ic("busca")} O que tem perto</button>
    </div>
    <div id="pertoLista"></div>
    <p class="estimado">Tempos estimados pela tabela da URBS, saindo às ${hm(ENC.t0)}. Toque numa pessoa pra ver o passo a passo dela.</p>`;
  $("#painelCorpo").scrollTop = 0;
  $("#painelCorpo").querySelectorAll("[data-rota]").forEach(b => b.onclick = () => {
    const r = e.rotas[+b.dataset.rota];
    const volta = `<button class="voltaEnc" data-volta-enc="${k}">${ic("voltar", "ic sm")} Voltar pro encontro</button>`;
    const lugarP = { ...r.pessoa, nome: `${nomePessoa(r.i)} · ${r.pessoa.nome}` };
    if (r.j) abreRota(r.j, lugarP, e.lugar, volta);
    else {
      preparaMapa(); linhaPeRua([r.pessoa.lat, r.pessoa.lon], pt); enquadra([[r.pessoa.lat, r.pessoa.lon], pt]);
      $("#painelCorpo").innerHTML = volta + `<div class="resumo"><div class="cTopo"><span class="cDur">${minTxt(r.pe)}</span><span class="cChega">a pé até ${esc(e.pt.nome)}</span></div></div>`;
      $("#painelCorpo").querySelector("[data-volta-enc]").onclick = () => abreEncontro(k, true);
    }
  });
  $("#btnCompartilhar").onclick = () => compartilhaEnc(e);
  $("#btnPerto").onclick = () => buscaPerto(e);
}

async function compartilhaEnc(e) {
  const linhas = e.rotas.map(r => {
    const bus = r.j ? r.j.pernas.filter(p => p.tipo === "onibus").map(p => REDE.linhas[p.linha].id).join(" + ") : "a pé";
    return `• ${nomePessoa(r.i)}: ${minTxt(r.dur)} (${bus})`;
  }).join("\n");
  const txt = `Bora se encontrar em ${e.pt.nome}? Todo mundo chega até ~${hm(e.ultimo)}.\n${linhas}\n\nhttps://www.openstreetmap.org/?mlat=${e.pt.lat}&mlon=${e.pt.lon}#map=17/${e.pt.lat}/${e.pt.lon}`;
  try {
    if (navigator.share) await navigator.share({ title: "Ponto de encontro", text: txt });
    else { await navigator.clipboard.writeText(txt); $("#btnCompartilhar").lastChild.textContent = " Copiado!"; }
  } catch (err) { /* cancelou */ }
}

let camadaPerto = null;
async function buscaPerto(e) {
  const box = $("#pertoLista");
  box.innerHTML = `<div class="carregando">Procurando cafés, restaurantes e shoppings…</div>`;
  const { lat, lon } = e.pt;
  const q = `[out:json][timeout:15];(nwr(around:450,${lat},${lon})[amenity~"^(cafe|restaurant|bar|pub|fast_food|ice_cream|food_court)$"][name];` +
    `nwr(around:700,${lat},${lon})[shop=mall][name];);out center 60;`;
  let itens = [];
  try {
    const r = await fetch("https://overpass-api.de/api/interpreter", { method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: "data=" + encodeURIComponent(q) });
    const j = await r.json();
    const vistos = new Set();
    itens = (j.elements || []).map(x => {
      const la = x.lat ?? (x.center && x.center.lat), lo = x.lon ?? (x.center && x.center.lon);
      const tipo = x.tags.shop === "mall" ? "mall" : x.tags.amenity;
      return { nome: x.tags.name, tipo, lat: la, lon: lo, m: Roteador.hav(lat, lon, la, lo) };
    }).filter(x => x.lat != null && !vistos.has(x.nome) && vistos.add(x.nome))
      .sort((a, b) => (b.tipo === "mall") - (a.tipo === "mall") || a.m - b.m).slice(0, 15);
  } catch (err) {
    box.innerHTML = `<p class="nota">Não consegui buscar os lugares agora (o serviço do OpenStreetMap pode estar ocupado). Tente de novo em instantes.</p>`;
    return;
  }
  if (camadaPerto) camadaPerto.clearLayers(); else camadaPerto = L.layerGroup().addTo(mapa);
  itens.forEach(x => L.circleMarker([x.lat, x.lon], { radius: 6, color: "#fff", weight: 2, fillColor: "#0e9f6e", fillOpacity: 1 })
    .bindTooltip(esc(x.nome)).addTo(camadaPerto));
  box.innerHTML = itens.length ? `<div class="tit3">Perto do ponto</div><ul class="pertoLista">${itens.map(x => `<li>
      <b>${esc(x.nome)}</b><span>${TIPOS_LUGAR[x.tipo] || "Lugar"} · ${Math.max(1, Math.round(x.m * Roteador.SINUOSO / Roteador.ANDAR))} min a pé</span></li>`).join("")}</ul>
      <p class="nota">Lugares do OpenStreetMap — pode faltar algum.</p>`
    : `<p class="nota">Não achei café, restaurante ou shopping cadastrado perto desse ponto no OpenStreetMap.</p>`;
}

// ---------------------------------------------------------------- linhas
function renderLinhas(q) {
  if (!REDE) return;
  const t = norm(q.trim());
  const lst = REDE.linhas.map((l, i) => ({ l, i })).filter(({ l }) => !t || norm(l.id).includes(t) || norm(l.nome).includes(t));
  const item = ({ l, i }) => `<button class="itemLinha" data-l="${i}">${chip(i)}
    <div class="tx"><b>${esc(l.nome)}</b><span>${esc((REDE.categorias[l.cat] || {}).nome || "")}</span></div>${ehLinhaFav(i) ? ic("estrela", "ic favI") : ""}${ic("seta")}</button>`;
  const favs = t ? [] : linhasFav().map(idxLinha).filter(i => i >= 0).map(i => ({ l: REDE.linhas[i], i }));
  $("#listaLinhas").innerHTML = (favs.length ? `<div class="secao">Suas linhas</div>${favs.map(item).join("")}<div class="secao">Todas</div>` : "") +
    (lst.map(item).join("") || `<div class="vazio">Nenhuma linha com “${esc(q)}”.</div>`);
  $("#listaLinhas").querySelectorAll("[data-l]").forEach(b => b.onclick = () => abreLinha(+b.dataset.l));
}
$("#buscaLinha").addEventListener("input", e => renderLinhas(e.target.value));

async function abreLinha(li) {
  abreTela("telaDetalhe");
  painelEstado("meio", false);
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
    const fv = ehLinhaFav(li);
    $("#painelCorpo").innerHTML = `<div class="linhaCab">${chip(li)}<div><b>${esc(L0.nome)}</b><span>${esc((REDE.categorias[L0.cat] || {}).nome || "")}</span></div>
      <button class="btnFav${fv ? " on" : ""}" id="btnFavL" aria-label="${fv ? "Tirar dos favoritos" : "Favoritar linha"}" aria-pressed="${fv}">${ic(fv ? "estrela" : "estrelaV")}</button></div>
      ${dirs.length > 1 ? `<div class="segm" id="segDir">${dirs.map(d => `<button data-pi="${d}" class="${d === pi ? "on" : ""}">→ ${esc(sentido(d))}</button>`).join("")}</div>` : ""}
      <div class="tit3">Saídas hoje de ${esc(nomeP(base))}</div>
      <div class="saidas">${sts || `<span>sem saídas hoje</span>`}</div>
      <div class="tit3">Paradas${dep !== null ? ` · próxima viagem (${hm(dep)})` : ""}</div>
      <ol class="paradasLinha" style="--cor:${cor}">${p.s.map((s, i) => `<li class="${p.reg.has(i) ? "reg" : ""}"><span class="bola"></span>${esc(nomeP(s))}
        <span class="h">${dep !== null ? (p.reg.has(i) ? "" : "~") + hm(REDE.horaNa(pi, i, dep)) : ""}</span></li>`).join("")}</ol>
      <p class="estimado">Bolinha cheia = ponto de regulação (horário de tabela). As outras têm horário estimado.</p>
      <a class="reportar" href="${linkProblema(`Problema na linha ${L0.id}`, `- Linha ${L0.id} ${L0.nome}, sentido ${sentido(pi)}`)}" target="_blank" rel="noopener">${ic("info", "ic sm")}Algo errado nesta linha? Avise</a>`;
    const sd = $("#segDir");
    if (sd) sd.querySelectorAll("button").forEach(b => b.onclick = () => mostra(+b.dataset.pi));
    $("#btnFavL").onclick = () => { alternaLinhaFav(li); mostra(pi); renderLinhas($("#buscaLinha").value); };
  };
  if (dirs.length) mostra(dirs[0]);
}

// ---------------------------------------------------------------- guia ao vivo
// Acompanha a viagem em etapas: "ir" (andar até um ponto ou até o destino) e "bordo"
// (dentro do ônibus). Avança sozinho pelo GPS do celular (ou pelo relógio, sem GPS) e
// avisa com vibração + notificação. Tudo fica no aparelho; nada é enviado.
let GUIA = null;
const distM = (a, b) => Roteador.hav(a[0], a[1], b[0], b[1]);
function etapasGuia(j, o, d) {
  const et = [], pernas = j.pernas;
  pernas.forEach((p, i) => {
    if (p.tipo === "andar" || p.tipo === "baldeacao") {
      const prox = pernas[i + 1], bus = prox && prox.tipo === "onibus" ? prox : null;
      if (p.tipo === "andar" && p.min < 1 && bus) return;          // já está no ponto
      const alvo = p.ate === "destino" ? [d.lat, d.lon] : ptP(p.ate);
      et.push({ tipo: "ir", alvo, nome: p.ate === "destino" ? d.nome : nomeP(p.ate), bus });
    } else if (p.tipo === "onibus") {
      const ant = et[et.length - 1];
      if (!ant || ant.tipo !== "ir" || ant.bus !== p) et.push({ tipo: "ir", alvo: ptP(p.de), nome: nomeP(p.de), bus: p, mesmo: !!ant });
      et.push({ tipo: "bordo", p, par: paradasDoTrecho(p) });
    }
  });
  const ult = et[et.length - 1];
  if (!ult || ult.tipo !== "ir" || ult.bus) et.push({ tipo: "ir", alvo: [d.lat, d.lon], nome: d.nome, bus: null });
  et.push({ tipo: "fim" });
  return et;
}
function iniciaGuia(j, o, d) {
  paraGuia();
  GUIA = { j, o, d, et: etapasGuia(j, o, d), k: 0, idx: 0, pos: null, prec: 9999, avisos: new Set(), marcador: null };
  if ("Notification" in window && Notification.permission === "default") Notification.requestPermission().catch(() => {});
  if (navigator.geolocation) GUIA.watch = navigator.geolocation.watchPosition(
    p => { if (!GUIA) return; GUIA.pos = [p.coords.latitude, p.coords.longitude]; GUIA.prec = p.coords.accuracy; GUIA.semGps = false; atualizaGuia(); },
    () => { if (GUIA) { GUIA.semGps = true; atualizaGuia(); } }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
  else GUIA.semGps = true;
  GUIA.timer = setInterval(atualizaGuia, 15000);
  pedeTelaLigada();
  atualizaGuia();
  painelEstado("baixo");
}
function paraGuia() {
  if (!GUIA) return;
  if (GUIA.watch != null) navigator.geolocation.clearWatch(GUIA.watch);
  clearInterval(GUIA.timer);
  if (GUIA.marcador) GUIA.marcador.remove();
  if (GUIA.wake) GUIA.wake.release().catch(() => {});
  GUIA = null;
}
async function pedeTelaLigada() {
  try { if (GUIA && navigator.wakeLock && !document.hidden) GUIA.wake = await navigator.wakeLock.request("screen"); } catch (e) { /* sem suporte */ }
}
document.addEventListener("visibilitychange", () => { if (GUIA && !document.hidden) { pedeTelaLigada(); atualizaGuia(); } });
function avisa(chave, titulo, corpo) {
  if (!GUIA || GUIA.avisos.has(chave)) return;
  GUIA.avisos.add(chave);
  if (navigator.vibrate) navigator.vibrate([250, 120, 250]);
  GUIA.flash = Date.now();
  if ("Notification" in window && Notification.permission === "granted" && document.hidden && navigator.serviceWorker)
    navigator.serviceWorker.ready.then(r => r.showNotification(titulo, { body: corpo, tag: "guia", renotify: true, icon: "icones/icone-192.png" })).catch(() => {});
}
// em que parada do trecho o ônibus está: pelo GPS (a mais perto, sem voltar) ou pelo relógio
function paradaAtual(e, t) {
  const par = e.par;
  if (GUIA.pos && GUIA.prec < 150) {
    let best = -1, bm = 160;
    for (let i = Math.max(0, GUIA.idx - 1); i < par.length; i++) { const m = distM(GUIA.pos, ptP(par[i].s)); if (m < bm) { bm = m; best = i; } }
    return Math.max(GUIA.idx, best);
  }
  let i = 0; while (i + 1 < par.length && par[i + 1].h <= t) i++;
  return Math.max(GUIA.idx, i);
}
function proxEtapa(idx = 0) { GUIA.k++; GUIA.idx = idx; atualizaGuia(); }
function atualizaGuia() {
  if (!GUIA) return;
  const t = agoraMin(), e = GUIA.et[GUIA.k], bom = GUIA.pos && GUIA.prec < 100;
  if (GUIA.pos && mapa) {
    if (!GUIA.marcador) GUIA.marcador = L.marker(GUIA.pos, { icon: mkIcone("mkEu"), interactive: false, zIndexOffset: 1000 }).addTo(mapa);
    else GUIA.marcador.setLatLng(GUIA.pos);
    // mapa acompanha a pessoa quando ela sai da parte visível
    if (!telaLarga() && !mapa.getBounds().pad(-0.2).contains(GUIA.pos)) mapa.panTo(GUIA.pos);
    else if (telaLarga() && !mapa.getBounds().contains(GUIA.pos)) mapa.panTo(GUIA.pos);
  }
  if (e.tipo === "ir") {
    if (GUIA.k === 0 && t >= GUIA.j.saiDeCasa - 2 && t < GUIA.j.saiDeCasa + 5) avisa("sair", "Hora de sair", `Vá até ${e.nome}.`);
    if (e.bus) {
      const falta = e.bus.sai - t;
      if (falta <= 3 && falta > -2) avisa("bus" + GUIA.k, `O ${REDE.linhas[e.bus.linha].id} passa em ~${Math.max(0, Math.round(falta))} min`, e.nome);
      // já embarcou: o GPS anda pelas paradas do trajeto, longe do ponto de embarque
      const bordo = GUIA.et[GUIA.k + 1];
      if (bom && bordo && bordo.tipo === "bordo") {
        const par = bordo.par;
        for (let i = 1; i < Math.min(par.length, 6); i++)
          if (distM(GUIA.pos, ptP(par[i].s)) < 60 && distM(GUIA.pos, ptP(par[0].s)) > 150) return proxEtapa(i);
      }
    } else if (bom && distM(GUIA.pos, e.alvo) < 60) return proxEtapa();
  } else if (e.tipo === "bordo") {
    GUIA.idx = paradaAtual(e, t);
    const faltam = e.par.length - 1 - GUIA.idx, fim = e.par[e.par.length - 1];
    if (faltam === 1) avisa("desce1-" + GUIA.k, "Desça no próximo ponto", nomeP(fim.s));
    if (faltam <= 0) {
      avisa("desce0-" + GUIA.k, "Desça agora", nomeP(fim.s));
      // já desceu e saiu andando (GPS longe do ponto) ou passou bem da hora → próxima etapa
      if ((bom && distM(GUIA.pos, ptP(fim.s)) > 80) || (!bom && t > fim.h + 2)) return proxEtapa();
    }
  } else if (e.tipo === "fim") avisa("fim", "Você chegou", GUIA.d.nome);
  pintaGuia();
}
function pintaGuia() {
  const box = $("#painelCorpo"); if (!GUIA || !box || !$("#telaDetalhe").classList.contains("on")) return;
  const t = agoraMin(), e = GUIA.et[GUIA.k], j = GUIA.j;
  let ico = "andar", tit = "", sub = "", cor = "var(--andar)";
  if (e.tipo === "ir") {
    const m = GUIA.pos ? Math.round(distM(GUIA.pos, e.alvo)) : null;
    const dist = m === null ? "" : m < 1000 ? `${m} m` : `${(m / 1000).toFixed(1)} km`;
    if (e.bus) {
      const L0 = REDE.linhas[e.bus.linha], falta = Math.round(e.bus.sai - t);
      const quando = falta > 0 ? `passa em <b>~${falta} min</b> (${hm(e.bus.sai)})` : falta > -3 ? `<b>deve estar passando</b>` : `deveria ter passado às ${hm(e.bus.sai)}`;
      const sent = esc(sentido(e.bus.trechos[e.bus.trechos.length - 1].p));
      if (GUIA.k === 0 && t < j.saiDeCasa - 0.5) {
        tit = `Saia em ${Math.round(j.saiDeCasa - t)} min`;
        sub = `Ande até <b>${esc(e.nome)}</b>${dist ? ` (${dist})` : ""} · o ${esc(L0.id)} passa às ${hm(e.bus.sai)}`;
      } else if (!e.mesmo && m !== null && m > 60) {
        tit = `Ande até ${esc(e.nome)}`; sub = `${dist} · o ${esc(L0.id)} ${quando}`;
      } else {
        cor = corLinha(e.bus.linha); ico = "onibus";
        tit = `Pegue o ${esc(L0.id)} ${esc(L0.nome)}`; sub = `${esc(e.nome)} · sentido ${sent} · ${quando}`;
      }
    } else { tit = `Ande até ${esc(e.nome)}`; sub = `${dist ? dist + " · " : ""}chegada ~${hm(j.chega)}`; }
  } else if (e.tipo === "bordo") {
    const L0 = REDE.linhas[e.p.linha], faltam = e.par.length - 1 - GUIA.idx, fim = e.par[e.par.length - 1];
    cor = corLinha(e.p.linha); ico = "onibus";
    tit = faltam <= 0 ? `Desça agora` : faltam === 1 ? `Desça no próximo ponto` : `Desça daqui a ${faltam} paradas`;
    sub = `${esc(L0.id)} · descida em <b>${esc(nomeP(fim.s))}</b> ~${hm(fim.h)}` + (faltam > 1 ? ` · próxima: ${esc(nomeP(e.par[GUIA.idx + 1].s))}` : "");
  } else { ico = "check"; cor = "var(--acento)"; tit = "Você chegou!"; sub = esc(GUIA.d.nome); }
  const aviso = GUIA.semGps ? `<div class="gAviso">Sem GPS: sigo pelo relógio. Toque em “Próximo” quando mudar de etapa.</div>`
    : !GUIA.pos ? `<div class="gAviso">Procurando sua localização…</div>`
    : `<div class="gAviso">Deixe o app aberto: ele avisa (vibrando) a hora de sair, de pegar e de descer.</div>`;
  const flash = GUIA.flash && Date.now() - GUIA.flash < 4000 ? " flash" : "";
  const html = `<div class="resumo guia${flash}" style="--cor:${cor}" role="status" aria-live="polite">
    <div class="gTopo"><span class="gIc">${ic(ico)}</span><div class="gTx"><b>${tit}</b><span>${sub}</span></div></div>${aviso}
    <div class="gBot"><button id="gVolta" ${GUIA.k ? "" : "disabled"} aria-label="Etapa anterior">‹</button>
      <span class="gEt" aria-label="etapa ${Math.min(GUIA.k + 1, GUIA.et.length - 1)} de ${GUIA.et.length - 1}">${Math.min(GUIA.k + 1, GUIA.et.length - 1)}/${GUIA.et.length - 1}</span>
      ${e.tipo === "fim" ? "" : `<button id="gProx">Próximo ›</button>`}<button id="gPara" class="sec">${e.tipo === "fim" ? "Fechar" : "Encerrar"}</button></div></div>`;
  const r = box.querySelector(".resumo"); if (r) r.outerHTML = html; else box.insertAdjacentHTML("afterbegin", html);
  const bar = box.querySelector(".barraRes.det"); if (bar) bar.hidden = true;
  $("#gVolta").onclick = () => { if (GUIA.k) { GUIA.k--; GUIA.idx = 0; pintaGuia(); } };
  if ($("#gProx")) $("#gProx").onclick = () => proxEtapa();
  $("#gPara").onclick = () => { const { j: jj, o, d } = GUIA; paraGuia(); renderPassos(jj, o, d); painelEstado("meio"); };
  if (painelAtual === "baixo") painelEstado("baixo", false);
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
  if (id === "telaDetalhe") paraGuia();
  document.getElementById(id).classList.remove("on");
  if (!viaHistorico) voltaHist();
}
window.addEventListener("popstate", () => { if (popsIgnorar > 0) { popsIgnorar--; return; } if (folhaAberta) return fechaFolha(true); if (pilha.length) fechaTela(true); });
document.querySelectorAll("[data-fecha]").forEach(b => b.onclick = () => fechaTela());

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
// teclado: Esc fecha a folha aberta ou a tela de cima
addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  if (folhaAberta) fechaFolha(); else if (pilha.length) fechaTela();
});

$("#abas").addEventListener("click", e => {
  const v = e.target.closest("button")?.dataset.v; if (!v) return;
  document.querySelectorAll("#abas button").forEach(b => { b.classList.toggle("on", b.dataset.v === v); b.setAttribute("aria-selected", b.dataset.v === v); });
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
  modoHora = estado.quando ? (estado.chegar ? "chegar" : "sair") : "agora";
  $("#inData").value = `${q.getFullYear()}-${pad2(q.getMonth() + 1)}-${pad2(q.getDate())}`;
  $("#inHora").value = `${pad2(q.getHours())}:${pad2(q.getMinutes())}`;
  pintaHora(); abreFolha("folhaHora");
};
$("#segHora").onclick = e => { const m = e.target.closest("button")?.dataset.m; if (m) { modoHora = m; pintaHora(); } };
$("#okHora").onclick = () => {
  estado.chegar = modoHora === "chegar";
  if (modoHora === "agora") estado.quando = null;
  else {
    const [y, mo, d] = ($("#inData").value || "").split("-").map(Number);
    const [h, mi] = ($("#inHora").value || "").split(":").map(Number);
    estado.quando = (y && h >= 0) ? new Date(y, mo - 1, d, h, mi || 0) : null;
  }
  fechaFolha(); planeja(); renderEnc(ENC.pessoas.filter(Boolean).length >= 2);
};
// preferência
$("#btnPerfil").onclick = () => {
  document.querySelectorAll("#opcoesPerfil button").forEach(b => b.classList.toggle("on", b.dataset.p === estado.perfil));
  abreFolha("folhaPerfil");
};
$("#opcoesPerfil").onclick = e => {
  const p = e.target.closest("button")?.dataset.p; if (!p) return;
  estado.perfil = p; LS.set("oc_perfil", p); fechaFolha(); planeja(); if (ENC.res) calculaEnc();
};

if (location.hash === "#linhas") $("#abas button[data-v=linhas]").click();
if (location.hash === "#encontro") $("#abas button[data-v=encontro]").click();
// ---------------------------------------------------------------- apoio (doação voluntária, só enfeite)
const TEMAS = [
  { id: "", nome: "Padrão", cor: "#0e9f6e" },
  { id: "ipe", nome: "Ipê amarelo", cor: "#d99a06" },
  { id: "ipe-roxo", nome: "Ipê roxo", cor: "#8b5cf6" },
  { id: "araucaria", nome: "Araucária", cor: "#3f7d4e" },
  { id: "tubo", nome: "Tubo", cor: "#2563eb" },
  { id: "por-do-sol", nome: "Pôr do sol", cor: "#ea580c" },
];
let APOIO = null;
const apoiador = () => LS.get("oc_apoiador", false) === true;
function aplicaTema() {
  const t = apoiador() ? LS.get("oc_tema", "") : "";
  if (t) document.documentElement.dataset.tema = t; else delete document.documentElement.dataset.tema;
  $("#seloApoiador").hidden = !apoiador();
}
// PIX "copia e cola" (BR Code, padrão do Banco Central), sem valor fixo
function pixCopiaCola(chave, nome, cidade) {
  const limpa = (x, n) => (x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9 ]/g, "").toUpperCase().slice(0, n).trim();
  const campo = (id, v) => id + String(v.length).padStart(2, "0") + v;
  const conta = campo("00", "br.gov.bcb.pix") + campo("01", chave.trim());
  let p = campo("00", "01") + campo("26", conta) + campo("52", "0000") + campo("53", "986") + campo("58", "BR") +
    campo("59", limpa(nome, 25) || "APOIO") + campo("60", limpa(cidade, 15) || "CURITIBA") + campo("62", campo("05", "***")) + "6304";
  let crc = 0xFFFF;
  for (let i = 0; i < p.length; i++) {
    crc ^= p.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
  }
  return p + crc.toString(16).toUpperCase().padStart(4, "0");
}
function carregaScript(src) {
  return new Promise((ok, erro) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = erro; document.head.appendChild(s); });
}
async function abreApoio() {
  abreFolha("folhaApoio");
  if (!APOIO) APOIO = await fetch("dados/apoio.json").then(r => r.json()).catch(() => ({}));
  const box = $("#apoioFormas");
  let h = "";
  if (APOIO.pix) {
    const codigo = pixCopiaCola(APOIO.pix, APOIO.pix_nome, APOIO.pix_cidade);
    h += `<div class="pixBox"><div class="pixQr" id="pixQr"></div>
      <div class="pixTx"><b>PIX</b><span>Aponte a câmera do app do banco ou copie o código. Você escolhe o valor.</span>
      <button class="btnSec" id="btnCopiaPix">${ic("copiar")}Copiar código PIX</button></div></div>`;
    box.innerHTML = h + (APOIO.link ? `<a class="btnSec" href="${esc(APOIO.link)}" target="_blank" rel="noopener">${ic("coracao")}Apoiar pelo ${esc(APOIO.link_nome || "site")}</a>` : "");
    $("#btnCopiaPix").onclick = async () => {
      try { await navigator.clipboard.writeText(codigo); $("#btnCopiaPix").lastChild.textContent = "Copiado!"; }
      catch (e) { prompt("Copie o código PIX:", codigo); }
    };
    try {
      if (!window.qrcode) await carregaScript("libs/qrcode/qrcode.js");
      const q = qrcode(0, "M"); q.addData(codigo); q.make();
      $("#pixQr").innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    } catch (e) { $("#pixQr").remove(); }
  } else if (APOIO.link) {
    box.innerHTML = `<a class="btnSec" href="${esc(APOIO.link)}" target="_blank" rel="noopener">${ic("coracao")}Apoiar pelo ${esc(APOIO.link_nome || "site")}</a>`;
  } else {
    box.innerHTML = `<p class="emBreve">As formas de apoio (PIX) vão aparecer aqui em breve.</p>`;
  }
  const nomes = APOIO.apoiadores || [];
  $("#mural").innerHTML = nomes.length ? `<h3>Mural de apoiadores 💛</h3><p>${nomes.map(esc).join(" · ")}</p>` : "";
  pintaTemas();
}
function pintaTemas() {
  const ok = apoiador(), atual = LS.get("oc_tema", "");
  $("#temas").innerHTML = TEMAS.map(t => `<button class="tema${ok && t.id === atual ? " on" : ""}" data-t="${t.id}" ${ok ? "" : "disabled"}>
    <span class="bolaT" style="background:${t.cor}"></span>${t.nome}</button>`).join("");
  $("#btnJaApoiei").hidden = ok;
  $("#apoioNota").textContent = ok ? "Valeu demais pelo apoio! 💛 Escolha uma cor acima." : "Funciona na confiança: não pedimos comprovante e nada sai do seu aparelho.";
}
$("#temas").onclick = e => {
  const b = e.target.closest("button[data-t]"); if (!b || b.disabled) return;
  LS.set("oc_tema", b.dataset.t); aplicaTema(); pintaTemas();
};
$("#btnJaApoiei").onclick = () => { LS.set("oc_apoiador", true); aplicaTema(); pintaTemas(); };
$("#btnApoio").onclick = abreApoio;
$("#btnApoioSobre").onclick = () => { fechaFolha(); setTimeout(abreApoio, 250); };
aplicaTema();

// instalar como app (PWA) — celular e PC
let pedidoInstalar = null;
const jaInstalado = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
function pintaInstalar() {
  const t = $("#instalaTexto"), b = $("#btnInstalar");
  if (jaInstalado()) { t.textContent = "Você já está usando a versão instalada. 👍"; b.hidden = true; return; }
  if (pedidoInstalar) { b.hidden = false; return; }
  b.hidden = true;
  if (/iphone|ipad|ipod/i.test(navigator.userAgent))
    t.innerHTML = "No iPhone: abra no <b>Safari</b>, toque em <b>Compartilhar</b> (quadrado com seta) e depois em <b>Adicionar à Tela de Início</b>.";
  else
    t.innerHTML = "No Android: menu <b>⋮</b> do navegador → <b>Instalar app</b> (ou Adicionar à tela inicial). No PC (Chrome/Edge): ícone de instalar na barra de endereço.";
}
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); pedidoInstalar = e; pintaInstalar(); });
window.addEventListener("appinstalled", () => { pedidoInstalar = null; pintaInstalar(); });
$("#btnInstalar").onclick = async () => {
  if (!pedidoInstalar) return;
  pedidoInstalar.prompt();
  await pedidoInstalar.userChoice.catch(() => null);
  pedidoInstalar = null; pintaInstalar();
};
pintaInstalar();
if ("serviceWorker" in navigator && location.protocol.startsWith("http"))
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));

renderEnc(false);
leLink();
pintaCampos();
mostraInicio();
carrega();
