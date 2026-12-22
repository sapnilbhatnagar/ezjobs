"""Build the list of larger cities outside Europe and the United States for the job index.

Source: GeoNames cities15000 (https://www.geonames.org), CC BY 4.0. Run it by hand to refresh the committed file.
  python3 -I scripts/index/gazetteer-world.py cities15000.txt > shared/jobIndex/gazetteer-world.json
"""
import json
import re
import sys
import unicodedata
from collections import defaultdict

# These countries have their own fuller list in gazetteer.json.
COVERED = set("GB DE NL IE US ES PT FR BE AT CH SE DK NO FI PL IT CZ EE LT LV RO HU GR LU BG SK SI HR CY MT".split())
LEAST = defaultdict(lambda: 100000, {"CA": 40000, "AU": 40000, "NZ": 40000, "IL": 40000, "CR": 40000})
# English names, and the names and addresses the catalogue already uses.
ENGLISH = {
    ("IN", "Delhi"): "Delhi NCR", ("CA", "Montréal"): "Montreal", ("CA", "Québec"): "Quebec City", ("BR", "São Paulo"): "São Paulo",
    ("JP", "Ōsaka"): "Osaka", ("JP", "Kōbe"): "Kobe", ("JP", "Kyoto"): "Kyoto", ("CO", "Bogotá"): "Bogotá", ("MX", "Ciudad de México"): "Mexico City",
}
EXTRA = {
    ("IN", "Bengaluru"): "bangalore|bengalore|bangalore urban", ("IN", "Mumbai"): "bombay|navi mumbai", ("IN", "Chennai"): "madras", ("IN", "Kolkata"): "calcutta",
    ("IN", "Delhi NCR"): "delhi|new delhi|gurgaon|gurugram|noida|greater noida|delhi/ncr|ncr|faridabad|ghaziabad", ("IN", "Thiruvananthapuram"): "trivandrum", ("IN", "Kochi"): "cochin", ("IN", "Vadodara"): "baroda",
    ("CA", "Toronto"): "greater toronto|gta", ("CA", "Montreal"): "montreal", ("MX", "Mexico City"): "ciudad de mexico|cdmx|mexico df|mexico d.f.",
    ("VN", "Ho Chi Minh City"): "ho chi minh|saigon|hcmc", ("VN", "Hanoi"): "ha noi", ("IL", "Tel Aviv"): "tel aviv|tel aviv-yafo|tel-aviv|tlv", ("PH", "Manila"): "metro manila|manila city",
    ("AE", "Abu Dhabi"): "abu dhabi", ("KR", "Seoul"): "seoul", ("UA", "Kyiv"): "kiev|kyiv", ("RS", "Belgrade"): "beograd", ("CN", "Beijing"): "peking", ("TW", "Taipei"): "taipei city",
    ("PH", "Makati City"): "makati", ("PH", "Taguig"): "bonifacio global city|bgc|taguig city", ("PH", "Quezon City"): "quezon", ("PH", "Cebu City"): "cebu", ("KE", "Nairobi"): "nairobi", ("EG", "Cairo"): "new cairo|cairo",
}
DROP = {("IN", n) for n in ("New Delhi", "Gurugram", "Gurgaon", "Noida", "Greater Noida", "Faridabad", "Ghāziābād", "Navi Mumbai")}


def fold(text):
    text = text.replace("ß", "ss").replace("ø", "o").replace("Ø", "O").replace("ł", "l").replace("Ł", "L").replace("æ", "ae").replace("Æ", "AE")
    return "".join(c for c in unicodedata.normalize("NFKD", text) if not unicodedata.combining(c)).lower().strip()


def main(cities):
    out = defaultdict(list)
    for line in open(cities, encoding="utf-8"):
        f = line.rstrip("\n").split("\t")
        name, ascii_name, lat, lng, kind, country, people = f[1], f[2], f[4], f[5], f[7], f[8], int(f[14])
        if country in COVERED or people < LEAST[country] or kind in ("PPLX", "PPLH", "PPLQ", "PPLW") or (country, name) in DROP:
            continue
        label = ENGLISH.get((country, name), name)
        names = {fold(name), fold(ascii_name), fold(label), *EXTRA.get((country, label), "").split("|")}
        out[country].append([label, people, round(float(lat), 2), round(float(lng), 2), sorted(n for n in names if n)])
    result = {}
    for country in sorted(out):
        used, kept = set(), []
        for label, people, lat, lng, names in sorted(out[country], key=lambda r: -r[1]):
            s = re.sub(r"[^a-z0-9]+", "-", fold(label)).strip("-")
            if not s or s in used:
                continue
            used.add(s)
            kept.append([s, label, "", people, lat, lng, [n for n in names if n != fold(label)]])
        result[country] = kept
    json.dump(result, sys.stdout, ensure_ascii=False, separators=(",", ":"))


main(sys.argv[1])
