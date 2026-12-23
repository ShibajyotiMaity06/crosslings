"""A periodic 96-cubed density field with curl and light gradients. Store
the Z planes as tightly packed RGB tiles for a single WebP decode."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'.cache'/'renderlib'))
import numpy as np
from scipy import ndimage
from PIL import Image

def normalized(a):
    return (a-a.mean())/a.std()


def texture(n=96):
    rng=np.random.default_rng(781432)
    def band(period):
        data=rng.standard_normal((period,)*3).astype('f')
        return normalized(ndimage.zoom(data,n/period,mode='grid-wrap',order=3,grid_mode=True))
    curl=band(5)
    roll=band(7)
    v,u,w=np.indices(curl.shape,dtype='f')
    coords=np.stack([v+2.1*roll,u+.92*curl,w-.97*roll-1.8*curl])
    ridges=np.zeros_like(curl)
    cloud=.35*band(4)+.38*roll+.22*curl
    for f,a in [(7,1),(13,.53),(23,.292),(47,.161),(85,.093)]:
        noise=ndimage.map_coordinates(band(f),coords,mode='grid-wrap',order=1)
        ridges+=normalized(abs(noise))*a
    cloud=normalized(cloud-.39*ridges)
    lit=np.zeros_like(curl)
    for step in range(1,9):
        light=ndimage.shift(cloud,(step*.84,-step*.56,step*.31),mode='grid-wrap',order=1)
        lit+=(light-cloud)*(1.22-step*.094)
    rgb=np.stack([cloud,normalized(lit),normalized(roll+.57*curl)],-1)
    pixels=np.uint8(np.clip(rgb*47.3+128,0,255))
    return pixels.reshape(8,12,n,n,3).transpose(0,2,1,3,4).reshape(8*n,12*n,3)

if __name__=='__main__':
    Image.fromarray(texture()).save('public/wild/ash.webp',quality=94,method=6)
