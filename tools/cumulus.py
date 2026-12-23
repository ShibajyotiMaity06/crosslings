"""Bake eight relightable cumulus volumes into a mobile-friendly atlas.
Each tile stores integrated coverage, direct light and skylight, premultiplied.
Run offline. The game applies changing sunlight, phase and wind in the sky pass.
"""
import sys, argparse, time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / '.cache' / 'renderlib'))
import numpy as np
from scipy import ndimage
from PIL import Image

F = np.float32
def sat(x):
    return np.clip(x, 0, 1)

def smooth(x):
    x = sat(x)
    return x*x*(3-2*x)

def lobes(index):
    rng = np.random.default_rng(8946 + index)
    # Each column has a common condensation line, then towers up in the
    # direction of convection. Curved offshoots give the lit side a scalloped edge.
    columns = [
        [(-.62,.19),(-.28,.30),(.07,.42),(.45,.26),(.71,.14)],
        [(-.69,.13),(-.4,.18),(-.13,.25),(.45,.34),(.73,.16)],
        [(-.63,.14),(-.29,.22),(.12,.13),(.67,.12)],
        [(-.6,.25),(-.26,.38),(.02,.24),(.25,.12),(.62,.15)],
        [(-.62,.14),(-.34,.16),(.03,.27),(.28,.31),(.63,.14)],
        [(-.6,.28),(-.21,.22),(.28,.12),(.62,.18)],
        [(-.73,.1),(-.43,.2),(-.05,.17),(.26,.14),(.58,.23)],
        [(-.51,.29),(-.21,.41),(.14,.27),(.43,.19),(.71,.12)],
    ][index]
    parts = []
    for x, r in columns:
        y = .102 + r*.66
        z = rng.uniform(-.11,.11)
        parts.append((x,y,z,r*1.22,r,r*.89))
        for j in range(22):
            a = rng.random()*np.pi*2
            dy = rng.uniform(-.5,.94)
            if j < 4:
                dy = rng.uniform(.28,.86)
            rad = (1-dy*dy)**.5
            w = r*(.34+rng.random()*.45)
            q = rng.uniform(.67,.96)
            px = x + np.cos(a)*rad*r*1.08*q
            py = y + dy*r*q
            pz = z + np.sin(a)*rad*r*.99*q
            parts.append((px,py,pz,w*1.03,w,w*1.06))
            for _ in range(6):
                d = rng.normal(size=3)
                d /= np.linalg.norm(d)
                sub = w*rng.uniform(.24,.57)
                parts.append((px+w*d[0]*.91, py+w*d[1]*.86, pz+w*d[2]*.97, sub,sub*1.03,sub))
    return parts

def bake(index, h, depth):
    start = time.perf_counter()
    parts = lobes(index)
    rng = np.random.default_rng(4230+index)
    fields = rng.normal(size=(3,76,76,76)).astype(F)
    # Coordinates in units of the volume's height. Keep an empty border
    # so mip filtering won't draw an adjacent cloud over the peaks.
    w = h*2
    x = np.linspace(-1,1,w,dtype=F)[None,:]
    y = np.linspace(0,1,h,dtype=F)[:,None]
    top = smooth((.975-y)/.107)
    side = smooth((.986-np.abs(x))/.093)
    base = .084+.017*np.sin(x*9+index)-.02*x
    dz = 1.52 / depth
    def blank(): return np.zeros((h,w), dtype=F)
    tau = blank()
    trans = blank()
    solar = blank()
    skylight = blank()
    sx, sy = -.77, .78
    offset = (-sy*dz*h,-sx*dz*h)
    for k in range(depth):
        z = .76 - (k+.5)*dz
        # Accumulate smooth unions only in a box enclosing the lobe.
        envelope = blank() - .23
        for cx,cy,cz,rx,ry,rz in parts:
            d2 = ((z-cz)/rz)**2
            if d2 > 2.3:
                continue
            x0 = max(0,int((cx+1-1.49*rx)*h))
            x1 = min(w,int((cx+1+1.49*rx)*h)+1)
            y0 = max(0,int((cy-1.49*ry)*h))
            y1 = min(h,int((cy+1.49*ry)*h)+1)
            if x1 <= x0 or y1 <= y0:
                continue
            patch = envelope[y0:y1,x0:x1]
            a = (x[:,x0:x1]-cx)/rx
            b = (y[y0:y1]-cy)/ry
            dist = (1 - np.sqrt(a*a+b*b+d2)) * ry
            blend = np.maximum(.0,.036-np.abs(dist-patch))
            patch[:] = np.maximum(patch,dist) + blend*blend*6.94
        # Use the upper atmosphere gradients to erode the overlapping
        # lobes. Coordinates are continuous from slice to slice.
        yy,xx = np.where((envelope>-.104)&(y>.019)&(y<.975)&(np.abs(x)<.986))
        layer = blank()
        if len(xx):
            u = x[0,xx]
            v = y[yy,0]
            def sample(j, a,b,c):
                return ndimage.map_coordinates(fields[j], [a,b,c], mode='grid-wrap',
                                               order=1,prefilter=False)
            depth_pos = np.full(len(u),z,dtype=F)
            a = sample(0,u*6.1,v*6.3,depth_pos*6.6)
            b = sample(1,u*8.1,v*7.4,depth_pos*8.9)
            c = sample(2,u*7.4,v*6.8,depth_pos*7.6)
            u += a*.022
            v += b*.023
            depth_pos += c*.026
            turbulent = a*.016+.012*b
            amp = .025
            f = 12.
            while f<h*.81:
                q = sample(2,u*f,v*f,depth_pos*f)
                turbulent += amp*(.43-np.abs(q))
                amp *= .59
                f *= 2.12
                u, v = (u*.8-v*.6+.2),(v*.8+u*.6)
            de = envelope[yy,xx]+turbulent-.024
            lower = y[yy,0]-base[0,xx]+.019*c+.34*turbulent
            layer[yy,xx] = (smooth((de+.019)/.061)*smooth((lower+.012)/.084)*
                            side[0,xx]*top[yy,0]*smooth((.74-abs(z))/.08))
        # Back to front compositing. The previous slice carries the integrated
        # light path from the sun, including transmission through other towers.
        tau = ndimage.shift(tau, offset, order=1, mode='constant',prefilter=False)
        od = layer * dz*31
        t = np.exp(-od)
        solar_optical = tau+od*.74
        direct = np.exp(-solar_optical*.79)
        multiple = np.exp(-solar_optical*.116)
        overhead = np.cumsum(layer[::-1],axis=0)[::-1] * (9/h)
        ambient = np.exp(-overhead*.51)
        source = direct*.79+multiple*.21
        solar = solar*t+source*(1-t)
        skylight = skylight*t+(.28*multiple+.72*ambient)*(1-t)
        trans = trans*t+(1-t)
        tau += od*1.48
    data = sat(np.stack([trans,solar,skylight],-1))
    print('Cloud',index, h,depth,'in',round(time.perf_counter()-start,2),'seconds',flush=True)
    return np.flipud((data*255+.5).astype(np.uint8))

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--size',type=int,default=1024)
    p.add_argument('--depth',type=int,default=576)
    p.add_argument('--indices',type=int,nargs='+',default=list(range(8)))
    p.add_argument('--folder',default='.cache/cumulus')
    p.add_argument('--assemble',action='store_true')
    p.add_argument('--output',default='public/wild/cumulus.webp')
    args=p.parse_args()
    dest=Path(args.folder)
    dest.mkdir(exist_ok=True,parents=True)
    def part(i):return dest/f'sky-{i}.png'
    if args.assemble:
        atlas=Image.new('RGB',(4096,1024))
        for i in range(8):
            tile=Image.open(part(i))
            atlas.paste(tile.resize((1024,512),Image.Resampling.LANCZOS),((i%4)*1024,(i//4)*512))
        atlas.save(args.output,quality=96,method=6)
    else:
        for i in args.indices:
            data=bake(i,args.size,args.depth)
            Image.fromarray(data).save(part(i))
            a,d,s=np.moveaxis(data/255.,-1,0)
            rgb=(1-a[...,None])*[.052,.258,.55]+a[...,None]*[.19,.29,.45]+d[...,None]*[1.6,1.5,1.3]+s[...,None]*[.4,.42,.47]
            Image.fromarray((np.clip(rgb,0,1)**.49*255).astype(np.uint8)).save(dest/f'lit-{i}.jpg',quality=96)
