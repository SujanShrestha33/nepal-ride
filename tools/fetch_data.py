"""Download the raw map data for the first route into tools/raw/.

Roads: OpenStreetMap (ODbL). Heights: AWS Open Data terrain tiles.
Usage: python tools/fetch_data.py
"""
import json
import math
import pathlib
import time
import urllib.parse
import urllib.request

RAW = pathlib.Path(__file__).parent / "raw"
RAW.mkdir(exist_ok=True)
UA = {"User-Agent": "nepal-ride-game/0.1"}

# Asan -> Kalanki -> Nagdhunga pass (old road, not the tunnel) -> Naubise -> Prithvi Highway
WAYPOINTS = [(85.3120, 27.7076), (85.281815, 27.693352), (85.2067737, 27.7052587), (85.11343, 27.74378)]
# south, west, north, east
CITY = (27.7010, 85.3030, 27.7130, 85.3190)
CORRIDOR = (27.670, 85.100, 27.745, 85.325)


def get(url, data=None, tries=4):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, data=data, headers=UA)
            with urllib.request.urlopen(req, timeout=180) as r:
                return r.read()
        except Exception as e:
            print("  retry", i + 1, url[:70], e)
            time.sleep(5 * (i + 1))
    raise SystemExit("failed: " + url[:100])


def overpass(name, query):
    out = RAW / name
    if out.exists():
        return
    body = urllib.parse.urlencode({"data": query}).encode()
    data = get("https://overpass-api.de/api/interpreter", body)
    json.loads(data)
    out.write_bytes(data)
    print(name, len(data) // 1024, "KB")


def main():
    route = RAW / "route.json"
    if not route.exists():
        pts = ";".join(f"{a},{b}" for a, b in WAYPOINTS)
        route.write_bytes(get(
            f"https://router.project-osrm.org/route/v1/driving/{pts}?overview=full&geometries=geojson&steps=true"))
    r = json.loads(route.read_bytes())["routes"][0]
    print("route km", r["distance"] / 1000, "points", len(r["geometry"]["coordinates"]))

    box = ",".join(map(str, CITY))
    overpass("city.json", f"""[out:json][timeout:170];
(way["highway"]({box});way["building"]({box});node["amenity"="place_of_worship"]({box});
 node["name"]["shop"]({box}););out tags geom;""")
    box = ",".join(map(str, CORRIDOR))
    overpass("corridor.json", f"""[out:json][timeout:170];
(way["highway"~"^(trunk|primary|secondary|tertiary)$"]({box});
 way["waterway"="river"]({box});way["landuse"="forest"]({box});way["natural"="wood"]({box});
 node["place"]({box}););out tags geom;""")

    pts = r["geometry"]["coordinates"][::8]
    line = ",".join(f"{b:.5f},{a:.5f}" for a, b in pts)
    overpass("roadside.json", f"""[out:json][timeout:170];
way["building"](around:55,{line});out tags geom;""")

    for x in range(187, 190):
        for y in range(106, 109):
            f = RAW / f"far_8_{x}_{y}.png"
            if not f.exists():
                f.write_bytes(get(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/8/{x}/{y}.png"))

    z = 12
    def tile(lon, lat):
        n = 2 ** z
        y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
        return int((lon + 180) / 360 * n), int(y)
    x0, y0 = tile(84.95, 27.90)
    x1, y1 = tile(85.45, 27.60)
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1):
            f = RAW / f"dem_{z}_{x}_{y}.png"
            if not f.exists():
                f.write_bytes(get(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"))
    print("dem tiles", (x1 - x0 + 1) * (y1 - y0 + 1), "x", x0, x1, "y", y0, y1)


main()
