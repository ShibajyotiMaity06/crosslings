"""Create the distant mountain belt from a polar height field.
R,G are the two local surface gradients. B is exposure to the sky. The
lossless alpha channel is elevation, including the submerged apron.
"""
from pathlib import Path
import argparse
import sys
import time

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / '.cache' / 'renderlib'))
import numpy as np
from scipy import ndimage
from PIL import Image

def sat(x): return np.clip(x,0.,1.)
def ease(x):
    x = sat(x)
    return x*x*(3-2*x)

def range_data(w,h,iterations):
    rng = np.random.default_rng(320498)
    # The U seam faces south. Generate in kilometres near a mean radius
    # and close all scales of the noise across that meridian.
    x=np.broadcast_to((np.arange(w,dtype='f')/w-.5)*11200,(h,w)).copy()
    z=np.broadcast_to(np.linspace(0,1540,h,dtype='f')[:,None],(h,w)).copy()
    def field(span,u=x,v=z):
        m=max(4,int(11200/span))
        sz=11200/m
        n=max(5,int(2600/sz))
        grid=rng.uniform(-1,1,(n,m)).astype('f')
        return ndimage.map_coordinates(grid,[(v+510)/sz,(u+5600)/sz],order=3,mode='grid-wrap')
    warp=field(335)
    crinkle=field(95)
    u=x+warp*109+crinkle*24
    v=z+field(448)*105+field(150)*31
    # Each buttress has its own weathered flank and jagged central tooth.
    crest=np.full((h,w),-38,dtype='f')
    for j,(a,b,c,d,e) in enumerate([
        (-5480,1070,300,750,530),(-4600,865,340,695,510),
        (-3610,1060,570,1010,859),(-3250,824,346,540,500),
        (-2700,945,594,947,770),(-2080,1214,535,711,644),
        (-1460,1070,687,780,718),(-940,944,469,580,450),
        (-258,1192,683,916,703),(-31,1288,530,679,545),
        (466,989,607,750,652),(1164,1209,758,1070,740),
        (1668,880,498,691,600),(2445,883,357,643,545),
        (2914,1212,342,606,679),(3901,1000,310,555,471),
        (4711,844,276,471,586)]):
        selected=np.abs(x[0]-a)<d*1.8+340
        dx=(u[:,selected]-a)/d
        dz=(v[:,selected]-b)/e
        lean=dx+(.34 if j%2 else -.38)*dz
        radius=np.sqrt(lean*lean+dz*dz)
        spire=(1.-radius)*c
        crest[:,selected]=np.maximum(crest[:,selected],spire)
    lines=field(570,u,v)
    plateau=66+120*lines+72*warp
    ridge=np.maximum(crest,plateau)
    # Foothills and marine stacks in the foreground. Leave open passages
    # between groups so that the outer archipelago meets the sea.
    shoulder=258-abs(v-394)*.9+warp*176+crinkle*31
    shoulder-=100+140*ease((abs(x)-2040)/2000)
    ridge=np.maximum(ridge,shoulder)
    y=np.maximum(ridge,-39)
    amp=ease((y+40)/246)
    fold=np.zeros_like(y)
    a=105.
    for span in [174,87,45,22,11,5.7,3.4]:
        t=field(span,u+fold*.29,v*.63+fold*.086)
        band=(.42-np.abs(t))
        fold+=a*band
        a*=.536
    y+=(fold+26*crinkle-19)*(.34+.72*amp)
    y-=155*ease((153-v)/144)
    y-=426*ease((z-1340)/190)
    y=np.maximum(y,-40)
    # Route run-off down the steepest neighbour. Only a fraction of the
    # transported sediment settles in-place. Re-route periodically as the
    # gullies deepen. Work on one direction at a time to bound peak memory.
    cell_x=11200/w
    cell_z=1540/h
    for step in range(iterations):
        if step%4==0:
            slope=np.zeros_like(y)
            index=np.arange(y.size,dtype=np.int32).reshape(y.shape)
            target=index.copy()
            for a,b in [(-1,0),(1,0),(0,1),(0,-1),(-1,-1),(-1,1),(1,-1),(1,1)]:
                diff=(y-np.roll(y,(a,b),axis=(0,1)))/np.hypot(a*cell_z,b*cell_x)
                m=diff>slope
                slope[m]=diff[m]
                target[m]=np.roll(index,(a,b),axis=(0,1))[m]
            target[[0,-1]]=index[[0,-1]]
            flux=np.ones_like(y)
            for k in range(19):
                downstream=np.bincount(target.ravel(),weights=flux.ravel(),minlength=y.size)
                flux=1+.963*downstream.reshape(y.shape).astype('f')
            incision=np.minimum(np.sqrt(flux)*slope,23.)
        y-=incision*(.084*cell_x)*ease((y+15.)/85.)
        # Thermal weathering limits narrow spikes while retaining arêtes.
        y+=.235*(ndimage.gaussian_filter(y,.72,mode='wrap')-y)
    y=y*(ease(z/138.)*ease((1540-z)/85.))-40*(1-ease(z/138.)*ease((1540-z)/85.))
    dy,dx=np.gradient(y,cell_z,cell_x)
    horizon=np.zeros_like(y)
    for r in [3,9,24,69]:
        horizon+=(y-ndimage.gaussian_filter(y,r,mode='wrap'))/(r*cell_z)
    print('Height distribution',np.percentile(y,[1,25,50,75,90,98,99.5,100]),flush=True)
    data=np.stack([.5+np.arctan(dx)/np.pi,.5+np.arctan(dy)/np.pi,.64+horizon*.37,(y+54)/850],-1)
    return (sat(data)*255+.5).astype(np.uint8)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--width',type=int,default=4096)
    p.add_argument('--height',type=int,default=448)
    p.add_argument('--cycles',type=int,default=16)
    p.add_argument('--output',default='public/wild/outer.webp')
    args=p.parse_args()
    start=time.perf_counter()
    tile=range_data(args.width,args.height,args.cycles)
    Image.fromarray(tile).save(args.output,quality=93,method=5)
    print('Wrote',args.output,round(time.perf_counter()-start,2),'s')
