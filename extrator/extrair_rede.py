"""
Gera a REDE inteira de Curitiba para o roteador A→B do app (modo "Somente Papel").

Saídas (em dados/):
  rede.json              paradas, estações (terminais/tubos), linhas, padrões de
                         percurso e o modelo de tempo de cada padrão
  horarios_<servico>.json horários de partida de cada padrão (dias_uteis, sabado, domingo)
  tracados/<linha>.json  desenho (shape) de cada padrão da linha, carregado sob demanda

Como o dado da URBS funciona (o "papel")
----------------------------------------
O GTFS não traz o horário de cada parada. Ele traz, para cada linha e sentido, os
horários em alguns PONTOS DE REGULAÇÃO (terminais e algumas estações) — a mesma
informação da tabela impressa "saída do terminal X". No feed, cada ponto de
regulação vira uma "viagem" própria (o ponto está no trip_id).

Daí:
  * a linha com 2+ pontos de regulação no mesmo sentido (ex.: 203: Capão Raso,
    Bento Viana, Estação Central, Cabral) nos dá o TEMPO REAL DE TABELA entre
    esses pontos, por faixa de horário (pico x fora do pico);
  * entre os pontos, e nas linhas com um ponto só, o tempo é interpolado pela
    distância percorrida no traçado, usando a velocidade média medida da própria
    tabela da URBS para aquela categoria e hora do dia.

Rodar:
  python extrator/extrair_rede.py feed
  (feed = pasta com o GTFS descompactado, ver README)
"""

import csv
import json
import math
import re
import sys
from collections import defaultdict
from pathlib import Path
from statistics import median

FEED = Path(sys.argv[1] if len(sys.argv) > 1 else "feed")
SAIDA = Path(sys.argv[2] if len(sys.argv) > 2 else "dados")
SERVICOS = ["dias_uteis", "sabado", "domingo"]

# ---------------------------------------------------------------- categorias
# O GTFS não diz a categoria. Expresso (vermelhão) é mantido à mão; o resto é
# deduzido do nome/percurso. Ajuste aqui se alguma linha cair na categoria errada.
EXPRESSO = {"203", "303", "503", "603", "502", "602", "302"}
CATEGORIA_MANUAL = {}  # ex.: {"505": "ligeirinho"} — corrige a dedução automática
INTERBAIRROS = {"010", "011", "020", "021", "022", "023", "030", "040", "050", "060"}
CATEGORIAS = {
    "expresso":     {"nome": "Expresso",      "cor": "#e03131", "txt": "#fff"},
    "ligeirao":     {"nome": "Ligeirão",      "cor": "#1c64f2", "txt": "#fff"},
    "ligeirinho":   {"nome": "Ligeirinho",    "cor": "#868e96", "txt": "#fff"},
    "interbairros": {"nome": "Interbairros",  "cor": "#2f9e44", "txt": "#fff"},
    "troncal":      {"nome": "Troncal",       "cor": "#f2b705", "txt": "#1f1f1f"},
    "alimentador":  {"nome": "Alimentador",   "cor": "#f76707", "txt": "#fff"},
    "convencional": {"nome": "Convencional",  "cor": "#f2b705", "txt": "#1f1f1f"},
    "madrugueiro":  {"nome": "Madrugueiro",   "cor": "#343a40", "txt": "#fff"},
    "especial":     {"nome": "Especial",      "cor": "#7048e8", "txt": "#fff"},
    "turismo":      {"nome": "Turismo",       "cor": "#0ca678", "txt": "#fff"},
}
# velocidade padrão (km/h) quando a tabela não permite medir
VEL_PADRAO = {"expresso": 20, "ligeirao": 24, "ligeirinho": 22, "interbairros": 18,
              "troncal": 18, "alimentador": 17, "convencional": 16, "madrugueiro": 24,
              "especial": 18, "turismo": 15}


def hav(a, b):
    R = 6371000.0
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * R * math.asin(math.sqrt(h))


def hm(s):
    h, m, *_ = s.split(":")
    return int(h) * 60 + int(m)


def ler(nome):
    with open(FEED / nome, encoding="utf-8", newline="") as f:
        yield from csv.DictReader(f)


# ---------------------------------------------------------------- leitura
print("lendo paradas/linhas/viagens…")
paradas = {}
for r in ler("stops.txt"):
    try:
        paradas[r["stop_id"]] = (float(r["stop_lat"]), float(r["stop_lon"]), r["stop_name"].strip())
    except ValueError:
        pass
def nome_linha(n):
    """Arruma o nome que vem do GTFS: "Interbairros Ii" -> "Interbairros II", "Cic/Cabral" -> "CIC / Cabral"."""
    n = re.sub(r"\(\s+", "(", n.strip())
    n = re.sub(r"\s*/\s*", " / ", n)
    n = re.sub(r"\b(Ii|Iii|Iv|Vi|Vii|Viii)\b", lambda m: m.group(1).upper(), n)
    n = re.sub(r"\b(Cic|Puc|Ufpr|Utfpr|Pucpr)\b", lambda m: m.group(1).upper(), n)
    n = re.sub(r" (Do|Da|De|Dos|Das) ", lambda m: " " + m.group(1).lower() + " ", n)
    n = re.sub(r"\s+", " ", n)
    return por_extenso(n)


# Abreviações do GTFS da URBS escritas por extenso, como no letreiro/placa ("V. Esperança" ->
# "Vila Esperança", "Sta. Cândida / C. Raso" -> "Santa Cândida / Capão Raso"). Só o que é certo:
# o que for ambíguo ("C. Música", "R. Prado") fica como veio.
EXTENSO_FRASES = [
    (r"\bC\.\s*Raso\b", "Capão Raso"), (r"\bC\.\s*Comprido\b", "Campo Comprido"),
    (r"\bC\.\s*do Siqueira\b", "Campo do Siqueira"), (r"\bCamp\.\s*Siqueira\b", "Campo do Siqueira"),
    (r"\bC\.\s*Cívico\b", "Centro Cívico"), (r"\bC\.\s*Gomes\b", "Carlos Gomes"),
    (r"\bS\.\s*Cercado\b", "Sítio Cercado"), (r"\bB\.\s*Alto\b", "Bairro Alto"),
    (r"\bF\.\s*Noronha\b", "Fernando de Noronha"), (r"\bE\.\s*Veríssimo\b", "Erico Veríssimo"),
    (r"\bVic\.\s*Machado\b", "Vicente Machado"), (r"\bNsa\.\s*Sra\.?\s*", "Nossa Senhora "),
    (r"\bC\.\s*Imbuia\b", "Capão da Imbuia"), (r"\bB\.\s*Vista\b", "Boa Vista"), (r"\bS\.\s*Cândida\b", "Santa Cândida"),
    (r"\bS\.\s*(?=(Pedro|Francisco|Paulo|José|Braz|Bráz)\b)", "São "), (r"\bPinh\.", "Pinheirinho"),
]
EXTENSO_PALAVRAS = [
    (r"\bSta\.\s*", "Santa "), (r"\bSto\.\s*", "Santo "), (r"\bJd\.\s*", "Jardim "), (r"\bPq\.\s*", "Parque "),
    (r"\bV\.\s*(?=[A-ZÁÉÍÓÚÂÊÔÃÕ])", "Vila "), (r"\bMad\.\s*", "Madrugueiro "), (r"\bHosp\.\s*", "Hospital "),
    (r"\bMal\.\s*", "Marechal "), (r"\bTerm\.\s*", "Terminal "), (r"\bPca\.\s*", "Praça "), (r"\bVl\.\s*", "Vila "),
    (r"\bUniv\.\s*", "Universidade "), (r"\bEsp\.\s*", "Especial "), (r"\bRef\.\s*", "Reforço "),
    (r"\bNossa Senhora De\b", "Nossa Senhora de"),
]
ACENTOS = {"Portao": "Portão", "Boqueirao": "Boqueirão", "Sitio": "Sítio", "Candida": "Cândida", "Amelia": "Amélia", "Barbara": "Bárbara", "Suiça": "Suíça", "Belem": "Belém"}


def por_extenso(n):
    for a, b in EXTENSO_FRASES + EXTENSO_PALAVRAS:
        n = re.sub(a, b, n)
    n = re.sub(r"\b(" + "|".join(ACENTOS) + r")\b", lambda m: ACENTOS[m.group(1)], n)
    return re.sub(r"\s+", " ", n).strip()


rotas = {r["route_id"]: nome_linha(r["route_long_name"]) for r in ler("routes.txt")}
# nome curto como vem da URBS ("Sta. Cândida / C. Raso"): o app também acha a linha por ele
rotas_curto = {r["route_id"]: re.sub(r"\s*/\s*", " / ", re.sub(r"\s+", " ", r["route_long_name"].strip())) for r in ler("routes.txt")}
viagens = {r["trip_id"]: (r["route_id"], r["service_id"]) for r in ler("trips.txt")}

print("lendo stop_times (demora um pouco)…")
seqs = defaultdict(list)
hora_ref = {}
for r in ler("stop_times.txt"):
    t = r["trip_id"]
    seqs[t].append((int(r["stop_sequence"]), r["stop_id"]))
    if r["departure_time"] and t not in hora_ref:
        ref = t.split("_")[2] if t.count("_") >= 3 else None
        if ref is None or r["stop_id"] == ref:
            hora_ref[t] = (r["stop_id"], hm(r["departure_time"]))

feed_info = next(ler("feed_info.txt"), {})
# feriados: datas em que roda a tabela de domingo fora do domingo
feriados = sorted(r["date"] for r in ler("calendar_dates.txt")
                  if r["service_id"] == "domingo" and r["exception_type"] == "1")

# ---------------------------------------------------------------- padrões
# padrão = (linha, sequência de paradas). Âncoras = pontos de regulação com horário.
padroes = {}  # chave -> {"linha","stops","anc": {idx: {svc: [min]}}}
for t, lst in seqs.items():
    if t not in viagens or t not in hora_ref:
        continue
    rota, svc = viagens[t]
    if svc not in SERVICOS:
        continue
    lst.sort()
    stops = tuple(s for _, s in lst if s in paradas)
    if len(stops) < 2:
        continue
    ref, minuto = hora_ref[t]
    if ref not in stops:
        continue
    idx = stops.index(ref)
    p = padroes.setdefault((rota, stops), {"linha": rota, "stops": stops, "anc": defaultdict(lambda: defaultdict(list))})
    p["anc"][idx][svc].append(minuto)
print(f"{len(padroes)} padrões de percurso")

# ---------------------------------------------------------------- shapes
print("casando traçados (shapes) com os padrões…")
shapes = defaultdict(list)
for r in ler("shapes.txt"):
    shapes[r["shape_id"]].append((int(r["shape_pt_sequence"]), float(r["shape_pt_lat"]), float(r["shape_pt_lon"])))
for k in shapes:
    shapes[k] = [(la, lo) for _, la, lo in sorted(shapes[k])]

CEL = 0.002  # ~200 m
grade = defaultdict(set)
for sid, pts in shapes.items():
    for la, lo in pts:
        grade[(int(la / CEL), int(lo / CEL))].add(sid)


def candidatos(stops):
    cont = defaultdict(int)
    for s in stops:
        la, lo, _ = paradas[s]
        ci, cj = int(la / CEL), int(lo / CEL)
        viz = set()
        for di in (-1, 0, 1):
            for dj in (-1, 0, 1):
                viz |= grade.get((ci + di, cj + dj), set())
        for sid in viz:
            cont[sid] += 1
    n = len(stops)
    return [sid for sid, c in cont.items() if c >= 0.85 * n]


def projeta(stops, pts):
    """índice monotônico de cada parada no shape + erro médio (m)."""
    res, err, j0 = [], 0.0, 0
    for s in stops:
        la, lo, _ = paradas[s]
        best, bj = 1e18, j0
        for j in range(j0, len(pts)):
            d = (pts[j][0] - la) ** 2 + ((pts[j][1] - lo) * 0.9) ** 2
            if d < best:
                best, bj = d, j
        res.append(bj)
        err += hav((la, lo), pts[bj])
        j0 = bj
    return res, err / len(stops)


def acumulado(pts):
    acc = [0.0]
    for i in range(1, len(pts)):
        acc.append(acc[-1] + hav(pts[i - 1], pts[i]))
    return acc


def rdp(pts, eps_m, fixos):
    """Douglas-Peucker iterativo; mantém os índices em `fixos`."""
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    for f in fixos:
        keep[f] = True
    pilha = [(0, len(pts) - 1)]
    k = 111320.0
    while pilha:
        a, b = pilha.pop()
        if b <= a + 1:
            continue
        ax, ay = pts[a][1] * k * 0.9, pts[a][0] * k
        bx, by = pts[b][1] * k * 0.9, pts[b][0] * k
        dx, dy = bx - ax, by - ay
        L = math.hypot(dx, dy) or 1e-9
        dmax, imax = -1, -1
        for i in range(a + 1, b):
            px, py = pts[i][1] * k * 0.9, pts[i][0] * k
            d = abs(dy * px - dx * py + bx * ay - by * ax) / L
            if d > dmax:
                dmax, imax = d, i
        if dmax > eps_m:
            keep[imax] = True
            pilha.append((a, imax))
            pilha.append((imax, b))
    return keep


for p in padroes.values():
    stops = p["stops"]
    melhor = None
    for sid in candidatos(stops):
        idxs, err = projeta(stops, shapes[sid])
        # penaliza shape que não cobre o percurso (projeções coladas)
        if len(set(idxs)) < 0.8 * len(idxs):
            err += 500
        if melhor is None or err < melhor[0]:
            melhor = (err, sid, idxs)
    if melhor and melhor[0] < 120:
        _, sid, idxs = melhor
        pts = shapes[sid][idxs[0]: idxs[-1] + 1]
        idxs = [i - idxs[0] for i in idxs]
        acc = acumulado(pts)
        p["dist"] = [round(acc[i]) for i in idxs]
        keep = rdp(pts, 6, idxs)
        novo = {}
        simp = []
        for i, kp in enumerate(keep):
            if kp:
                novo[i] = len(simp)
                simp.append([round(pts[i][0], 5), round(pts[i][1], 5)])
        p["shape"] = simp
        p["shape_idx"] = [novo[i] for i in idxs]
    else:
        # sem shape confiável: liga as paradas (distância x1,25 de sinuosidade)
        acc = [0.0]
        for a, b in zip(stops, stops[1:]):
            acc.append(acc[-1] + hav(paradas[a][:2], paradas[b][:2]) * 1.25)
        p["dist"] = [round(x) for x in acc]
        p["shape"] = [[round(paradas[s][0], 5), round(paradas[s][1], 5)] for s in stops]
        p["shape_idx"] = list(range(len(stops)))

# ---------------------------------------------------------------- estações
def chave_estacao(nome):
    n = nome.strip()
    m = re.match(r"^(Terminal [^-,]+?)\s*(-|,|$)", n)
    if m:
        return m.group(1).strip().title().replace(" Do ", " do ").replace(" Da ", " da ").replace(" De ", " de "), "terminal"
    m = re.match(r"^(Estação Tubo [^-,(]+?)\s*(-|,|\(|$)", n)
    if m:
        return m.group(1).strip(), "tubo"
    m = re.match(r"^(Estação Central)", n)
    if m:
        return "Estação Central", "tubo"
    return None, None


estacoes, est_idx, est_de = [], {}, {}
for sid, (la, lo, nome) in paradas.items():
    k, tipo = chave_estacao(nome)
    if not k:
        continue
    # mesmo nome mas longe (>400 m) = outra estação
    alvo = None
    for cand in est_idx.get(k, []):
        e = estacoes[cand]
        if hav((la, lo), (e["lat"], e["lon"])) < 400:
            alvo = cand
            break
    if alvo is None:
        alvo = len(estacoes)
        estacoes.append({"nome": k, "tipo": tipo, "lat": la, "lon": lo, "n": 0})
        est_idx.setdefault(k, []).append(alvo)
    e = estacoes[alvo]
    e["lat"] = (e["lat"] * e["n"] + la) / (e["n"] + 1)
    e["lon"] = (e["lon"] * e["n"] + lo) / (e["n"] + 1)
    e["n"] += 1
    est_de[sid] = alvo


def nome_limpo(sid):
    """nome curto pro app: 'Terminal Cabral', 'Estação Tubo Solar', 'Rua X, 123'."""
    if sid in est_de:
        return estacoes[est_de[sid]]["nome"]
    n = paradas[sid][2]
    n = re.sub(r",?\s*Curitiba\s*-\s*Pr\.?$", "", n, flags=re.I)
    return re.sub(r"\s+", " ", n).strip()


# ---------------------------------------------------------------- categoria por linha
linhas_pad = defaultdict(list)
for p in padroes.values():
    linhas_pad[p["linha"]].append(p)


def categoria(rid, nome, pads):
    if rid in CATEGORIA_MANUAL:
        return CATEGORIA_MANUAL[rid]
    if rid in EXPRESSO:
        return "expresso"
    if "ligeirão" in nome.lower():
        return "ligeirao"
    if rid in INTERBAIRROS or nome.lower().startswith("inter"):
        return "interbairros"
    if nome.lower().startswith("mad."):
        return "madrugueiro"
    if rid.upper().startswith("X"):
        return "especial"
    if rid == "979" or "turismo" in nome.lower():
        return "turismo"
    tot = sum(len(p["stops"]) for p in pads) or 1
    tubos = sum(1 for p in pads for s in p["stops"] if s in est_de and estacoes[est_de[s]]["tipo"] == "tubo")
    if tubos / tot >= 0.5:
        return "ligeirinho"
    pontas = set()
    for p in pads:
        for s in (p["stops"][0], p["stops"][-1]):
            pontas.add(est_de.get(s) if s in est_de and estacoes[est_de[s]]["tipo"] == "terminal" else None)
    terms = {x for x in pontas if x is not None}
    if len(terms) >= 2 and None not in pontas and "/" in nome:
        return "troncal"
    if terms:
        return "alimentador"
    return "convencional"


cat_linha = {rid: categoria(rid, rotas.get(rid, rid), pads) for rid, pads in linhas_pad.items()}

# ---------------------------------------------------------------- modelo de tempo
# Para cada par de âncoras consecutivas do padrão, mede o tempo de tabela por
# hora do dia. Pareia a i-ésima saída de A com a (i+s)-ésima de B, escolhendo o
# deslocamento s mais coerente.

def pares_tempo(ta, tb, dist):
    ta, tb = sorted(ta), sorted(tb)
    lo = dist / (60000 / 60)          # 60 km/h -> limite inferior (min)
    hi = dist / (6000 / 60) + 15      # 6 km/h + folga -> limite superior
    melhor = None
    for s in range(-4, 5):
        ds = []
        for i, a in enumerate(ta):
            j = i + s
            if 0 <= j < len(tb):
                ds.append((a, tb[j] - a))
        if not ds:
            continue
        ok = [x for x in ds if lo <= x[1] <= hi]
        if len(ok) < 0.7 * len(ds):
            continue
        med = median(d for _, d in ok)
        mad = median(abs(d - med) for _, d in ok)
        score = (len(ok) / len(ds), -mad)
        if melhor is None or score > melhor[0]:
            melhor = (score, ok)
    return melhor[1] if melhor else []


vel_cat_hora = defaultdict(lambda: defaultdict(list))  # cat -> hora -> [m/min]
for p in padroes.values():
    anc = sorted(p["anc"].keys())
    p["seg"] = []  # [(ia, ib, {hora: minutos})]
    for ia, ib in zip(anc, anc[1:]):
        dist = p["dist"][ib] - p["dist"][ia]
        if dist < 300:
            continue
        por_hora = defaultdict(list)
        for svc in SERVICOS:
            for a, d in pares_tempo(p["anc"][ia].get(svc, []), p["anc"][ib].get(svc, []), dist):
                por_hora[(a // 60) % 24].append(d)
        if por_hora:
            hs = {h: median(v) for h, v in por_hora.items()}
            p["seg"].append((ia, ib, hs))
            for h, m in hs.items():
                if m > 0:
                    vel_cat_hora[cat_linha[p["linha"]]][h].append(dist / m)

vel_padrao = {}
for cat, kmh in VEL_PADRAO.items():
    base = kmh * 1000 / 60
    medidas = vel_cat_hora.get(cat, {})
    todas = [v for vs in medidas.values() for v in vs]
    geral = median(todas) if len(todas) >= 5 else base
    vel_padrao[cat] = [round(median(medidas[h]) if len(medidas.get(h, [])) >= 3 else geral, 1) for h in range(24)]


def preenche_horas(hs):
    """completa as 24 horas com a hora medida mais próxima."""
    if not hs:
        return None
    out = []
    for h in range(24):
        if h in hs:
            out.append(hs[h])
        else:
            hh = min(hs, key=lambda x: min(abs(x - h), 24 - abs(x - h)))
            out.append(hs[hh])
    return out


# ---------------------------------------------------------------- montagem
print("montando a saída…")
ids_paradas = sorted({s for p in padroes.values() for s in p["stops"]})
pidx = {s: i for i, s in enumerate(ids_paradas)}
ids_linhas = sorted(linhas_pad, key=lambda r: (r.isdigit() is False, r))
lidx = {r: i for i, r in enumerate(ids_linhas)}

saida_padroes, horarios = [], {svc: [] for svc in SERVICOS}
tracados = defaultdict(list)
for key in sorted(padroes, key=lambda k: (lidx[k[0]], k[1])):
    p = padroes[key]
    anc = sorted(p["anc"].keys())
    base = anc[0]
    # tempo relativo de cada âncora em relação à base, por hora (acumulando segmentos)
    ancoras = [[base, [0] * 24]]
    rel = [0.0] * 24
    for ia, ib, hs in p["seg"]:
        if ia != ancoras[-1][0]:
            break  # segmento sem medição no meio: o resto é interpolado por velocidade
        h24 = preenche_horas(hs)
        rel = [round(rel[h] + h24[h], 1) for h in range(24)]
        ancoras.append([ib, rel])
    # partida na base (todos os serviços)
    for svc in SERVICOS:
        ts = sorted(set(p["anc"][base].get(svc, [])))
        horarios[svc].append(ts)
    num = len(saida_padroes)
    tracados[p["linha"]].append({"p": num, "shape": p["shape"], "si": p["shape_idx"]})
    saida_padroes.append({
        "l": lidx[p["linha"]],
        "s": [pidx[s] for s in p["stops"]],
        "d": p["dist"],
        "b": base,
        "a": ancoras,
        # paradas que são ponto de regulação (horário de tabela, não estimado)
        "r": anc,
    })

estacoes_saida = [{"nome": e["nome"], "tipo": e["tipo"], "lat": round(e["lat"], 5), "lon": round(e["lon"], 5)} for e in estacoes]
rede = {
    "meta": {
        "gerado_em": __import__("datetime").date.today().isoformat(),
        "feed_inicio": feed_info.get("feed_start_date"),
        "feed_fim": feed_info.get("feed_end_date"),
        "fonte": "GTFS URBS (via github.com/benaytms/urbs-gtfs)",
        "modo": "somente_papel",
        "feriados": feriados,
    },
    "categorias": CATEGORIAS,
    "vel": vel_padrao,  # m/min por categoria e hora
    "paradas": {
        "id": ids_paradas,
        "nome": [nome_limpo(s) for s in ids_paradas],
        "lat": [round(paradas[s][0], 5) for s in ids_paradas],
        "lon": [round(paradas[s][1], 5) for s in ids_paradas],
        "est": [est_de.get(s, -1) for s in ids_paradas],
    },
    "estacoes": estacoes_saida,
    "linhas": [{"id": r, "nome": rotas.get(r, r), "cat": cat_linha[r],
                **({"curto": rotas_curto[r]} if rotas_curto.get(r) and rotas_curto[r].lower() != rotas.get(r, "").lower() else {})}
               for r in ids_linhas],
    "padroes": saida_padroes,
}

SAIDA.mkdir(parents=True, exist_ok=True)
(SAIDA / "tracados").mkdir(exist_ok=True)
with open(SAIDA / "rede.json", "w", encoding="utf-8") as f:
    json.dump(rede, f, ensure_ascii=False, separators=(",", ":"))
for svc in SERVICOS:
    with open(SAIDA / f"horarios_{svc}.json", "w", encoding="utf-8") as f:
        json.dump({"servico": svc, "partidas": horarios[svc]}, f, separators=(",", ":"))
for rid, lst in tracados.items():
    with open(SAIDA / "tracados" / f"{rid}.json", "w", encoding="utf-8") as f:
        json.dump(lst, f, separators=(",", ":"))

cats = defaultdict(int)
for c in cat_linha.values():
    cats[c] += 1
print(f"ok: {len(ids_paradas)} paradas, {len(estacoes)} estações, {len(ids_linhas)} linhas, {len(saida_padroes)} padrões")
print("categorias:", dict(cats))
print("velocidade expresso (km/h) por hora:", [round(v * 60 / 1000) for v in vel_padrao["expresso"]])
