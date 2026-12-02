// Teste rápido do roteador sem navegador: node testes/roteador.js
// Imprime as opções de alguns trajetos conhecidos (dia útil).
const path = require("path"), fs = require("fs");
const R = require("../js/roteador.js");
const D = path.join(__dirname, "..", "dados");
const rede = new R.Rede(JSON.parse(fs.readFileSync(path.join(D, "rede.json"))));
rede.usaHorarios(JSON.parse(fs.readFileSync(path.join(D, "horarios_dias_uteis.json"))));
const hm = x => { x = Math.round(x); return String(Math.floor(x / 60) % 24).padStart(2, "0") + ":" + String(x % 60).padStart(2, "0"); };

function mostra(nome, o, d, t0, perfil) {
  const t = Date.now(), r = rede.planejar(o, d, t0, { perfil });
  console.log(`\n== ${nome} · ${perfil || "menos_caminhada"} · saindo ${hm(t0)} (${Date.now() - t} ms)`);
  for (const j of r.opcoes) {
    const txt = j.pernas.map(p => p.tipo === "andar" ? `a pé ${Math.round(p.min)}` : p.tipo === "baldeacao" ? (p.integrada ? "⇄" : `a pé ${p.min}`) :
      `[${rede.linhas[p.linha].id} ${rede.pnome[p.de]} ${hm(p.sai)} → ${rede.pnome[p.ate]} ${hm(p.chega)}]`).join(" › ");
    console.log(`${Math.round(j.dur)} min, chega ${hm(j.chega)}, andando ${Math.round(j.andar)} min, ${j.passagens} passagem(ns)\n   ${txt}`);
  }
}

const bacacheri = { lat: -25.39542, lon: -49.23309 }, portao = { lat: -25.4745, lon: -49.2905 };
mostra("Bacacheri → Portão", bacacheri, portao, 7 * 60 + 14);
mostra("Bacacheri → Portão", bacacheri, portao, 7 * 60 + 14, "mais_rapido");
mostra("Portão → Bacacheri", portao, bacacheri, 18 * 60);
mostra("Centro → Pinheirinho", { lat: -25.4284, lon: -49.2733 }, { lat: -25.5122, lon: -49.2955 }, 12 * 60);
