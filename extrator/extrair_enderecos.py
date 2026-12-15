"""Gera a base de endereços do app (busca de rua + número sem depender de serviço externo).

Lê do OpenStreetMap (Overpass, em quadrados) as ruas de Curitiba (e da borda da região
metropolitana que cai no retângulo) com nome e desenho, os endereços com
número já cadastrados e os bairros, e grava:

  dados/enderecos/indice.json   lista de ruas pra busca enquanto digita
                                {"v":2,"gerado":"AAAA-MM-DD","b":NB,"ruas":[[nome, bairros, pacote, menor nº, maior nº, em Curitiba?], ...]}
  dados/enderecos/p<k>.json     desenho + números de cada rua do pacote k
                                {"<i>": {"g": [[lat,lon,lat,lon,...], ...], "n": [[num,lat,lon], ...]}}

No app, "Rua X, 1234" vira um ponto assim: se o número existe no mapa, é ele; senão, fica
entre o número conhecido logo abaixo e o logo acima (interpolado e "grudado" na rua).

Uso:
  python extrator/extrair_enderecos.py dados recorte.geojsonseq   (recorte do OSM pelo osmium; ver o workflow)
  python extrator/extrair_enderecos.py dados            (baixa do Overpass; costuma dar timeout)
  python extrator/extrair_enderecos.py dados osm.json   (usa um arquivo já baixado)
"""
import json
import math
import os
import re
import sys
import time
import unicodedata
import urllib.parse
import urllib.request

OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter",
            "https://maps.mail.ru/osm/tools/overpass/api/interpreter"]
# Curitiba inteira numa consulta só passa do limite do Overpass: baixa em quadrados (bbox)
CAIXA = (-25.650, -49.395, -25.340, -49.180)   # sul, oeste, norte, leste
GRADE = 4
VIAS = "motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|pedestrian|service|road|primary_link|secondary_link|tertiary_link|trunk_link"
CONSULTA_QUADRADO = """
[out:json][timeout:300];
(way["highway"~"^({vias})$"]["name"]({bb}););
out tags geom qt;
(nwr["addr:housenumber"]["addr:street"]({bb}););
out tags center qt;
"""
CONSULTA_BAIRROS = """
[out:json][timeout:300];
area["name"="Curitiba"]["admin_level"="8"]["boundary"="administrative"]->.a;
rel["boundary"="administrative"]["admin_level"="10"](area.a);
out tags geom qt;
"""
PACOTES = 24
JUNTA_M = 400  # pedaços da mesma rua a até 400 m um do outro são a mesma rua


def pergunta(consulta):
    corpo = urllib.parse.urlencode({"data": consulta}).encode()
    for tentativa in range(6):
        url = OVERPASS[tentativa % len(OVERPASS)]
        try:
            req = urllib.request.Request(url, data=corpo, headers={"User-Agent": "onibus-curitiba (extrator de enderecos)"})
            with urllib.request.urlopen(req, timeout=400) as r:
                return json.load(r)
        except Exception as e:  # noqa: BLE001
            print(f"Overpass falhou ({url}): {e}; tentando de novo", file=sys.stderr)
            time.sleep(20 * (tentativa + 1))
    raise SystemExit("Overpass não respondeu")


def baixa():
    s, o, n, l = CAIXA
    vistos, els = set(), []
    for i in range(GRADE):
        for j in range(GRADE):
            bb = (f"{s + (n - s) * i / GRADE:.4f},{o + (l - o) * j / GRADE:.4f},"
                  f"{s + (n - s) * (i + 1) / GRADE:.4f},{o + (l - o) * (j + 1) / GRADE:.4f}")
            r = pergunta(CONSULTA_QUADRADO.format(vias=VIAS, bb=bb))
            novos = 0
            for e in r.get("elements", []):
                k = (e["type"], e["id"])
                if k not in vistos:
                    vistos.add(k)
                    els.append(e)
                    novos += 1
            print(f"quadrado {i},{j}: {novos} elementos", file=sys.stderr)
            time.sleep(5)
    els += pergunta(CONSULTA_BAIRROS).get("elements", [])
    return {"elements": els}


def de_geojsonseq(arq):
    """Lê o recorte do OSM exportado pelo osmium (GeoJSON, uma feição por linha) no mesmo
    formato do Overpass: ruas = way com geometry; números = node; bairros = relation."""
    els = []
    with open(arq, encoding="utf-8") as f:
        for linha in f:
            linha = linha.strip().lstrip("\x1e")
            if not linha:
                continue
            ft = json.loads(linha)
            g, t = ft.get("geometry") or {}, ft.get("properties") or {}
            tipo, cs = g.get("type"), g.get("coordinates")
            if not cs:
                continue
            if t.get("highway") and t.get("name") and tipo in ("LineString", "Polygon"):
                linha = cs if tipo == "LineString" else cs[0]   # rua fechada (rotatória) vira o contorno
                els.append({"type": "way", "id": len(els), "tags": t, "geometry": [{"lat": y, "lon": x} for x, y in linha]})
            elif t.get("boundary") == "administrative" and str(t.get("admin_level")) in ("8", "10") and tipo in ("Polygon", "MultiPolygon"):
                polis = cs if tipo == "MultiPolygon" else [cs]
                els.append({"type": "relation", "id": len(els), "tags": t, "members": [
                    {"type": "way", "role": "outer", "geometry": [{"lat": y, "lon": x} for x, y in pol[0]]} for pol in polis]})
            elif t.get("addr:housenumber") and t.get("addr:street"):
                if tipo == "Point":
                    x, y = cs
                elif tipo in ("Polygon", "MultiPolygon"):
                    anel = cs[0] if tipo == "Polygon" else cs[0][0]
                    x, y = sum(p[0] for p in anel) / len(anel), sum(p[1] for p in anel) / len(anel)
                elif tipo == "LineString":
                    x, y = cs[len(cs) // 2]
                else:
                    continue
                els.append({"type": "node", "id": len(els), "lat": y, "lon": x, "tags": t})
    return {"elements": els}


def norm(s):
    s = unicodedata.normalize("NFD", s or "").encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


def dist(a, b):
    la = math.radians((a[0] + b[0]) / 2)
    return math.hypot((a[0] - b[0]) * 111320, (a[1] - b[1]) * 111320 * math.cos(la))


def junta_linhas(linhas):
    """Emenda pedaços de linha que têm uma ponta em comum (vira e emenda se precisar)."""
    linhas = [list(l) for l in linhas if len(l) >= 2]
    feitas = []
    while linhas:
        atual = linhas.pop()
        mudou = True
        while mudou:
            mudou = False
            for i, l in enumerate(linhas):
                if l[0] == atual[-1]:
                    atual += l[1:]
                elif l[-1] == atual[-1]:
                    atual += l[-2::-1]
                elif l[-1] == atual[0]:
                    atual = l[:-1] + atual
                elif l[0] == atual[0]:
                    atual = l[:0:-1] + atual
                else:
                    continue
                linhas.pop(i)
                mudou = True
                break
        feitas.append(atual)
    return feitas


def simplifica(pts, tol=6.0):
    """Douglas–Peucker em metros."""
    if len(pts) < 3:
        return pts
    def d_seg(p, a, b):
        ax, ay = 0.0, 0.0
        cl = math.cos(math.radians(a[0]))
        bx, by = (b[1] - a[1]) * 111320 * cl, (b[0] - a[0]) * 111320
        px, py = (p[1] - a[1]) * 111320 * cl, (p[0] - a[0]) * 111320
        L = bx * bx + by * by
        t = 0 if L == 0 else max(0, min(1, (px * bx + py * by) / L))
        return math.hypot(px - t * bx, py - t * by)
    pilha, manter = [(0, len(pts) - 1)], {0, len(pts) - 1}
    while pilha:
        i, j = pilha.pop()
        dm, k = 0, -1
        for m in range(i + 1, j):
            d = d_seg(pts[m], pts[i], pts[j])
            if d > dm:
                dm, k = d, m
        if dm > tol:
            manter.add(k)
            pilha += [(i, k), (k, j)]
    return [pts[i] for i in sorted(manter)]


def dentro(p, anel):
    y, x = p
    ok = False
    for i in range(len(anel)):
        (y1, x1), (y2, x2) = anel[i], anel[i - 1]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            ok = not ok
    return ok


def numero(txt):
    m = re.match(r"\s*(\d{1,5})", txt or "")
    return int(m.group(1)) if m else None


def main():
    saida = sys.argv[1] if len(sys.argv) > 1 else "dados"
    if len(sys.argv) > 2 and sys.argv[2].endswith(".geojsonseq"):
        osm = de_geojsonseq(sys.argv[2])
    elif len(sys.argv) > 2:
        osm = json.load(open(sys.argv[2], encoding="utf-8"))
    else:
        osm = baixa()
    els = osm.get("elements", [])

    # bairros (admin_level 10) e cidades (admin_level 8)
    bairros, cidades = [], []
    for e in els:
        if e["type"] != "relation" or not e.get("tags", {}).get("name"):
            continue
        externos = [[(p["lat"], p["lon"]) for p in m.get("geometry", [])] for m in e.get("members", [])
                    if m.get("type") == "way" and m.get("role") in ("outer", "") and m.get("geometry")]
        aneis = [a for a in junta_linhas(externos) if len(a) >= 4]
        if aneis:
            caixa = (min(p[0] for a in aneis for p in a), max(p[0] for a in aneis for p in a),
                     min(p[1] for a in aneis for p in a), max(p[1] for a in aneis for p in a))
            (cidades if str(e["tags"].get("admin_level")) == "8" else bairros).append((e["tags"]["name"], aneis, caixa))
    if not any(c[0] == "Curitiba" for c in cidades):
        cidades = []          # sem o contorno de Curitiba não dá pra separar as cidades
    print(f"{len(bairros)} bairros, {len(cidades)} cidades")

    def acha(p, lista):
        for nome, aneis, (a, b, c, d) in lista:
            if a <= p[0] <= b and c <= p[1] <= d and any(dentro(p, an) for an in aneis):
                return nome
        return ""
    bairro_de = lambda p: acha(p, bairros)

    # ruas: pedaços por nome
    por_nome, exibe = {}, {}
    for e in els:
        if e["type"] != "way" or "geometry" not in e or "highway" not in e.get("tags", {}):
            continue
        nome = e["tags"]["name"].strip()
        k = norm(nome)
        if not k:
            continue
        por_nome.setdefault(k, []).append([(p["lat"], p["lon"]) for p in e["geometry"]])
        exibe.setdefault(k, {}).setdefault(nome, 0)
        exibe[k][nome] += 1

    # endereços com número
    nums = {}
    for e in els:
        t = e.get("tags", {})
        if "addr:housenumber" not in t or "addr:street" not in t:
            continue
        n = numero(t["addr:housenumber"])
        if n is None:
            continue
        if e["type"] == "node":
            p = (e["lat"], e["lon"])
        elif "center" in e:
            p = (e["center"]["lat"], e["center"]["lon"])
        else:
            continue
        nums.setdefault(norm(t["addr:street"]), []).append((n, p))

    # cada nome vira 1+ "ruas" (grupos de pedaços próximos entre si)
    ruas = []
    for k, pedacos in por_nome.items():
        cadeias = junta_linhas(pedacos)
        grupos = []
        for c in cadeias:
            junto = None
            for g in grupos:
                if any(dist(p, q) < JUNTA_M for q in (c[0], c[-1], c[len(c) // 2]) for gc in g for p in (gc[0], gc[-1], gc[len(gc) // 2])):
                    junto = g
                    break
            if junto is None:
                grupos.append([c])
            else:
                junto.append(c)
        # junta grupos que ficaram encostados depois
        nome = max(exibe[k].items(), key=lambda x: x[1])[0]
        for g in grupos:
            ruas.append({"k": k, "nome": nome, "cadeias": g, "n": []})

    # cada número vai pra rua de mesmo nome mais perto
    por_k = {}
    for i, r in enumerate(ruas):
        por_k.setdefault(r["k"], []).append(i)
    sem_rua = 0
    for k, lista in nums.items():
        cand = por_k.get(k)
        if not cand:
            sem_rua += len(lista)
            continue
        for n, p in lista:
            melhor, dm = None, 1e9
            for i in cand:
                for c in ruas[i]["cadeias"]:
                    for q in c[:: max(1, len(c) // 40)]:
                        d = dist(p, q)
                        if d < dm:
                            dm, melhor = d, i
            if melhor is not None and dm < 300:
                ruas[melhor]["n"].append((n, p))
            else:
                sem_rua += 1
    print(f"{len(ruas)} ruas, {sum(len(r['n']) for r in ruas)} números ({sem_rua} sem rua correspondente)")

    # bairros de cada rua (pelos pontos ao longo dela)
    for r in ruas:
        cont, cids = {}, {}
        for c in r["cadeias"]:
            passo = max(1, len(c) // 6)
            for p in c[::passo] + [c[-1]]:
                b = bairro_de(p)
                if b:
                    cont[b] = cont.get(b, 0) + 1
                if cidades:
                    cid = acha(p, cidades)
                    if cid:
                        cids[cid] = cids.get(cid, 0) + 1
        r["cidade"] = max(cids.items(), key=lambda x: x[1])[0] if cids else ("Curitiba" if not cidades else "")
        r["bairros"] = [b for b, _ in sorted(cont.items(), key=lambda x: -x[1])][:3]
        if r["cidade"] != "Curitiba":
            # fora de Curitiba: o bairro sozinho confunde ("Centro" de outra cidade)
            r["bairros"] = r["bairros"][:1] + [r["cidade"] or "Região metropolitana"]
        elif not r["bairros"] and bairros:
            r["bairros"] = ["Curitiba"]

    # Curitiba primeiro entre ruas de mesmo nome
    ruas.sort(key=lambda r: (r["k"], r["cidade"] != "Curitiba", r["bairros"]))
    os.makedirs(os.path.join(saida, "enderecos"), exist_ok=True)
    pacotes = [dict() for _ in range(PACOTES)]
    indice = []
    rnd = lambda x: round(x, 5)
    for i, r in enumerate(ruas):
        pk = i % PACOTES
        nn = [n for n, _ in r["n"]]
        indice.append([r["nome"], " · ".join(r["bairros"]), pk, min(nn) if nn else 0, max(nn) if nn else 0,
                       1 if r["cidade"] == "Curitiba" else 0])
        geo = []
        for c in r["cadeias"]:
            s = simplifica(c)
            geo.append([v for p in s for v in (rnd(p[0]), rnd(p[1]))])
        vistos, ns = set(), []
        for n, p in sorted(r["n"]):
            if n in vistos:
                continue
            vistos.add(n)
            ns.append([n, rnd(p[0]), rnd(p[1])])
        pacotes[pk][str(i)] = {"g": geo, "n": ns}
    hoje = time.strftime("%Y-%m-%d")
    with open(os.path.join(saida, "enderecos", "indice.json"), "w", encoding="utf-8") as f:
        json.dump({"v": 2, "gerado": hoje, "b": PACOTES, "ruas": indice}, f, ensure_ascii=False, separators=(",", ":"))
    for k, p in enumerate(pacotes):
        with open(os.path.join(saida, "enderecos", f"p{k}.json"), "w", encoding="utf-8") as f:
            json.dump(p, f, ensure_ascii=False, separators=(",", ":"))

    # numeração métrica? (número ≈ distância em metros desde o começo da rua)
    inclinacoes = []
    for r in ruas:
        if len(r["n"]) < 2 or len(r["cadeias"]) != 1:
            continue
        ns = sorted(r["n"])
        (n1, p1), (n2, p2) = ns[0], ns[-1]
        if n2 - n1 >= 300:
            inclinacoes.append(dist(p1, p2) / (n2 - n1))
    if inclinacoes:
        inclinacoes.sort()
        print(f"metros por número (mediana de {len(inclinacoes)} ruas): {inclinacoes[len(inclinacoes) // 2]:.2f}")
    tam = sum(os.path.getsize(os.path.join(saida, "enderecos", x)) for x in os.listdir(os.path.join(saida, "enderecos")))
    print(f"gravado em {saida}/enderecos ({tam / 1e6:.1f} MB)")


if __name__ == "__main__":
    main()
