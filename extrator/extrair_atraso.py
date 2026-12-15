#!/usr/bin/env python3
"""Atraso típico de cada linha por hora do dia (dados abertos da URBS, sem chave).

Uso:
    python extrator/extrair_atraso.py dados  pasta_com_os_arquivos

Na pasta: AAAA_MM_DD_tabelaVeiculo.json.xz (programação do dia: qual ônibus passa em qual
ponto de regulação e a que horas) e AAAA_MM_DD_veiculos.json.xz (GPS; o arquivo do dia X
traz o dia X-1). Para cada horário programado, acha quando AQUELE ônibus saiu do ponto
(última posição a até RAIO m, perto do horário) e mede a diferença.

Saída: dados/atrasos.json
  {"meta": {...}, "l": {"213": {"m": [mediana por hora, min], "t": [p80 por hora],
                                "c": [p10 por hora], "n": amostras}}}
  m = atraso típico (mediana); t = 3 em cada 4 vezes passa até aqui; c = 15% das vezes passa antes disso.
Só dias úteis.
"""
import json
import lzma
import math
import sys
from collections import defaultdict
from datetime import datetime, timedelta
from pathlib import Path

RAIO = 60          # m
JANELA = (-12, 30)  # min em volta do horário programado (mais largo pega a volta anterior/seguinte)
MIN_AMOSTRAS = 10


def hav(la1, lo1, la2, lo2):
    r = math.pi / 180
    dla, dlo = (la2 - la1) * r, (lo2 - lo1) * r
    h = math.sin(dla / 2) ** 2 + math.cos(la1 * r) * math.cos(la2 * r) * math.sin(dlo / 2) ** 2
    return 12742000 * math.asin(math.sqrt(h))


def quantil(xs, q):
    xs = sorted(xs)
    k = (len(xs) - 1) * q
    a, b = int(math.floor(k)), int(math.ceil(k))
    return xs[a] + (xs[b] - xs[a]) * (k - a)


def le_gps(arq, dia):
    """{veiculo: [(t_min, lat, lon)]} só das posições do dia `dia` (AAAAMMDD)."""
    pos = defaultdict(list)
    with lzma.open(arq, "rt", encoding="utf-8") as f:
        for linha in f:
            try:
                d = json.loads(linha)
                dt = datetime.strptime(d["DTHR"], "%d/%m/%Y %H:%M:%S")
            except (ValueError, KeyError):
                continue
            if dt.strftime("%Y%m%d") != dia:
                continue
            pos[d["VEIC"]].append((dt.hour * 60 + dt.minute + dt.second / 60,
                                   float(d["LAT"].replace(",", ".")), float(d["LON"].replace(",", "."))))
    for v in pos.values():
        v.sort()
    return pos


def main():
    pasta_dados, pasta = Path(sys.argv[1]), Path(sys.argv[2])
    rede = json.loads((pasta_dados / "rede.json").read_text(encoding="utf-8"))
    P = rede["paradas"]
    coord = {pid: (P["lat"][i], P["lon"][i]) for i, pid in enumerate(P["id"])}

    amostras = defaultdict(lambda: defaultdict(list))   # linha -> hora -> [atraso]
    dias = []
    for tab in sorted(pasta.glob("*_tabelaVeiculo.json.xz")):
        d = datetime.strptime(tab.name[:10], "%Y_%m_%d")
        if d.weekday() >= 5:
            continue
        gps = pasta / f"{(d + timedelta(days=1)).strftime('%Y_%m_%d')}_veiculos.json.xz"
        if not gps.exists():
            continue
        dia = d.strftime("%Y%m%d")
        pos = le_gps(gps, dia)
        if not pos:
            continue
        prog = json.load(lzma.open(tab, "rt", encoding="utf-8"))
        achou = total = 0
        for e in prog:
            c = coord.get(e.get("COD_PONTO"))
            pts = pos.get(e.get("VEICULO"))
            if not c or not pts:
                continue
            try:
                hh, mm = map(int, e["HORARIO"].split(":"))
            except (ValueError, KeyError):
                continue
            prog_min = hh * 60 + mm
            total += 1
            # passagens perto do ponto dentro da janela: grupos de posições seguidas
            ini, fim = prog_min + JANELA[0], prog_min + JANELA[1]
            grupos, ult = [], None
            for t, la, lo in pts:
                if t < ini - 30:
                    continue
                if t > fim + 30:
                    break
                if hav(la, lo, c[0], c[1]) <= RAIO:
                    if ult is not None and t - ult < 4 and grupos:
                        grupos[-1][1] = t
                    else:
                        grupos.append([t, t])
                    ult = t
            # saída do ponto = última posição do grupo
            cand = [g[1] for g in grupos if ini <= g[1] <= fim]
            if not cand:
                continue
            saida = min(cand, key=lambda x: abs(x - prog_min))
            amostras[e["COD_LINHA"]][hh % 24].append(saida - prog_min)
            achou += 1
        dias.append(dia)
        print(f"{tab.name}: {achou}/{total} horários conferidos no GPS", file=sys.stderr)

    saida = {}
    for lin, porhora in amostras.items():
        todos = [x for v in porhora.values() for x in v]
        if len(todos) < MIN_AMOSTRAS * 2:
            continue
        m, t, c = [None] * 24, [None] * 24, [None] * 24
        for h in range(24):
            xs = porhora.get(h, [])
            if len(xs) >= MIN_AMOSTRAS:
                m[h], t[h], c[h] = (round(quantil(xs, q), 1) for q in (0.5, 0.75, 0.15))
        if not any(x is not None for x in m):
            continue
        saida[lin] = {"m": m, "t": t, "c": c, "n": len(todos)}
    meta = {"dias": dias, "linhas": len(saida), "fonte": "URBS: tabelaVeiculo + GPS (dadosabertos.c3sl.ufpr.br/curitibaurbs)"}
    (pasta_dados / "atrasos.json").write_text(json.dumps({"meta": meta, "l": saida}, ensure_ascii=False, separators=(",", ":")),
                                              encoding="utf-8")
    print(f"{len(saida)} linhas com atraso típico, {len(dias)} dias", file=sys.stderr)


if __name__ == "__main__":
    main()
