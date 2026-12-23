"""Rebuild the eight camp maps. The walkable footprint, projection, terrain
anchor, collectible sockets and bridge dock stay in the original game space.
Run tools/materials.py once to populate the local CC0 surface cache.
"""
from raylight import *
from canopy import Crown
import craft
import island as isle
import biomes as bio
import argparse,gc
import os

# Ground, cliff and beach materials, then skylight and key light.
profiles={
 'Jungle':('grass_ground','mossy_rock','coast_sand_01','bfecd7','ffedbb'),
 'Snow':('snow_02','dark_rock_02','snow_02','bcdcff','ffebd2'),
 'Desert':('red_sand','rock_face_03','coast_sand_01','f6ddba','ffe2a0'),
 'Ocean':('coast_sand_01','rock_face_03','coast_sand_01','b5dbff','ffedca'),
 'Volcano':('dark_rock_02','dark_rock_02','dark_rock_02','a2b0eb','ffbe8a'),
 'Mushroom':('mud_forest','mossy_rock','coast_sand_01','b1cbe9','ffdbae'),
 'Sky':('grass_ground','rock_face_03','snow_02','c6e5ff','ffe2db'),
 'Swamp':('aerial_grass_rock','mossy_rock','mud_forest','bee2ce','ffde9e')
}
root=Path(__file__).resolve().parents[1]
@lru_cache(16)
def material(name):
    maps=root/'.cache'/'materials'
    def load(suffix):
        return np.array(Image.open(maps/(name+'_'+suffix+'.jpg')).convert('RGB'))
    return load('diff'),load('nor_gl'),load('rough')[:,:,0]

def pigment(biome):
    turf,cliff,shore,_,_=profiles[biome]
    layers={6:(turf,.33),2:(cliff,.45),7:(shore,.47),4:('pine_bark',1.35)}
    def shade(base,p,n,mat,rough):
        for tag,(texture,hz) in layers.items():
            where=mat==tag
            if not where.any():continue
            d,no,ro=material(texture)
            pos=p[where]; norm0=n[where]
            x,y,z=pos.T
            # Triplanar world coordinates. Keep stratification and grain upright.
            upright=np.argmax(np.abs(norm0),axis=1)
            U=np.where(upright==0,y,x)
            V=np.where(upright==2,y,z)
            u=(U*d.shape[1]*hz).astype('i')%d.shape[1]
            v=(-V*d.shape[0]*hz).astype('i')%d.shape[0]
            c=d[v,u].astype('f')
            r=ro[v,u,None].astype('f')/255
            tilt=no[v,u,:2].astype('f')/127.5-1
            perturb=np.zeros_like(pos)
            perturb[np.arange(len(u)),np.where(upright==0,1,0)]=tilt[:,0]
            perturb[np.arange(len(u)),np.where(upright==2,1,2)]=tilt[:,1]
            n[where]=norm(norm0+perturb*(.66 if tag==2 else .37))
            rough[where]=np.clip(r,.36,.95)
            base0=base[where]
            if tag==6:
                valley=noise(pos,2.5)
                if biome in ['Jungle','Swamp','Sky','Mushroom']:
                    layer=c*vec(.71,1.09,.77)
                    base[where]=base0*.39+layer*.67+valley[:,None]*A([18,20,14])
                elif biome=='Snow':base[where]=.46*base0+.61*c
                elif biome=='Volcano':
                    glow=sat((.035-np.abs(noise(pos,3.5)))*30)
                    base[where]=base0*.36+c*.73+glow[:,None]*vec(146,35,8)
                else:base[where]=base0*.4+c*.68
            elif tag==2:
                v0=.32 if biome not in ['Volcano','Desert'] else .59
                base[where]=base0*v0+c*(1.13-v0)+noise(pos,11)[:,None]*17
            elif tag==7:base[where]=base0*.31+c*.74
            else:base[where]=base0*.57+c*.43
        if biome=='Volcano':
            hot=(mat==5)&(p[:,2]>1.2)&(base[:,0]>base[:,1]*1.35)
            if hot.any():
                grain=sat(.49+.42*noise(p[hot],28)+.27*noise(p[hot],100))
                base[hot]*=(.52+.67*grain)[:,None]
                base[hot,1]*=1.+grain*.49
        water=mat==3
        if water.any():
            rough[water]=.24
            a=noise(p[water],19)
            base[water]*=.87+.21*a[:,None]
            n[water]=norm(n[water]+a[:,None]*A([.22,.12,.09]))
        # Darker, cooler wet stone immediately above the waterline.
        wet=sat((-p[:,2:3]-.16)/.31)
        base*=1-.32*wet
        base=base*(1-wet*.26)+wet*.26*vec(50,153,146)
        rough*=1-.44*wet
        return base,n,rough
    return shade

def grow(scene,kind,x,y,height,angle):
    # Bring the same tree families to the miniature camp. Individual leaves
    # still trace shadows, with fewer terminal shoots at this projection.
    state=rng.getstate()
    sd=int(47617*x+4713*y)%1000000
    rng.seed(sd)
    tree=Crown(kind,sd)
    if kind in ['spruce','fir']:tree.conifer()
    elif kind=='palm':tree.palm()
    else:tree.deciduous()
    gap=5 if kind in ['spruce','fir'] else 2 if kind!='palm' else 1
    tree.stems=[(u,v,w*(1.41 if gap>1 else 1.11),c) for u,v,w,c in tree.stems[::gap]]
    tree.foliage()
    rot0=rot(Z,angle)
    for i,points in enumerate(tree.v):
        scene.v.append(points@rot0.T*height*.1+vec(x,y,-.032))
        scene.n.append(tree.n[i]@rot0.T)
        scene.mat.append(tree.mat[i]);scene.c.append(tree.c[i])
        scene.f.append(tree.f[i]+scene.total)
    scene.total+=tree.total
    rng.setstate(state)

def vegetation(s,biome):
    # Understorey ferns, wiry stems and flower beds are concentrated at
    # the outer contour to keep the characters legible.
    dry=biome in ['Desert','Volcano']
    low=biome in ['Snow','Ocean']
    colors={
        'Jungle':['134c2d','247441','5f9825','8da63d'],
        'Snow':['3c6661','68908b','c5dfea','64878f'],
        'Swamp':['395328','93a156','84933d','556b33'],
        'Mushroom':['235d56','807b68','418256','98905f'],
        'Sky':['44876b','76a786','93bb87','77958c'],
        'Volcano':['632c25','9a462b','583833','de6831'],
        'Ocean':['437531','568c5f','648e32','95b34b'],
        'Desert':['c29b55','987038','62814b','90ae62']
    }[biome]
    n=65 if low else 112 if dry else 256
    for i in range(n):
        a=rand()*tau; r=unif(.71,.96)
        p=pol(a,r*isle.shape(a))*vec(4.13,3.38,0)
        if p[0]>3.1 and -1.1<p[1]<.21:continue
        p[2]=isle.turfheight(*p[:2])-.014
        h=unif(.074,.37)*(1 if p[1]>-.25 else .62)
        for j in range(7):
            phi=2.39*j
            isle.frond(p,phi,h*.76,h*.086,h*unif(1.16,1.96),h*unif(.31,.94),pick(colors))
        if i%4==0 and not dry:
            s.tube([p,p+Z*h*1.14],[.006,.002],colors[0],4,1)
            isle.bloom(p+Z*h*1.14,h*.16,pick(['d6bef3','ffe3b5','eebb88']))
    # At the scale of the dock, pebbles and driftwood catch the sun.
    for j in range(456):
        a=rand()*tau
        p=pol(a,isle.shape(a)*unif(.9,1.0))*vec(4.72,3.97,0)
        size=unif(.012,.109)
        s.ball(p-Z*unif(.25,.35),[size,size*.87,size*.54],pick(isle.stone),8,rough=.15,material=2)
    for j in range(53):
        a=rand()*tau
        p=pol(a,isle.shape(a)*unif(.65,.96))*vec(4.13,3.38,0)
        p[2]=isle.turfheight(*p[:2])+.014
        s.ball(p,vec(.085,.056,.042)*unif(.34,1.2),pick(isle.stone),9,rough=.14,material=2)

class Habitat(Stage):
    def ball(self,p,r,c,n=12,R=None,rough=0,material=0,flat=0,power=1):
        size=float(np.max(r))
        if material==2:
            n=26 if size>.42 else 15 if size>.16 else n
            power=min(power,.72)
            rough=max(.21,rough)
            flat=.36
        if material==6 and size<.22:
            # Moss fringes at the edge bleed into the sand.
            rough=.28
            r=A(r)*vec(1,.96,.74)
        if material==3 and size<.18:
            r=A(r)*vec(.51,.68,.21)
            power=.65;rough=.33
        super().ball(p,r,c,n,R,rough,material,flat,power)
        if material==2 and size>.18:
            v=self.v[-1]
            v[:,2]+=noise(v,8)*.039+noise(v,19)*.014
            v[:,1]+=noise(v,13)*.03
            self.c[-1]=self.c[-1]*(1+noise(v*vec(1,1,7),5)[:,None]*.103)

def thicket(p,s,c):
    for i in range(10):
        a=i*2.39996
        origin=p+pol(a,s*unif(.1,.49),-.05*s)
        q=origin+pol(a,s*.1,s*unif(.4,.78))
        isle.S.tube([origin,q],[.025*s,.008*s],'68532d',4,4)
        for j in range(6):
            t=j/6
            isle.frond(q*(1-t)+origin*t,j*2.4,s*unif(.32,.57),s*.105,.44*s,.31*s,
                       mix(c,'376133',unif(.08,.62)))

def waterfall_fibers(s):
    # Strands break into spray at the ledge and stretch out at the foot.
    for j in range(95):
        lateral=unif(-.53,.53)
        points=[];hues=[];radii=[]
        for t in np.linspace(.14,1,30):
            p=vec(1.37+lateral*(1.04-.12*t)+.037*sin(13*t+j),
                2.385-1.152*t**.58-.033*sin(3*j+5*t),1.99*(1-t**1.76)+.16)
            points.append(p)
            hues.append(mix('6ab9c9','e2ffff',unif(.37,1.)))
            radii.append(unif(.002,.011)*(.53+t))
        s.tube(points,radii,hues,4,3)
        for k in range(5):
            foot=points[-1]+vec(unif(-.19,.19),unif(-.143,.05),unif(-.068,.35)*rand())
            s.ball(foot,unif(.006,.046),'ecffff',7,material=3)
    for i in range(26):
        p=vec(unif(.25,2.49),2.31,unif(1.47,2.06))
        if .92<p[0]<1.91:continue
        for j in range(2):
            isle.plant(p+pol(j*2.39,.11),unif(.14,.32),6,['174c36','729b45','5daa54'])

def mycelium(x,y,h,col):
    p=vec(x,y,-.06)
    tilt=unif(-.22,.23)
    s=isle.S
    path=[p+vec(h*(tilt*t+.046*sin(pi*t)),.04*h*sin(5*t),h*t) for t in np.linspace(0,.85,21)]
    s.tube(path,[h*(.067+.084*(t**2)+.084*(1-t)**5) for t in np.linspace(0,1,21)],'efca9c',24)
    top=path[-1]
    # Wave the gills and paint a finely variegated, weathered cap.
    colors=pick(['c96146','cb7658','ba675f','b06c70','915376','9760a5'])
    a=np.linspace(0,tau,107)
    def cap(u,r):
        width=h*.55*r*(1+.04*sin(6*u)+.045*cos(3*u))
        v=.21*h*(1-r**1.85)+.045*h*sin(3*u)*r+.023*h*cos(7*u)*r
        return top+pol(u,width,v)+Z*tilt*width*cos(u)
    hood=[];pigments=[]
    for r in np.linspace(.001,1,31):
        ring=A([cap(v,r) for v in a])
        hue=mix(colors,'ffc986',r**6*.66)
        hood.append(ring)
        pigments.append(hue*(1+.088*noise(ring,8)+.07*noise(ring,26))[:,None])
    s.add(hood,pigments)
    for j in range(103):
        u=tau*j/103
        s.tube([top-Z*h*.092+pol(u,h*.115),cap(u,.67)-Z*h*.165,cap(u,.984)-Z*h*.009],
            [h*.006,h*.013,h*.008],pick(['fcd6ad','ffdcae','eda67f','f3c596']),5,5 if j%6==0 else 0)
    for j in range(115):
        u=unif(0,tau)
        q=cap(u,sqrt(rand())*.99)
        sz=h*unif(.004,.025)
        s.ball(q,[sz,sz*.74,sz*.56],'fee0b3',8)
    for j in range(21):
        q=cap(j*tau/21,.98)
        for k in range(3):
            s.ball(q-Z*rand()*.15,unif(.008,.029),'f99040',7,material=5)

def sky_court(s):
    for x,y,h in [(-2.57,1.45,3.31),(2.77,1.37,2.72),(-1.31,2.44,1.82)]:
        grow(s,'cloud',x,y,h,unif(.1,tau))
    for i in range(17):
        a=pi*i/16
        q=vec(.34+1.27*cos(a),2.11,.11+2.51*sin(a))
        s.ball(q,[.269,.369,.29],pick(['d9d5b0','b7b9ad','b4bba1']),22,rot(Y,-a),rough=.041,material=2,power=.54)
        s.tube([q-Y*.38,q-Y*.401],[.064,.044],'ffe8a8',7,5)
        if i%3==0:thicket(q+Z*.17,.42,'6cab64')
    for i in range(21):
        a=i*tau/21
        if abs(a-tau)<.57 or a<.55:continue
        p=pol(a,isle.shape(a))*vec(4.17,3.47,0)
        bio.crystal(p-Z*.21,unif(.41,1.08),['7faada','adacdf','9ca6d4','f7cfe7'])
        if i%2==0:isle.garden(p*.88,.52,5)

def layout(biome):
    rng.seed(2409)
    scene=Habitat()
    scene.lamps=[]
    bio.S=isle.S=scene
    bio.ball=isle.ball=scene.ball
    bio.tube=isle.tube=scene.tube
    if biome!='Jungle':isle.grass,isle.stone=bio.palettes[biome]
    else:
        isle.grass=['629445','547e36','8ca942','659237','6c9942']
        isle.stone=['686355','75695e','94836c','86735d','a48b6c']
    isle.terrain(biome)
    isle.shore()
    isle.pier()
    def fir(x,y,h):grow(scene,'fir',x,y,h,unif(0,6))
    def tree(p,h,cols,willow=False):grow(scene,'willow' if willow else 'cloud',p[0],p[1],h,unif(0,6))
    def palm(x,y,h,lean):grow(scene,'palm',x,y,h*1.22,pi if lean<0 else .27)
    bio.fungus=mycelium
    bio.lighthouse=lambda p,h:craft.watch(scene,p,h)
    bio.bushes=isle.bushes=thicket
    bio.fir=fir
    bio.tree=tree
    bio.palm=isle.palm=palm
    if biome=='Jungle':
        isle.cascade()
        waterfall_fibers(scene)
        isle.foliage()
        grow(scene,'kapok',-3.29,.84,2.62,.9)
        grow(scene,'kapok',.12,2.49,2.04,2.74)
        isle.rock(.74,2.53,1.52,[.32,.48,.59],True)
        isle.rock(2.04,2.44,1.49,[.37,.4,.65],True)
        isle.garden(vec(2.04,2.27,1.94),.49,4)
    elif biome=='Sky':sky_court(scene)
    else:
        getattr(bio,biome.lower())()
    if biome=='Desert':grow(scene,'acacia',-.96,1.72,2.52,.73)
    if biome=='Swamp':
        for x,y,h in [(-1.58,2.27,2.73),(1.43,1.92,2.17)]:grow(scene,'willow',x,y,h,1.49)
    if biome=='Volcano':
        grow(scene,'burnt',-3.56,.35,1.91,4.38)
        grow(scene,'burnt',2.64,.75,1.41,.83)
    if biome=='Snow':
        for x,y,h in [(3.14,.64,2.67),(-3.19,.64,2.09)]:grow(scene,'fir',x,y,h,1.41)
    vegetation(scene,biome)
    craft.details(scene,biome)
    return scene

def render(biome,width,samples,dest,preview):
    print('Camp',biome,flush=True)
    scene=layout(biome)
    _,_,_,sky,sun=profiles[biome]
    night=np.empty((width*3//4,width,4),'f')
    frame=lighting(scene,width,width*3//4,12,.8,.63,samples,light=(-.85,.29,.94),sky=sky,sun=sun,evening=night,
        ao_radius=.92,soft=.192,key=1.76,fill=.93,opacity=.92,ground=pigment(biome))
    out=Path(dest)/(biome.lower()+('.png' if preview else '.webp'))
    save(frame,out,scale=1 if preview else 2304/width,bloom=.096,quality=95)
    dusk=Path(dest)/(biome.lower()+'-night'+('.png' if preview else '.webp'))
    save(night,dusk,scale=1 if preview else 1728/width,bloom=.395,quality=92)
    print('Wrote',out,dusk,flush=True)
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('names',nargs='*')
    parser.add_argument('--width',type=int,default=4608)
    parser.add_argument('--samples',type=int,default=128)
    parser.add_argument('--dest',default='public/art')
    parser.add_argument('--preview',action='store_true')
    opt=parser.parse_args()
    if opt.preview and opt.dest=='public/art':opt.dest='.cache/habitat'
    for k in (opt.names or profiles):
        render(k,opt.width,opt.samples,opt.dest,opt.preview)
        gc.collect()
