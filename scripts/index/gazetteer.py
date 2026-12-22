"""Build the city list the job index matches employer location labels against.

Source: GeoNames cities15000 and admin1CodesASCII (https://www.geonames.org), CC BY 4.0.
Run it by hand to refresh the committed file. Nothing here is fetched at build time.
  python3 -I scripts/index/gazetteer.py cities15000.txt admin1CodesASCII.txt server/placeCountry.ts > shared/jobIndex/gazetteer.json
"""
import json
import re
import sys
import unicodedata
from collections import defaultdict

TARGETS = ("GB DE NL IE US ES PT FR BE AT CH SE DK NO FI PL IT CZ EE LT LV RO HU GR LU BG SK SI HR CY MT").split()
# English names readers search for, and the ids the catalogue already uses.
ENGLISH = {
    "DE": {"Köln": "Cologne", "Frankfurt am Main": "Frankfurt", "Freiburg": "Freiburg"},
    "CH": {"Zürich": "Zurich", "Genève": "Geneva", "Luzern": "Lucerne"},
    "SE": {"Göteborg": "Gothenburg"}, "US": {"New York City": "New York", "Washington": "Washington, DC"},
    "BE": {"Gent": "Ghent", "Brugge": "Bruges", "Antwerpen": "Antwerp"},
    "PL": {"Kraków": "Krakow", "Wrocław": "Wroclaw", "Gdańsk": "Gdansk", "Poznań": "Poznan", "Łódź": "Lodz"},
    "IT": {"Firenze": "Florence", "Torino": "Turin"}, "RO": {"Bucureşti": "Bucharest"},
    "ES": {"Sevilla": "Seville", "Málaga": "Malaga", "A Coruña": "A Coruna"},
}
EXTRA = {
    ("US", "New York"): ["new york city", "nyc", "manhattan", "brooklyn", "queens", "new york metro", "new york metropolitan"],
    ("US", "San Francisco"): ["sf", "san francisco bay", "sf bay", "bay", "south san francisco"],
    ("US", "Washington, DC"): ["washington", "washington d.c.", "washington dc", "district of columbia", "dc"],
    ("US", "Los Angeles"): ["la"], ("US", "St. Louis"): ["saint louis", "st louis"], ("US", "Saint Paul"): ["st. paul", "st paul"],
    ("US", "Raleigh"): ["research triangle park", "raleigh-durham", "raleigh durham"], ("US", "Dallas"): ["dallas-fort worth", "dfw", "dallas fort worth"],
    ("US", "Boise"): ["boise city"], ("US", "Nashville"): ["nashville-davidson"], ("US", "Minneapolis"): ["minneapolis-st. paul", "twin cities"],
    ("GB", "London"): ["greater london", "city of london", "central london", "london city"],
    ("GB", "Newcastle upon Tyne"): ["newcastle", "newcastle-upon-tyne"], ("GB", "Manchester"): ["greater manchester"],
    ("GB", "Brighton"): ["brighton and hove", "brighton & hove"], ("GB", "Hull"): ["kingston upon hull"],
    ("DE", "Frankfurt"): ["frankfurt am main", "frankfurt a.m.", "frankfurt/main", "frankfurt (main)", "frankfurt a. m."],
    ("DE", "Munich"): ["münchen", "muenchen"], ("DE", "Cologne"): ["köln", "koeln"], ("DE", "Nuremberg"): ["nürnberg", "nuernberg"],
    ("DE", "Hannover"): ["hanover"], ("NL", "The Hague"): ["den haag", "'s-gravenhage"], ("NL", "'s-Hertogenbosch"): ["den bosch"],
    ("IE", "Dublin"): ["county dublin", "co. dublin", "co dublin", "dublin city"], ("IE", "Cork"): ["county cork", "co. cork", "co cork"],
    ("IE", "Galway"): ["county galway", "co. galway"], ("IE", "Limerick"): ["county limerick", "co. limerick"],
}
# Boroughs and districts that GeoNames lists as places of their own.
DROP = {("US", n) for n in ("Manhattan", "Brooklyn", "Queens", "The Bronx", "New South Memphis", "South Boston", "Staten Island")}


def fold(text):
    text = text.replace("ß", "ss").replace("ø", "o").replace("Ø", "O").replace("ł", "l").replace("Ł", "L").replace("æ", "ae").replace("Æ", "AE")
    return "".join(c for c in unicodedata.normalize("NFKD", text) if not unicodedata.combining(c)).lower().strip()


def slug(text):
    return re.sub(r"[^a-z0-9]+", "-", fold(text)).strip("-")


def main(cities, admin, known):
    source = open(known, encoding="utf-8").read()
    # Local spellings that the reviewed European list already trusts.
    trusted = {fold(n) for block in re.findall(r'"([^"]{20,})"', source) for n in block.split("|") if len(n) > 2}
    regions = {}
    for line in open(admin, encoding="utf-8"):
        code, name = line.split("\t")[:2]
        regions[code] = name
    out, elsewhere = defaultdict(list), {}
    for line in open(cities, encoding="utf-8"):
        f = line.rstrip("\n").split("\t")
        name, ascii_name, alternates, lat, lng, kind, country, region, people = f[1], f[2], f[3], f[4], f[5], f[7], f[8], f[10], int(f[14])
        if country not in TARGETS:
            if people >= 100000:
                for n in {fold(name), fold(ascii_name)}:
                    elsewhere[n] = max(elsewhere.get(n, [0, ""]), [people, country])
            continue
        if kind in ("PPLX", "PPLH", "PPLQ", "PPLW") or (country, name) in DROP:
            continue
        label = ENGLISH.get(country, {}).get(name, name)
        names = {fold(name), fold(ascii_name), fold(label)}
        names |= {fold(a) for a in alternates.split(",") if fold(a) in trusted}
        names |= {fold(a) for a in EXTRA.get((country, label), [])}
        # "Duesseldorf" for "Düsseldorf".
        names.add(fold(name.replace("ä", "ae").replace("ö", "oe").replace("ü", "ue").replace("Ä", "Ae").replace("Ö", "Oe").replace("Ü", "Ue")))
        out[country].append([label, region if country in ("US", "GB") else "", people, round(float(lat), 2), round(float(lng), 2), sorted(n for n in names if n)])
    result = {"regions": {c.split(".")[1]: n for c, n in regions.items() if c.startswith("US.")}, "cities": {}, "elsewhere": {}}
    ours = set()
    for country in TARGETS:
        rows, used = sorted(out[country], key=lambda r: -r[2]), set()
        kept = []
        for label, region, people, lat, lng, names in rows:
            s = slug(label)
            # The largest city keeps the plain address. A namesake carries its state.
            if s in used:
                s = s + "-" + region.lower() if region else ""
            if not s or s in used:
                continue
            used.add(s)
            ours.update(names)
            kept.append([s, label, region, people, lat, lng, [n for n in names if n != fold(label)]])
        result["cities"][country] = kept
    result["elsewhere"] = {n: p for n, p in sorted(elsewhere.items()) if n in ours}
    json.dump(result, sys.stdout, ensure_ascii=False, separators=(",", ":"))


main(*sys.argv[1:4])
