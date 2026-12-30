"""Downloads the CC0 photo textures used by the game from polyhaven.com into tools/photos (1k JPG/PNG)."""
import json, os, urllib.request
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'photos')
SURF = ['asphalt_02', 'red_brick_03', 'plastered_wall', 'concrete_wall_008', 'rectangular_paving', 'stony_dirt_path', 'gravel_floor_02', 'sparse_grass', 'rock_face_03', 'painted_metal_shutter', 'bark_brown_02', 'denim_fabric', 'fabric_leather_02']
CUT = [('jacaranda_tree', ['leaves_diff', 'leaves_alpha']), ('pine_tree_01', ['twig_diff', 'twig_alpha'])]
SKY = 'kloofendal_48d_partly_cloudy_puresky'
def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'texture-fetch/1.0'}), timeout=60).read()
def save(name, f):
    p = os.path.join(OUT, name + '.' + f['url'].rsplit('.', 1)[1])
    if not os.path.exists(p): open(p, 'wb').write(get(f['url']))
    print(os.path.basename(p), os.path.getsize(p) // 1024, 'KB')
files = lambda a: json.loads(get('https://api.polyhaven.com/files/' + a))
for a in SURF:
    d = files(a); save(a + '_diff', d['Diffuse']['1k']['jpg']); save(a + '_nor', d['nor_gl']['1k']['jpg'])
for a, maps in CUT:
    d = files(a)
    for m in maps: q = d[m]['1k']; save(a + '_' + m, q.get('jpg') if 'diff' in m and q.get('jpg') else q.get('png') or q['jpg'])
d = files(SKY); save('sky', d['tonemapped'])
