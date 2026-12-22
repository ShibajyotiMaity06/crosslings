"""Procedural miniature. Run from project root with python tools/island.py."""
from studio import *
S=Stage()
ball,tube=S.ball,S.tube
# Screen coordinates: the ground at (0,0,0) appears at (600,530) in a 1200x900 frame.
def shape(a):
    return 1+.036*np.cos(3*a+.6)+.043*np.sin(5*a+.3)+.027*np.cos(8*a-1.3)+.012*np.cos(17*a)
grass=['91ce46','9bd344','c2dd4e','9bd131','80c636']
leaf=['1eaa58','4fbf36','8ddd30','52b638','158d58','bcd52c']
stone=['928889','736965','9d9189','91877e','887979','c5ac8a']
blossom=['ff4861','ff722c','ffb52d','fffbdb','fffcf8','fb639c']
wood=['b56939','ce8044','ac6037','d69049','ba7545']
def turfheight(x,y):
    return .028*np.sin(1.78*x+1.22*y)+.024*np.cos(2.7*y-.9*x)+.018*np.cos(3.6*x-1.4*y)
def terrain(skin='Jungle'):
    t=np.linspace(0,tau,289,dtype=F)
    def tier(rx,ry,rings,palette,mat):
        points=[];colors=[]
        for idx,(r,z) in enumerate(rings):
            d=shape(t)*r
            x=rx*d*np.cos(t);y=ry*d*np.sin(t)
            v=np.stack([x,y,z+turfheight(x,y)],axis=-1)
            c=color(palette[idx])+(noise(v,1.57)*10+noise(v,4.3)*5)[:,None]*A([1,.5,0])
            points.append(v);colors.append(c)
        S.add(points,colors,material=mat)
    sand=[(.001,-.26),(.79,-.26),(.91,-.28),(.965,-.32),(.989,-.4),(1.0,-.52),(1.005,-.6)]
    beaches={
        'Snow':['c3dedf','b7d6fc','dbefff','abebff','78ccf8','5da0d9','628bc7'],
        'Volcano':['413e48','6a4141','8a5946','7e5448','685150','513239','be642e'],
        'Swamp':['857854','949050','b8a744','a7914e','8e8442','847441','221b2c'],
        'Sky':['d0d2ff','9acaff','abd1ff','8fbde8','8184cc','8483ad','847fb9']
    }
    tier(4.72,3.97,sand,beaches.get(skin,['e0bb61','e8bc69','ffda7d','ffe29a','efb367','d9a458','c1985d']),7)
    rings=[(r,.04*(1-r)) for r in np.linspace(.001,.91,45)]+[(.947,-.017),(.969,-.069),(.975,-.145),(.956,-.21),(.952,-.31)]
    cols=[mix(grass[1],grass[0],min(1,max(0,(j-10)/24))) for j in range(34)]
    cols+=[mix(grass[0],grass[4],(j+1)/11) for j in range(11)]+[grass[4],grass[4],grass[3],'895732','a87437']
    tier(4.13,3.38,rings,cols,6)
    for j in range(240):
        a=rand()*tau
        p=pol(a,shape(a)) * vec(4.01,3.26,0)
        p[2]=float(turfheight(*p[:2]))-.1
        size=unif(.06,.19)
        ball(p,[size,size*.92,size*.68],pick(grass),8,rough=.12,material=6)
    if skin in ['Snow','Ocean','Desert','Volcano']:return
    # Small clumps of sunlit grass. Leave room in the clearing for paws.
    pts=[];colors=[]
    for j in range(1850):
        a=rand()*tau;r=sqrt(rand())*.953
        if r<.68 and rand()<.86:continue
        p=pol(a,shape(a)*r)*vec(4.13,3.38,0)
        p[2]=float(turfheight(*p[:2]))+.04*(1-r)-.018
        size=unif(.035,.125)*(.45+.75*r)
        for k in range(4):
            angle=rand()*tau
            length=size*unif(.8,1.7)
            center=p+pol(angle,.022)
            side=pol(angle+pi/2,length*.145)
            tip=center+pol(angle,length*unif(.15,.86),length)
            pts.append([[center-side,center+side],[tip-side*.02,tip+side*.02]])
            col=pick(grass) if skin!='Jungle' else pick(['65a424','97c229','a0c936','cede47','eef565','8bc833'])
            colors.append([[rgb('679329')]*2,[rgb(col)]*2])
    blades=A(pts)
    for v,c in zip(blades,colors):S.add(v,c,n=np.broadcast_to(Z,v.shape),material=1)
def rock(x,y,z,s,moss=False):
    p=vec(x,y,z)
    r=vec(*s) if isinstance(s,(list,tuple)) else vec(s*unif(.82,1.24),s*.85,s*unif(.54,1.01))
    R=rot(Z,unif(0,pi))@rot(Y,unif(-.22,.22))
    ball(p,r,pick(stone),14,R,rough=.13,material=2,flat=.48,power=.73)
    if moss:
        ball(p+Z*r[2]*.75,r*A([.96,.98,.39]),pick(grass),14,R,rough=.17,material=6,flat=.18,power=.84)
def shore():
    for j in range(165):
        a=rand()*tau
        r=unif(.89,1.0)
        p=pol(a,r*shape(a))*vec(4.72,3.97,0)
        s=unif(.02,.085)
        ball(p-Z*(.29+.5*(r-.91)),[s,s*.76,s*.67],pick(['feeca6','f6c67a','a78f74','e39059','fff4c3']),8,material=7)
    for a,s in [(-2.76,.39),(-2.54,.21),(-2.14,.16),(-1.16,.23),(-.89,.12),(-.46,.3),(.84,.48),(2.59,.48),(3.09,.23)]:
        for j in range(4):
            ang=a+unif(-.11,.11)
            p=pol(ang,shape(ang))*vec(4.46,3.78,0)*unif(.97,1.12)
            rock(*p[:2],-.37,s*unif(.58,1.25))
    for a in [-2.03,-.78,-1.69,2.9]:
        p=pol(a,shape(a))*vec(4.28,3.65,0)-Z*.25
        star(p,unif(.11,.19))
def star(p,size):
    for i in range(5):
        a=tau*i/5+.1
        s=pol(a,size)
        ball(p+s*.43,[size*.63,size*.24,size*.16],'ff6037',12,rot(Z,a))
        for j in range(2):
            ball(p+s*(.3+j*.28)+Z*size*.16,size*.063,'ffbc61',6)
    ball(p,[size*.41,size*.41,size*.21],'ff8738')
def pier():
    for i in range(10):
        x=3.46+.217*i
        y=-.52
        ball(vec(x,y,.045),[.12,unif(.53,.58),.063],wood[i%5],14,rot(Z,unif(-.028,.028)),material=4,power=.24)
        for s in [-1,1]:
            ball([x,y+.386*s,.109],.028,'675045',8)
    for s in [-1,1]:
        for i in [0,1,2]:
            p=vec(3.48+i*.94,-.52+.52*s,0)
            tube([p-Z*.68,p+Z*.43,p+Z*.44,p+Z*.441],[.095,.089,.089,.001],'935532',14,material=4)
            ball(p+Z*.448,[.079,.079,.011],'ffd28a',12)
            for h in [.27,.317,.364]:ball(p+Z*h,[.103,.104,.042],'eab977',12)
            if i>0:
                t=np.linspace(0,1,12)
                tube([p-X*.94*f+Z*(.33-.17*sin(f*pi)) for f in t],.022,'f3d391',8)
def frond(p,a,length,width,up,drop,c,notches=False):
    # Longitudinal veins, a folded midrib and occasional tears near the tips.
    t=np.linspace(0,1,26 if notches else 10,dtype=F)
    f=pol(a,length)
    cross=pol(a+pi/2,width)
    curve=unif(-.59,.59)
    def pos(t):return p+f*t+cross*curve*t*t+Z*(up*t-drop*t*t)
    spine=A([pos(v) for v in t])
    widths=(np.sin(t*np.pi).clip(0)**.62)*(.83+.37*t)
    twist=unif(-.35,.35)
    irreg=A([unif(.87,1.16) for _ in t])
    for side in [-1,1]:
        holes=np.ones(len(t),dtype=F)
        if notches:
            holes[5::4]=A([unif(.22,.78) for _ in t[5::4]])
        sidevec=(side*cross)[None]+Z*width*(twist*side-.42)
        edge=spine+sidevec*(widths*holes*irreg)[:,None]+f*(.064*widths)[:,None]
        ridge=spine+sidevec*widths[:,None]*.11
        v=np.stack([spine,ridge,edge],axis=1)
        col=np.stack([mix(c,'edf983',.23),color(c),color(c)*.91],axis=0)[None]*(.64+.55*t[:,None,None])
        S.add(v,col,material=1)
def plant(p,s,num=9,colors=None):
    for k in range(num):
        a=k*2.4+unif(-.46,.46)
        level=k/num
        frond(p,a,unif(.64,1.07)*s*(1-.63*level),unif(.14,.32)*s,
            s*unif(1.08,1.53),s*(1.15-.84*level),pick(colors or leaf))
def palm(x,y,sz,lean):
    p=vec(x,y,-.07)
    def trunk(t):return p+vec(lean*(1.54*t-.54*t*t),.19*sin(pi*t),sz*t)
    for i in range(14):
        t=i/14
        r=sz*(.082-.04*t)
        path=[trunk(t+v/14) for v in [-.1,0,.91,1.04]]
        tube(path,A([.84,1.12,.91,.82])*r,
            [rgb('6d3f27'),rgb('ce8447'),rgb('b7783f'),rgb('774324')],14,material=4)
    p=trunk(1)
    for i in range(16):
        f=i/16
        a=i*2.4+.29
        sz2=sz*unif(.87,1.05)
        c=pick(['138744','128841','1eaa49','4fba33'] if i<7 else ['9ad825','7bc526','49b933','6dd234'])
        frond(p-Z*(1-f)*.12,a,sz2*(.65-.31*f),sz2*.136,sz2*(.4+.63*f),sz2*(.78-.45*f),c,True)
    for a in [-1,-2.2,-.1]:
        ball(p+pol(a,.18,-.24),[.174,.17,.196],pick(['be6328','cd8143','9c5428']),14,material=4)
    plant(vec(x,y,0),.76)
def bloom(p,s,c):
    for i in range(5):
        a=i*tau/5
        ball(p+pol(a,s*.55,.013),[s*.61,s*.39,s*.29],c,8,rot(Z,a)@rot(Y,-.35))
    ball(p+Z*s*.43,s*.42,'ffca28',8)
def garden(p,s,k):
    plant(p,s*.88,k+2)
    for j in range(k):
        a=j*2.4
        q=p+pol(a,s*unif(.19,.62),s*unif(.53,1))
        tube([p,q],s*.028,'558f29',5)
        bloom(q,s*unif(.16,.32),pick(blossom))
def mush(p,s):
    tube([p,p+Z*s*.06,p+Z*s*.88],[s*.26,s*.28,s*.17],'ffe9c0',10)
    crown=p+Z*s*.87
    ball(crown,vec(.63,.63,.47)*s,'ff5432',18)
    ball(crown-Z*s*.18,vec(.59,.59,.22)*s,'ffd99c',16)
    for j in range(8):
        a=tau*j/8;dist=unif(.27,.54)
        ball(crown+pol(a,s*dist,s*.47*sqrt(1-(dist/.63)**2)),s*unif(.069,.135),'fff2d1',8)
def bushes(p,s,c):
    for i in range(12):
        q=p+pol(2.4*i,rand()*s*.6,s*unif(.1,.4))
        ball(q,vec(.48,.44,.46)*s*unif(.54,1.14),color(c)*unif(.8,1.15),10,rough=.19,material=1)
def cascade():
    # Mossy ridge on the far shore. Its two falls get separate animated spray.
    for x,y,z,w,h in [(1.46,2.74,.8,.83,1.04),(2.42,2.11,.59,.71,1.04),
            (3.05,1.58,.34,.52,.79),(.34,2.9,.5,.57,.85),(.21,2.29,.39,.56,.72),
            (.65,1.82,.29,.46,.56),(2.31,1.47,.27,.58,.63),(2.86,1.11,.12,.41,.49),
            (1.47,2.36,.39,.55,.47)]:
        rock(x,y,z,[w,w*.93,h],True)
    p=vec(1.42,1.26,.04)
    ball(p,[1.03,.58,.06],'6ffff7',24,material=3)
    ball(p+Z*.025,[.91,.51,.059],'41d0eb',24,material=3)
    for i in range(24):
        a=rand()*tau
        rock(*list(p+pol(a,1)*vec(1,.55,1)),unif(.06,.17))
    # Cascading ribbons round a ledge towards a little pool.
    for off,w,h in [(-.08,.84,1.99),(.48,.16,1.67)]:
        surface=[]
        hues=[]
        for k in range(17):
            f=(k/16-.5)*w
            path=[]
            for t in np.linspace(0,1,22):
                x=1.47+off+f*(1.04-.12*t)+.014*sin(k+8*t)
                path.append(vec(x,2.41-1.15*(t**.58)-.025*sin(3*k+6*t),h*(1-t**1.76)+.16))
            surface.append(path)
            col=pick(['62dae9','56d1e7','46bdd6','bcfaff','66e3e4'])
            hues.append([mix(col,'f8ffff',abs(t-.55)**2*2) for t in np.linspace(0,1,22)])
        S.add(surface,hues,material=3)
        for k in range(31):
            ball(p+vec(off+unif(-.52,.55)*w,unif(-.21,.2),.12+rand()*.095),unif(.06,.15),'d5ffff',8,material=3)
    for x,y,z,s in [(.44,2.86,1.48,.5),(1.3,2.91,1.86,.46),(2.07,2.25,1.6,.62),(.59,1.89,.78,.34),(3.0,1.53,1.11,.41)]:
        plant(vec(x,y,z),s)
def foliage():
    palm(-2.57,1.28,3.19,-.84)
    palm(-1.73,2.34,2.21,.39)
    palm(3.21,1.09,2.43,.84)
    for x,y,s in [(-3.52,.6,.68),(-2.56,1.58,.87),(-.96,2.53,.78),(-.3,2.51,.48),(2.77,1.07,.74),
            (3.46,.58,.51),(-3.34,-1.09,.65),(-2.99,-1.54,.39),(2.86,-1.42,.34)]:
        bushes(vec(x,y,.02),s,pick(['499c28','2c983e','2c813c','9abb22']))
    for x,y,s in [(-3.95,-.04,.71),(-3.2,.74,1.06),(-3.19,-.84,.81),(-2.32,1.58,1.04),
            (-1.93,1.91,.59),(-1.13,2.1,.56),(-.38,2.43,.55),(1.97,1.54,.42),
            (2.7,.96,.86),(3.33,.33,.77),(3.32,-1.25,.6),(-2.69,-1.63,.47),
            (2.82,-1.87,.44),(-1.65,-2.52,.36),(1.93,-2.62,.29)]:
        plant(vec(x,y,0),s,10)
    for x,y,s in [(-3.55,-.71,.54),(-2.61,.77,.54),(-1.43,1.9,.51),(-.55,2.34,.54),
             (2.47,.94,.48),(3.31,.32,.52),(3,-1.37,.43),(-2.94,-1.62,.55),
             (2.3,-2.07,.39),(-1.76,-2.51,.29),(.86,-2.91,.29),(-.96,-2.94,.22)]:
        garden(vec(x,y,0),s,5)
    for x,y,s in [(-3.22,-.31,.51),(-2.95,-.52,.34),(-2.84,-.28,.21),(2.98,.14,.39),(2.69,.07,.26)]:
        mush(vec(x,y,0),s)
    for i in range(66):
        a=rand()*tau;r=unif(.57,.95)
        p=pol(a,shape(a)*r)*vec(4.13,3.38,0)
        p[2]=turfheight(*p[:2])+.047
        bloom(p,unif(.034,.078),pick(['fffcdb','fffbe9','ffe249','ffab2d']))
def generate():
    terrain();shore();pier();cascade();foliage()
    rock(.74,2.53,1.52,[.32,.48,.59],True)
    rock(2.04,2.44,1.49,[.37,.4,.65],True)
    plant(vec(.72,2.44,1.98),.4)
    garden(vec(2.04,2.27,1.94),.49,4)
if __name__=='__main__':
    w=int(sys.argv[1]) if len(sys.argv)>1 else 900
    samples=int(sys.argv[2]) if len(sys.argv)>2 else 4
    name=sys.argv[3] if len(sys.argv)>3 else 'test-results/island.png'
    generate()
    scale=float(sys.argv[4]) if len(sys.argv)>4 else 1
    save(S.render(w,int(w*.75),samples=samples),name,scale=scale)
