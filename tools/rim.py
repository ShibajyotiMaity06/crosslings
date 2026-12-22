"""Render the near foliage and distant islets with optical defocus baked in."""
import biomes as bio
import island as isle
from island import *

def reset(skin):
    isle.S=bio.S=Stage()
    isle.ball=bio.ball=isle.S.ball
    isle.tube=bio.tube=isle.S.tube
    isle.grass,isle.stone=bio.palettes.get(skin,(grass,stone))

def export(skin,close):
    # Integrate the blurry foreground/background at render time. Premultiply
    # the colours by coverage so silhouettes stay soft without a dark fringe.
    w,h,span,center,sigma=(448,392,5,.66,5.9) if close else (410,328,6.75,.71,3.3)
    image=isle.S.render(w,h,span=span,center=center,samples=5)
    image[:,:,:3]*=image[:,:,3:]/255
    image=gaussian_filter(image,(sigma,sigma,0))
    image[:,:,:3]*=255/np.maximum(.03,image[:,:,3:])
    name=('leaves' if close else 'reef')+('' if skin=='Jungle' else '-'+skin.lower())
    save(image,'public/art/'+name+'.webp',quality=86)

def front(skin):
    reset(skin)
    p=vec(-2.15,-1.85,0)
    if skin=='Snow':
        bio.fir(-2.47,-1.69,3.47)
        bio.fir(-1.52,-2.07,2.09)
        bio.fir(-.94,-2.18,1.36)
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
        bio.cloud(p,1.85)
        bio.cloud(p+vec(.73,-.5,0),1.46)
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
            bio.fir(.29,.04,2.41)
            bio.fir(-.78,.01,1.52)
        elif skin=='Volcano':
            bio.crystal(p,1.83,['ff6524','ee2733','ff9224','bb2d31'])
            rock(.82,.21,.31,.64)
        elif skin=='Desert':
            bio.cactus(p,1.99)
            bio.cactus(p+X*.76,1.01)
        elif skin=='Ocean':
            bio.coral(p,1.36,'fa7758')
            palm(.56,.31,1.79,.61)
        elif skin=='Mushroom':
            bio.fungus(-.58,.29,1.65,'fa4767')
            bio.fungus(.49,-.37,1.03,'f984fd')
        elif skin=='Swamp':
            bio.tree(vec(.04,0,.06),1.95,['277354','4e972e','56a63b','7ca337'],True)
        else:
            plant(vec(-.48,.1,.13),.81)
            garden(vec(.21,-.24,.25),.68,5)
            palm(.41,.26,1.66,.62)
    export(skin,False)

for skin in sys.argv[1:] or ['Jungle',*bio.palettes]:
    print(skin,flush=True)
    rng.seed(12056)
    front(skin)
    distant(skin)
