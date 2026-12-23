"""Four seasonal harvests. Raised peel pores, calyxes and translucent leaves."""
from raylight import *
from treasures import inlay
import argparse
def blade(s,p,a,length,color):
    v=pol(a,1)
    n=pol(a+pi/2,1)
    def stem(u):
        return p+v*length*u+Z*(.139*u+.193*sin(pi*u))
    def panel(u,x):
        w=.286*length*(sin(u*pi)**.81)*x
        return stem(u)+n*w-Z*(abs(w)*.27+w*x*.4)+X*(.022*sin(17*u)*x**3)
    s.add([[panel(t,q) for t in np.linspace(0,1,27)] for q in np.linspace(-1,1,13)],color,material=1)
    s.tube([stem(i)+Z*.005 for i in np.linspace(0,1,19)],np.linspace(.021,.002,19),'a8b840',8)
    for j in range(5):
        for sign in (-1,1):
            s.tube([panel(.115+.143*j+.214*x,x*sign)+Z*.005 for x in np.linspace(.008,.86,11)],.005,'8aa23f',6)

def fruit(s,name):
    key=['pear','cherry','sunfruit','squash'].index(name)
    grid=np.random.default_rng(831+key)
    lo=['294079','911334','d7521c','bd4a1c'][key]
    hi=['bcdffa','f13b42','ffb932','f19c35'][key]
    if key==1:
        bunch=[(vec(-.438,-.12,.457),.484),(vec(.52,-.14,.496),.518),(vec(.136,.442,.522),.477)]
    else:bunch=[(vec(0,0,.878 if key==0 else .812),.898 if key==0 else .931)]
    for p,sz in bunch:
        def skin(a,b,lift=0):
            z=np.sin(b)
            f=np.cos(b)
            h=.045*np.cos(9*a+z*.326)*f**2
            crease=np.sin(10*a+z*.422)
            if key==0:
                h=-.214-.28*z+.045*np.sin(7*z)*f
                z=z*1.08
            if key==1:
                z=z*.982-.228*np.exp(-f*f*8)
                h=.034*np.sin(a*2)*f
            if key==2:
                z=z*1.04-.18*np.exp(-f*f*11)
                h=.036*np.sin(7*a)*f
            if key==3:
                z=z*.809-.181*np.exp(-f*f*9)
                h=-.035-.168*np.maximum(.0,1.-np.abs(crease))**1.6
            r=f*(1+h+lift)
            return p+sz*np.stack([r*np.cos(a),r*np.sin(a),z+np.sin(b)*lift],-1)
        a,b=np.meshgrid(np.linspace(0,tau,240),np.linspace(-pi/2,pi/2,138))
        surface=skin(a,b)
        z=np.sin(b)
        m=.52+z*.45+.06*np.sin(3*a+z*6)+grid.random(a.shape)*.048
        c=mix(lo,hi,sat(m)[...,None])
        if key==3:
            mask=np.abs(np.sin(10*a+z*.422))
            c*=.847+.18*mask[...,None]**2
            c=mix(c,'edcb7b',np.maximum(0,mask-.91)[...,None]*4.05)
        s.add(surface,c,material=11 if key==1 else 10)
        if key in (0,2):
            for i in range(228):
                a=unif(0,tau)
                b=unif(-1.19,1.52)
                q=skin(a,b,.001)
                s.ball(q,unif(.008,.017),pick(['edffe9','bcdffb','4663a4'] if key==0 else ['fff4a3','ee831d','fff2a6']),8)
        anchor=skin(0,pi/2)
        aim=vec(.04,.14,1.7 if key==1 else anchor[2]+.306)
        s.tube([anchor+(aim-anchor)*u+X*.093*sin(u*pi)-Z*.037 for u in np.linspace(0,1,18)],np.linspace(.035 if key==1 else .099,.028 if key==1 else .048,18),'785329',10,material=4)
        for j in range(6):
            a=2.4*j
            s.ball(anchor+pol(a,.057,-.008),[.106,.041,.021],'739b31',14,rot(Z,a)@rot(Y,.327),material=1)
        if key!=1 or p[0]<0:
            blade(s,aim-Z*.117,.24,.72,'529338')
            blade(s,aim-Z*.126,3.6,.83,'68af32')
    if key==1:
        for j in range(5):
            a=tau*j/5
            s.ball(aim+pol(a,.139,.09*cos(a)),[.171,.099,.051],'ffd2df',18,rot(X,.71)@rot(Z,a),material=1)
        s.ball(aim+vec(0,-.08,.072),.079,'ffb735',16)
    if key==3:
        s.tube([aim+vec(.163*cos(u),-.063*u,.094*sin(u)) for u in np.linspace(0,tau*1.46,48)],.016,'879030',7)
    xyz=np.concatenate(s.v)
    ys=xyz@vec(0,.39,sqrt(1-.39*.39))
    return max(2*np.max(np.abs(xyz[:,0])),np.ptp(ys))*1.096,(ys.min()+ys.max())*.5
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--size',type=int,default=1080)
    parser.add_argument('--samples',type=int,default=84)
    parser.add_argument('--dest',default='public/art')
    args=parser.parse_args()
    for j,name in enumerate(['pear','cherry','sunfruit','squash']):
        rng.seed(1734+j)
        s=Stage()
        span,center=fruit(s,name)
        side=args.size
        frame=lighting(s,side,side,span,center,.39,args.samples,light=(-.73,-.57,1.32),sky='f3f6ff',sun='fff2df',fill=1.24,key=1.85,ao_radius=.355,soft=.26,ground=inlay)
        save(frame,Path(args.dest)/(name+'.webp'),scale=min(1,456/side),bloom=.135,quality=96)
