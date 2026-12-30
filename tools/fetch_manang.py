"""Download the raw map data for the Manang road (Chame - Pisang - Manang, Annapurna) into tools/raw/.

Roads, rivers, woods, houses, places: OpenStreetMap (ODbL). Heights: AWS Open Data terrain tiles.
Usage: python tools/fetch_manang.py
"""
import json
import math
import pathlib
import time
import urllib.parse
import urllib.request

RAW = pathlib.Path(__file__).parent / "raw"
UA = {"User-Agent": "map-fetch/0.1"}
BOX = "28.535,83.985,28.690,84.265"  # south, west, north, east


def get(url, data=None, tries=4):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, data=data, headers=UA), timeout=180) as r:
                return r.read()
        except Exception as e:
            print("  retry", i + 1, url[:70], e)
            time.sleep(5 * (i + 1))
    raise SystemExit("failed: " + url[:100])


def main():
    out = RAW / "manang.json"
    if not out.exists():
        q = f"""[out:json][timeout:170];
(way["highway"]({BOX});way["waterway"~"^(river|stream)$"]({BOX});way["natural"~"^(wood|glacier|water)$"]({BOX});
 way["landuse"~"^(forest|farmland)$"]({BOX});relation["natural"="wood"]({BOX});relation["landuse"="forest"]({BOX});
 way["building"]({BOX});node["place"]({BOX});node["natural"="peak"]({BOX}););out tags geom;"""
        data = get("https://overpass-api.de/api/interpreter", urllib.parse.urlencode({"data": q}).encode())
        json.loads(data)
        out.write_bytes(data)
    print("manang.json", out.stat().st_size // 1024, "KB")

    out = RAW / "manang_wood.json"  # the big woods are relations: their outlines have to be asked for in full
    if not out.exists():
        q = f'[out:json][timeout:170];(relation["natural"="wood"]({BOX});relation["landuse"="forest"]({BOX}););out geom;'
        data = get("https://overpass-api.de/api/interpreter", urllib.parse.urlencode({"data": q}).encode())
        json.loads(data)
        out.write_bytes(data)
    print("manang_wood.json", out.stat().st_size // 1024, "KB")

    z, n = 12, 2 ** 12

    def tile(lon, lat):
        return int((lon + 180) / 360 * n), int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)
    x0, y0 = tile(83.90, 28.76)
    x1, y1 = tile(84.36, 28.47)
    size = 0
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1):
            f = RAW / f"mdem_{z}_{x}_{y}.png"
            if not f.exists():
                f.write_bytes(get(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"))
            size += f.stat().st_size
    print("height tiles", (x1 - x0 + 1) * (y1 - y0 + 1), size // 1024, "KB", "x", x0, x1, "y", y0, y1)


main()
