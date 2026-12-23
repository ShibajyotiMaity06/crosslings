"""Loop a directional deep-water spectrum over a short repeating interval.
The slope channels carry waves below the radial mesh resolution. The third
channel is a focused-light field formed by refracting a plane of rays and
accumulating their footprints at the bottom of the shallows.
"""
import argparse
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'.cache'/'renderlib'))
import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image


def surface(n):
    rng=np.random.default_rng(2844893)
    length=8.4
    freq=np.fft.fftfreq(n,length/n)*2*np.pi
    kx,kz=np.meshgrid(freq,freq)
    k=np.hypot(kx,kz)
    k[0,0]=1
    wind=(.834*kx+.551*kz)/k
    spread=.13+.87*np.abs(wind)**2.9
    spread[wind<0]*=.076
    # Suppress the large swells handled by geometry and high frequencies
    # too small to filter reliably on a phone.
    p=spread*np.exp(-(6.3/k)**2-((k*.029)**2))/k**3.86
    p[0,0]=0
    initial=(rng.standard_normal(k.shape)+1j*rng.standard_normal(k.shape))*np.sqrt(p*.5)
    rate=np.rint(np.sqrt(9.81*k)*2.2/(2*np.pi))
    def gradients(phase):
        spectrum=initial*np.exp(-1j*phase*rate)
        return tuple(np.fft.ifft2(1j*axis*spectrum).real for axis in (kx,kz))
    x,z=gradients(0)
    gain=.113/np.sqrt(np.mean(x*x+z*z))
    u,v=np.meshgrid(np.arange(n),np.arange(n))
    def flash(x,z):
        # Parallel projection of sunlight through the moving interface.
        px=u+n*.179*x/np.sqrt(1+x*x+z*z)
        pz=v+n*.179*z/np.sqrt(1+x*x+z*z)
        a=np.floor(px).astype(int)
        b=np.floor(pz).astype(int)
        dx=px-a
        dz=pz-b
        f=np.zeros(n*n,dtype='f')
        for k in [0,1]:
            for h in [0,1]:
                w=abs(1-k-dx)*abs(1-h-dz)
                loc=(b+h)%n*n+(a+k)%n
                f+=np.bincount(loc.ravel(),weights=w.ravel(),minlength=n*n)
        return gaussian_filter(f.reshape(n,n),n*.0019,mode='wrap')
    for j in range(32):
        x,z=gradients(2*np.pi*j/32)
        dx=x*gain
        dz=z*gain
        focusing=flash(dx,dz)
        c=np.stack([.5+dx*1.78,.5+dz*1.78,1-np.exp(-focusing*.413)],-1)
        yield Image.fromarray(np.uint8(np.clip(c,0,1)*255+.5))


def bake(args):
    n=192
    atlas=Image.new('RGB',(n*8,n*4))
    for i,frame in enumerate(surface(n*args.aa)):
        tile=frame.resize((n,n),Image.Resampling.LANCZOS)
        atlas.paste(tile,((i%8)*n,(i//8)*n))
    atlas.save(args.path,quality=88,method=6)
    print(args.path,args.path.stat().st_size)


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--aa',type=int,default=4)
    p.add_argument('--path',type=Path,default=Path('public/wild/swell.webp'))
    bake(p.parse_args())
