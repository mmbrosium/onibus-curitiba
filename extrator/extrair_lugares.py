"""Lugares com nome (empresas, lojas, hospitais, escolas, shoppings…) de Curitiba e região.

Fonte: Overture Maps (places), dados abertos (CDLA Permissive 2.0 / Apache 2.0 / CC0), com
lugares vindos de páginas da Meta, Microsoft, Foursquare e outros. O OpenStreetMap não tem a
maioria das empresas ("dbm" no Portão, por exemplo), o Overture tem.

Uso:
  python extrator/extrair_lugares.py dados [cwb.geojsonseq] [lugares.parquet]
    cwb.geojsonseq   recorte do OSM (o mesmo dos endereços), só pra saber o bairro e a cidade
    lugares.parquet  cópia local já baixada (sem ela, lê direto do S3 público do Overture)

Grava em dados/lugares/:
  meta.json   {"v":1,"gerado","release","cats":[rótulos],"bairros":[nomes],"grandes":[...],"juntos":[...],"n"}
  <kkk>.json  lugares cujo nome tem alguma palavra que começa com "kkk" (3 letras; palavra de 2
              letras vira o próprio nome do pedaço); os pedaços pequenos ficam juntos em <kk>_.json:
              [[nome, cat, endereço, bairro, lat*1e5, lon*1e5, confiança 0–100], ...]
O app baixa só o pedaço das palavras digitadas (poucos KB), não a base inteira.
"""
import json
import os
import shutil
import sys
import time
import unicodedata

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from extrair_enderecos import de_geojsonseq, junta_linhas, dentro  # noqa: E402

CAIXA = (-25.650, -49.395, -25.340, -49.180)   # lat min, lon min, lat max, lon max
CONF_MIN = 0.5
JUNTA = 400     # menos que isso: junta com os vizinhos de mesmas 2 letras
PARTE = 1500    # mais que isso: divide por 4 letras
FORA = {"public_transit_facility_or_service", "bus_station", "bus_stop"}   # terminais e pontos: o app já tem
PARADAS = {"curitiba", "cwb", "pr", "parana", "brasil", "br", "de", "da", "do", "das", "dos", "e", "a", "o", "em", "na", "no", "the", "of", "and", "ltda", "me", "eireli", "sa"}

CAT = {
    "personal_or_beauty_service": "Beleza", "restaurant": "Restaurante", "fashion_and_apparel_store": "Loja de roupas",
    "automotive_service": "Serviço automotivo", "hardware_home_and_garden_store": "Casa e construção",
    "food_and_beverage_store": "Mercado", "christian_place_of_worship": "Igreja", "casual_eatery": "Lanchonete",
    "dental_clinic": "Dentista", "real_estate_service": "Imobiliária", "historic_site": "Lugar histórico",
    "professional_service": "Empresa", "attorney_or_law_firm": "Advocacia", "financial_service": "Serviço financeiro",
    "home_service": "Serviços pra casa", "bar": "Bar", "auto_dealer": "Concessionária", "manufacturer": "Indústria",
    "event_or_party_service": "Festas e eventos", "corporate_or_business_office": "Escritório", "shopping": "Loja",
    "vehicle_parts_store": "Autopeças", "pharmacy_and_drug_store": "Farmácia", "religious_organization": "Religião",
    "place_of_learning": "Escola", "gym": "Academia", "animal_and_pet_store": "Pet shop", "electronics_store": "Eletrônicos",
    "specialty_school": "Curso", "animal_or_pet_service": "Veterinário e pet", "wellness_service": "Bem-estar",
    "technical_service": "Assistência técnica", "gas_station": "Posto de gasolina", "fueling_station": "Posto de gasolina",
    "social_or_community_service": "Serviço social", "diagnostics_imaging_or_lab_service": "Laboratório e exames",
    "building_or_construction_service": "Construção", "hospital": "Hospital", "behavioral_or_mental_health_clinic": "Psicologia",
    "personal_care_and_beauty_store": "Cosméticos", "fitness_studio": "Estúdio fitness", "specialized_health_care": "Saúde",
    "flowers_and_gifts_store": "Flores e presentes", "college_university": "Faculdade", "sport_or_fitness_facility": "Esporte",
    "sporting_goods_store": "Artigos esportivos", "travel_service": "Turismo", "printing_service": "Gráfica",
    "bank_or_credit_union": "Banco", "supplier_or_distributor": "Distribuidora", "b2b_service": "Empresa",
    "media_service": "Comunicação", "design_service": "Design", "hotel": "Hotel", "fast_food_restaurant": "Lanchonete",
    "coffee_shop": "Café", "cafe": "Café", "government_office": "Órgão público", "physical_medicine_and_rehabilitation": "Fisioterapia",
    "arts_crafts_and_hobby_store": "Artesanato", "park": "Parque", "outpatient_care_facility": "Clínica", "education": "Educação",
    "lodging": "Hospedagem", "preschool": "Escola infantil", "specialty_store": "Loja", "sport_or_recreation_club": "Clube",
    "health_care": "Saúde", "laundry_service": "Lavanderia", "travel_and_transportation": "Transporte",
    "complementary_and_alternative_medicine": "Terapias", "surgery": "Cirurgia", "parking": "Estacionamento",
    "books_music_and_video_store": "Livraria", "convenience_store": "Conveniência", "vehicle_dealer": "Veículos",
    "music_venue": "Música ao vivo", "vehicle_service": "Serviço automotivo", "legal_service": "Jurídico",
    "arts_and_entertainment": "Arte e lazer", "elementary_school": "Escola", "department_store": "Loja de departamentos",
    "shopping_mall": "Shopping", "second_hand_store": "Brechó", "medical_service": "Saúde", "vision_or_eye_care_clinic": "Oftalmologia",
    "civic_organization": "Associação", "public_plaza": "Praça", "rental_service": "Aluguel", "food_and_drink": "Comida",
    "shipping_or_delivery_service": "Entregas", "community_and_government": "Serviço público", "sport_field": "Campo",
    "smoothie_juice_bar": "Sucos", "senior_living_facility": "Casa de repouso", "office_supply_store": "Papelaria",
    "toys_and_games_store": "Brinquedos", "campus_building": "Campus", "stadium_arena": "Estádio",
    "warehouse_club_store": "Atacado", "wholesaler": "Atacado", "police_station": "Polícia", "brewery": "Cervejaria",
    "cultural_center": "Centro cultural", "art_gallery": "Galeria", "farmers_market": "Feira", "museum": "Museu",
    "pediatric_clinic": "Pediatra", "courthouse": "Fórum", "dance_club": "Balada", "library": "Biblioteca",
    "high_school": "Colégio", "movie_theater": "Cinema", "theatre_venue": "Teatro", "event_venue": "Espaço de eventos",
    "atm": "Caixa eletrônico", "superstore": "Hipermercado", "discount_store": "Loja", "airport": "Aeroporto",
    "emergency_department": "Pronto-socorro", "emergency_or_urgent_care_facility": "Pronto atendimento",
    "primary_care_or_general_clinic": "Posto de saúde", "community_center": "Centro comunitário", "fire_station": "Bombeiros",
    "swimming_pool": "Piscina", "amusement_park": "Parque de diversões", "embassy": "Consulado", "garden": "Jardim",
    "skate_park": "Pista de skate", "condominium": "Condomínio", "government_department": "Órgão público",
    "university": "Faculdade", "school": "Escola", "supermarket": "Supermercado", "grocery_store": "Mercado",
    "bakery": "Padaria", "pizza_restaurant": "Pizzaria", "ice_cream_shop": "Sorveteria",
}


def norm(s):
    s = unicodedata.normalize("NFD", s or "").encode("ascii", "ignore").decode().lower()
    return "".join(c if c.isalnum() else " " for c in s).split()


def chaves(nome):
    return {w[:3] for w in norm(nome) if len(w) >= 2 and w not in PARADAS}


def release_recente(s3):
    import pyarrow.fs as pafs
    itens = s3.get_file_info(pafs.FileSelector("overturemaps-us-west-2/release/"))
    return sorted(i.base_name for i in itens if i.type == pafs.FileType.Directory)[-1]


def baixa(arq_local):
    import pyarrow.compute as pc
    import pyarrow.dataset as ds
    import pyarrow.fs as pafs
    import pyarrow.parquet as pq
    if arq_local and os.path.exists(arq_local):
        return pq.read_table(arq_local).to_pylist(), "cópia local"
    s3 = pafs.S3FileSystem(anonymous=True, region="us-west-2")
    rel = release_recente(s3)
    d = ds.dataset(f"overturemaps-us-west-2/release/{rel}/theme=places/type=place/", filesystem=s3, format="parquet")
    x, y = pc.field("bbox", "xmin"), pc.field("bbox", "ymin")
    filtro = (x >= CAIXA[1]) & (x <= CAIXA[3]) & (y >= CAIXA[0]) & (y <= CAIXA[2])
    tab = d.to_table(filter=filtro, columns=["names", "basic_category", "confidence", "addresses", "bbox", "operating_status"])
    if arq_local:
        pq.write_table(tab, arq_local)
    return tab.to_pylist(), rel


def areas(arq):
    """bairros (admin_level 10) e cidades (8) do recorte do OSM"""
    bairros, cidades = [], []
    if not arq:
        return bairros, cidades
    for e in de_geojsonseq(arq)["elements"]:
        if e["type"] != "relation" or not e.get("tags", {}).get("name"):
            continue
        aneis = [a for a in junta_linhas([[(p["lat"], p["lon"]) for p in m["geometry"]] for m in e["members"]]) if len(a) >= 4]
        if aneis:
            caixa = (min(p[0] for a in aneis for p in a), max(p[0] for a in aneis for p in a),
                     min(p[1] for a in aneis for p in a), max(p[1] for a in aneis for p in a))
            (cidades if str(e["tags"].get("admin_level")) == "8" else bairros).append((e["tags"]["name"], aneis, caixa))
    if not any(c[0] == "Curitiba" for c in cidades):
        cidades = []
    return bairros, cidades


def acha(p, lista):
    for nome, aneis, (a, b, c, d) in lista:
        if a <= p[0] <= b and c <= p[1] <= d and any(dentro(p, an) for an in aneis):
            return nome
    return ""


def endereco_curto(ad):
    s = (ad or {}).get("freeform") or ""
    for corte in (" - Curitiba", ", Curitiba", " - PR", ", PR"):
        if corte in s:
            s = s.split(corte)[0]
    return s.strip(" ,-")[:48]


def main():
    saida = sys.argv[1] if len(sys.argv) > 1 else "dados"
    geo = next((a for a in sys.argv[2:] if a.endswith(".geojsonseq")), None)
    par = next((a for a in sys.argv[2:] if a.endswith(".parquet")), None)
    linhas, rel = baixa(par)
    print(f"{len(linhas)} lugares na caixa (Overture {rel})")
    bairros, cidades = areas(geo)
    print(f"{len(bairros)} bairros, {len(cidades)} cidades")

    # filtra e tira repetidos (mesmo nome a menos de ~60 m: fica o de maior confiança)
    melhores = {}
    for r in linhas:
        nome = ((r.get("names") or {}).get("primary") or "").strip()
        cat = r.get("basic_category") or ""
        if not nome or r["confidence"] < CONF_MIN or cat in FORA or r.get("operating_status") in ("permanently_closed", "closed"):
            continue
        lat, lon = r["bbox"]["ymin"], r["bbox"]["xmin"]
        k = (" ".join(norm(nome)), round(lat / 0.0006), round(lon / 0.0006))
        if k not in melhores or r["confidence"] > melhores[k][0]:
            melhores[k] = (r["confidence"], nome, cat, endereco_curto((r.get("addresses") or [None])[0]), lat, lon)
    print(f"{len(melhores)} depois de filtrar (confiança ≥ {CONF_MIN}) e juntar repetidos")

    rotulos, bnomes = [""], [""]
    ri, bi = {"": 0}, {"": 0}
    pedacos = {}
    for conf, nome, cat, end, lat, lon in sorted(melhores.values(), key=lambda x: -x[0]):
        rot = CAT.get(cat, "")
        if rot not in ri:
            ri[rot] = len(rotulos)
            rotulos.append(rot)
        b = acha((lat, lon), bairros) if bairros else ""
        if cidades:
            cid = acha((lat, lon), cidades)
            if cid != "Curitiba":
                b = f"{b} · {cid}" if b and cid else (cid or b)
        if b not in bi:
            bi[b] = len(bnomes)
            bnomes.append(b)
        reg = [nome, ri[rot], end, bi[b], round(lat * 1e5), round(lon * 1e5), round(conf * 100)]
        for kk in chaves(nome):
            pedacos.setdefault(kk, []).append(reg)

    # pedaço grande demais ("con": construtora, consultório…) se divide por 4 letras ("cons", "cond"…)
    for kkk in [k for k, v in pedacos.items() if len(v) > PARTE]:
        regs = pedacos.pop(kkk)
        for r in regs:
            for w in norm(r[0]):
                if w.startswith(kkk) and w not in PARADAS:
                    k = w[:4] if len(w) >= 4 else kkk[:2] + "_"
                    lst = pedacos.setdefault(k, [])
                    if not lst or lst[-1] is not r:
                        lst.append(r)
    # pedaços pequenos (menos de JUNTA lugares) de mesmas 2 letras vão num arquivo só ("db_.json"),
    # se o grupo não passar de PARTE lugares; senão cada um fica no seu
    arquivos, grandes, grupos = {}, [], {}
    for k, regs in pedacos.items():
        if len(regs) >= JUNTA and not k.endswith("_"):
            arquivos[k] = regs
            grandes.append(k)
        else:
            grupos.setdefault(k[:2], []).append(k)
    for kk, ks in grupos.items():
        juntos = []
        for k in ks:
            vistos = {id(r) for r in juntos}
            juntos.extend(r for r in pedacos[k] if id(r) not in vistos)
        if len(juntos) <= PARTE or all(k.endswith("_") for k in ks):
            arquivos[kk + "_"] = juntos
        else:
            for k in ks:
                arquivos[k] = pedacos[k]
                if not k.endswith("_"):
                    grandes.append(k)
    pasta = os.path.join(saida, "lugares")
    shutil.rmtree(pasta, ignore_errors=True)
    os.makedirs(pasta)
    for nome_arq, regs in arquivos.items():
        with open(os.path.join(pasta, f"{nome_arq}.json"), "w", encoding="utf-8") as f:
            json.dump(regs, f, ensure_ascii=False, separators=(",", ":"))
    meta = {"v": 1, "gerado": time.strftime("%Y-%m-%d"), "release": rel, "n": len(melhores),
            "cats": rotulos, "bairros": bnomes, "grandes": sorted(grandes),
            "juntos": sorted(k[:2] for k in arquivos if k.endswith("_"))}
    with open(os.path.join(pasta, "meta.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, separators=(",", ":"))
    tam = sum(os.path.getsize(os.path.join(pasta, a)) for a in os.listdir(pasta))
    maior = max(arquivos, key=lambda k: len(arquivos[k]))
    print(f"{len(arquivos)} arquivos ({len(grandes)} de 3 letras), {tam // 1024} KB no total; "
          f"maior: '{maior}' com {len(arquivos[maior])} lugares")


if __name__ == "__main__":
    main()
