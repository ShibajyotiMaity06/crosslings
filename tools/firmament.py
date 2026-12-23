"""Offline stellar light, absorbing dust lanes and a cratered moon.
The longitude of the galactic strip repeats, latitude covers +/-45 degrees.
All fields are deterministic and generated locally. No external source art.
"""
import argparse, math, sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / '.cache' / 'renderlib'))
import numpy as np
from scipy import ndimage
from PIL import Image

def sat(x):
    return np.clip(x,0,1)
def smooth(x):
    t=sat(x)
    return t*t*(3.-2*t)

def stellar_belt(size,steps):
    start=time.perf_counter()
    rng=np.random.default_rng(74122)
    width=4*size
    y,x=np.mgrid[0:size,0:width].astype('f')
    # The centre of this strip is above and slightly west of the waterfall.
    x=(x+.5)/size-2.
    y=(y+.5)/size-.5
    grids=[rng.normal(size=(67,67,67)).astype('f') for _ in range(3)]
    for i,g in enumerate(grids):
        grids[i]=ndimage.gaussian_filter(g,.57,mode='wrap')
        grids[i]/=np.std(grids[i])
    def cloud(u,v,z,f,j=0):
        period=max(4,round(f*4))
        coords=np.empty((3,*u.shape),'f')
        coords[0]=z*f+13.7
        coords[1]=v*f+29.1
        coords[2]=u*(period/4.)
        # Convert a longitude period into an integer number of grid cells.
        coords[2]%=period
        if period>=67:
            coords[2]*=round(period/67)*67/period
        return ndimage.map_coordinates(grids[j][:,:,:min(period,67)],coords,order=1,mode='grid-wrap',prefilter=False)
    longitude=(x+.112)*math.pi*.5
    longitude2=(x-.053)*math.pi*.5
    bulge=np.exp((np.cos(longitude)-1.)*2.08)
    core=np.exp((np.cos(longitude2)-1.)*24)
    wave=.019*np.sin(longitude*3+.51)+.014*np.cos(longitude*7-.12)
    def field(freq):
        nx=round(4*freq)
        grid=rng.normal(size=(round(freq),nx)).astype('f')
        return ndimage.map_coordinates(grid,[(y+.5)*freq,x*freq],order=3,mode='grid-wrap')
    warp=field(2.4)*.027+field(7)*.014+field(18)*.0055+field(44)*.002
    turn=field(3)*.035+field(9)*.009+field(19)*.005+field(39)*.0021
    u=x+turn
    v=y+wave+warp*.45
    radial=1./(.103+bulge*.223+core*.038)
    fringe=smooth((.458-abs(y))/.21)
    halo=np.exp(-(radial*v)**2*1.43)*fringe
    thin=np.exp(-((v+warp*.33)/(.044+.053*bulge))**2)
    stars=(.19+.77*bulge+.23*core)*halo
    gas=np.zeros((size,width,3),'f')
    column=np.zeros_like(y)
    # Integrate from the back to the eye. Dense lanes extinguish the star
    # forming regions behind them. Use fBm to put wisps on their lit edges.
    for k,z in enumerate(np.linspace(-.43,.43,steps,dtype='f')):
        q=u+z*.12
        t=v-.071*z+.33*warp
        n=cloud(q,t,z,19,0)
        m=cloud(q+n*.009,t+n*.015,z,37,1)
        a=q+.009*n+.004*m
        b=t+.016*m-.013*n
        f=.51*n+.34*m
        amp=.26
        octaves=0
        while 67*2**octaves<size*.87:
            grain=cloud(a,b,z,67*2**octaves,octaves%3)
            f+=amp*(grain*.62+.64*(.55-np.abs(grain)))
            amp*=.72
            octaves+=1
        lanes=smooth((f+.49)*.98)
        dust=thin*np.exp(-((z-.15)*5.5)**2)*lanes**3*89
        cloudstrip=np.exp(-((v+.37*warp)/.163)**2)
        dust+=cloudstrip*lanes**5*14.8
        tau=dust/steps
        trans=np.exp(-tau)
        column+=tau
        scatter=np.exp(-((z+.084)*4.31)**2)
        direct=stars*scatter*(.66+1.44*lanes+.14*n)
        glowing=np.maximum(.0,1.-np.abs(f-.48)*2.13)**2
        hydrogen=glowing*halo*(.48+.54*core)*np.maximum(.0,n+m*.63-.12)**2
        luminous=direct*(1.+1.92*thin)
        cloudlight=cloudstrip*(.39+.58*bulge)*lanes**2
        dark=np.exp(-column*.33)
        gas[:,:,0]=gas[:,:,0]*trans+(.53*luminous+.18*cloudlight+3.68*hydrogen*dark)/steps
        gas[:,:,1]=gas[:,:,1]*trans+(.77*luminous+.37*cloudlight+.77*hydrogen*dark)/steps
        gas[:,:,2]=gas[:,:,2]*trans+(1.43*luminous+1.08*cloudlight+3.1*hydrogen*dark)/steps
        if k==steps-1 or k%max(1,steps//10)==0:
            print('Shell',k+1,'of',steps,round(time.perf_counter()-start,1),'seconds',flush=True)
    broad=ndimage.gaussian_filter(gas,(size*.016,size*.016,0),mode='wrap')
    gas=.72*gas+.4*broad
    gas*=fringe[:,:,None]
    # Fine stars are static so their energy survives minification. The sky
    # shader handles diffraction and the glint of the larger nearby stars.
    freq=(.81*gas[:,:,1]+.15*thin+.11*halo)*fringe
    dust_light=np.zeros_like(gas)
    for i,scale in enumerate((.052,.23,1.11)):
        hits=rng.poisson(freq*(1.6/scale)**.91*(380/size)**2*(.36/(1+i)))
        energy=hits*scale*rng.uniform(.51,1.32,size=y.shape)
        tint=rng.random(size=y.shape)
        dust_light[:,:,0]+=energy*(.61+.71*tint)
        dust_light[:,:,1]+=energy*(.81+.19*tint)
        dust_light[:,:,2]+=energy*(1.73-.95*tint)
    dust_light=ndimage.gaussian_filter(dust_light,(size/1950,size/1950,0),mode='wrap')
    gas+=dust_light*.39
    gas+=.26*ndimage.gaussian_filter(dust_light,(size/174,size/174,0),mode='wrap')
    result=sat(1.-np.exp(-gas*.84))
    return Image.fromarray((np.sqrt(result)*255+.5).astype('uint8'))

def lunar():
    size=1536
    rng=np.random.default_rng(780)
    v,u=np.mgrid[0:size,0:size].astype('f')
    u=(u-size/2.)/(size*.48)
    v=(v-size/2.)/(size*.48)
    def fractal(grid,amp):
        layer=np.zeros_like(u)
        while grid<size:
            layer+=amp*ndimage.zoom(rng.normal(size=(grid,grid)).astype('f'),size/grid,order=3)
            grid*=2
            amp*=.61
        return layer
    geography=fractal(6,.53)
    rock=fractal(48,.47)
    plains=smooth((geography+.14*rock-.12)*2.82)
    albedo=.709-.384*plains+.095*rock+.043*rng.normal(size=rock.shape).astype('f')
    elevation=2.78*rock+geography*13
    # Excavated floors, rampart ejecta and central peaks. A foreshortened
    # crater at the limb is almost an ellipse in the projected disc.
    for i in range(7100):
        rad=(.0008+rng.power(.097)*.029) if i>=22 else .049+rng.random()*.08
        r=math.sqrt(rng.random())
        a=rng.random()*2*math.pi
        x=r*math.cos(a)
        y=r*math.sin(a)
        sag=math.sqrt(1-r*r)
        w=math.cos(a)
        h=math.sin(a)
        def edges(x):
            return slice(max(0,int((x-rad*2.32)*size*.48+size*.5)),
                         min(size,1+int((x+rad*2.32)*size*.48+size*.5)))
        box=edges(y),edges(x)
        dx,dz=u[box]-x,v[box]-y
        norm=(dx*w+dz*h)/max(.2,sag)
        side=dz*w-dx*h
        dist=(np.sqrt(norm**2+side**2)/rad)*(1+.056*rock[box])
        rim=np.exp(-((dist-.95)*6.14)**2)
        bed=smooth((1.1-dist)*3.15)
        peak=np.exp(-(dist**2)*22)
        ejecta=np.exp(-((dist-1.)*2.42)**2)
        if rad>.023:
            rays=(.5+.5*np.sin(np.arctan2(side,norm)*15+2*rock[box]))**4
            ejecta+=smooth((2.35-dist))*rays*(1-bed)*.88
        albedo[box]+=.126*ejecta+peak*.097-bed*.057
        elevation[box]+=size*rad*(.075*rim-.114*bed+.061*peak)
    relief=ndimage.gaussian_filter(elevation,1.3)
    dy,dx=np.gradient(relief)
    detail=np.stack((sat(.5-dx*.52),sat(.5+dy*.52),sat(albedo)),-1)
    return Image.fromarray((detail*255+.5).astype('uint8'))

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--width',type=int,default=5120)
    parser.add_argument('--steps',type=int,default=240)
    parser.add_argument('--dest',default='public/wild')
    parser.add_argument('--skip-belt',action='store_true')
    parser.add_argument('--skip-moon',action='store_true')
    args=parser.parse_args()
    dest=Path(args.dest)
    dest.mkdir(exist_ok=True,parents=True)
    if not args.skip_belt:
        result=stellar_belt(args.width//4,args.steps)
        result.resize((3072,768),Image.Resampling.LANCZOS).save(dest/'starlight.webp',quality=97,method=6)
    if not args.skip_moon:
        lunar().resize((384,384),Image.Resampling.LANCZOS).save(dest/'lunar.webp',quality=98,method=6)
