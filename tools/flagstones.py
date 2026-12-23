"""Bake the normal slopes and raised lithic flakes of a worn footpath.
Wrap in both axes. The surface shader exposes patches through grass, sand
and earth, and uses a second scale of the same relief for small gravel.
"""
import argparse
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'.cache'/'renderlib'))
import numpy as np
from scipy.ndimage import map_coordinates,gaussian_filter
from scipy.spatial import cKDTree
from PIL import Image

def clip(t):return np.clip(t,0,1)
def curve(t):
    t=clip(t)
    return t*t*(3-2*t)

def pave(n):
    rng=np.random.default_rng(33247)
    scale=np.array([12.2,15.7],dtype='f')
    # Blue-noise centres, plus a few tiny pieces wedged into gaps.
    points=rng.uniform(0,1,(6500,2))*scale
    keep=np.ones(len(points),bool)
    groups=cKDTree(points,boxsize=scale).query_ball_tree(cKDTree(points,boxsize=scale),.553)
    for i,p in enumerate(points):
        if keep[i]:
            keep[groups[i]]=False
            keep[i]=True
    pts=np.concatenate((points[keep],rng.uniform(0,1,(225,2))*scale))
    tree=cKDTree(pts,boxsize=scale)
    coord=np.arange(n,dtype='f')/n
    u,v=np.meshgrid(coord,coord)
    def field(f):
        grid=rng.uniform(-1,1,(f,f)).astype('f')
        return map_coordinates(grid,[u*f,v*f],order=3,mode='grid-wrap')
    def warp():
        return .047*field(18)+.021*field(65)+.01*field(120)+.008*field(278)+.004*field(659)
    x=u*scale[0]+warp()
    z=v*scale[1]+warp()
    floor=np.empty((n,n),'f')
    kind=np.empty((n,n),'i')
    for k in range(0,n,128):
        data=np.stack([x[k:k+128],z[k:k+128]],-1)
        val,ids=tree.query(data,k=3)
        h=val[:,:,1]-val[:,:,0]
        # Round the corners, but leave long, freshly split faces angular.
        floor[k:k+128]=h-.061*np.exp(-(val[:,:,2]-val[:,:,1])*16)
        kind[k:k+128]=ids[:,:,0]
    wet=field(9)
    chips=field(458)
    faults=.53*field(42)+.23*field(167)+.09*chips
    bevel=.032+rng.uniform(.006,.047,len(pts)).astype('f')[kind]
    height=rng.uniform(.68,1.,len(pts)).astype('f')[kind]+.141*wet
    height-=.58*(rng.random(len(pts))[kind]>.86)
    mortar=curve((floor-.013)/bevel)
    # Cleavage, grain and rolled edges end at different depths on each slab.
    fracture=curve((.062-np.abs(faults))/.058)*curve((field(28)+.13)*2.4)
    fleck=curve((.024-np.abs(faults*.7+.11*chips))/.021)
    strata=field(183)*.027+chips*.032+field(1154)*.021
    wear=height*mortar*(.78+.224*curve(floor/.24))+.12*faults
    wear-=.16*fracture+.063*fleck
    wear=gaussian_filter(wear,max(.6,n*.00043),mode='wrap')+strata
    normal=gaussian_filter(wear,max(.52,n*.00031),mode='wrap')
    dx=(np.roll(normal,1,1)-np.roll(normal,-1,1))*(.017*n/12.2)
    dz=(np.roll(normal,-1,0)-np.roll(normal,1,0))*(.017*n/12.2)
    norm=np.sqrt(dx*dx+dz*dz+1.)
    data=clip(np.stack([.5+.5*dx/norm,.5+.5*dz/norm,wear],-1))
    return Image.fromarray((data*255+.5).astype(np.uint8))

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--width',type=int,default=2048)
    parser.add_argument('--output',default='public/wild/flagstones.webp')
    args=parser.parse_args()
    pave(args.width).save(args.output,quality=97,method=5)
