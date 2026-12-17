// Busca de lugares com nome (empresas, lojas, hospitais, escolas…) no próprio aparelho.
// Base: dados/lugares/ (gerada por extrator/extrair_lugares.py a partir do Overture Maps).
// A base é dividida em pedaços pelas primeiras letras de cada palavra do nome: pra "dbm portão"
// o app baixa só os pedaços de "dbm" e "por" (poucos KB) e guarda pra próxima vez.
// - Lugares.busca(texto, perto)  → Promise de [{nome, sub, lat, lon, cat}]
(function (raiz) {
  "use strict";
  const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const PARADAS = new Set(["curitiba", "cwb", "pr", "parana", "brasil", "br", "de", "da", "do", "das", "dos", "e", "a", "o",
    "em", "na", "no", "the", "of", "and", "ltda", "me", "eireli", "sa"]);
  let META = null, metaP = null;
  const PED = {};

  function meta() {
    if (META) return Promise.resolve(META);
    if (!metaP) metaP = fetch("dados/lugares/meta.json").then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(m => { m.g = new Set(m.grandes); m.j = new Set(m.juntos); m.bn = m.bairros.map(norm); m.cn = m.cats.map(norm); return (META = m); })
      .catch(e => { metaP = null; throw e; });
    return metaP;
  }
  // arquivo onde estão os lugares com palavra que começa com t
  function arquivoDe(t) {
    for (const n of [4, 3]) if (t.length >= n && META.g.has(t.slice(0, n))) return t.slice(0, n);
    return META.j.has(t.slice(0, 2)) ? t.slice(0, 2) + "_" : null;
  }
  function pedaco(nome) {
    if (!PED[nome]) PED[nome] = fetch(`dados/lugares/${nome}.json`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(regs => regs.map(r => ({ r, n: norm(r[0]).split(" ") })))
      .catch(e => { delete PED[nome]; throw e; });
    return PED[nome];
  }
  const dist = (a, b) => {
    const x = (b[1] - a[1]) * Math.cos(a[0] * Math.PI / 180), y = b[0] - a[0];
    return Math.hypot(x, y) * 111.32;   // km
  };

  async function busca(q, perto, max = 6) {
    const toks = norm(q).split(" ").filter(t => t && !PARADAS.has(t));
    if (!toks.some(t => t.length >= 2)) return [];
    await meta();
    const arqs = [...new Set(toks.filter(t => t.length >= 2).map(arquivoDe).filter(Boolean))];
    if (!arqs.length) return [];
    const listas = await Promise.all(arqs.map(a => pedaco(a).catch(() => [])));
    const vistos = new Set(), achados = [];
    const qn = toks.join(" ");
    for (const lst of listas) for (const it of lst) {
      const [nome, ci, end, bi, la, lo, conf] = it.r;
      const chave = it.n.join(" ") + "|" + (norm(end) || la + "," + lo);   // mesmo lugar em 2 pedaços ou repetido na fonte
      if (vistos.has(chave)) continue;
      vistos.add(chave);
      let nota = 0, noNome = 0, ok = true;
      let extra = null;
      for (const t of toks) {
        if (it.n.some(w => w.startsWith(t))) { noNome++; continue; }
        // palavra que não está no nome: pode ser o bairro, o tipo do lugar ou a rua ("dbm portão")
        if (extra === null) extra = " " + META.bn[bi] + " " + META.cn[ci] + " " + norm(end);
        if (extra.includes(" " + t)) { nota += 1; continue; }
        ok = false; break;
      }
      if (!ok || !noNome) continue;
      const nn = it.n.join(" ");
      if (nn === qn) nota -= 3; else if (nn.startsWith(qn)) nota -= 1.5;
      nota += (100 - conf) / 40 + it.n.length * 0.05;
      const lat = la / 1e5, lon = lo / 1e5;
      if (perto) nota += Math.min(dist(perto, [lat, lon]), 30) * 0.06;
      achados.push({ nota, nome, lat, lon, cat: META.cats[ci], sub: [META.cats[ci], end, META.bairros[bi]].filter(Boolean).join(" · ") });
    }
    achados.sort((a, b) => a.nota - b.nota);
    return achados.slice(0, max).map(({ nota, ...l }) => l);
  }

  raiz.Lugares = { busca, meta };
})(window);
