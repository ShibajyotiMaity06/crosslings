"""Grow distant tree cutouts with the same branching rules as the near meshes."""
from raylight import *
import argparse
from dataclasses import dataclass
species=['spruce','fir','kapok','palm','acacia','willow','cloud','burnt','mushroom']
woods=['674835','554232','715944']
leaves={
 'spruce':['2d604c','345f39','3b6944','587d46','486c35'],
 'fir':['d6f1ff','acd6e7','eef5fc','9fb7cd','41706c'],
 'kapok':['39812d','679637','73a842','2c703c','6eae38'],
 'palm':['66982e','739c36','85b637','458644','9ac44e'],
 'acacia':['999838','b8a646','687636','737a32','a7973f'],
 'willow':['506d30','738535','618742','495931','969d46'],
 'cloud':['feccbd','fff6e7','f0b9ca','e891a3','f9dcd2'],
 'burnt':['a33416','d0571e','c84218','f38932','8b2016'],
 'mushroom':['cc6d54','8b4950','cf775d','a64946','a95d48']
}

class Crown(Stage):
    def __init__(self,kind,seed):
        super().__init__()
        self.kind=kind
        self.near=[]
        self.stems=[]
        self.clusters=[]
        self.rng=np.random.default_rng(seed)
        self.bark='393134' if kind=='burnt' else pick(woods)
    def branch(self,path,width,end=.12):
        positions=A(path)
        radii=width*np.linspace(1,end,len(path),dtype=F)
        self.tube(positions,radii,self.bark,5 if width<.05 else 9,4)
        if width>=.061:self.near.append([positions,radii])
    def leaf_mesh(self,pts,colors):
        # Process whole batches of curved leaves as indexed strips.
        count,rows,cols=pts.shape[:3]
        f=faces(rows,cols)
        idx=(np.arange(count,dtype='i')[:,None,None]*rows*cols+f[None]).reshape(-1,3)
        n=norm(np.cross(np.gradient(pts,axis=2),np.gradient(pts,axis=1)))
        self.f.append(idx+self.total)
        self.v.append(pts.reshape(-1,3))
        self.n.append(n.reshape(-1,3))
        self.c.append(np.broadcast_to(colors,pts.shape).reshape(-1,3))
        self.mat.append(np.broadcast_to(A([1,.69]),(len(idx),2)))
        self.total+=count*rows*cols
    def foliage(self):
        gen=self.rng
        start=A([v[0] for v in self.stems]);end=A([v[1] for v in self.stems])
        radius=A([v[2] for v in self.stems]).reshape(-1,1)
        tint=A([color(v[3]) for v in self.stems])
        for idx in range(0,len(start),1500):
            origins=start[idx:idx+1500];axis=end[idx:idx+1500]-origins
            n=12 if self.kind in ['fir','spruce'] else 8
            count=len(origins)*n
            def random(lo,hi):return gen.uniform(lo,hi,(count,1)).astype('f')
            t=(np.tile(np.arange(n),(len(origins),1)).reshape(-1,1)+random(.05,.8))/n
            t=t.astype('f')
            a=np.repeat(axis,n,0)
            pos=np.repeat(origins,n,0)+a*t
            ax=norm(a)
            # Spiral phyllotaxis along each shoot.
            right=norm(np.cross(ax,np.where(abs(ax[:,2:3])<.96,Z,X)))
            roll=np.cross(ax,right)
            phase=t*(n*2.39996323)+random(-.6,.6)
            radial=roll*np.sin(phase)+right*np.cos(phase)
            length=np.repeat(radius[idx:idx+1500],n,0)*random(.74,1.28)
            conifer=self.kind in ['fir','spruce']
            d=norm(ax*random(.23,.83)+radial+Z*(.06 if conifer else .27))*length
            side=norm(np.cross(d,ax))*length*(.16 if conifer else .27)
            if self.kind=='willow':d-=Z*length*.84;side*=.47
            if self.kind=='acacia':d*=vec(1.1,1.1,.47)
            pts=[]
            for f,w in [(0,.08),(.44,1),(.79,.6),(1,.008)]:
                center=pos+d*f-Z*length*.26*f*f
                pts.append(np.stack([center-side*w,center+side*w],1))
            c=np.repeat(tint[idx:idx+1500],n,0)*random(.83,1.16)
            self.leaf_mesh(np.stack(pts,1),c[:,None,None,:]*A([.6,.93,1,1.19])[None,:,None,None])
    def conifer(self):
        snowy=self.kind=='fir'
        trunk=[Z*t+pol(t*.7,.062*t*.14) for t in np.linspace(0,10,13)]
        self.branch(trunk,.23,.022)
        for i in range(114):
            t=(i+rand()*.84)/114
            h=1.32+8.59*t+unif(-.07,.07)
            angle=2.39996*i+rand()*.24
            reach=(1-t**1.4)*unif(1.16,2.55)+.05
            length=reach*unif(.78,1.1)
            start=Z*h+pol(h*.7,.062*h*.14)
            p=start
            dz=unif(-.51,-.15)+t*.87
            end=pol(angle,length,dz*length)
            self.branch([start,start+end*.52-Z*length*.11,start+end],.069*(1-.76*t))
            branchcol=pick(leaves[self.kind])
            for j in range(19):
                f=.14+.86*j/19
                u=start+end*f-Z*(length*.105*sin(f*pi))
                k=angle+(-1 if j%2 else 1)*unif(.77,1.56)
                spread=length*unif(.29,.52)*(1.1-f*.74)
                v=u+pol(k,spread,unif(-.43,.18)*spread)
                self.stems.append((u,v,.19*(1.2-.78*t),branchcol))
                for l in range(4):
                    a=l*.23+.04
                    q=u*(1-a)+v*a
                    r=q+pol(k+unif(-1.57,1.57),unif(.18,.68)*spread,unif(-.90,.12)*spread)
                    self.stems.append((q,r,.15*(1.16-.64*t),pick(leaves[self.kind]) if not snowy or r[2]>q[2] else branchcol))
    def deciduous(self):
        burnt=self.kind=='burnt'
        flat=self.kind=='acacia'
        root=Z*0
        fork=pol(rand()*tau,unif(.2,.89),unif(2.77,3.7))
        self.branch([root,root*.6+fork*.4+X*.14,fork],.42,.69)
        def branch(p,angle,lvl,radius,length):
            rise=unif(.38,1.36)*(1 if lvl>2 else .71)
            if flat:rise*=.73 if lvl<=3 else 1
            v=pol(angle,unif(.38,1.16)*length,rise*length)
            if p[2]>8.97:v[2]*=.49
            if np.linalg.norm(p[:2]+v[:2])>5.54:v[:2]*=.44
            if flat and p[2]>6.6:v[2]*=.33
            top=p+v
            self.branch([p,p+v*.46+pol(angle+.67,length*.08,-length*.09),top],radius,.59)
            if lvl>0:
                count=3 if lvl>1 else 2
                for j in range(count):
                    branch(top-v*rand()*.27,angle+tau*j/count+unif(-.83,.83),lvl-1,radius*unif(.49,.69),length*unif(.55,.82))
            if lvl==0 or (lvl<3 and not burnt):
                c=pick(leaves[self.kind])
                for j in range(2 if burnt else 12):
                    u=top-v*rand()*.38
                    d=pol(rand()*tau,unif(.22,.69),unif(-.38,.47))
                    if flat:d*=vec(1.6,1.6,.69)
                    if self.kind=='willow':d-=Z*unif(.74,2.66)
                    self.stems.append((u,u+d,unif(.16,.38),c))
        for i in range(5):
            branch(fork-Z*(rand()*.42),i*2.3999,4,.197,unif(1.73,2.46))
        if not flat and not burnt:
            branch(fork,unif(0,tau),4,.218,2.65)
    def palm(self):
        start=vec(0,0,0)
        path=[vec(.79*sin(t*.4),.02*t,t) for t in np.linspace(0,7.29,18)]
        self.branch(path,.24,.62)
        for i in range(52):
            angle=i*2.39996
            t=i/52
            p=path[-1]
            q=pol(angle,unif(2.54,4.22)*(1-.43*t**2),3.94*t-1.68)
            mid=unif(.72,1.38)
            points=[p+q*a+Z*mid*sin(a*pi) for a in np.linspace(0,1,18)]
            self.branch(points,.044)
            c=color(pick(leaves[self.kind]))
            for j in range(13):
                pos=points[j+3]
                v=points[j+4]-pos
                for side in [-1,1]:
                    unit=pol(angle+pi/2*side,1,-.83)*(1-j/16)
                    self.stems.append((pos,pos+unit*.56+v,.23,c))
    def mushroom(self):
        for i in range(4):
            h=unif(3.9,7.1) if i else 9.8
            p=pol(2.4*i,0 if not i else 2.12)
            top=p+pol(2.4*i,.25,h)
            self.tube([p,p+pol(i,.12,h*.12),p+pol(i,.38,h*.42),top-X*.14-Z,top],[.61,.34,.24,.16,.48],'ad9476',18,4)
            for j in range(16):
                a=j*tau/16
                self.tube([p+pol(a,.47),p+pol(i,.25,h*.26)+pol(a,.28),p+pol(i,.38,h*.42)+pol(a,.22)],[.064,.04,.01],'c1a681',5,4)
            r=h*.28
            tint=pick(leaves[self.kind])
            self.ball(top,[r,r,r*.52],tint,32,rough=.08)
            self.ball(top-Z*r*.15,[r*.96,r*.96,r*.36],'f2c597',32,rough=.04)
            for g in range(72):
                a=g*tau/72
                self.tube([top+pol(a,.1,-.58*r),top+pol(a,r*.48,-.49*r),top+pol(a,.92*r,-.21*r)],[.067,.04,.027],'ffbf83',5,5)
            for j in range(49):
                d=r*sqrt(rand())*.92
                self.ball(top+pol(j*2.4,d,.52*r*sqrt(1-(d/r)**2)),[.14,.14,.09],'fcdbae',7)
    def grow(self):
        if self.kind in ['fir','spruce']:self.conifer()
        elif self.kind=='palm':self.palm()
        elif self.kind=='mushroom':self.mushroom()
        else:self.deciduous()
        if self.stems:self.foliage()

def render(kind,index,width,samples):
    seed=6473+index*314
    rng.seed(seed)
    tree=Crown(kind,seed)
    tree.grow()
    frame=lighting(tree,width,width,14,5.68,.049,samples,light=(.67,-.54,.79),key=1.59,fill=.94,ao_radius=2.3,soft=.26)
    return frame

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('names',nargs='*')
    parser.add_argument('--size',type=int,default=2048)
    parser.add_argument('--samples',type=int,default=48)
    parser.add_argument('--preview',action='store_true')
    parser.add_argument('--dest',default='public/wild/trees')
    opt=parser.parse_args()
    for k in (opt.names or species):
        print('Growing',k,flush=True)
        frames=[]
        for i in range(1 if opt.preview else 2):
            f=render(k,i,opt.size,opt.samples)
            frames.append(f)
        if opt.preview:save(frames[0],'.cache/'+k+'.png',bloom=0)
        else:save(np.concatenate(frames,axis=1),opt.dest+'/'+k+'.webp',scale=768/opt.size,bloom=.01,quality=96)
