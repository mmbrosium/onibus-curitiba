// Busca de endereço (rua + número) de Curitiba, no próprio aparelho.
// Base: dados/enderecos/ (gerada por extrator/extrair_enderecos.py a partir do OpenStreetMap).
// - Enderecos.carrega()        baixa a lista de ruas (uma vez)
// - Enderecos.busca(texto)     ruas que batem com o que foi digitado, já com o número separado
// - Enderecos.localiza(i, num) ponto do número na rua: exato, entre dois números conhecidos
//                              (interpolado e "grudado" na rua) ou só a rua
(function (raiz) {
  "use strict";
  const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  // abreviações comuns em endereço
  const ABREV = {
    r: "rua", av: "avenida", avda: "avenida", al: "alameda", tv: "travessa", trav: "travessa", pc: "praca", pca: "praca",
    rod: "rodovia", estr: "estrada", lg: "largo", pref: "prefeito", cel: "coronel", dr: "doutor", dra: "doutora",
    pe: "padre", des: "desembargador", gal: "general", gen: "general", mal: "marechal", com: "comendador",
    comend: "comendador", eng: "engenheiro", prof: "professor", profa: "professora", sen: "senador", dep: "deputado",
    pres: "presidente", sto: "santo", sta: "santa", vig: "vigario", cap: "capitao", ten: "tenente", sgt: "sargento",
    maj: "major", brig: "brigadeiro", alm: "almirante", cons: "conselheiro", min: "ministro", gov: "governador",
    ver: "vereador", arq: "arquiteto", cmte: "comandante", cond: "conde", visc: "visconde", bar: "barao",
    jorn: "jornalista", mons: "monsenhor", irm: "irma", sao: "sao", nsa: "nossa", sra: "senhora",
  };
  const TIPOS = new Set(["rua", "avenida", "alameda", "travessa", "praca", "rodovia", "estrada", "largo", "viaduto", "linha", "via", "parque", "passagem", "servidao"]);
  const LIGA = new Set(["de", "da", "do", "das", "dos", "e"]);
  const LIXO = new Set(["curitiba", "pr", "parana", "brasil", "n", "no", "nro", "numero", "casa", "apto", "ap", "bl", "bloco", "sala", "cj", "conjunto"]);

  // "13 de maio" acha "Treze de Maio"; "15 de novembro" acha "XV de Novembro"
  const NUM_PAL = { 1: ["primeiro", "i"], 2: ["dois"], 3: ["tres"], 4: ["quatro"], 5: ["cinco"], 6: ["seis"], 7: ["sete", "vii"],
    8: ["oito"], 9: ["nove"], 10: ["dez"], 11: ["onze"], 12: ["doze"], 13: ["treze"], 14: ["quatorze", "catorze"],
    15: ["quinze", "xv"], 16: ["dezesseis"], 17: ["dezessete"], 18: ["dezoito"], 19: ["dezenove"], 20: ["vinte"] };

  let IDX = null, carregando = null;
  const PAC = {};
  function carrega() {
    if (IDX) return Promise.resolve(IDX);
    if (!carregando) carregando = fetch("dados/enderecos/indice.json").then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(j => {
        IDX = j.ruas.map(([nome, bairros, pk, n0, n1, cwb], i) => {
          const t = norm(nome).split(" ");
          return { i, nome, bairros, pk, t, sem: t.filter(x => !TIPOS.has(x)), nb: norm(bairros),
                   n0: n0 || 0, n1: n1 || 0, cwb: cwb === undefined ? 1 : cwb };
        });
        return IDX;
      }).catch(e => { carregando = null; throw e; });
    return carregando;
  }
  const pronto = () => !!IDX;

  // separa "rua x 123 - bairro" em rua / número / resto
  function separa(q) {
    let s = String(q).replace(/\b\d{5}-?\d{3}\b/g, " ");                       // CEP
    s = s.replace(/\b(n[ºo°.]?|nº|número|numero)\s*(?=\d)/gi, " ");
    const toks = norm(s).split(" ").filter(Boolean).map(t => ABREV[t] || t);
    const opcoes = [{ rua: toks.filter(t => !LIXO.has(t)), num: null, resto: [] }];
    // número = último token só de dígitos que não é o primeiro
    for (let k = toks.length - 1; k > 0; k--) {
      if (/^\d{1,5}[a-z]?$/.test(toks[k])) {
        opcoes.unshift({ rua: toks.slice(0, k).filter(t => !LIXO.has(t)), num: parseInt(toks[k], 10), resto: toks.slice(k + 1).filter(t => !LIXO.has(t)) });
        break;
      }
    }
    const virgula = /,\s*(n[ºo°.]?\s*)?\d/.test(q);
    return { opcoes, virgula };
  }

  // nota da rua pro texto (menor = melhor); null = não bate
  function nota(r, toks) {
    const fortes = toks.filter(t => !LIGA.has(t));
    if (!fortes.length) return null;
    let pos = 0, nota = 0;
    for (const t of fortes) {
      const onde = /^\d+$/.test(t) ? r.t.findIndex(w => w === t || w === t + "o" || (NUM_PAL[t] || []).includes(w))
                                   : r.t.findIndex(w => w.startsWith(t));
      if (onde < 0) {
        // tipo de logradouro diferente ("rua" x "avenida") pesa, mas não elimina
        if (TIPOS.has(t)) { nota += 3; continue; }
        return null;
      }
      if (r.t[onde] !== t) nota += 0.5;               // palavra incompleta
      if (onde < pos) nota += 1;                       // fora de ordem
      pos = onde;
    }
    nota += (r.sem.length - fortes.filter(t => !TIPOS.has(t)).length) * 0.6; // palavras a mais no nome
    if (!TIPOS.has(fortes[0]) && r.sem[0] && !r.sem[0].startsWith(fortes[0])) nota += 0.8;
    return nota;
  }

  function busca(q, max = 6) {
    if (!IDX) return { num: null, ruas: [] };
    const { opcoes, virgula } = separa(q);
    let melhor = null;
    for (const op of opcoes) {
      if (!op.rua.length || op.rua.join("").length < 2) continue;
      const achadas = [];
      for (const r of IDX) {
        const n = nota(r, op.rua);
        if (n === null) continue;
        let extra = r.cwb ? 0 : 0.5;                       // mesma rua em outra cidade fica depois
        if (op.resto.length) extra -= op.resto.some(t => t.length > 2 && r.nb.includes(t)) ? 2 : 0;
        if (op.num !== null && r.n1) {                    // o número cabe na faixa conhecida da rua?
          const folga = Math.max(150, (r.n1 - r.n0) * 0.3);
          if (op.num >= r.n0 - folga && op.num <= r.n1 + folga) extra -= 0.4;
        }
        achadas.push({ r, n: n + extra });
      }
      if (!achadas.length) continue;
      achadas.sort((a, b) => a.n - b.n || a.r.nome.length - b.r.nome.length);
      const cand = { num: op.num, ruas: achadas.slice(0, max).map(x => x.r), top: achadas[0].n, resto: op.resto };
      // "rua 24 de maio": se o texto inteiro bate com uma rua que tem o número no nome, fica sem número
      if (!melhor) melhor = cand;
      else if (melhor.num !== null && cand.num === null && !virgula &&
               cand.ruas[0].t.includes(String(melhor.num)) &&
               (cand.top + 0.01 < melhor.top || (melhor.resto.length && !melhor.resto.some(t => t.length > 2 && melhor.ruas[0].nb.includes(t)))))
        melhor = cand;
    }
    if (melhor) delete melhor.resto;
    return melhor || { num: null, ruas: [] };
  }

  // ------------------------------------------------------------ geometria
  const M = 111320;
  const xy = (p, ref) => [(p[1] - ref[1]) * M * Math.cos(ref[0] * Math.PI / 180), (p[0] - ref[0]) * M];
  const dist = (a, b) => { const [x, y] = xy(b, a); return Math.hypot(x, y); };
  // ponto mais perto numa linha: {p, d, arco}
  function projeta(p, linha) {
    let melhor = { d: Infinity }, arco = 0;
    for (let k = 0; k + 1 < linha.length; k++) {
      const a = linha[k], b = linha[k + 1];
      const [bx, by] = xy(b, a), [px, py] = xy(p, a), L2 = bx * bx + by * by, L = Math.sqrt(L2);
      const t = L2 ? Math.max(0, Math.min(1, (px * bx + py * by) / L2)) : 0;
      const d = Math.hypot(px - t * bx, py - t * by);
      if (d < melhor.d) melhor = { d, arco: arco + t * L, p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] };
      arco += L;
    }
    return melhor;
  }
  const comprimento = l => { let s = 0; for (let k = 0; k + 1 < l.length; k++) s += dist(l[k], l[k + 1]); return s; };
  function noArco(l, alvo) {
    let s = 0;
    for (let k = 0; k + 1 < l.length; k++) {
      const d = dist(l[k], l[k + 1]);
      if (s + d >= alvo) { const t = d ? (alvo - s) / d : 0; return [l[k][0] + (l[k + 1][0] - l[k][0]) * t, l[k][1] + (l[k + 1][1] - l[k][1]) * t]; }
      s += d;
    }
    return l[l.length - 1];
  }
  function gruda(p, linhas) {
    let m = { d: Infinity };
    linhas.forEach((l, k) => { const r = projeta(p, l); if (r.d < m.d) m = { ...r, k }; });
    return m;
  }

  async function pacote(pk) {
    if (!PAC[pk]) PAC[pk] = fetch(`dados/enderecos/p${pk}.json`).then(r => r.json()).catch(e => { delete PAC[pk]; throw e; });
    return PAC[pk];
  }

  async function localiza(i, num) {
    const r = IDX[i], dados = (await pacote(r.pk))[String(i)];
    const linhas = dados.g.map(f => { const l = []; for (let k = 0; k < f.length; k += 2) l.push([f[k], f[k + 1]]); return l; });
    const ns = dados.n; // [[num, lat, lon]] em ordem
    const base = { nome: num ? `${r.nome}, ${num}` : r.nome, sub: r.bairros };
    const maior = linhas.reduce((a, b) => (comprimento(b) > comprimento(a) ? b : a), linhas[0]);
    if (!num) return { ...base, ...meio(maior), conf: "rua" };
    const exato = ns.find(x => x[0] === num);
    if (exato) return { ...base, lat: exato[1], lon: exato[2], conf: "exato" };
    const baixo = ns.filter(x => x[0] < num), cima = ns.filter(x => x[0] > num);
    const lo = baixo[baixo.length - 1], hi = cima[0];
    if (lo && hi) {
      const t = (num - lo[0]) / (hi[0] - lo[0]), d = dist([lo[1], lo[2]], [hi[1], hi[2]]);
      const g = gruda([lo[1] + (hi[1] - lo[1]) * t, lo[2] + (hi[2] - lo[2]) * t], linhas);
      // números conhecidos perto um do outro (e coerentes com a rua) → confiável
      const bom = hi[0] - lo[0] <= 400 && d < (hi[0] - lo[0]) * 2.5 + 60 && g.d < 80;
      return { ...base, lat: g.p[0], lon: g.p[1], conf: bom ? "bom" : "aprox" };
    }
    const lado = lo ? baixo.slice(-2).reverse() : cima.slice(0, 2); // [mais perto, segundo]
    const l1 = lado[0];
    if (lado.length === 2) {
      const [a, b] = lado, f = (num - a[0]) / (a[0] - b[0]);
      let alvo = [a[1] + (a[1] - b[1]) * f, a[2] + (a[2] - b[2]) * f];
      const g = gruda(alvo, linhas);
      return { ...base, lat: g.p[0], lon: g.p[1], conf: Math.abs(num - a[0]) <= 200 ? "bom" : "aprox" };
    }
    if (l1) {
      // um número só: numeração métrica (nº ≈ metros desde o começo da rua) pra saber o sentido
      const g = gruda([l1[1], l1[2]], linhas), l = linhas[g.k], L = comprimento(l);
      const frente = Math.abs(g.arco - l1[0]) <= Math.abs(L - g.arco - l1[0]);
      const arco = Math.max(0, Math.min(L, g.arco + (frente ? 1 : -1) * (num - l1[0])));
      const p = noArco(l, arco);
      return { ...base, lat: p[0], lon: p[1], conf: "aprox" };
    }
    // nenhum número conhecido: número métrico a partir de uma ponta (sentido incerto)
    return { ...base, ...meio(maior), conf: "rua" };
  }
  function meio(l) { const p = noArco(l, comprimento(l) / 2); return { lat: p[0], lon: p[1] }; }

  // "Av. Pref. Erasto Gaertner" -> "Avenida Prefeito Erasto Gaertner" (pro Nominatim entender)
  const expande = q => String(q).split(/(\s+|,)/).map(t => {
    const k = norm(t); return ABREV[k] && /^[A-Za-zÀ-ú]+\.?$/.test(t) ? ABREV[k] : t;
  }).join("");
  raiz.Enderecos = { carrega, pronto, busca, rua: i => IDX && IDX[i], localiza, separa, expande, _norm: norm };
})(typeof window !== "undefined" ? window : globalThis);
