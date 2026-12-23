"""Miniature tableaus unlocked where two island climates meet.
Run python tools/wonders.py to bake the discovery art offline.
"""
from raylight import *
from treasures import inlay
import argparse

def flower(s,p,size=1):
    for ring in range(3):
        for j in range(10):
            a=tau*j/10+.253*ring
            q=p+pol(a,(.14-.039*ring)*size,(.09+.027*ring)*size)
            s.ball(q,A([.157-.022*ring,.054,.029])*size,pick(['ffa5ca','fff3ee','f9b9e4','e464a3']),16,rot(Z,a)@rot(Y,-.49-.31*ring),material=1)
    for j in range(13):
        s.ball(p+pol(j*2.4,rand()*.045*size,.24*size),size*.018,'ffbc35',10)

def leaf(s,p,reach,dip,a,col,width=.09):
    t,u=np.meshgrid(np.linspace(0,1,23),np.linspace(-1,1,7))
    d=reach*t
    w=width*np.sin(t*pi)**.66
    v=np.stack((d,u*w,np.sin(pi*t)*reach*.24+t*dip+.35*w*u**2),-1)
    s.add(p+v@rot(Z,a).T,col,material=1)

def lily(s,p,sz,c='4e9230'):
    r,u=np.meshgrid(np.linspace(0,1,16),np.linspace(.32,tau,70))
    d=r*(1+.04*np.sin(9*u))
    z=(.022*np.sin(u*6.3)+.036)*r**4-.024*(1-r)
    s.add(p+np.stack([d*np.cos(u),d*np.sin(u),z],-1)*sz,c,material=1)
    for k in range(11):
        a=.4+.51*k
        s.tube([p+pol(a,i*sz,((.022*sin(a*6.3)+.036)*i**4-.024*(1-i))*sz) for i in np.linspace(0,.92,23)],.006*sz,'b8c957',6)

def eyes(s,p):
    r=rot(X,-.35)
    s.ball(p,[.197,.166,.212],'526d21',40,material=10)
    eye=p+r@vec(0,-.103,.034)
    s.ball(eye,[.162,.093,.158],'211c17',38,r,material=11)
    s.ball(eye+r@vec(0,-.052,0),[.143,.067,.148],'d89a34',40,r,material=9)
    for j in range(42):
        a=tau*j/42
        s.tube([eye+r@vec(i*cos(a),-.118+(i-.073)*.38,i*sin(a)) for i in [.076,unif(.09,.135)]],.004,pick(['6b4224','e7d892','eab35b']),5)
    s.ball(eye+r@vec(0,-.106,0),[.12,.04,.059],'111419',48,r,material=11)
    s.ball(eye+r@vec(-.042,-.147,.045),.023,'ffffff',16,material=5)
    s.ball(eye+r@vec(-.087,-.132,.015),.011,'fff9c9',12,material=5)

def giant_frog(s):
    lily(s,vec(.05,.02,.06),1.13)
    flower(s,vec(-.87,-.17,.06),.77)
    for i in range(9):
        a=tau*i/9
        leaf(s,pol(a,.68,.025),.52,.22,a,'306b36',.13)
    s.ball(vec(0,.25,.448),[.67,.72,.465],'577827',54,material=10)
    s.ball(vec(0,-.168,.489),[.573,.54,.469],'ecc173',48,material=10)
    s.ball(vec(0,-.102,.851),[.723,.573,.362],'679933',52,material=10)
    s.ball(vec(0,-.362,.799),[.675,.414,.266],'84b845',54,material=10)
    for k in [-1,1]:
        eyes(s,vec(k*.399,-.435,1.036))
        s.ball(vec(.092*k,-.745,.89),[.017,.013,.017],'304527',18)
        s.ball(vec(.55*k,.24,.36),[.34,.553,.28],'548023',32,rot(Z,k*.36),material=10)
        s.ball(vec(.63*k,.02,.211),[.244,.457,.172],'619637',32,rot(Z,k*.1),material=10)
        hand=vec(.444*k,-.724,.167)
        s.tube([vec(.51*k,-.19,.57),vec(.61*k,-.365,.477),vec(.58*k,-.55,.286),hand],[.19,.148,.125,.08],'87af47',28,material=10)
        for j in range(4):
            toe=hand+vec((j-1.5)*.107,-.139-.061*sin(j*pi/3),-.042)
            s.tube([hand,hand*.46+toe*.54+Z*.03,toe],[.042,.028,.021],'dd8839',14)
            s.ball(toe,[.047,.053,.024],'f2a145',14,material=11)
        for j in range(32):
            a=unif(0,tau)
            z=unif(.28,.81)
            foot=vec(.55*k,.24,.36)+rot(Z,k*.36)@(vec(cos(a)*sqrt(1-z*z),sin(a)*sqrt(1-z*z),z)*vec(.342,.556,.284))
            size=unif(.014,.069)
            s.ball(foot,[size,size,size*.49],pick(['92af36','41551d','896e22']),12)
    xs=np.linspace(-.57,.57,35)
    mouth=[vec(x,-.362-.419*sqrt(1-(x/.675)**2-.15),.698+.033*x*x) for x in xs]
    s.tube(mouth,.012,'46302a',10)
    # Throat folds, gold freckles, and a water lily behind the left brow.
    for j in range(4):
        y=-.14-j*.009
        s.tube([vec(.39*q,y-.526*sqrt(1-(.39*q/.59)**2-.031),.339+j*.054+.07*q*q) for q in np.linspace(-1,1,25)],.009,'c5a05b',8)
    for j in range(50):
        a=unif(0,tau)
        rad=unif(.1,.94)
        s.ball(vec(.723*rad*cos(a),-.102+.573*rad*sin(a),.851+.362*sqrt(1-rad*rad)),unif(.006,.018),'f7c765',9)
    flower(s,vec(-.37,.041,1.071),.56)
    return 2.82,.497,.37

def spring(s,oasis=False):
    # Turquoise mineral shelf with layered calcite at the waterline.
    for i in range(8):
        c=pick(['bd7d46','e6b873','e4b060']) if oasis else pick(['547a7a','527779','429990'])
        s.ball(vec(0,0,.043-i*.015),[1.11-i*.007,.96-i*.007,.111],c,64,rough=.056,material=2)
    a,r=np.meshgrid(np.linspace(0,tau,177),np.linspace(.001,1,46))
    z=.218+.004*np.sin(39*r+.66*np.cos(a*8))
    v=np.stack([np.cos(a)*r*.957,np.sin(a)*r*.793,z],-1)
    pigment=mix('19798c','71efe0',(r**1.8)[...,None])
    s.add(v,pigment,material=3)
    for i in range(21):
        a=tau*i/21
        p=vec(cos(a),sin(a)*.83,.17)
        r=unif(.09,.267) if i>10 else unif(.18,.39)
        c=pick(['9b622d','905329','c78851','c89b51']) if oasis else pick(['303c44','577075','425863','404547'])
        s.ball(p,[.203,r,r],c,26,rot(Z,a),rough=.23,material=2,power=.78)
        if not oasis and i<12:
            s.ball(p+Z*r*.79,[.192,r,.083],'e7eeee',22,rot(Z,a),rough=.17,material=10)
        if rand()<.47:
            for j in range(8):
                leaf(s,p+Z*.11,unif(.083,.25),unif(.073,.34),2.4*j,pick(['8aa847','56862e','345725']),.029)
    for j in range(4):
        p=vec(-.4+.15*j,-.25+.065*j,.217)
        if oasis:lily(s,p+Z*.012,.119)
        else:
            for k in range(3):
                s.tube([p+pol(a,.029+.024*k,.011) for a in np.linspace(0,tau,40)],.004,'95fdf5',7,material=3)
            s.ball(p+Z*.026,unif(.018,.047),'d8faff',18,material=3)
    if oasis:
        flower(s,vec(-.39,-.24,.233),.378)
        for j in range(2):
            base=vec(-.64 if j==0 else .735,.504,.216)
            bend=X*(.266 if j==0 else -.14)
            h=1.31 if j==0 else .791
            for k in range(22):
                m=k/21
                rad=.115-.058*m
                p=base+Z*m*h+bend*m*m
                s.ball(p,[rad,rad,.077],pick(['93522a','df9a50','714229','b77c43']),14,rough=.094,material=4)
            for k in range(13):
                a=k*2.403
                branch=pol(a,1.)
                cross=pol(a+pi/2,1.)
                reach=(.56 if j else .83)*unif(.66,1.063)
                def center(q):
                    return p+branch*reach*q+Z*reach*(1.34*q-1.53*q*q+.038*k*q)
                col=pick(['589233','3f7635','80b43a','428230','447c33'])
                s.tube([center(d) for d in np.linspace(0,1,16)],np.linspace(.023,.003,16),'669434',6,material=1)
                for m in range(16):
                    d=.107+.848*m/16
                    for e in [-1,1]:
                        w=.158*sin(pi*d)**.65
                        tip=center(d+.154)+cross*e*w-Z*.083
                        s.tube([center(d),.5*(center(d)+tip)+Z*.029,tip],[.021,.026,.002],col,6,material=1)
            for k in range(6):
                s.ball(p+pol(2.4*k,.089,-.056-.061*(k%2)),.072,'cc8034',14)
        return 3.05,.741,.418
    for j in range(6):
        height=unif(.457,1.09)
        q=vec(-.56-j*.034,.52,.28)
        tip=q+vec(.116*rand(),.024,height)
        s.tube([q,tip],[.036,.021],'577639',12,material=4)
        for i in range(4):leaf(s,tip-Z*.112,.293,unif(-.11,.174),2.4*i+.5*j,pick(['75b342','317b36']),.037)
    for j in range(4):
        s.ball(vec(.676,.478,.395+j*.156),[.326-j*.048,.246-j*.037,.14-j*.015],['495759','5d6762','475459','6c797c'][j],26,rough=.17,material=2)
    return 2.91,.476,.513

def spores(s):
    s.ball(vec(0,.15,.167),[1.01,.716,.261],'1b444f',40,rough=.27,material=2)
    for j in range(30):
        p=pol(j*2.4,unif(.37,.85),unif(.082,.235))
        size=unif(.083,.221)
        s.ball(p,[size,size,size*.67],pick(['207176','489580','354a5c','675875']),18,rough=.24)
        if j%3:
            for k in range(4):
                leaf(s,p,size*1.6,size*1.16,1.56*k,pick(['4ac2bf','33828b','277170']),size*.37)
    for k,(x,y,height,size) in enumerate([(-.13,.27,1.346,.733),(.553,-.19,.76,.437),(-.425,-.488,.56,.395),(-.84,-.046,.43,.22),(.132,-.54,.38,.146)]):
        p=vec(x,y,.148)
        cap=p+Z*height
        s.tube([p,p+Z*height*.31-X*.065,p+Z*height*.59-X*.05,cap],A([.32,.224,.15,.21])*size,'af9cfa',28)
        for j in range(51):
            a=tau*j/51
            v=[cap+pol(a,d*size,-size*.29*(1-d)) for d in np.linspace(.156,.947,11)]
            s.tube(v,np.linspace(.023,.006,11),pick(['9dfce6','a4edd7','79b4f4']),7,material=5 if j%7==0 else 11)
        a,r=np.meshgrid(np.linspace(0,tau,117),np.linspace(0,1,38))
        def surface(a,r):
            z=(1-r*r)**.654*.62+.042*r*np.sin(9*a)
            return cap+np.stack([r*np.cos(a),r*np.sin(a),z],-1)*size
        c=mix('6942bd' if k%2==0 else 'a73492','2bcedd',(r**5)[...,None])
        s.add(surface(a,r),c,material=11)
        s.tube(surface(a[-1],r[-1]),.016,'7cffef',8,material=5)
        for j in range(65):
            pos=surface(unif(0,tau),rand()**.5*.959)
            s.ball(pos,size*unif(.009,.038),'dcfdef',10,material=5)
    for i in range(57):
        q=pol(i*2.4,unif(.616,1.148),unif(.48,1.963))
        s.ball(q,unif(.007,.033),pick(['7effef','fff3b3','98e0fe']),10,material=5)
    return 2.74,.921,.366

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--dest',default='public/art')
    parser.add_argument('--size',default=1420,type=int)
    parser.add_argument('--samples',default=104,type=int)
    parser.add_argument('names',nargs='*')
    args=parser.parse_args()
    wonders={'frog':giant_frog,'oasis':lambda s:spring(s,True),'spores':spores,'spring':spring}
    for i,name in enumerate(args.names or wonders):
        rng.seed(453+list(wonders).index(name))
        scene=Stage()
        span,center,tilt=wonders[name](scene)
        print(name,flush=True)
        frame=lighting(scene,args.size,args.size,span,center,tilt,args.samples,
            light=(-.73,-.43,.939),sky='e3f0ff',sun='fff2dc',fill=.916,
            key=1.71,ao_radius=.43,soft=.248,ground=inlay)
        save(frame,Path(args.dest)/('secret-'+name+'.webp'),scale=min(1,640/args.size),bloom=.182,quality=96)
