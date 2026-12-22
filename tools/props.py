"""Individual collectible and building pieces, in the same light and projection as the island."""
import island as land
from island import *
def egg(k):
    # A softly speckled shell with raised champagne-gold piping.
    col=['ff9661','4be2c9','b696fd'][k]
    color2=['eb4552','137ba5','7b37c3'][k]
    tint=['fff4c8','e3fff0','fff1fa'][k]
    def surface(t,z,inflate=0):
        r=(.83-.14*z)*np.sqrt(1-z*z)+inflate
        return np.stack([r*np.cos(t),r*np.sin(t),1.06+z*1.06+0*t],-1)
    t,z=np.meshgrid(np.linspace(0,tau,161),np.linspace(-1,1,89))
    v=surface(t,z)
    border=-.18+.078*np.sin(t*(7+k)+.7)
    c=mix(col,tint,(.39*(z+1))[...,None])
    c=np.where((z<border)[...,None],mix(color2,col,((z+1)*.8)[...,None]),c)
    c=np.where((z<border-.32)[...,None],rgb(color2),c)
    c=np.where(((z>border-.17)&(z<border-.131))[...,None],rgb(tint),c)
    c*=np.random.default_rng(k).uniform(.975,1.025,z.shape)[...,None]
    S.add(v,c)
    for off in [0,-.32]:
        tube(surface(t[0],border[0]+off,.012),.018,'ffbf35',8)
    for i in range(17):
        a=i*tau/17
        d=.06*sin(a*(7+k)+.7)
        center=surface(a,-.39+d)
        ball(center,.068 if i%2 else .052,'ffd55d' if i%2 else tint,10)
    for i in range(26):
        a=i*2.4
        z=.04+rand()*.903
        if abs(cos(a))<.54 and sin(a)<0 and z<.72:continue
        p=surface(a,z)
        ball(p,unif(.022,.083),pick([tint,col,'fffadc']),10)
    p=vec(0,-.733,1.45)
    R=rot(X,-.46)
    ball(p,[.319,.086,.319],'f39626',32,R)
    ball(p+R@vec(0,-.032,0),[.29,.074,.29],'ffdd58',32,R)
    ball(p+R@vec(0,-.054,0),[.25,.065,.25],color2,32,R)
    center=p+R@vec(0,-.103,0)
    if k==0:
        for sign in [-1,1]:
            ball(center+vec(sign*.055,0,0),[.087,.047,.155],tint,16,R@rot(Y,sign*.69))
    if k==1:
        for j in [-1,1]:
            tube([center+R@vec(x,0,.055*j+.026*sin(21*x)) for x in np.linspace(-.172,.172,19)],.029,tint,7)
    if k==2:
        for j in range(4):
            a=pi*j*.5
            ball(center+R@vec(.074*sin(a),0,.074*cos(a)),[.057,.043,.117],tint,12,R@rot(Y,a))
def berries():
    bushes(vec(0,0,.13),.82,'41a342')
    plant(vec(0,0,.05),.96,11)
    for dx,dy,h in [(-.44,-.26,.63),(.33,-.51,.54),(.19,.04,.91),(-.18,-.44,.89),(.51,.13,.64)]:
        p=vec(dx,dy,h)
        for j in range(10):
            a=tau*j/5
            q=p+pol(a,.124 if j<5 else .105,0 if j<5 else -.115)
            ball(q,.113,pick(['ee1844','ff443c','eb1341','ed0351']),10)
        ball(p-Z*.171,.123,'d61754',10)
        ball(p+Z*.046,.116,'ff5772',10)
        for j in range(4):
            a=j*2.4
            ball(p+pol(a,.122,.106),[.126,.067,.044],'8cdb22',10,rot(Z,a)@rot(Y,-.37))
def log(p,length=.64,r=.19,angle=.44):
    R=rot(Z,angle)
    u=R@X
    tube([p-u*length,p+u*length],r,'96512a',16,material=4,flat=.22)
    for sign in [-1,1]:
        for h,f,col in [(0,1,'7c492b'),(.012,.86,'f6bd6a'),(.02,.63,'be6a30'),(.028,.49,'ffc477'),(.036,.27,'c38743')]:
            ball(p+u*sign*(length+h),[.024,r*f,r*f],col,16,R)
    for j in range(9):
        a=tau*j/9
        q=R@vec(0,r*cos(a),r*sin(a))+p
        tube([q-u*.77*length,q+u*.77*length],.011,'bd6935',6)
def woodpile():
    for i in [-1,1]:
        log(vec(i*.17,i*.13,.23),.69,.21,-.72)
    log(vec(.025,0,.58),.75,.23,-.72)
    plant(vec(-.44,.31,.36),.48,6)
def stones():
    for x,y,r in [(-.41,-.18,.42),(.42,-.18,.42),(.04,.24,.64),(.02,-.44,.26)]:
        ball(vec(x,y,r*.63),[r,r*.93,r*.85],'9da2b5',10,rot(Z,x),rough=.09,material=2,flat=.7,power=.62)
    for x in [-.18,.11,.35]:
        ball(vec(x,.24,.83),[.147,.15,.39*unif(.76,1.17)],pick(['4acdf8','8efaf5','66aeff']),6,rot(Y,x*1.6),flat=.93)
def shell():
    for j in range(12):
        a=-.99+1.98*j/11
        p=pol(a+pi/2,.42)
        ball(p-Y*.38+Z*.17,[.56,.124,.2],mix('ffa591','fff3cf',(j%3)*.28),16,rot(Z,a+pi/2)@rot(Y,-.32))
    ball(vec(0,-.35,.29),.208,'fff8fe',24)
def nest():
    ball(vec(0,0,.21),[.91,.79,.23],'b56a24',18)
    ball(vec(0,0,.35),[.71,.68,.18],'ffe593',20)
    for j in range(18):
        a0=rand()*tau
        h=unif(.12,.48)
        path=[pol(t,unif(.745,.81)+.48*(h-.27),h+.047*sin(6*t+j)) for t in np.linspace(a0,a0+unif(2,4.7),38)]
        tube(path,unif(.035,.075),pick(['d08432','f4aa4c','c9742d','ad5a28','fdc65a']),7)
    for a in [.38,1.45,2.52,-2.5,-.36]:
        plant(pol(a,.74,.39),.29,5)
    bloom(vec(-.55,-.65,.43),.16,'fff8dd')
def pond():
    ball(vec(0,0,.053),[.95,.86,.166],'6accee',32,material=3)
    ball(vec(0,0,.087),[.71,.63,.174],'37c0e9',26,material=3)
    for j in range(16):
        a=j*tau/16
        rock(*list(pol(a,.834,.138)),unif(.17,.31))
    plant(vec(-.57,.5,.19),.54)
    for x,y in [(-.31,.18),(.22,-.33),(-.09,.31)]:
        ball([x,y,.26],[.211,.211,.041],'89c22f',14)
    bloom(vec(-.27,.14,.338),.16,'ff8197')
def gardenbox():
    ball([0,0,.11],[.92,.66,.158],'945024',16,power=.36)
    for s in [-1,1]:
        log([0,s*.59,.23],.92,.108,0)
        log([s*.84,0,.23],.6,.106,pi/2)
    for x in [-.54,0,.54]:
        for y in [-.24,.24]:
            ball(vec(x,y,.34),[.127,.127,.182],'ff7219',12)
            plant(vec(x,y,.44),.235,5)
def fence():
    for y in [.44,.83]:
        log(vec(0,.12,y),.96,.078,0)
    for x in [-.79,-.37,.03,.43,.83]:
        p=vec(x,0,0)
        tube([p,p+Z*.86,p+Z*1.06],[.157,.163,.019],pick(wood),9,material=4)
        for z in [.49,.79]:
            ball(p+vec(0,-.15,z),.04,'534040',8)
    plant(vec(-.49,-.09,0),.27)
def trap():
    ball([0,0,.08],[.92,.69,.12],'5c422f',14)
    for i in range(-4,5):
        for s in [-1,1]:
            path=[vec(.12*i,.76*f,.12+.17*f**2) if s==1 else vec(.83*f,i*.13,.14+.14*f**2) for f in np.linspace(-1,1,9)]
            tube(path,.026,'eec06e',6)
    for s in [-1,1]:
        plant(vec(s*.79,0,.16),.44)
def tower():
    for s in [-1,1]:
        for j in [-1,1]:
            p=vec(s*.49,j*.49,0)
            tube([p,p*.74+Z*2.09],[.12,.073],pick(wood),9,material=4)
        tube([vec(-.44,.48*s,.13),vec(.42,.4*s,1.12)],.057,'a35f33',8)
    ball([0,0,1.21],[.66,.64,.121],'bf733e',16,power=.29)
    for k in range(3):
        v=vec(0,0,1.86+.19*k)
        tube([v,v+Z*.58],[.88-.21*k,.19-.07*k],['148850','53aa36','8bce29'][k],14,flat=.54)
    tube([Z*2.34,Z*3.02],.032,'e6b86b',7)
    S.add([[Z*3,Z*3+vec(.57,0,-.21)],[Z*2.61,Z*2.61+vec(.56,0,.03)]],'f75a41')
def toys():
    ball([-.35,0,.41],.403,'ff605b',24)
    for j in range(5):
        a=2.4*j
        ball(pol(a,.326,.48)-X*.35,.101,'ffdf52',12)
    for x,y,z,c in [(.38,.29,.24,'ffc72a'),(.45,-.25,.27,'1fb8e7'),(.38,.04,.75,'9bc831')]:
        ball([x,y,z],[.274]*3,c,18,power=.24)
        ball([x,y-.269,z],[.133,.016,.132],'fffac7',12)
models={'egg0':(lambda:egg(0),2.7,.93),'egg1':(lambda:egg(1),2.7,.93),'egg2':(lambda:egg(2),2.7,.93),
 'berries':(berries,2.49,.39),'wood':(woodpile,2.41,.31),'stone':(stones,2.33,.42),'shells':(shell,2.01,.28),
 'nest':(nest,2.47,.26),'pond':(pond,2.57,.21),'garden':(gardenbox,2.45,.32),'fence':(fence,2.42,.5),'trap':(trap,2.48,.27),
 'watchtower':(tower,3.44,1.14),'toys':(toys,2.31,.46)}
if __name__=='__main__':
    for k in (sys.argv[1:] or models):
        rng.seed(20)
        S=land.S=Stage()
        ball=land.ball=S.ball
        tube=land.tube=S.tube
        func,span,offset=models[k]
        func()
        size=720 if k.startswith('egg') else 432
        result=S.render(size,size,span=span,center=offset,samples=9,cut=-1)
        save(result,'public/art/'+k+'.webp',scale=.75)
