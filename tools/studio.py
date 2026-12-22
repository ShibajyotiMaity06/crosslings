"""Crosslings miniature renderer. All meshes and materials are constructed in code.
Coordinate system is Z-up, +Y away from the viewer. Orthographic, tilted camera.
No external models or textures. Outputs are baked art for PixiJS, not a runtime dependency.
"""
from pathlib import Path
import math, random, sys, time
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'.cache'/'renderlib'))
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from embreex.rtcore_scene import EmbreeScene
from embreex.mesh_construction import TriangleMesh
from math import sin,cos,pi,tau,sqrt
from functools import lru_cache
rng=random.Random(12056)
rand=rng.random
unif=rng.uniform
pick=rng.choice
F=np.float32
A=lambda x:np.asarray(x,dtype=F)
def dot(a,b):return np.sum(a*b,axis=-1)
def norm(v):return v/np.maximum(np.sqrt(dot(v,v))[...,None],1e-8)
def vec(x,y,z):return A([x,y,z])
Z=vec(0,0,1)
X=vec(1,0,0)
Y=vec(0,1,0)
def pol(a,d,z=0):return vec(d*cos(a),d*sin(a),z)
def rot(axis,a):
    x,y,z=norm(A(axis))
    c=cos(a);s=sin(a)
    return np.eye(3,dtype=F)*c+(1-c)*np.outer([x,y,z],[x,y,z])+s*A([[0,-z,y],[z,0,-x],[-y,x,0]])
@lru_cache(None)
def rgb(hex):return A(list(bytes.fromhex(hex)))
def color(c):return rgb(c) if isinstance(c,str) else A(c)
def mix(a,b,t):return color(a)*(1-t)+color(b)*t
def sat(v):return np.clip(v,0,1)
def noise(p,scale):
    a,b,c=(p*scale).T
    c=c+.36*np.sin(a*.63-b)
    b=b+.48*np.sin(a*.56-b*.32)
    a=a+.65*np.sin(b*.68+c)
    return (np.sin(a+np.cos(1.7*b)+np.sin(2*c))*np.sin(b+.8*c+np.cos(a*1.37))+.65*np.sin(c+b*1.7-a*1.4)+.4*np.sin(2*b+3*a+c))/2.05

@lru_cache(None)
def faces(m,n):
    i=np.arange(m*n,dtype='i').reshape(m,n)
    x=i[:-1,:-1].ravel()
    return np.stack([x,x+1,x+n,x+1,x+n+1,x+n],-1).reshape(-1,3)
@lru_cache(None)
def sphere(n):
    t,u=np.meshgrid(np.linspace(0,tau,n+1,dtype=F),np.linspace(-pi/2,pi/2,n//2+1,dtype=F))
    return np.stack([np.cos(u)*np.cos(t),np.cos(u)*np.sin(t),np.sin(u)],-1)
class Stage:
    def __init__(self):
        self.v=[];self.n=[];self.c=[];self.f=[];self.mat=[];self.total=0
    def add(self,v,c,n=None,material=0,smooth=1):
        v=A(v)
        h,w=v.shape[:2]
        if n is None:
            dv,du=np.gradient(v,axis=(0,1))
            n=norm(np.cross(du,dv))
        f=faces(h,w)
        self.f.append(f+self.total)
        self.v.append(v.reshape(-1,3))
        self.n.append(n.reshape(-1,3))
        self.c.append(np.broadcast_to(color(c),v.shape).reshape(-1,3))
        self.mat.append(np.broadcast_to(A([material,smooth]),(len(f),2)))
        self.total+=w*h
    def ball(self,p,r,c,n=12,R=None,rough=0,material=0,flat=0,power=1):
        q=sphere(n)
        m=q
        if power!=1:m=np.sign(q)*np.abs(q)**power
        if rough:
            a,b,d=np.moveaxis(q,-1,0);phase=rand()*7
            m=m*(1+rough*(np.sin(4*a+phase+b)*np.cos(5*b+phase-d)*.7+.5*np.sin(3*d+phase-2*b+3*a)))[...,None]
        v=m*A(r)
        normal=norm(q/A(r))
        if R is not None:
            v=v@R.T;normal=normal@R.T
        self.add(v+A(p),c,normal,material,1-flat)
    def tube(self,path,radii,c,n=10,material=0,flat=0):
        path=A(path)
        if np.isscalar(radii):radii=[radii]*len(path)
        tang=norm(np.gradient(path,axis=0))
        axis=[X,Y,Z][np.argmax(np.min(np.linalg.norm(np.cross(tang[:,None],A([X,Y,Z])[None]),axis=2),axis=0))]
        right=norm(np.cross(tang,axis))
        forward=norm(np.cross(tang,right))
        a=np.linspace(0,tau,n+1,dtype=F)[None,:,None]
        dirs=right[:,None,:]*np.cos(a)+forward[:,None,:]*np.sin(a)
        v=path[:,None]+dirs*A(radii)[:,None,None]
        if not isinstance(c,str) and np.ndim(c)==2:c=np.asarray(c)[:,None]
        self.add(v,c,dirs,material,1-flat)
    def render(self,width=960,height=720,span=12,center=.8,tilt=.63,samples=5,seed=1,cut=-.51):
        before=time.perf_counter()
        V,N,C,I,M=[np.ascontiguousarray(np.concatenate(xs)) for xs in (self.v,self.n,self.c,self.f,self.mat)]
        print(width,height,'vertices',len(V),'faces',len(I),flush=True)
        scene=EmbreeScene()
        mesh=TriangleMesh(scene,V,I)
        cam=vec(0,-sqrt(1-tilt*tilt),tilt)
        up=vec(0,tilt,sqrt(1-tilt*tilt))
        sun=norm(vec(-.62,-.35,1.07))
        gen=np.random.default_rng(seed)
        def jitter(n):return gen.uniform(-1,1,n).astype('f')
        tile=max(16,int(210000/width))
        image=np.zeros((height,width,4),'f')
        for y0 in range(0,height,tile):
            y1=min(height,y0+tile)
            x,y=np.meshgrid(np.arange(width,dtype=F)+.5,np.arange(y0,y1,dtype=F)+.5)
            start=(X*(x.reshape(-1,1)-width/2)*span/width+up*((height/2-y.reshape(-1,1))*span/width+center)+cam*30)
            hit=scene.run(start,np.broadcast_to(-cam,start.shape).copy(),output=1)
            visible=(hit['primID']>=0)
            if not visible.any():continue
            p=start[visible]-cam*hit['tfar'][visible,None]
            idx=hit['primID'][visible];f=I[idx]
            u=hit['u'][visible,None];v=hit['v'][visible,None]
            def interp(a):return a[f[:,0]]*(1-u-v)+a[f[:,1]]*u+a[f[:,2]]*v
            mat=M[idx,0]
            smooth=M[idx,1:2]
            face=norm(hit['Ng'][visible]);face[dot(face,cam)<0]*=-1
            normal=norm(interp(N))
            normal[dot(normal,face)<0]*=-1
            normal=norm(smooth*normal+(1-smooth)*face)
            base=interp(C)
            count=len(idx)
            # Shift off the facets before secondary rays. Hemisphere visibility
            # approximates skylight and contact shadows at two spatial scales.
            origin=p+face*.0015
            shadow=np.zeros(count,'f');ao=shadow.copy()
            for s in range(samples):
                jittered=norm(sun+.155*jitter((count,3)))
                shadow+=scene.run(origin,jittered,query='OCCLUDED')<0
                hemi=norm(normal+norm(jitter((count,3))))
                dist=scene.run(origin,hemi,query='DISTANCE')
                ao+=sat(dist/(.25 if s%2==0 else .96))
            ao=ao[:,None]/samples
            shadow=shadow[:,None]/samples
            var=noise(p,5)*.035+noise(p,23)*.024+noise(p,59)*.017+jitter(count)*.019
            base=base*(1+var[:,None])
            # Material 1 foliage, 2 rock, 3 water, 4 wood, 5 luminous, 6 turf, 7 sand.
            leaves=(mat==1)[:,None]
            turf=(mat==6)[:,None]
            wood=(mat==4)[:,None]
            rock=(mat==2)[:,None]
            water=(mat==3)[:,None]
            lum=(mat==5)[:,None]
            sand=(mat==7)[:,None]
            base*=1+(noise(p,10)*.064+noise(p,37)*.065+jitter(count)*.045)[:,None]*(turf+.55*rock+.42*sand)
            base*=1+(.085*np.sin(173*p[:,2]+noise(p,9)*3)+.06*noise(p,16))[:,None]*wood
            key=dot(normal,sun)[:,None]
            wrap=sat(.22+.78*key)
            sky=(.55+.45*normal[:,2:3])
            facing=sat(dot(normal,cam))[:,None]
            rim=(1-facing)**3
            # Icy sky fill, amber sun, bounced light from warm ground.
            amb=(A([.46,.57,.74])*(.61+.39*sky)+A([.24,.14,.06])*(1-sky))*(.48+.52*ao)
            direct=wrap*shadow*A([.69,.6,.43])*(.77+.23*ao)
            diffuse=amb+direct
            trans=leaves*(.15+.29*sat(-key))*shadow
            half=norm(sun+cam)
            spec=sat(dot(normal,half))[:,None]**(20+water*36)
            result=base*diffuse+trans*A([105,116,22])
            result*=1-turf*A([.045,.122,.095])
            result+=rim*(.35+.65*sky)*ao*A([38,48,52])
            result+=spec*(24+leaves*28+water*115)*shadow
            result+=lum*base*.45
            # Lower coast fades into shallow water.
            fade=sat((cut+.16-p[:,2:3])/.22)
            result=result*(1-.56*fade)+.56*fade*A([58,211,205])
            result+=sat((p[:,2:3]+.3)/5)*A([9,6,1])
            result=(result-100)*1.055+100
            out=image[y0:y1].reshape(-1,4)
            out[visible,:3]=result
            out[visible,3]=255*sat((p[:,2]-cut+.035)/.055)
        print('rendered',round(time.perf_counter()-before,2),'seconds',flush=True)
        return image

def save(frame,name,quality=92,scale=1,bloom=.09):
    result=frame[:,:,:3]
    alpha=frame[:,:,3:]
    bright=np.maximum(result-189,0)*(alpha/255)
    result+=gaussian_filter(bright,(max(1,len(frame)/220),)*2+(0,))*bloom
    frame[:,:,:3]=result
    image=Image.fromarray(np.clip(frame,0,255).astype('uint8'))
    if scale!=1:
        image=image.resize((int(image.width*scale),int(image.height*scale)),Image.Resampling.LANCZOS)
    path=Path(name);path.parent.mkdir(parents=True,exist_ok=True)
    image.save(path,quality=quality,method=4)
