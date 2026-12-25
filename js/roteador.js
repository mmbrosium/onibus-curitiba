// Roteador A→B (modo "Somente Papel") — roda no navegador e no Node (testes).
//
// Algoritmo: RAPTOR (rodadas = nº de ônibus). Os horários de cada parada são
// ESTIMADOS a partir da tabela da URBS: partida no ponto de regulação + tempo de
// tabela entre pontos (quando existe) + interpolação pela distância do traçado.
//
// Preferência do app: MENOS CAMINHADA. Rodamos o RAPTOR com raios de caminhada
// diferentes e escolhemos pelo "custo" (minuto andando pesa mais que minuto
// sentado no ônibus; baldeação fora do terminal pesa mais que dentro).

(function (raiz) {
  "use strict";

  const ANDAR = 80;          // m/min (~4,8 km/h)
  const PEDAL = 250;         // m/min (~15 km/h)
  const SINUOSO = 1.3;       // linha reta -> caminho real pelas ruas
  const TRANSF_MAX = 400;    // m: baldeação a pé entre paradas
  const EMBARQUE = 1;        // min de folga pra embarcar na mesma parada
  const INF = 1e9;

  const PERFIS = {
    // peso do minuto a pé, penalidade por baldeação (min), raios de acesso (m)
    menos_caminhada: { andar: 2.2, baldeia: 4, baldeiaFora: 10, raios: [450, 800, 1200] },
    mais_rapido:     { andar: 1.2, baldeia: 2, baldeiaFora: 6,  raios: [600, 1000, 1500] },
    menos_baldeacao: { andar: 1.6, baldeia: 12, baldeiaFora: 20, raios: [500, 900, 1300] },
  };
  // A busca usa SEMPRE todos os raios (de "ônibus na porta" a "andar até o terminal"):
  // a preferência só muda a ordem. Assim a lista sempre traz a mais rápida E a de menos caminhada.
  const RAIOS_BUSCA = [...new Set([300, ...Object.values(PERFIS).flatMap(p => p.raios)])].sort((a, b) => a - b);

  const hav = (la1, lo1, la2, lo2) => {
    const r = Math.PI / 180, dLa = (la2 - la1) * r, dLo = (lo2 - lo1) * r;
    const h = Math.sin(dLa / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin(dLo / 2) ** 2;
    return 12742000 * Math.asin(Math.sqrt(h));
  };

  function servicoDoDia(data, feriados) {
    const iso = data.getFullYear() + String(data.getMonth() + 1).padStart(2, "0") + String(data.getDate()).padStart(2, "0");
    if ((feriados || []).includes(iso)) return "domingo";
    const d = data.getDay();
    return d === 0 ? "domingo" : d === 6 ? "sabado" : "dias_uteis";
  }

  class Rede {
    constructor(rede) {
      this.meta = rede.meta;
      this.categorias = rede.categorias;
      this.vel = rede.vel;
      this.linhas = rede.linhas;
      this.estacoes = rede.estacoes;
      const P = rede.paradas;
      this.n = P.id.length;
      this.pid = P.id; this.pnome = P.nome; this.lat = P.lat; this.lon = P.lon; this.est = P.est;
      this.padroes = rede.padroes.map(p => ({ ...p, cat: rede.linhas[p.l].cat, reg: new Set(p.r), cache: {} }));
      this.partidas = null; this.servico = null;

      // onde cada padrão passa: parada -> [[padrao, idx]]
      this.passa = Array.from({ length: this.n }, () => []);
      this.padroes.forEach((p, pi) => p.s.forEach((s, i) => this.passa[s].push([pi, i])));

      // grade espacial (~250 m) para buscas por proximidade
      this.CEL = 0.0025; this.grade = new Map();
      for (let s = 0; s < this.n; s++) {
        const k = this._cel(this.lat[s], this.lon[s]);
        if (!this.grade.has(k)) this.grade.set(k, []);
        this.grade.get(k).push(s);
      }
      // baldeações: mesma estação (integração) ou a pé até TRANSF_MAX
      this.transf = Array.from({ length: this.n }, () => []);
      for (let s = 0; s < this.n; s++) {
        for (const [t, m] of this.perto(this.lat[s], this.lon[s], TRANSF_MAX)) {
          if (t === s) continue;
          const mesma = this.est[s] >= 0 && this.est[s] === this.est[t];
          const tipo = mesma ? this.estacoes[this.est[s]].tipo : null;
          const min = mesma ? (tipo === "terminal" ? 3 : 2) : Math.max(1, Math.round(m * SINUOSO / ANDAR));
          this.transf[s].push([t, min, mesma]);
        }
      }
    }

    _cel(la, lo) { return Math.floor(la / this.CEL) + ":" + Math.floor(lo / this.CEL); }

    perto(la, lo, raio) {
      const out = [], d = Math.ceil(raio / 250) + 1;
      const ci = Math.floor(la / this.CEL), cj = Math.floor(lo / this.CEL);
      for (let i = ci - d; i <= ci + d; i++) for (let j = cj - d; j <= cj + d; j++) {
        const lst = this.grade.get(i + ":" + j); if (!lst) continue;
        for (const s of lst) { const m = hav(la, lo, this.lat[s], this.lon[s]); if (m <= raio) out.push([s, m]); }
      }
      return out.sort((a, b) => a[1] - b[1]);
    }

    usaHorarios(h) {
      this.servico = h.servico;
      // saídas antes das 4h também valem como "madrugada do dia seguinte" (+24h)
      this.partidas = h.partidas.map(ts => {
        const out = ts.slice();
        ts.forEach(t => { if (t < 240) out.push(t + 1440); });
        return out.sort((a, b) => a - b);
      });
    }

    // tempos medidos pelo GPS (dados/tempos_gps.json, opcional): perfil por parada × fator da hora
    usaTemposGPS(tg) {
      const pid = this.pid; let n = 0;
      for (const p of this.padroes) {
        const g = tg && tg.p[`${this.linhas[p.l].id}|${pid[p.s[0]]}|${pid[p.s[p.s.length - 1]]}|${p.s.length}`];
        p.g = g && g.b.length === p.s.length ? g : null; if (p.g) n++;
        p.cache = {};
      }
      this.gps = tg ? { ...tg.meta, usados: n } : null;
      return n;
    }

    // minutos desde a partida na âncora-base até a parada idx (estimado)
    // Entre dois pontos de regulação vale o total da tabela oficial; o jeito de distribuir
    // esse tempo entre as paradas (e o trecho antes/depois das âncoras) vem do GPS quando
    // existe, senão da distância ÷ velocidade média da categoria.
    rel(pi, idx, hora) {
      const p = this.padroes[pi], h = ((hora % 24) + 24) % 24;
      const key = h; let tab = p.cache[key];
      if (!tab) {
        tab = new Array(p.s.length);
        const v = this.vel[p.cat] ? this.vel[p.cat][h] : 280;
        const A = p.a, d = p.d, G = p.g;
        // "relógio" ao longo do percurso: minutos (GPS) ou metros ÷ v
        const x = G ? i => G.b[i] * G.m[h] : i => d[i] / v;
        for (let i = 0; i < p.s.length; i++) {
          if (i <= A[0][0]) { tab[i] = -(x(A[0][0]) - x(i)); continue; }
          let k = 0; while (k + 1 < A.length && A[k + 1][0] < i) k++;
          if (k + 1 < A.length) {
            const [ia, ra] = A[k], [ib, rb] = A[k + 1];
            const den = x(ib) - x(ia);
            const f = den > 0.05 ? (x(i) - x(ia)) / den : (d[i] - d[ia]) / Math.max(1, d[ib] - d[ia]);
            tab[i] = this.gpsPuro && G ? ra[h] + x(i) - x(ia) : ra[h] + f * (rb[h] - ra[h]);
          } else {
            const [ia, ra] = A[k];
            tab[i] = ra[h] + x(i) - x(ia);
          }
        }
        p.cache[key] = tab;
      }
      return tab[idx];
    }

    horaNa(pi, idx, dep) { return dep + this.rel(pi, idx, Math.floor(dep / 60)); }

    // primeira viagem do padrão que passa em idx a partir de t -> partida-base
    proxViagem(pi, idx, t) {
      const ts = this.partidas[pi]; if (!ts || !ts.length) return null;
      const alvo = t - this.rel(pi, idx, Math.floor(t / 60)) - 30;
      let lo = 0, hi = ts.length;
      while (lo < hi) { const m = (lo + hi) >> 1; if (ts[m] < alvo) lo = m + 1; else hi = m; }
      for (let k = lo; k < ts.length; k++) if (this.horaNa(pi, idx, ts[k]) >= t) return ts[k];
      return null;
    }

    raptor(acesso, egresso, t0, maxOnibus) {
      const n = this.n, K = maxOnibus;
      const tau = [new Float64Array(n).fill(INF)], par = [new Array(n)];
      const star = new Float64Array(n).fill(INF);
      let marcados = new Set();
      for (const [s, w] of acesso) {
        const t = t0 + w;
        if (t < tau[0][s]) { tau[0][s] = t; star[s] = t; par[0][s] = { tipo: "acesso", andar: w }; marcados.add(s); }
      }
      let melhorDestino = INF;
      const jornadas = [];
      for (let k = 1; k <= K; k++) {
        tau[k] = new Float64Array(n).fill(INF); par[k] = new Array(n);
        // padrões a varrer, a partir do menor índice marcado
        const fila = new Map();
        for (const s of marcados) for (const [pi, i] of this.passa[s]) {
          const at = fila.get(pi); if (at === undefined || i < at) fila.set(pi, i);
        }
        const novos = new Set();
        for (const [pi, i0] of fila) {
          const p = this.padroes[pi];
          let dep = null, embIdx = -1, embT = 0;
          for (let i = i0; i < p.s.length; i++) {
            const s = p.s[i];
            if (dep !== null) {
              const chega = this.horaNa(pi, i, dep);
              if (chega < Math.min(star[s], melhorDestino) && i > embIdx) {
                tau[k][s] = chega; star[s] = chega;
                par[k][s] = { tipo: "onibus", p: pi, de: embIdx, ate: i, dep, embarque: embT, k };
                novos.add(s);
              }
            }
            const antes = tau[k - 1][s];
            if (antes < INF) {
              const pronto = antes + (k > 1 ? EMBARQUE : 0);
              const atual = dep !== null ? this.horaNa(pi, i, dep) : INF;
              if (pronto <= atual) {
                const d2 = this.proxViagem(pi, i, pronto);
                if (d2 !== null && (dep === null || this.horaNa(pi, i, d2) < atual)) {
                  dep = d2; embIdx = i; embT = this.horaNa(pi, i, d2);
                }
              }
            }
          }
        }
        // baldeações (a pé / dentro da estação)
        const viaPe = new Set();
        for (const s of novos) {
          for (const [t, min, mesma] of this.transf[s]) {
            const chega = tau[k][s] + min;
            if (!novos.has(t) && chega < Math.min(tau[k][t], star[t], melhorDestino)) {
              tau[k][t] = chega; star[t] = chega;
              par[k][t] = { tipo: "baldeacao", de: s, min, integrada: mesma };
              viaPe.add(t);
            }
          }
        }
        marcados = new Set([...novos, ...viaPe]);
        // melhor chegada ao destino nesta rodada
        let best = INF, bs = -1;
        for (const [s, w] of egresso) {
          if (tau[k][s] + w < best) { best = tau[k][s] + w; bs = s; }
        }
        if (bs >= 0 && best < melhorDestino) {
          melhorDestino = best;
          jornadas.push(this._monta(par, tau, k, bs, egresso));
        }
        if (!marcados.size) break;
      }
      this._star = star;  // melhor chegada em cada parada (usado no ponto de encontro)
      return jornadas;
    }

    _monta(par, tau, k, s, egresso) {
      const pernas = [];
      const w = egresso.find(e => e[0] === s)[1];
      pernas.push({ tipo: "andar", min: w, ate: "destino", de: s, chega: tau[k][s] + w, saida: tau[k][s] });
      let kk = k, cur = s;
      while (kk >= 0) {
        const pr = par[kk][cur];
        if (!pr) break;
        if (pr.tipo === "baldeacao") {
          pernas.push({ tipo: "baldeacao", de: pr.de, ate: cur, min: pr.min, integrada: pr.integrada });
          cur = pr.de; continue;
        }
        if (pr.tipo === "onibus") {
          const p = this.padroes[pr.p];
          pernas.push({ tipo: "onibus", p: pr.p, linha: p.l, de: p.s[pr.de], ate: p.s[pr.ate], ide: pr.de, iate: pr.ate,
            sai: pr.embarque, chega: this.horaNa(pr.p, pr.ate, pr.dep), dep: pr.dep,
            regSai: p.reg.has(pr.de), chegouNoPonto: tau[kk - 1][p.s[pr.de]] });
          cur = p.s[pr.de]; kk--; continue;
        }
        if (pr.tipo === "acesso") { pernas.push({ tipo: "andar", min: pr.andar, de: "origem", ate: cur, chega: tau[0][cur] }); break; }
      }
      return this._limpa(pernas.reverse());
    }

    // junta pedaços: baldeações seguidas, a mesma linha partida em dois padrões
    // (ex.: 250 termina na Estação Central e "continua"), e baldeação + caminhada final
    _limpa(pernas) {
      const grupo = s => this.est[s] >= 0 ? "e" + this.est[s] : "p" + s;
      pernas.forEach(x => { if (x.tipo === "onibus") x.trechos = [{ p: x.p, de: x.ide, ate: x.iate, dep: x.dep }]; });
      let mudou = true;
      while (mudou) {
        mudou = false;
        for (let i = 0; i + 1 < pernas.length; i++) {
          const a = pernas[i], b = pernas[i + 1];
          if (a.tipo === "baldeacao" && b.tipo === "baldeacao") {
            pernas.splice(i, 2, { tipo: "baldeacao", de: a.de, ate: b.ate, min: a.min + b.min, integrada: a.integrada && b.integrada });
            mudou = true; break;
          }
          if (a.tipo === "onibus") {
            const j = b.tipo === "baldeacao" ? i + 2 : i + 1, c = pernas[j];
            if (c && c.tipo === "onibus" && c.linha === a.linha && grupo(c.de) === grupo(a.ate)) {
              pernas.splice(i, j - i + 1, { ...a, ate: c.ate, iate: c.iate, chega: c.chega, trechos: a.trechos.concat(c.trechos) });
              mudou = true; break;
            }
            if (b.tipo === "baldeacao" && c && c.tipo === "andar" && c.ate === "destino" && this._dest) {
              const m = hav(this.lat[a.ate], this.lon[a.ate], this._dest.lat, this._dest.lon) * SINUOSO / ANDAR;
              const min = Math.min(b.min + c.min, m);
              pernas.splice(i + 1, 2, { tipo: "andar", min, ate: "destino", de: a.ate, saida: a.chega, chega: a.chega + min });
              mudou = true; break;
            }
          }
        }
      }
      return pernas;
    }

    // ---------------------------------------------------------- API principal
    planejar(o, d, t0, opts = {}) {
      const perfil = PERFIS[opts.perfil] || PERFIS.menos_caminhada;
      const reta = hav(o.lat, o.lon, d.lat, d.lon);
      const resultado = {
        andar: { min: Math.round(reta * SINUOSO / ANDAR), m: Math.round(reta * SINUOSO) },
        bike: { min: Math.round(reta * SINUOSO / PEDAL), m: Math.round(reta * SINUOSO) },
        opcoes: [],
      };
      if (!this.partidas) return resultado;
      const vistos = new Map();
      this._dest = d;
      const tentar = (tIni, raio) => {
        const ac = this.perto(o.lat, o.lon, raio).map(([s, m]) => [s, m * SINUOSO / ANDAR]);
        const eg = this.perto(d.lat, d.lon, raio).map(([s, m]) => [s, m * SINUOSO / ANDAR]);
        if (!ac.length || !eg.length) return;
        for (const pernas of this.raptor(ac, eg, tIni, opts.maxOnibus || 3)) {
          const j = this._resumo(pernas, t0, perfil);
          if (!j) continue;
          const chave = j.chave;
          if (!vistos.has(chave) || vistos.get(chave).custo > j.custo) vistos.set(chave, j);
        }
      };
      for (const raio of RAIOS_BUSCA) tentar(t0, raio);
      // próximas partidas: repete a partir de logo depois da melhor saída
      const prim = [...vistos.values()].sort((a, b) => a.custo - b.custo).slice(0, 3);
      for (const j of prim) {
        let t = j.saiDeCasa + 1;
        for (let rep = 0; rep < 2; rep++) {
          const antes = vistos.size;
          for (const raio of perfil.raios.slice(0, 2)) tentar(t, raio);
          const novo = [...vistos.values()].filter(x => x.saiDeCasa >= t).sort((a, b) => a.saiDeCasa - b.saiDeCasa)[0];
          if (!novo || vistos.size === antes) break;
          t = novo.saiDeCasa + 1;
        }
      }
      let lista = [...vistos.values()];
      // tira opções dominadas (pior em chegada, caminhada e baldeações ao mesmo tempo)
      lista = lista.filter(a => !lista.some(b => b !== a && b.chega <= a.chega && b.andar <= a.andar &&
        b.nOnibus <= a.nOnibus && b.saiDeCasa >= a.saiDeCasa && (b.chega < a.chega || b.andar < a.andar || b.nOnibus < a.nOnibus || b.saiDeCasa > a.saiDeCasa)));
      lista.sort((a, b) => a.custo - b.custo);
      // não repetir a mesma combinação de linhas
      const porLinhas = new Map();
      for (const j of lista) {
        const k = j.linhasChave;
        if (!porLinhas.has(k)) porLinhas.set(k, []);
        porLinhas.get(k).push(j);
      }
      const final = [];
      for (const [, grupo] of porLinhas) {
        const j = grupo[0];
        j.proximas = grupo.slice(1).map(x => x.saiDeCasa).sort((a, b) => a - b).slice(0, 3);
        j.selos = [];
        final.push(j);
      }
      resultado.opcoes = this._selos(final, opts.max || 6);
      return resultado;
    }

    // "Chegar até às tL": procura as saídas MAIS TARDE que ainda chegam a tempo.
    planejarChegada(o, d, tL, opts = {}) {
      const perfil = PERFIS[opts.perfil] || PERFIS.menos_caminhada;
      const base = this.planejar(o, d, tL - 120, { ...opts, max: 12 });
      const resultado = { andar: base.andar, bike: base.bike, opcoes: [], chegada: tL };
      if (!this.partidas) return resultado;
      const ok = new Map();
      const junta = r => r.opcoes.forEach(j => {
        if (j.chega > tL) return;
        // mesmo trajeto (mesmos pontos de embarque/desembarque) = "pega a que vier": vale a mais tarde
        const g = s => this.est[s] >= 0 ? "e" + this.est[s] : "p" + s;
        const k = j.pernas.filter(x => x.tipo === "onibus").map(x => g(x.de) + ">" + g(x.ate)).join("|"), at = ok.get(k);
        // mesma combinação de linhas: fica a que sai mais tarde
        if (!at || j.saiDeCasa > at.saiDeCasa || (j.saiDeCasa === at.saiDeCasa && j.chega < at.chega)) ok.set(k, j);
      });
      junta(base);
      const durs = base.opcoes.map(j => j.dur);
      if (!durs.length) return resultado;
      const D = Math.min(...durs);
      for (const t of [tL - D - 2, tL - D - 7, tL - D - 14, tL - Math.round(D * 1.35) - 5, tL - D - 30]) {
        if (t > tL - 120) junta(this.planejar(o, d, t, { ...opts, max: 12 }));
      }
      let lista = [...ok.values()];
      // tira as dominadas: outra sai mais tarde (ou igual) andando e trocando menos (ou igual)
      lista = lista.filter(a => !lista.some(b => b !== a && b.saiDeCasa >= a.saiDeCasa && Math.round(b.andar) <= Math.round(a.andar) &&
        b.nOnibus <= a.nOnibus && (b.saiDeCasa > a.saiDeCasa || Math.round(b.andar) < Math.round(a.andar) || b.nOnibus < a.nOnibus)));
      for (const j of lista) {
        const bald = j.nOnibus - 1;
        j.custo = (tL - j.saiDeCasa) + (perfil.andar - 1) * j.andar + bald * (j.integrada ? perfil.baldeia : perfil.baldeiaFora);
        j.selos = []; j.proximas = [];
      }
      lista.sort((a, b) => a.custo - b.custo);
      resultado.opcoes = this._selos(lista, opts.max || 6, true);
      return resultado;
    }

    // Marca as opções que se destacam e garante que elas entrem na lista final.
    // Em "chegar até", a mais rápida é a que deixa sair MAIS TARDE.
    _selos(lista, max, chegada = false) {
      if (!lista.length) return lista;
      const am = j => Math.round(j.andar);
      const melhor = cmp => lista.reduce((a, b) => (cmp(b, a) < 0 ? b : a));
      const rapida = chegada
        ? melhor((a, b) => Math.round(b.saiDeCasa) - Math.round(a.saiDeCasa) || am(a) - am(b) || a.dur - b.dur)
        : melhor((a, b) => a.chega - b.chega || a.dur - b.dur || am(a) - am(b) || a.nOnibus - b.nOnibus);
      const anda = melhor((a, b) => am(a) - am(b) || (chegada ? b.saiDeCasa - a.saiDeCasa : a.chega - b.chega));
      const bald = melhor((a, b) => a.nOnibus - b.nOnibus || (chegada ? b.saiDeCasa - a.saiDeCasa : a.chega - b.chega));
      rapida.selos.push("rapida");
      // só vale o selo se andar de fato menos (2+ min) que a mais rápida
      if (anda === rapida || am(anda) <= am(rapida) - 2) anda.selos.push("andar");
      if (bald !== rapida && bald.nOnibus < rapida.nOnibus) bald.selos.push("baldeacao");
      const destaque = lista.filter(j => j.selos.length);
      const resto = lista.filter(j => !j.selos.length).slice(0, Math.max(0, max - destaque.length));
      const fica = new Set([...destaque, ...resto]);
      return lista.filter(j => fica.has(j));
    }

    // ---------------------------------------------------------- perto de mim / quadro de partidas
    // Paradas perto, juntando as de uma mesma estação (terminal/tubo).
    pontosPerto(la, lo, raio = 600, max = 6) {
      const vistos = new Set(), out = [];
      for (const [s, m] of this.perto(la, lo, raio).sort((a, b) => a[1] - b[1])) {
        const e = this.est[s], k = e >= 0 ? "e" + e : "p" + s;
        if (vistos.has(k)) continue;
        const paradas = e >= 0 ? this._paradasDaEst(e) : [s];
        if (!paradas.some(x => this.passa[x].length)) continue;
        vistos.add(k);
        out.push({ chave: k, paradas, m, nome: e >= 0 ? this.estacoes[e].nome : this.pnome[s],
          tipo: e >= 0 ? this.estacoes[e].tipo : "ponto", lat: e >= 0 ? this.estacoes[e].lat : this.lat[s], lon: e >= 0 ? this.estacoes[e].lon : this.lon[s] });
        if (out.length >= max) break;
      }
      return out;
    }

    // Próximos ônibus numa (ou várias) parada(s): por linha + sentido, até `max` horários em `janela` min.
    partidasNaParada(paradas, t, janela = 60, max = 3) {
      const grupos = new Map();
      for (const s of paradas) for (const [pi, i] of this.passa[s]) {
        const p = this.padroes[pi];
        if (i >= p.s.length - 1 || !this.partidas || !this.partidas[pi]) continue;  // só desembarque
        const k = p.l + ">" + p.s[p.s.length - 1];
        if (!grupos.has(k)) grupos.set(k, { linha: p.l, p: pi, idx: i, para: p.s[p.s.length - 1], horas: [], reg: p.reg && p.reg.has(i) });
        const g = grupos.get(k);
        let tt = t;
        for (let n = 0; n < max + 1; n++) {
          const dep = this.proxViagem(pi, i, tt);
          if (dep === null) break;
          const h = this.horaNa(pi, i, dep);
          if (h > t + janela) break;
          g.horas.push(h); tt = h + 0.5;
        }
      }
      const out = [];
      for (const g of grupos.values()) {
        g.horas.sort((a, b) => a - b);
        g.horas = g.horas.filter((h, n) => n === 0 || h - g.horas[n - 1] >= 0.5).slice(0, max);
        if (g.horas.length) out.push(g);
      }
      return out.sort((a, b) => a.horas[0] - b.horas[0]);
    }

    // ---------------------------------------------------------- ponto de encontro
    // A partir de uma pessoa, a que horas ela chega (de ônibus/a pé) em cada parada.
    alcance(o, t0, raio = 900) {
      const ac = this.perto(o.lat, o.lon, raio).map(([s, m]) => [s, m * SINUOSO / ANDAR]);
      if (!ac.length) return null;
      this.raptor(ac, [], t0, 3);
      return this._star;
    }

    // Lugar justo pra todo mundo: minimiza a viagem MAIS LONGA do grupo (ninguém
    // atravessa a cidade sozinho); empate -> menor soma. Devolve pontos variados
    // (afastados entre si), preferindo terminal/tubo quando empata.
    encontro(pessoas, t0, opts = {}) {
      const max = opts.max || 4, afast = opts.afastamento || 900;
      const stars = pessoas.map(p => this.alcance(p, t0));
      const semAcesso = stars.map((s, i) => s ? -1 : i).filter(i => i >= 0);
      if (semAcesso.length) return { pontos: [], semAcesso };
      const cand = [];
      for (let s = 0; s < this.n; s++) {
        let pior = 0, soma = 0, ok = true;
        for (const st of stars) {
          const t = st[s];
          if (t >= INF) { ok = false; break; }
          const m = t - t0; soma += m; if (m > pior) pior = m;
        }
        if (ok) cand.push({ s, pior, soma, est: this.est[s] });
      }
      // arredonda em blocos de 2 min pra estação ganhar de ponto de rua quando empata
      cand.sort((a, b) => Math.round(a.pior / 2) - Math.round(b.pior / 2) || (b.est >= 0) - (a.est >= 0) || a.soma - b.soma);
      const pontos = [];
      for (const c of cand) {
        const la = c.est >= 0 ? this.estacoes[c.est].lat : this.lat[c.s];
        const lo = c.est >= 0 ? this.estacoes[c.est].lon : this.lon[c.s];
        if (pontos.some(p => hav(p.lat, p.lon, la, lo) < afast)) continue;
        pontos.push({
          s: c.s, lat: la, lon: lo,
          nome: c.est >= 0 ? this.estacoes[c.est].nome : this.pnome[c.s],
          tipo: c.est >= 0 ? this.estacoes[c.est].tipo : "parada",
          pior: c.pior, soma: c.soma,
        });
        if (pontos.length >= max) break;
      }
      return { pontos, semAcesso: [] };
    }

    // estações (ou a própria parada) de embarque/desembarque -> outras linhas que fazem o mesmo trecho
    // outras linhas que fazem o mesmo trecho (mesma estação/ponto de embarque e
    // desembarque) num tempo parecido — o "pega a que vier"
    alternativas(perna) {
      const grupo = s => this.est[s] >= 0 ? "e" + this.est[s] : "p" + s;
      const g2 = grupo(perna.ate);
      const durBase = perna.chega - perna.sai, hora = Math.floor(perna.sai / 60);
      const out = new Map([[perna.linha, durBase]]);
      if (!this.partidas) return [perna.linha];   // horários do dia ainda carregando
      const de = this.est[perna.de] >= 0 ? this._paradasDaEst(this.est[perna.de]) : [perna.de];
      for (const s of de) for (const [pi, i] of this.passa[s]) {
        const p = this.padroes[pi];
        if (out.has(p.l) || !(this.partidas[pi] || []).length) continue;
        for (let j = i + 1; j < p.s.length; j++) if (grupo(p.s[j]) === g2) {
          const dur = this.rel(pi, j, hora) - this.rel(pi, i, hora);
          if (dur <= durBase * 1.3 + 4) out.set(p.l, dur);
          break;
        }
      }
      return [...out.entries()].sort((a, b) => a[1] - b[1]).map(e => e[0]);
    }
    _paradasDaEst(e) {
      if (!this._estP) { this._estP = new Map(); for (let s = 0; s < this.n; s++) if (this.est[s] >= 0) { if (!this._estP.has(this.est[s])) this._estP.set(this.est[s], []); this._estP.get(this.est[s]).push(s); } }
      return this._estP.get(e) || [];
    }

    _resumo(pernas, t0, perfil) {
      const onibus = pernas.filter(x => x.tipo === "onibus");
      if (!onibus.length) return null;
      const andarMin = pernas.filter(x => x.tipo === "andar").reduce((a, x) => a + x.min, 0)
        + pernas.filter(x => x.tipo === "baldeacao" && !x.integrada).reduce((a, x) => a + x.min, 0);
      const ultimo = pernas[pernas.length - 1];
      const chega = ultimo.chega;
      const primeiro = onibus[0];
      const andar0 = pernas[0].tipo === "andar" ? pernas[0].min : 0;
      const saiDeCasa = primeiro.sai - andar0;  // sair de casa no limite
      // 1 passagem só se toda troca acontece dentro de terminal/estação-tubo
      const integradas = onibus.every((b, i) => {
        if (i === 0) return true;
        const ant = onibus[i - 1];
        if (ant.ate === b.de) return this.est[b.de] >= 0;
        const ib = pernas.indexOf(b), ia = pernas.indexOf(ant);
        const meio = pernas.slice(ia + 1, ib);
        return meio.length > 0 && meio.every(x => x.tipo === "baldeacao" && x.integrada);
      });
      const esperas = [];
      onibus.forEach((b, i) => {
        // espera = embarque - chegada no ponto (na 1ª perna, conta a partir de sair de casa no limite)
        if (i > 0) esperas.push(Math.max(0, Math.round(b.sai - this._chegadaNoPonto(pernas, b))));
      });
      const espera = esperas.reduce((a, x) => a + x, 0);
      const dur = chega - saiDeCasa;
      const baldeacoes = onibus.length - 1;
      const custo = dur + (perfil.andar - 1) * andarMin + baldeacoes * (integradas ? perfil.baldeia : perfil.baldeiaFora)
        + Math.max(0, saiDeCasa - t0) * 0.15;
      return {
        pernas, chega, saiDeCasa, dur, andar: andarMin, espera, esperas, custo,
        nOnibus: onibus.length, integrada: integradas,
        passagens: integradas ? 1 : onibus.length,
        linhasChave: onibus.map(b => this.linhas[b.linha].id).join(">"),
        chave: onibus.map(b => b.p + ":" + b.de + ":" + b.ate + ":" + b.dep).join("|"),
      };
    }
    _chegadaNoPonto(pernas, b) {
      const i = pernas.indexOf(b);
      for (let k = i - 1; k >= 0; k--) {
        const x = pernas[k];
        if (x.tipo === "onibus") { let t = x.chega; for (let m = k + 1; m < i; m++) if (pernas[m].tipo === "baldeacao") t += pernas[m].min; return t; }
      }
      return b.sai;
    }
  }

  const API = { Rede, servicoDoDia, hav, ANDAR, PEDAL, SINUOSO, PERFIS };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  else raiz.Roteador = API;
})(typeof window !== "undefined" ? window : globalThis);
