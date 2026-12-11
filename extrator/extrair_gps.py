#!/usr/bin/env python3
"""Tempos REAIS de viagem a partir do GPS dos ônibus (dados abertos da URBS).

Uso:
    python extrator/extrair_gps.py dados  AAAA_MM_DD_veiculos.json.xz [...]

Os arquivos diários vêm de https://dadosabertos.c3sl.ufpr.br/curitibaurbs/
(`AAAA_MM_DD_veiculos.json.xz`: uma linha JSON por posição, a cada ~10 s, com
VEIC, LAT, LON, DTHR e COD_LINHA; o arquivo do dia X traz o dia X-1).

Para cada padrão de percurso de `dados/rede.json`:
  1. acha os momentos em que cada ônibus da linha passa perto (≤ RAIO m) de cada
     parada do padrão;
  2. junta passagens em ordem crescente de parada (= o ônibus andando NAQUELE sentido);
  3. mede o tempo real entre paradas (distribuindo pela distância quando o GPS pula
     uma parada);
  4. resume em: perfil-base (minutos acumulados desde a 1ª parada, mediana) +
     fator por hora do dia (pico x fora do pico).

Saída: `dados/tempos_gps.json` — o roteador usa esse perfil no lugar da estimativa
por distância (mantendo os horários oficiais dos pontos de regulação).
Só usa dias úteis (seg–sex): é o que a maioria das viagens usa.
"""
import json
import lzma
import math
import sys
from collections import defaultdict
from datetime import datetime
from pathlib import Path
from statistics import median
import os

RAIO = 45            # m: "passou na parada"
PULO_MAX = 8         # paradas que o GPS pode pular entre duas passagens
GAP_MAX = 20 * 60    # s: mais que isso entre passagens = outra viagem
MIN_EVENTOS = 4      # passagens mínimas pra aceitar uma viagem
MIN_AMOSTRAS = 3     # amostras mínimas por trecho
CEL = 0.001          # grau (~100 m) — grade de busca


def chave_padrao(rede, p):
    pid = rede["paradas"]["id"]
    return f'{rede["linhas"][p["l"]]["id"]}|{pid[p["s"][0]]}|{pid[p["s"][-1]]}|{len(p["s"])}'


def hav(la1, lo1, la2, lo2):
    r = math.pi / 180
    dla, dlo = (la2 - la1) * r, (lo2 - lo1) * r
    h = math.sin(dla / 2) ** 2 + math.cos(la1 * r) * math.cos(la2 * r) * math.sin(dlo / 2) ** 2
    return 12742000 * math.asin(math.sqrt(h))


def le_dia(arq):
    """{(linha, veiculo): [(t, lat, lon), ...]} de um arquivo diário (só dias úteis)."""
    trajs = defaultdict(list)
    contagem = defaultdict(int)   # dia de verdade dos dados (o arquivo do dia X traz X-1)
    with lzma.open(arq, "rt", encoding="utf-8") as f:
        for linha in f:
            linha = linha.strip()
            if not linha:
                continue
            try:
                d = json.loads(linha)
                dt = datetime.strptime(d["DTHR"], "%d/%m/%Y %H:%M:%S")
            except (ValueError, KeyError):
                continue
            if dt.weekday() >= 5:
                continue
            t = dt.hour * 3600 + dt.minute * 60 + dt.second
            contagem[dt.strftime("%Y%m%d")] += 1
            trajs[(d["COD_LINHA"], d["VEIC"])].append(
                (t, float(d["LAT"].replace(",", ".")), float(d["LON"].replace(",", "."))))
    if trajs:
        trajs["_dia"] = max(contagem, key=contagem.get)
    return trajs


def main():
    pasta = Path(sys.argv[1])
    arquivos = sys.argv[2:]
    rede = json.loads((pasta / "rede.json").read_text(encoding="utf-8"))
    lat, lon = rede["paradas"]["lat"], rede["paradas"]["lon"]
    padroes = rede["padroes"]

    # padrões por código de linha + grade das paradas de cada padrão
    por_linha = defaultdict(list)
    grades = []
    for pi, p in enumerate(padroes):
        por_linha[rede["linhas"][p["l"]]["id"]].append(pi)
        g = defaultdict(list)
        for i, s in enumerate(p["s"]):
            g[(int(lat[s] / CEL), int(lon[s] / CEL))].append((i, lat[s], lon[s]))
        grades.append(g)

    hops = [defaultdict(list) for _ in padroes]    # pi -> {hop i: [min por hop]}
    corridas = [[] for _ in padroes]               # pi -> [(hora, i0, i1, minutos)]
    despejo = [] if os.environ.get("OC_TRAJETOS") else None  # validação: trajetos observados
    dias = []

    for arq in arquivos:
        trajs = le_dia(arq)
        if not trajs:
            continue
        dias.append(trajs.pop("_dia"))
        for (cod, _veic), pts in trajs.items():
            pads = por_linha.get(cod)
            if not pads:
                continue
            pts.sort()
            for pi in pads:
                g, d = grades[pi], padroes[pi]["d"]
                # passagens: (idx, t_chegada, t_saida)
                ev = []
                for t, la, lo in pts:
                    ci, cj = int(la / CEL), int(lo / CEL)
                    best, bi = RAIO, -1
                    for di in (-1, 0, 1):
                        for dj in (-1, 0, 1):
                            for i, sla, slo in g.get((ci + di, cj + dj), ()):
                                m = hav(la, lo, sla, slo)
                                if m < best:
                                    best, bi = m, i
                    if bi < 0:
                        continue
                    if ev and ev[-1][0] == bi and t - ev[-1][2] < 600:
                        ev[-1][2] = t
                    else:
                        ev.append([bi, t, t])
                # viagens = sequências crescentes de paradas
                run = []

                def fecha(run):
                    if len(run) < MIN_EVENTOS:
                        return
                    # tempo no 1º evento = SAÍDA (tira a espera no terminal); nos outros = CHEGADA
                    tempos = [run[0][2]] + [e[1] for e in run[1:]]
                    for (ia, _, _), (ib, _, _), ta, tb in zip(run, run[1:], tempos, tempos[1:]):
                        dt = (tb - ta) / 60
                        dd = d[ib] - d[ia]
                        if dt <= 0 or dd <= 0:
                            return
                        vel = dd / dt  # m/min
                        if vel < 40 or vel > 1500:   # parado demais / salto de GPS
                            return
                        for h in range(ia, ib):
                            hops[pi][h].append(dt * (d[h + 1] - d[h]) / dd)
                    corridas[pi].append((tempos[0] // 3600 % 24, run[0][0], run[-1][0], (tempos[-1] - tempos[0]) / 60))
                    if despejo is not None:
                        despejo.append([chave_padrao(rede, padroes[pi]), [[e[0] for e in run], tempos]])

                for e in ev:
                    if run:
                        ia, _, sa = run[-1]
                        if not (e[0] > ia and e[0] - ia <= PULO_MAX and 0 < e[1] - sa < GAP_MAX):
                            fecha(run)
                            run = []
                    run.append(e)
                fecha(run)
        print(f"{arq}: {len(trajs)} trajetos", file=sys.stderr)

    saida = {}
    for pi, p in enumerate(padroes):
        n = len(p["s"])
        base = [None] * (n - 1)
        for h in range(n - 1):
            amos = hops[pi].get(h, [])
            if len(amos) >= MIN_AMOSTRAS:
                base[h] = median(amos)
        conhecidos = [h for h in range(n - 1) if base[h] is not None]
        if n < 2 or len(conhecidos) < 0.6 * (n - 1) or len(corridas[pi]) < 5:
            continue
        d = p["d"]
        vel = sum(d[h + 1] - d[h] for h in conhecidos) / max(0.1, sum(base[h] for h in conhecidos))
        for h in range(n - 1):
            if base[h] is None:
                base[h] = (d[h + 1] - d[h]) / vel
        acum = [0.0]
        for x in base:
            acum.append(acum[-1] + x)
        # fator por hora: tempo real da viagem / tempo do perfil-base
        porhora = defaultdict(list)
        for hora, i0, i1, mins in corridas[pi]:
            b = acum[i1] - acum[i0]
            if b > 0.5:
                porhora[hora].append(mins / b)
        fator = [None] * 24
        for h in range(24):
            if len(porhora[h]) >= 3:
                fator[h] = max(0.6, min(1.8, median(porhora[h])))
        if not any(f is not None for f in fator):
            continue
        for h in range(24):  # horas sem dado: pega a hora conhecida mais próxima
            if fator[h] is None:
                viz = min((abs(h - k), k) for k in range(24) if fator[k] is not None)[1]
                fator[h] = fator[viz]
        saida[chave_padrao(rede, p)] = {
            "b": [round(x, 1) for x in acum],
            "m": [round(x, 2) for x in fator],
            "n": len(corridas[pi]),
        }

    meta = {"dias": dias, "padroes": len(saida), "total_padroes": len(padroes),
            "fonte": "GPS URBS (dadosabertos.c3sl.ufpr.br/curitibaurbs)"}
    (pasta / "tempos_gps.json").write_text(
        json.dumps({"meta": meta, "p": saida}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{len(saida)}/{len(padroes)} padrões com tempo real, {len(dias)} dias", file=sys.stderr)
    if despejo is not None:
        Path(os.environ["OC_TRAJETOS"]).write_text(json.dumps(despejo, separators=(",", ":")))


if __name__ == "__main__":
    main()
