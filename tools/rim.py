"""Render the near foliage and distant islets with optical defocus baked in."""
import biomes as bio
import island as isle
from island import *
from habitat import grow,profiles,pigment,Habitat
from raylight import lighting
from scipy.signal import fftconvolve
import argparse

def reset(skin):
    isle.S=bio.S=Habitat()
    isle.ball=bio.ball=isle.S.ball
    isle.tube=bio.tube=isle.S.tube
    isle.grass,isle.stone=bio.palettes.get(skin,(grass,stone))

def export(skin,close):
    # Integrate a disk-shaped aperture over premultiplied linear colours.
    # The edge silhouettes are soft without a dark or blocky matte.
    span,center,radius=(5,.66,.0096) if close else (6.75,.71,.0076)
    w=options.width
    h=round(w*(.875 if close else .8))
    stage=isle.S
    _,_,_,sky,sun=profiles[skin]
    frame=lighting(stage,w,h,span,center,.63,options.samples,light=(-.85,.29,.94),sky=sky,sun=sun,
        ao_radius=.92,soft=.19,key=1.68,fill=.89,opacity=.92,ground=pigment(skin),cut=None if close or skin=='Sky' else -.51)
    if not close:
        # Slightly cooler air between the camera and the distant reefs.
        frame[:,:,:3]=.90*frame[:,:,:3]+.10*vec(122,178,205)
    size=round(radius*w+1)
    x,y=np.meshgrid(np.arange(-size,size+1),np.arange(-size,size+1))
    disk=sat(radius*w+.78-np.hypot(x,y)).astype('f')
    disk=(disk/disk.sum())[:,:,None]
    frame[:,:,:3]=(frame[:,:,:3]/255)**2.2*(frame[:,:,3:]/255)
    blur=fftconvolve(frame,disk,mode='same',axes=(0,1))
    blur[:,:,:3]=sat(blur[:,:,:3]*255/np.maximum(.01,blur[:,:,3:]))**(1/2.2)*255
    name=('leaves' if close else 'reef')+('' if skin=='Jungle' else '-'+skin.lower())
    save(blur,Path(options.dest)/(name+'.webp'),quality=92,scale=min(1,740/w))

def front(skin):
    reset(skin)
    p=vec(-2.15,-1.85,0)
    if skin=='Snow':
        grow(isle.S,'fir',-2.6,-2.3,3.7,.68)
        grow(isle.S,'fir',-.932,-2.4,1.96,.782)
    elif skin=='Desert':
        bio.cactus(p,2.39)
        plant(p+X*.63,1.49,13,['286756','69b073','c7eb76'])
        bloom(p+X*.55+Z,.58,'ff525e')
    elif skin=='Volcano':
        rock(-2.23,-2.04,.01,1.51)
        bio.crystal(p,1.99,['ff4d1e','ffa919','ed2638','ff9e25'])
        bio.crystal(p+X,1.2,['982354','d73742','ff6b2d'])
    elif skin=='Mushroom':
        bio.fungus(-2.5,-1.99,1.92,'ee356b')
        bio.fungus(-1.03,-2.32,1.09,'da55d7')
        plant(p,1.11)
    elif skin=='Sky':
        grow(isle.S,'cloud',-2.24,-2.51,2.94,1.21)
        grow(isle.S,'cloud',-.57,-2.19,1.26,.49)
        plant(p+X,.91,17,['3c9b76','6c9f8b','96c582'])
        for j in range(8):
            q=p+pol(j*2.4,1.15,.65+rand()*.42)
            bloom(q,.26,'ff96b8')
    elif skin=='Ocean':
        bio.coral(p,2.01,'ff5134')
        bio.coral(p+X*.96,1.4,'fa9243')
        plant(p,1.65)
    elif skin=='Swamp':
        for j in range(9):
            q=p+X*unif(-.47,1.04)
            v=q+vec(unif(-.27,.8),0,unif(.83,2.71))
            bio.tube([q,v],.059,'749c32',8)
            bio.ball(v,[.116,.12,.37],'a45822',8)
        plant(p,1.78)
    else:
        for k in range(6):
            a=.1+.235*k
            frond(vec(-2.38,-2.1,.3),a,unif(2.35,4),unif(.4,.64),unif(1.1,2.4),unif(.3,1.46),
                  pick(['41981f','13a858','79b924','279d5b']),True)
        plant(vec(-1.7,-1.4,0),1.45,8)
        garden(vec(-1.76,-1.58,.04),.96,7)
    export(skin,True)

def distant(skin):
    reset(skin)
    if skin=='Sky':
        bio.cloud(vec(0,0,.31),1.72)
        bio.crystal(vec(.31,0,.8),1.69,['ed83ff','68bdfa','cf9cef'])
    else:
        for s in [1.37,1.1,.84,.56,.32,.14]:
            rock(unif(-.76,.79),unif(-.55,.42),-.5,[s,s*.75,s*.85],s>.67 and skin!='Volcano')
        for i in range(8):
            a=rand()*tau
            rock(*list(pol(a,unif(1.26,2),-.49)),unif(.15,.35))
        p=vec(-.28,0,.21)
        if skin=='Snow':
            grow(isle.S,'fir',.29,.04,2.83,.92)
            grow(isle.S,'fir',-.78,.01,2.09,2.81)
        elif skin=='Volcano':
            bio.crystal(p,1.83,['ff6524','ee2733','ff9224','bb2d31'])
            rock(.82,.21,.31,.64)
        elif skin=='Desert':
            bio.cactus(p,1.99)
            bio.cactus(p+X*.76,1.01)
        elif skin=='Ocean':
            bio.coral(p,1.36,'fa7758')
            grow(isle.S,'palm',.56,.31,2.41,.83)
        elif skin=='Mushroom':
            bio.fungus(-.58,.29,1.65,'fa4767')
            bio.fungus(.49,-.37,1.03,'f984fd')
        elif skin=='Swamp':
            grow(isle.S,'willow',.04,0,2.63,.76)
        else:
            plant(vec(-.48,.1,.13),.81)
            garden(vec(.21,-.24,.25),.68,5)
            grow(isle.S,'kapok',.41,.26,2.17,.28)
    export(skin,False)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('names',nargs='*')
    parser.add_argument('--width',type=int,default=1400)
    parser.add_argument('--samples',type=int,default=48)
    parser.add_argument('--dest',default='public/art')
    options=parser.parse_args()
    for skin in options.names or profiles:
        print(skin,flush=True)
        rng.seed(12056)
        front(skin)
        distant(skin)
