"""Gera uma página por linha (linhas/<id>.html), a lista (linhas/index.html), sitemap.xml e
robots.txt — pra quem pesquisa "horário linha 213" no Google cair direto no app.

As páginas são HTML puro (abrem rápido, sem o app inteiro), com os horários de saída de dias
úteis, sábado e domingo, as paradas de cada sentido e um botão pra abrir a linha no app.

Uso:  python extrator/gerar_paginas.py            (lê dados/, escreve na raiz do site)
"""
import html
import json
import os
import re
import sys
import unicodedata
from datetime import date

NOME = "Ônibus Curitiba"
SITE = "https://mmbrosium.github.io/onibus-curitiba/"
SERVICOS = [("dias_uteis", "Dias úteis"), ("sabado", "Sábado"), ("domingo", "Domingo e feriado")]

CSS = """
:root{--bg:#f2f3f5;--card:#fff;--txt:#14171f;--sub:#5b6270;--linha:#e3e5e9;--acento:#0e8a60;color-scheme:light dark}
@media (prefers-color-scheme:dark){:root{--bg:#0f1218;--card:#181c25;--txt:#eef0f3;--sub:#9aa3b2;--linha:#2a303d;--acento:#34d399}}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:var(--bg);color:var(--txt);line-height:1.45;max-width:760px;margin:0 auto;padding:0 16px 40px}
header{display:flex;align-items:center;gap:10px;padding:14px 0}
header a{color:var(--txt);text-decoration:none;font-weight:700}
h1{font-size:1.45rem;line-height:1.25;margin:6px 0 4px}
h2{font-size:1.1rem;margin:22px 0 8px}
.card h2{margin-top:0}
h3{font-size:.8rem;text-transform:uppercase;letter-spacing:.05em;color:var(--sub);margin:14px 0 6px}
p{margin:6px 0}
.sub{color:var(--sub);font-size:.92rem}
.chip{display:inline-flex;align-items:center;justify-content:center;min-width:52px;padding:4px 10px;border-radius:8px;font-weight:800;font-size:1.05rem;vertical-align:middle}
.card{background:var(--card);border-radius:14px;padding:14px 16px;margin:12px 0;box-shadow:0 1px 3px rgba(0,0,0,.08)}
.btn{display:inline-block;background:var(--acento);color:#fff;font-weight:700;padding:12px 18px;border-radius:10px;text-decoration:none;margin:8px 0}
@media (prefers-color-scheme:dark){.btn{color:#06281c}}
.horas{display:flex;flex-wrap:wrap;gap:6px}
.horas span{font-variant-numeric:tabular-nums;font-size:.92rem;padding:3px 8px;border-radius:6px;background:var(--bg)}
.horas span.prox{outline:2px solid var(--acento);font-weight:700}
ol{padding-left:22px}
ol li{padding:3px 0;border-bottom:1px solid var(--linha);font-size:.95rem}
.prox-box{font-size:1.05rem;font-weight:600}
.lista a{display:flex;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--linha);color:var(--txt);text-decoration:none}
footer{margin-top:28px;font-size:.85rem;color:var(--sub)}
footer a{color:var(--sub)}
details summary{cursor:pointer;font-weight:600;padding:6px 0}
"""

# mostra o próximo horário (no relógio do aparelho); a página funciona sem isso
JS = """
(function(){var a=new Date(),d=a.getDay(),m=a.getHours()*60+a.getMinutes(),k=d===0?'domingo':d===6?'sabado':'dias_uteis';
document.querySelectorAll('[data-svc="'+k+'"]').forEach(function(box){var hs=box.querySelectorAll('span[data-m]'),p=null;
for(var i=0;i<hs.length;i++){if(+hs[i].dataset.m>=m){p=hs[i];break}}var alvo=document.getElementById('prox-'+box.dataset.dir);
if(p){p.classList.add('prox');if(alvo)alvo.textContent='Próximo ônibus hoje: '+p.textContent+' (em '+(+p.dataset.m-m)+' min)';}
else if(alvo)alvo.textContent='Hoje não tem mais saída nesse sentido.';var det=box.closest('details');if(det)det.open=true;});})();
"""


def slug(s):
    s = unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def hm(m):
    m = int(m) % 1440
    return f"{m // 60:02d}:{m % 60:02d}"


def pagina(titulo, descricao, url, corpo, extra_head=""):
    return f"""<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(titulo)}</title>
<meta name="description" content="{html.escape(descricao)}">
<link rel="canonical" href="{url}">
<meta property="og:title" content="{html.escape(titulo)}">
<meta property="og:description" content="{html.escape(descricao)}">
<meta property="og:type" content="website">
<meta property="og:url" content="{url}">
<meta name="theme-color" content="#14171f">
<link rel="icon" type="image/png" sizes="32x32" href="../icones/icone-32.png">
<style>{CSS}</style>{extra_head}
</head>
<body>
<header><a href="../index.html">🚌 {NOME}</a></header>
{corpo}
<footer><p>Horários da tabela oficial da URBS (GTFS), sem tempo real. Confira avisos e feriados.
{NOME} é gratuito, sem anúncio e de código aberto. <a href="../privacidade.html">Privacidade</a> ·
<a href="index.html">Todas as linhas</a></p></footer>
</body>
</html>
"""


def main():
    raiz = sys.argv[1] if len(sys.argv) > 1 else "."
    dados = os.path.join(raiz, "dados")
    rede = json.load(open(os.path.join(dados, "rede.json"), encoding="utf-8"))
    hor = {s: json.load(open(os.path.join(dados, f"horarios_{s}.json"), encoding="utf-8"))["partidas"] for s, _ in SERVICOS}
    P, linhas, padroes, cats = rede["paradas"], rede["linhas"], rede["padroes"], rede["categorias"]
    nome_p = lambda s: P["nome"][s]
    pasta = os.path.join(raiz, "linhas")
    os.makedirs(pasta, exist_ok=True)
    for f in os.listdir(pasta):
        if f.endswith(".html"):
            os.remove(os.path.join(pasta, f))

    por_linha = {}
    for pi, p in enumerate(padroes):
        por_linha.setdefault(p["l"], []).append(pi)

    urls, itens = [], []
    for li, L in enumerate(linhas):
        pads = por_linha.get(li, [])
        if not pads:
            continue
        cat = cats.get(L["cat"], {})
        # um sentido por destino (o padrão com mais viagens representa)
        total = lambda pi: sum(len(hor[s][pi] or []) for s, _ in SERVICOS if pi < len(hor[s]))
        pads.sort(key=lambda pi: -total(pi))
        sentidos, vistos = [], set()
        for pi in pads:
            dest = nome_p(padroes[pi]["s"][-1])
            if dest in vistos or total(pi) == 0:
                continue
            vistos.add(dest)
            sentidos.append(pi)
        if not sentidos:
            continue
        arq = f"{slug(L['id'])}.html"
        url = SITE + "linhas/" + arq
        titulo = f"Linha {L['id']} {L['nome']}: horários e itinerário | {NOME}"
        destinos = " e ".join(nome_p(padroes[pi]["s"][-1]) for pi in sentidos[:2])
        descricao = (f"Horários de ônibus da linha {L['id']} {L['nome']} ({cat.get('nome', '')}) em Curitiba: saídas de "
                     f"dias úteis, sábado e domingo, paradas e itinerário sentido {destinos}.")
        corpo = [f"""<h1><span class="chip" style="background:{cat.get('cor', '#555')};color:{cat.get('txt', '#fff')}">{html.escape(L['id'])}</span>
{html.escape(L['nome'])}</h1>
<p class="sub">{html.escape(cat.get('nome', ''))} · URBS · Curitiba</p>
<a class="btn" href="../index.html?linha={html.escape(L['id'])}">Ver no mapa e planejar a rota</a>"""]
        for k, pi in enumerate(sentidos):
            p = padroes[pi]
            base = nome_p(p["s"][p["b"]])
            corpo.append(f"""<section class="card"><h2>Sentido {html.escape(nome_p(p['s'][-1]))}</h2>
<p class="sub">Sai de {html.escape(nome_p(p['s'][0]))} · {len(p['s'])} paradas · {f"{p['d'][-1] / 1000:.1f}".replace(".", ",")} km</p>
<p class="prox-box" id="prox-{k}"></p>""")
            for s, rotulo in SERVICOS:
                lista = hor[s][pi] if pi < len(hor[s]) and hor[s][pi] else []
                ts = sorted(set(int(x) % 1440 for x in lista if x < 1440 + 240))
                if not ts:
                    corpo.append(f"<h3>{rotulo}</h3><p class=\"sub\">Sem saídas.</p>")
                    continue
                spans = "".join(f'<span data-m="{t}">{hm(t)}</span>' for t in ts)
                corpo.append(f"""<details data-svc="{s}" data-dir="{k}"><summary>{rotulo} — {len(ts)} saídas de {html.escape(base)}</summary>
<div class="horas">{spans}</div></details>""")
            paradas = "".join(f"<li>{html.escape(nome_p(x))}</li>" for x in p["s"])
            corpo.append(f"<details><summary>Paradas ({len(p['s'])})</summary><ol>{paradas}</ol></details></section>")
        corpo.append(f"<script>{JS}</script>")
        ld = json.dumps({"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Linhas", "item": SITE + "linhas/"},
            {"@type": "ListItem", "position": 2, "name": f"{L['id']} {L['nome']}", "item": url}]}, ensure_ascii=False)
        with open(os.path.join(pasta, arq), "w", encoding="utf-8") as f:
            f.write(pagina(titulo, descricao, url, "\n".join(corpo), f'\n<script type="application/ld+json">{ld}</script>'))
        urls.append(url)
        itens.append((L, cat, arq))

    # lista de todas as linhas
    grupos = {}
    for L, cat, arq in itens:
        grupos.setdefault(cat.get("nome", "Outras"), []).append((L, cat, arq))
    corpo = [f"<h1>Linhas de ônibus de Curitiba</h1><p class=\"sub\">{len(itens)} linhas da URBS com horários e paradas.</p>",
             '<a class="btn" href="../index.html">Abrir o app e planejar uma rota</a>']
    for g in sorted(grupos):
        corpo.append(f"<h2>{html.escape(g)}</h2><div class=\"lista\">")
        for L, cat, arq in sorted(grupos[g], key=lambda x: x[0]["id"]):
            corpo.append(f'<a href="{arq}"><span class="chip" style="background:{cat.get("cor", "#555")};color:{cat.get("txt", "#fff")}">'
                         f'{html.escape(L["id"])}</span>{html.escape(L["nome"])}</a>')
        corpo.append("</div>")
    with open(os.path.join(pasta, "index.html"), "w", encoding="utf-8") as f:
        f.write(pagina(f"Linhas de ônibus de Curitiba: horários e itinerários | {NOME}",
                       "Todas as linhas de ônibus da URBS em Curitiba, com horários de saída e paradas. Gratuito e sem anúncio.",
                       SITE + "linhas/", "\n".join(corpo)))

    hoje = date.today().isoformat()
    todas = [SITE, SITE + "linhas/"] + urls
    with open(os.path.join(raiz, "sitemap.xml"), "w", encoding="utf-8") as f:
        f.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n')
        for u in todas:
            f.write(f"  <url><loc>{u}</loc><lastmod>{hoje}</lastmod></url>\n")
        f.write("</urlset>\n")
    with open(os.path.join(raiz, "robots.txt"), "w", encoding="utf-8") as f:
        f.write(f"User-agent: *\nAllow: /\nSitemap: {SITE}sitemap.xml\n")
    print(f"{len(itens)} páginas de linha + lista + sitemap")


if __name__ == "__main__":
    main()
