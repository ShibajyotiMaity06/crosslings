"""Offline PBR miniatures for camp, shop trays, island supplies and hatchery.
Uses the same camera as habitat.py and keeps every icon's pivot and span.
"""
from raylight import *
from habitat import pigment
import island, props
import argparse, gc

metal='e7b76c'
edge='ffdf9a'
bronze='975320'
ivory='fff1ca'

def engraved(s, k):
    # A tapered shell profiled in polar coordinates. The inlay follows its
    # curvature even at the edge of the visible hemisphere.
    base, pale, deep=[
        ('cd5223','ffe9b7','7d281d'),
        ('0a9893','bcfdf4','083a50'),
        ('6750a5','f6d9ff','342155')
    ][k]
    def surface(unit,up=0):
        x,y,z=np.moveaxis(A(unit),-1,0)
        r=(.824-z*.156)
        return np.stack((x*(r+up),y*(r+up),1.06+z*(1.06+up)),-1)
    def shell(a,z,d=0):
        r=np.sqrt(1-z*z)
        return surface(np.stack((np.cos(a)*r,np.sin(a)*r,z),-1),d)
    def medallion(u,v,d=0):
        p=norm(A([u,-.86+.51*v,.51+.86*v]))
        return surface(p,d)
    def jewel(f,r,c,depth=.021,tag=9):
        s.tube([medallion(*f(t),depth) for t in np.linspace(0,1,76)],r,c,9,material=tag)

    t,z=np.meshgrid(np.linspace(0,tau,241),np.sin(np.linspace(-pi/2,pi/2,151)))
    boundary=-.159+.106*np.cos((t+pi/2)*9)
    b=sat(.48+z*.52+.09*np.sin(5*t+1.52*z))
    color=mix(base,pale,b[...,None]**1.7)
    c=np.where((z<boundary)[...,None],mix(deep,base,(.27+.57*(z+1))[...,None]),color)
    c=np.where((z<boundary-.285)[...,None],mix(deep,base,(.11+.21*(z+1))[...,None]),c)
    s.add(shell(t,z),c,material=10)
    for off,r,shade in [(0,.018,metal),(-.035,.007,edge),(-.292,.019,metal),(-.245,.008,edge)]:
        s.tube(shell(t[0],boundary[0]+off,.012),r,shade,10,material=9)
    for i in range(9):
        a=tau*i/9-pi/2
        for sign in [-1,1]:
            g=np.linspace(0,1,47)
            b=a+sign*(.29*g+.046*np.sin(tau*g))
            latitude=.529*np.sin(.83*pi*g)-.058-.31*g
            s.tube(shell(b,latitude,.005),.0068,metal,7,material=9)
            b=a+sign*.114*np.sin(pi*g)
            latitude=.135+.796*g
            s.tube(shell(b,latitude,.004),.005,metal,7,material=9)
        s.ball(shell(a,-.202),.051,metal,12,material=9)
        s.ball(shell(a,-.201,.016),.041,pale,14,material=11)
        for j in range(7):
            az=a+(j-3)*.089
            u=-.154+.105*cos((az+pi/2)*9)
            s.ball(shell(az,u-.279,.019),.014,edge,9,material=9)
    for i in range(195):
        a=unif(0,tau)
        z0=unif(.31,.965)
        r=unif(.003,.016)
        s.ball(shell(a,z0,.002),[r,r,r*.63],pick([pale,edge,deep,metal]),8,material=9)

    # Three different settings and inset symbols. Rays from the top light
    # catch two raised bevels, a dark recess and the fine outer beading.
    def band(a,r):
        return r*(1+.055*cos(a*(8+2*k)))
    def point(a,r,d):
        return medallion(cos(a)*r,sin(a)*r,d)
    angles=np.linspace(0,tau,161)
    grid=[[point(a,band(a,r),d) for a in angles] for r,d in
          [(.001,.091),(.18,.079),(.31,.057),(.385,.046),(.421,.043)]]
    s.add(grid,deep,material=11)
    for r,w,d,col in [(.409,.028,.047,metal),(.373,.011,.058,edge),(.343,.007,.069,metal),(.476,.008,.023,bronze)]:
        s.tube([point(a,band(a,r),d) for a in angles],w,col,12,material=9)
    for i in range(40):
        a=i*tau/40
        s.ball(point(a,band(a,.456),.037),.021 if i%5==0 else .011,ivory if i%5==0 else edge,10,material=9)
    if k==0:
        for j in range(3):
            angle=(j-1)*1.13
            v=A([sin(angle),cos(angle)])
            u=A([cos(angle),-sin(angle)])
            z=A([0,-.067])
            f=lambda t:z+v*(.33*t)+u*.036*sin(pi*t)
            s.add([[medallion(*(f(t)+u*.093*sign*sin(pi*t)),.117+.038*sin(pi*t)*(1-abs(sign))) for sign in np.linspace(-1,1,11)] for t in np.linspace(0,1,26)],ivory,material=11)
            jewel(f,.008,edge,.144)
        jewel(lambda t:(-.03*sin(t*pi),-.2+.18*t),.015,edge,.117)
    elif k==1:
        for j in [-1,0,1]:
            jewel(lambda t:(.48*t-.24,.115*j+.048*sin(t*tau)),.024,ivory,.118,11)
        s.ball(medallion(.074,.218,.123),.043,edge,16,material=9)
    else:
        for j in range(8):
            a=j*pi/4
            stretch=.29 if j%2==0 else .181
            v=A([sin(a),cos(a)])
            u=A([cos(a),-sin(a)])
            s.add([[medallion(*(v*stretch*t+u*.061*h*(1-t)**2),.13+.027*(1-abs(h))*(1-t)) for h in np.linspace(-1,1,7)] for t in np.linspace(0,1,19)],ivory if j%2==0 else metal,material=9)
        s.ball(medallion(0,0,.15),.06,'d7f3ff',12,material=11,flat=.92)

def inlay(b,p,n,mat,rough):
    b,n,rough=pigment('Jungle')(b,p,n,mat,rough)
    enamel=mat==11
    rough[enamel]=.31
    shell=mat==10
    if shell.any():
        q=p[shell]
        freckles=sat((noise(q,119)-.39)*5)+sat((noise(q,53)-.61)*4)
        cloud=noise(q*vec(2.1,1,.22),13)+.54*noise(q,27)
        b[shell]*=(1.+.096*cloud-.31*freckles)[:,None]
        rough[shell]=(.45+.12*cloud)[:,None]
        n[shell]=norm(n[shell]+vec(.023,.041,.033)*noise(q,174)[:,None])
    return b,n,rough

def scallop(s):
    # Scallop valves share a hinge and flare into fourteen ribbed lobes.
    for upper in [False,True]:
        a,u=np.meshgrid(np.linspace(-1.28,1.28,221),np.linspace(.002,1,68))
        r=u*(1.06+.29*np.cos(a)+.018*np.cos(34*a))
        ribs=np.cos(a*34)
        bump=.11*np.sqrt(u)*ribs
        x=.868*np.sin(a)*r
        y=np.cos(a)*r
        z=(.29*np.sin(u*pi*.89)*(1-.56*np.abs(a)**2)+bump*.38)
        tint=mix('db896c','ffedcb',(.19+.43*u+.22*ribs+.085*np.sin(48*u))[...,None])
        if upper:
            y,z=y*.68+z*.67,y*.57-z*.73
            tint=mix(tint,'fff6da',.53)
        else:
            z=-z*.57
        p=np.stack([x,y-.68,z+.27],-1)
        p[:,:,0]*=.89
        s.add(p,tint,material=11)
        s.tube(p[-1],.017,'fff0cd',8)
    s.ball(vec(0,-.157,.445),.281,'ffe7cf',41,material=11)

def outlook(s):
    # Split posts with braces and bronze lashings, individually pitched tiles
    # on a double roof and a lantern under its eave.
    def timber(path,r):
        s.tube(path,r,pick(['7e4a24','a36739','653323','be7d48']),10,material=4)
    for sign in [-1,1]:
        timber([vec(-.47,sign*.48,.19),vec(.43,sign*.42,1.08)],.057)
        timber([vec(.47,sign*.48,.19),vec(-.43,sign*.42,1.08)],.057)
        timber([vec(-.59,sign*.55,1.48),vec(.59,sign*.55,1.48)],.034)
        timber([vec(sign*.55,-.59,1.48),vec(sign*.55,.59,1.48)],.034)
        for j in [-1,1]:
            p=vec(sign*.49,j*.49,0)
            timber([p,p*.86+Z*1.07,p+Z*2.02],[.104,.083,.059])
            s.ball(p,[.171,.166,.184],'888785',14,rough=.13,material=2,power=.69)
            for z in [.19,1.426,1.545,1.885]:
                s.tube([p+Z*z,p+Z*(z+.038)],.096,metal,11,material=9)
        for i in range(5):
            timber([vec((i-2)*.2,sign*.57,1.16),vec((i-2)*.2,sign*.57,1.49)],.019)
    for i in range(-5,6):
        s.ball(vec(.121*i,0,1.1),[.058,.69,.044],'915531',10,material=4,power=.23)
    for y,r,drop in [(1.93,.91,.59),(2.12,.68,.47)]:
        for i in range(4):
            a=i*pi*.5
            for k in range(-6,7):
                radius=r
                u=(k-.56)/6.5
                v=(k+.56)/6.5
                path=[]
                for n in range(6):
                    t=n/5
                    w=radius*(1-.91*t)
                    path.append([rot(Z,a)@vec(w,d*w,y+drop*t*t+.11*(1-t)*d*d-.032*abs(k%2)) for d in (u,v)])
                s.add(path,pick(['365966','497577','285158','437071','485763']))
                if abs(k)==6:s.tube([p[0 if k<0 else 1] for p in path],.024,metal,9,material=9)
            s.tube([rot(Z,a)@vec(r,r*d,y+.11*d*d) for d in np.linspace(-1,1,26)],.044,'63361d',8,material=4)
    s.tube([Z*1.38,Z*1.81],.133,'ffb651',13,material=5)
    for z in [1.348,1.766]:
        s.tube([Z*z,Z*(z+.083)],[.194,.151],bronze,16,material=9)
    s.tube([Z*2.49,Z*3.07],.027,edge,9,material=9)
    s.ball(Z*3.066,.052,metal,11,material=9)
    u,v=np.meshgrid(np.linspace(0,1,23),np.linspace(0,1,9))
    s.add(np.stack([.62*u,.115*np.sin(u*7.3),2.957-.31*v+.11*v*u-.064*u],-1),mix('762331','e56d4e',u[...,None]))

def playset(s):
    # Painted rockers, a toy sailer and a ball plaited from dyed wool.
    boat=vec(.283,0,.18)
    v,u=np.meshgrid(np.linspace(0,tau,43),np.linspace(0,1,11))
    extent=.42+.59*u
    q=np.stack([.627*np.cos(v)*extent,.276*np.sin(v)*extent,.32*u+.139*np.cos(v)**4],-1)
    hull=q@rot(Z,.52).T+boat
    s.add(hull,mix('873220','e99b36',u[...,None]),material=4)
    s.tube(hull[-1],.041,'ecc385',8)
    s.tube([boat,boat+Z*1.219],.028,'ad7436',10,material=4)
    for sign in [-1,1]:
        u,v=np.meshgrid(np.linspace(.07,1,31),np.linspace(0,1,31))
        x=(1-v)*sign*u*(.411+.079*sign)
        y=-.026-.138*np.sin(u*pi)*np.sin(v*pi)
        z=.46+v*(.74 if sign>0 else .63)+.047*u
        cloth=np.stack([x,y,z],-1)@rot(Z,.52).T+boat
        color=np.where((np.sin(u*13)>0)[...,None],rgb('f4e1b9'),rgb('cf4d36' if sign>0 else '14616b'))
        s.add(cloth,color)
        for path in [cloth[0],cloth[:,-1]]:s.tube(path,.013,ivory,7)
    p=vec(-.4,-.31,.354)
    s.ball(p,.309,'573541',21)
    for i in range(64):
        C=rot(Y,(i//10)*.61)@rot(Z,(i%10)*.046)
        cord=[p+C@pol(a,.308+i*.00077,.048*sin(2*a)) for a in np.linspace(0,tau,46)]
        s.tube(cord,.019,pick(['cf5039','d4744a','e3ab54','f39239']),7)
    s.tube([p+vec(-.071*t,.34*t,-.36*t+.067*sin(t*9)) for t in np.linspace(0,1,23)],.019,'da784c',6)

def wicker(s):
    s.ball(vec(0,0,.23),[.83,.78,.225],'6e3720',32,material=4)
    for j in range(29):
        a=tau*j/29
        path=[pol(a+.16*sin(t),.28+.57*t,.07+.46*t*t) for t in np.linspace(0,1,16)]
        s.tube(path,.023,'a35f2c',7,material=4)
    for j in range(11):
        path=[]
        for a in np.linspace(0,tau,157):
            d=.021*cos(14*a+pi*j)
            path.append(pol(a,.612+j*.026+d,.096+j*.041+.014*sin(7*a+.57*j)))
        s.tube(path,.028,pick(['ab713b','dc9954','d58538','874722']),9,material=4)
    for j in range(186):
        angle=unif(0,tau)
        r=unif(.02,.67)
        p=pol(angle,r,.461+.031*rand())
        path=[p+pol(angle+pi/2+t*.7,t,.021*sin(t*17+j)) for t in np.linspace(-.33,.34,24)]
        s.tube(path,unif(.007,.017),pick(['deb56f','c6914e','f7d99a','e3bf79']),5)
    for a in [.38,1.45,2.52,-2.5,-.36]:
        props.plant(pol(a,.739,.41),.29,5)
    props.bloom(vec(-.55,-.65,.43),.16,'fff8dd')

def bramble(s):
    for i in range(14):
        a=i*2.39996
        p=pol(a,unif(.27,.651),unif(.51,.74))
        s.tube([vec(0,0,0),p*.53+Z*.12,p],[.046,.023,.012],'513525',7,material=4)
    for x,y,z in [(-.44,-.22,.82),(.31,-.52,.58),(.19,.04,.94),(-.18,-.44,.81),(.51,.13,.68)]:
        p=vec(x,y,z)
        for k in range(4):
            r=.143-k*.017
            for j in range(10-k):
                a=tau*(j+.32*k)/(10-k)
                q=p+pol(a,r,.096-.074*k)
                s.ball(q,unif(.055,.079),pick(['dd1d46','ac0d2f','b72327','ef4125']),13,material=11)
                s.ball(q+pol(a,.062),.008,'e6a671',7)
        s.ball(p-Z*.169,.081,'bf1830',14,material=11)
        for j in range(5):
            a=j*tau/5
            s.ball(p+pol(a,.096,.146),[.119,.053,.026],'80b23c',12,rot(Z,a)@rot(Y,-.26))

def woven_net(s):
    s.ball([0,0,.054],[.83,.713,.069],'62432b',17,material=4)
    for i in range(-6,7):
        for side in [-1,1]:
            path=[]
            for x in np.linspace(-1,1,78):
                z=.171+.097*x*x+.016*side*cos(7*pi*x+i*pi)
                path.append(vec(.115*i,.732*x,z) if side==1 else vec(.861*x,i*.101,z))
            s.tube(path,.017,'d3ab65' if side==1 else 'b88045',7)
    for sign in [-1,1]:
        s.tube([vec(.863*sign,-.78,.215),vec(.863*sign,.78,.217)],.05,'835b3c',8,material=4)
        s.tube([vec(-.868,.725*sign,.235),vec(.868,.725*sign,.235)],.052,'754b32',8,material=4)
        props.plant(vec(.758*sign,.593,.24),.41)

def finish_piece(s,name):
    if name=='nest':
        for i in range(159):
            a=unif(0,tau)
            r=unif(.55,.92)
            z=unif(.22,.49)
            j=unif(-.18,.18)
            path=[pol(a+u,r+.04*sin(u*9+i),z+u*j+.053*cos(u*6+i)) for u in np.linspace(-.42,.42,16)]
            s.tube(path,.012,pick(['a15e23','cd985a','b77f37','deb672','7c431f']),6,material=4)
    if name=='berries':
        for i in range(137):
            a=unif(0,tau)
            r=unif(.21,.77)
            p=pol(a,r,unif(.17,.69))
            phi=unif(-.76,.92)
            mid=p+pol(a,.135,.09)
            end=p+pol(a,.28,-.07)
            across=pol(a+pi/2,.089,.035*sin(phi))
            tint=pick(['3f7c39','8bb746','93ae32','56883c'])
            s.tube([vec(0,0,.1),p*.6+Z*.109,p],[.021,.016,.007],'557029',6)
            s.add([[p,p,p],[mid+across,mid+Z*.053,mid-across],[end,end,end]],tint,material=1)
            s.tube([p,mid+Z*.052,end],.004,'c7d379',5)
    if name=='wood':
        for d in [-.37,.39]:
            path=[rot(Z,-.72)@vec(d,.414*cos(a),.402+.396*sin(a)) for a in np.linspace(0,tau,100)]
            s.tube(path,.031,'dfad69',7)
    if name=='fence':
        for x in [-.79,-.37,.03,.43,.83]:
            for z in [.44,.83]:
                pts=[vec(x+.17*cos(a),.021+.18*sin(a),z+.018*a/pi) for a in np.linspace(-tau,tau,66)]
                s.tube(pts,.02,'d5aa6f',6)
    if name=='pond':
        for i in range(21):
            a=unif(.32,2.77)
            height=unif(.44,.81)
            p=pol(a,.81)
            s.tube([p,p+Z*height*.61,p+Z*height+X*.084],[.022,.014,.005],'557136',6)
            s.ball(p+Z*height+X*.084,[.032,.032,.089],'a96032',10)
    if name=='stone':
        for i in range(34):
            r=unif(.054,.12)
            s.ball(pol(unif(-pi,0),unif(.66,.89),r*.58),[r,r*.72,r*.77],'7b7b79',10,rough=.15,material=2)
    if name=='garden':
        for i in range(48):
            p=vec(unif(-.66,.66),unif(-.44,.44),.324)
            s.ball(p,unif(.038,.079),'6e4837',8,material=2)
    if name=='trap':
        for d in [-1,1]:
            for i in range(9):
                s.ball(vec(d*.82,(i-4)*.137,.281),.041,'d9a657',10,material=9)

def coconut(s):
    # A three-lobed shell with recessed pores, long ridges and broken coir.
    # The local north pole tilts down toward the camera.
    turn=rot(Y,-.32) @ rot(X,.57) @ rot(Z,.22)
    def skin(a,u,raise_by=0):
        r=np.cos(u)
        x,y,z=np.cos(a)*r,np.sin(a)*r,np.sin(u)
        sockets=np.ones_like(x)*10
        ribs=np.sin(3*a+.14*np.sin(5*u))
        for j in range(3):
            angle=j*tau/3+.15
            sockets=np.minimum(sockets,(x-.246*cos(angle))**2+(y-.246*sin(angle))**2)
        hole=np.where(z>0,np.exp(-sockets/.013),0)
        groove=np.sin(109*a+.7*np.sin(5*u+16*a))
        b=.975+.037*r*r*ribs+.009*groove*r+.014*np.sin(6*u+4*a)*r-.095*hole+raise_by
        p=np.stack((x*b,y*b*.96,z*b*1.073),-1)
        t=sat(.51+.12*groove+.19*ribs+.12*np.sin(59*a+u*4))
        base=mix('552a16','ce8e47',t[...,None])
        c=mix(base,'26110e',sat(hole*2.9)[...,None])
        return p @ turn.T,c
    a,u=np.meshgrid(np.linspace(0,tau,385),np.linspace(-pi/2,pi/2,157))
    s.add(*skin(a,u),material=4)
    for i in range(1280):
        phase=unif(-1.4,1.15)
        k=np.linspace(0,1,10)
        lat=phase+k*min(1.19-phase,unif(.12,.77))
        ang=unif(0,tau)+unif(-.12,.12)*k+.019*np.sin(k*6+phase)
        lift=unif(.016,.092) if i%11==0 else unif(.004,.024)
        path,_=skin(ang,lat,.003+lift*np.sin(k*pi*.74))
        s.tube(path,unif(.003,.011)*(1-.94*k),pick(['b77238','76401e','643416','dc9e55','d8a269']),4)

def build(name):
    rng.seed(20)
    scene=props.S=island.S=Stage()
    props.ball=island.ball=scene.ball
    props.tube=island.tube=scene.tube
    if name=='coconut':
        coconut(scene)
        return scene,2.38,0
    func,span,offset=props.models[name]
    if name.startswith('egg'):
        engraved(scene,int(name[-1]))
    elif name=='shells':scallop(scene)
    elif name=='watchtower':
        outlook(scene)
        span=3.84
        offset=1.04
    elif name=='berries':
        bramble(scene)
        finish_piece(scene,name)
    elif name=='nest':
        wicker(scene)
        finish_piece(scene,name)
    elif name=='trap':
        woven_net(scene)
        finish_piece(scene,name)
    elif name=='toys':playset(scene)
    else:
        func()
        finish_piece(scene,name)
    return scene,span,offset
def render(name,options):
    print('Camp piece',name,flush=True)
    egg=name.startswith('egg')
    scene,span,center=build(name)
    size=options.width or (576 if name=='coconut' else 1792 if egg else 1152)
    frame=lighting(scene,size,size,span,center,.63,options.samples,
              light=(-.83,-.37,1.15) if egg else (-.85,.29,.94),sky='ddecff',sun='ffedcf',
              key=1.67,fill=.98,ao_radius=.44,soft=.34 if egg else .21,ground=inlay)
    out=Path(options.dest)/(name+'.webp')
    save(frame,out,scale=min(1,(192 if name=='coconut' else 864 if egg else 486)/size),bloom=.114,quality=95)
    print('Wrote',out,flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('names',nargs='*')
    parser.add_argument('--width',type=int,default=0)
    parser.add_argument('--samples',type=int,default=96)
    parser.add_argument('--dest',default='public/art')
    opt=parser.parse_args()
    for k in (opt.names or [*props.models,'coconut']):
        render(k,opt)
        gc.collect()
