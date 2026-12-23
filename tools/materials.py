"""Fetch public-domain PBR maps for tools/pack-materials.mjs. Offline build only."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import Request, urlopen

root = Path(__file__).resolve().parent.parent
cache = root / '.cache' / 'materials'
cache.mkdir(parents=True, exist_ok=True)
base = 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/'
names = ['rock_face_03','aerial_grass_rock','brown_mud_leaves_01','pine_bark','coast_sand_01','snow_02',
         'rock_wall_05','grass_ground','red_sandstone_wall','dark_rock_02','mud_forest','red_sand','mossy_rock']

def fetch(item):
    name, channel = item
    target = cache / (name + '_' + channel + '.jpg')
    if target.exists(): return
    url = f'{base}{name}/{name}_{channel}_1k.jpg'
    req = Request(url,headers={'User-Agent':'Crosslings local art builder'})
    try:
        with urlopen(req,timeout=45) as res:
            data = res.read()
        if data[:2] != bytes.fromhex('ffd8'): raise ValueError(name)
        target.write_bytes(data)
    except Exception as err:
        print(name,channel,str(err))

if __name__=='__main__':
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(fetch,[(name,ch) for name in names for ch in ['diff','nor_gl','rough']]))
