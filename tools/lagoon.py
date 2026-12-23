"""Generate reflected views and a continuous rock-and-sand bed for the camp sea.
The waterline is 0.51 m below the centre of the clearing. Render a ray from
each water surface point, so reflection and shadow start at the correct foot.
No GPU library or rendering engine required on the client beyond Pixi.
"""
from habitat import layout, pigment, profiles
from raylight import *
import argparse, gc
tilt=.63
up=sqrt(1-tilt**2)
level=-.51
def mirror(biome,w,h,dest):
    print('Mirror',biome,flush=True)
    stage=layout(biome)
    V,N,C,I,M=[np.ascontiguousarray(np.concatenate(v)) for v in (stage.v,stage.n,stage.c,stage.f,stage.mat)]
    scene=EmbreeScene()
    triangles=TriangleMesh(scene,V,I)
    ray=vec(0,up,tilt)
    sun=norm(vec(-.85,.29,.94))
    frame=np.zeros((h,w,4),'f')
    for j in range(0,h,48):
        end=min(j+48,h)
        x,y=np.meshgrid(np.arange(w,dtype=F)+.5,np.arange(j,end,dtype=F)+.5)
        p=np.stack((16*(x/w-.5),(-12*(y/h-.5)-level*up)/tilt,x*0+level),-1).reshape(-1,3)
        hit=scene.run(p,np.broadcast_to(ray,p.shape).copy(),output=1)
        valid=hit['primID']>=0
        if not valid.any():continue
        face=I[hit['primID'][valid]]
        u=hit['u'][valid,None];v=hit['v'][valid,None]
        def interp(a):return a[face[:,0]]*(1.-u-v)+a[face[:,1]]*u+a[face[:,2]]*v
        q=p[valid]+ray*hit['tfar'][valid,None]
        n=norm(interp(N))
        n[dot(n,ray)>0]*=-1
        b=interp(C)
        out=frame[j:end].reshape(-1,4)
        lambert=sat(dot(n,sun))[:,None]
        occ=scene.run(q+n*.0005,np.broadcast_to(sun,q.shape).copy(),query='OCCLUDED')<0
        ambient=vec(.39,.46,.56)*(.77+.29*n[:,2:3])
        col=b*(ambient+vec(.72,.64,.47)*lambert*occ[:,None])
        out[valid,:3]=col
        out[valid,3]=255*sat(1.-hit['tfar'][valid]*.109)
    frame[:,:,:3]*=frame[:,:,3:]/255
    frame=gaussian_filter(frame,(w/810,w/1280,0))
    frame[:,:,:3]*=255/np.maximum(.02,frame[:,:,3:])
    save(frame,Path(dest)/('reflection-'+biome.lower()+'.webp'),quality=85,bloom=0,scale=768/w)
    print('Finished',biome,flush=True)

def floor(s,x,y):
    return -.85-.28*noise(np.stack((x,y,x*.51+y),-1).reshape(-1,3),.77).reshape(np.shape(x))-.23*np.sin(.74*y)*np.cos(.81*x)

def setup():
    rng.seed(90773)
    s=Stage()
    u,v=np.meshgrid(np.linspace(-10,10,318),np.linspace(-17,17,336))
    h=floor(s,u,v)
    p=np.stack([u,v,h],axis=-1)
    s.add(p,'f5d9ac',material=7)
    def pos(x,y):return vec(x,y,float(floor(s,A(x),A(y))))
    algae=['457557','8e9445','3c6d63','c8c067']
    rocks=['635e4e','70664b','616254','8d7d5b','968373']
    for k in range(394):
        a=2.4*k
        d=unif(4.78,10.31)
        strand=.29*sin(a*6.0+.48*d)+.31*cos(a*11.-.22*d)
        if strand<-.286 or rand()<.229:continue
        x=cos(a)*d;y=sin(a)*d*.866
        p=pos(x,y)
        for j in range(15):
            v=p+pol(rand()*tau,rand()**.64*.89)
            q=pos(*v[:2])
            rad=.022+.284*rand()**3
            s.ball(q,[rad,rad*.73,rad*.68],pick(rocks),11,rot(Z,a+j),rough=.16,power=.76,material=2)
        if k%3==0:
            for j in range(13):
                a=j*2.4
                base=p+pol(a,unif(.09,.51))
                high=base+pol(a,.22,unif(.19,.48))
                s.tube([base-Z*.16,base+Z*.13,high],[.038,.061,.008],pick(algae),5,material=1)
        if k%6==1:
            c=pick(['c05b39','d97958','f4ae73','c86553'])
            def fan(q,a,height,radius,level):
                tip=q+pol(a,unif(.056,.241),height)
                s.tube([q,(q+tip)*.5+X*.039,tip],[radius,radius*.91,radius*.68],c,6)
                if level:
                    for sign in [-1,1]:fan(tip,a+sign*unif(.32,1.6),height*.55,radius*.7,level-1)
                else:s.ball(tip,radius*.71,c,7)
            for j in range(5):fan(p-Z*.095,j*tau/5,.264,.038,3)
    return s

def bed(w,samples,dest):
    print('Reef surface',flush=True)
    stage=setup()
    frame=lighting(stage,w,w,19,0,.63,samples,light=(-.85,.29,.94),sky='b4fdfa',sun='f8ffe6',key=1.52,fill=.85,ao_radius=.84,soft=.23,ground=pigment('Ocean'))
    save(frame,Path(dest)/'seabed.webp',scale=min(1,1536/w),quality=91,bloom=.028)
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('names',nargs='*')
    parser.add_argument('--bed',action='store_true')
    parser.add_argument('--width',type=int,default=2560)
    parser.add_argument('--samples',type=int,default=40)
    parser.add_argument('--dest',default='public/art')
    args=parser.parse_args()
    if args.bed:bed(args.width,args.samples,args.dest)
    else:
        for name in (args.names or profiles):
            mirror(name,1536,1152,args.dest)
            gc.collect()
