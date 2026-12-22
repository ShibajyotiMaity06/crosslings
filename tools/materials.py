"""Fetch the public-domain surfaces used by the local landscape. Build time only."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import Request, urlopen

root = Path(__file__).resolve().parent.parent
sky = 'kloofendal_48d_partly_cloudy_puresky'
base = 'https://dl.polyhaven.org/file/ph-assets/'
assets = {k: f'Textures/jpg/1k/{k}/{k}_diff_1k.jpg' for k in ['rock_face_03','aerial_grass_rock','brown_mud_leaves_01','pine_bark','coast_sand_01','snow_02']}
assets[sky] = f'HDRIs/extra/Tonemapped%20JPG/{sky}.jpg'

def fetch(name):
    target = root / ('.cache' if name == sky else 'public/wild') / (name + '.jpg')
    target.parent.mkdir(parents=True,exist_ok=True)
    if target.exists(): return
    req = Request(base + assets[name],headers={'User-Agent':'Crosslings local art builder'})
    with urlopen(req,timeout=60) as res:
        data = res.read()
    if data[:2] != bytes.fromhex('ffd8'): raise ValueError(name)
    target.write_bytes(data)
    print(name,len(data))

with ThreadPoolExecutor(4) as pool:
    list(pool.map(fetch,assets))
