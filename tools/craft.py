"""Scaled architecture for the eight habitats. All distances use the island
camera's twelve-unit frame. These meshes and their lights are only traced offline.
"""
from studio import *
import island as isle

gold='d29949'
rim='f3da88'
iron='3f3844'
wood='753c24'
beam='4b322c'
light='ffbe58'
jade='268384'
plaster='fae7cd'
timber=['a26642','7f4827','90582f','82472e','c68852']
slate=['314253','274357','355661','294e54','3a596b']
tiles=['964233','b45632','c26d41','963934','a44029']

def block(s,p,half,c,material=0,R=None,soft=.179):
    # Superellipsoid with a small bevel. Flat faces are split to retain
    # a clean sill and a pronounced edge in the grazing light.
    Stage.ball(s,p,half,c,16,R=R,material=material,power=soft)

def circle(p,r,n=36):
    return [p+pol(i*tau/n,r) for i in range(n+1)]

def arch(s,p,rx,rz,r,c,tag=0):
    arc=[p+vec(rx*cos(a),0,rz*sin(a)) for a in np.linspace(0,pi,41)]
    s.tube(arc,r,c,8,tag)

def curve(s,p,q,sag,thickness,c,drops=0,tint=light):
    def point(f):return p*(1-f)+q*f-Z*sag*4*f*(1-f)
    s.tube([point(f) for f in np.linspace(0,1,35)],thickness,c,6)
    for j in range(drops):
        r=point((j+.5)/drops)
        s.tube([r,r-Z*.12],.009,beam,5)
        s.ball(r-Z*.157,[.043,.043,.067],tint,10,material=5)
        s.ball(r-Z*.103,[.051,.051,.021],gold,10,material=9)
        s.ball(r-Z*.218,.022,gold,8,material=9)

def lantern(s,p,scale=1,tint='ffb142',power=.55):
    # The filament is emissive. The separate source sits just outside
    # its glass because the shadow rays treat the panes as opaque.
    v=scale
    s.tube([p+Z*i*v for i in [-.169,-.113,.111,.167,.263]],
           [v*.058,v*.119,v*.119,v*.096,.001],iron,8)
    s.ball(p,[v*.132,v*.132,v*.155],tint,16,material=5,power=.64)
    for k in range(6):
        a=k*tau/6
        w=p+pol(a,.128*v)
        s.tube([w-Z*v*.124,w+Z*v*.124],.009*v,gold,5,9)
    for side in [1,-1]:
        s.tube(circle(p+Z*.119*side*v,.118*v),.016*v,gold,6,9)
    s.ball(p+Z*.234*v,v*.035,rim,10,material=9)
    if power>0:s.lamps.append((p-Y*.162*v,tint,power*v))

def port(s,p,scale=.5,tint=light,shutters=False):
    v=scale
    s.ball(p,[.6*v,.055,.61*v],beam,28)
    q=p-Y*.061
    s.ball(q,[.49*v,.025,.49*v],tint,24,material=5)
    for radius,c in [(.54,wood),(.46,gold),(.59,gold)]:
        s.tube([q+vec(cos(a),-.058,sin(a))*v*radius for a in np.linspace(0,tau,41)],.024*v,c,7,9)
    for a in [0,pi/2]:
        d=vec(cos(a),0,sin(a))*.46*v
        s.tube([q-Y*.026-d,q-Y*.026+d],.04*v,wood,5,4)
    if shutters:
        for sign in [-1,1]:
            root=q+X*(.79*v*sign)
            block(s,root,[.185*v,.041,.45*v],jade)
            for j in range(-2,3):
                block(s,root-Y*.045+Z*.14*v*j,[.152*v,.02,.031*v],iron)

def stairs(s,p,w,n,rise,run,stone=False):
    for i in range(n):
        a=p+vec(0,run*i,rise*(i+.5))
        block(s,a,[w*.5,.565*run,rise*.57],pick(['a59372','c1b290','a89771']) if stone else pick(timber),0 if stone else 4)
        if not stone:
            for d in [-1,1]:
                s.ball(a+X*w*.43*d+Z*rise*.552,.019,iron,7)
    for d in [-1,1]:
        u=p+X*w*.466*d
        s.tube([u-Z*.025,u+vec(0,run*n,rise*n)],.038,beam,7,4)

def gable(s,center,w,depth,rise,palette,snow=False):
    # Individually overlapping courses of cedar shakes and hammered caps.
    length=np.hypot(w,rise)
    for side in [-1,1]:
        tilt=rot(Y,side*math.atan2(rise,w))
        angle=vec(side*w,0,-rise)
        normal=tilt@Z
        block(s,center+.5*angle,[length*.506,depth,.073],beam,4,tilt)
        for j in range(9):
            f=1-(j+.54)/9
            for k in range(10+j%2):
                y=(k-4.5-.5*(j%2))*depth*.206
                q=center+angle*f+Y*y+normal*(.088+j*.003+unif(0,.019))
                block(s,q,[length*.071,depth*.102,.043],pick(palette),4,tilt@rot(Z,unif(-.025,.025)),.27)
            if snow:
                # The snow lies in wind-swept drifts across the shingles.
                for k in range(4):
                    t=unif(-.19,.19)
                    q=center+angle*(f+t*.157)+Y*(k-1.5+t)*depth*.492+normal*(.178+.024*cos(j*.95))
                    s.ball(q,[length*.129,depth*.36,unif(.071,.152)],'edfbff',18,tilt@rot(Z,t*.67),rough=.087,power=.73)
        if snow:
            u,v=np.meshgrid(np.linspace(.001,.995,86),np.linspace(-depth,depth,47))
            drift=.246+.037*np.cos(3.5*v+7*u)+.025*np.sin(8.2*u-4*v)+.009*np.cos(22*v+17*u)
            surface=center+angle*u[...,None]+Y*v[...,None]+normal*drift[...,None]
            s.add(surface,'edfaff')
        for y in [-depth,depth]:
            p=center+Y*y
            s.tube([p,p+angle],[.098,.087],wood,9,4)
            s.tube([p+normal*.058-Y*.077,p+angle+normal*.058-Y*.077],.023,gold,6,9)
            s.ball(p+angle-Y*.068,.052,gold,8,material=9)
        if snow:
            for j in range(20):
                q=center+angle+Y*unif(-depth,depth)
                s.tube([q,q-Z*unif(.103,.45)],[.041,.002],'bfedff',7)
    s.tube([center+Y*v*depth+Z*.17 for v in [-1.13,-.84,0,.84,1.13]],
           [.075,.105,.104,.105,.075],wood,11,4)

def alpine(s,fisher=False):
    x,y=(.24,2.74) if fisher else (.17,2.38)
    p=vec(x,y,.46 if fisher else .21)
    depth=.79 if fisher else .95
    w=1.11 if fisher else 1.34
    # Posts and visible notched joists.
    for a in [-.93,.93]:
        for b in [-1,0,1]:
            q=p+vec(w*a,depth*b,0)
            s.tube([q-Z*.89,q+Z*1.52],[.115,.089],wood,10,4)
            s.tube([q+Z*.096,q+Z*1.15-X*.38*a],.052,timber[2],7,4)
    block(s,p,[w+.13,depth+.17,.095],beam,4)
    for i in range(9):
        q=p+Z*(.13+i*.14)
        block(s,q,[w,depth,.078],pick(timber),4)
        for sign in [-1,1]:
            off=sign*X*(w-.05)
            s.tube([q+off-.128*Y-depth*Y,q+off+depth*Y],.083,wood,9,4)
            s.ball(q+off-Y*(depth+.128),[.086,.038,.079],'c2864f',9,material=4)
    for j in range(9):
        block(s,p+Z*(1.36+.113*j),[w*(1-j*.107),depth,.06],pick(timber),4)
    front=p-Y*depth
    for sign in [-1,1]:
        col=front+X*sign*w*.65+Z*.735
        port(s,col,.54,shutters=True)
        s.lamps.append((col-.15*Y,light,.68))
    block(s,front+Z*.55,[.313,.098,.524],beam,4)
    for i in range(-2,3):
        block(s,front+vec(i*.105,-.115,.54),[.048,.033,.47],timber[(i+2)%5],4)
    for z in [.32,.88]:
        block(s,front+vec(0,-.15,z),[.26,.031,.038],iron)
        for side in [-1,1]:s.ball(front+vec(.215*side,-.18,z),.021,gold,7,material=9)
    s.ball(front+vec(.161,-.2,.52),.049,gold,10,material=9)
    port(s,front+Z*1.674,.51)
    s.lamps.append((front+Z*1.69-Y*.14,light,.48))
    gable(s,p+Z*2.47,w+.264,depth+.219,1.24,slate if fisher else tiles,not fisher)
    if not fisher:
        for j in range(8):
            q=p+vec(-.84,.22,1.65+.144*j)
            block(s,q,[.209 if j==7 else .171,.181,.081],pick(['766458','705857','56414a']))
        block(s,q+Z*.09,[.202,.183,.067],'edfcff')
        stairs(s,front-Y*.54-Z*.22,.82,4,.08,.15)
        curve(s,front+vec(-1.31,-.34,1.37),front+vec(1.31,-.34,1.37),.17,.012,beam,11)
    else:
        stairs(s,front-Y*.86-Z*.43,.78,6,.095,.14)
        for sign in [-1,1]:
            post=front+vec(w*sign,-.26,-.56)
            s.tube([post,post+Z*1.69],.057,'936038',10,4)
            curve(s,post+Z*1.52,post+X*.84*sign+Z*.73,.13,.019,beam,3,'ebffa6')
            lantern(s,post+Z*1.77,.96,'ccffa4')
    for i in range(22):
        g=vec(-1.8+rand()*.6,1.05+rand()*.86,.12)
        s.tube([g,g+X*.32],[.083,.103],timber[i%5],8,4)

def basalt(s):
    # Refractory stone, a toothed bronze wheel and iron braces at the vent.
    p=vec(.61,1.55,.08)
    for side in [-1,1]:
        for i in range(7):
            q=p+X*.562*side+Z*(.08+i*.16)
            block(s,q,[.155,.266,.083],pick(['3a3541','544053','523a34']))
            for f in [-1,1]:
                s.ball(q+vec(.083*f,-.273,0),.019,rim,7,material=9)
    for j in range(13):
        a=pi*(j+.5)/13
        q=p+vec(.572*cos(a),0,1.14+.61*sin(a))
        block(s,q,[.136,.26,.071],pick(['5b4b54','453440','3f353b']),0,rot(Y,-a))
        block(s,q-Y*.243,[.082,.027,.038],gold,9,rot(Y,-a))
    block(s,p+vec(0,.035,.63),[.46,.071,.69],'f45113',5)
    s.ball(p+vec(0,.044,1.26),[.481,.11,.429],'ff671d',22,material=5)
    arch(s,p+vec(0,-.218,1.116),.43,.45,.04,gold,9)
    for i in range(7):
        x=.123*(i-3)
        a=p+vec(x,-.215,.13)
        s.tube([a,a+Z*(1.47-1.75*x*x)],.034,iron,8,9)
    for j in range(4):
        q=p+vec(0,-.213,.25+j*.299)
        block(s,q,[.454,.059,.03],iron,9)
    for r in [.258,.214]:
        s.tube([p+vec(r*cos(a),-.284,.89+r*sin(a)) for a in np.linspace(0,tau,49)],.023,gold,7,9)
    stairs(s,p-Y*.66,.98,4,.067,.164,True)
    s.lamps.append((p+vec(0,-.4,.69),'ff5717',2.31))
    for x,y,h in [(-1.27,2.2,3.27),(2.06,2.1,2.11),(-3.16,.94,1.33)]:
        s.lamps.append((vec(x,y-.1,h+.19),'ff7b22',1.33))
        for j in range(5):
            a=pi*(1+j*.2)
            s.lamps.append((vec(x+.48*h*cos(a),y+.48*h*sin(a),h*.53),'ff4810',.35))

def dome(s,p,r,h,tint):
    # A copper onion dome with a raised seam above each inset panel.
    def profile(t):
        return r*(1.03-.19*np.cos(t*pi*2))*(1-t**1.15)**.92
    u=np.linspace(0,tau,145)
    rows=[];cols=[]
    for t in np.linspace(0,.999,33):
        width=profile(t)*(1-.016*np.cos(u*16))
        rows.append(p+np.stack([np.cos(u)*width,np.sin(u)*width,np.full_like(u,t*h)],-1))
        cols.append(mix(tint,'96bca9',.1+.16*t+.08*np.sin(9*u)[:,None]))
    s.add(rows,cols,material=9)
    for i in range(16):
        a=i*tau/16
        s.tube([p+pol(a,profile(t),h*t) for t in np.linspace(0,.99,21)],.011,gold,6,9)
    s.tube(circle(p,r*.838),.027,gold,8,9)
    s.tube([p+Z*h*.935,p+Z*(h+.243)],[r*.059,.003],gold,7,9)
    s.ball(p+Z*(h+.056),r*.12,rim,9,material=9)

def kiosk(s,p,r,h,tint):
    s.tube([p+Z*t*h for t in [0,.08,.11,.74,.78,.93,.948,1]],
           [r*.93,r*.93,r*.8,r*.8,r*.92,r*.92,r*1.03,r*1.03], 'd9a565',12,flat=.94)
    for t in [.08,.731,.78,.92,.994]:
        s.tube(circle(p+Z*h*t,r*(1.04 if t>.93 else .93)),.034,gold,6,9)
    for j in range(12):
        a=j*tau/12+pi/12
        window=p+pol(a,r*.801,h*.483)
        s.ball(window,[r*.081,r*.132,h*.197],beam,14,rot(Z,a),power=.53)
        s.ball(window+pol(a,r*.064),[r*.044,r*.087,h*.153],light,14,rot(Z,a),material=5,power=.51)
        s.ball(p+pol(a,r*.924,h*.856),[r*.071,r*.19,h*.06],tint,10,rot(Z,a),power=.53)
    dome(s,p+Z*h,r*1.082,r*1.24,tint)
    s.lamps.append((p+vec(0,-r*.951,h*.51),light,r*1.44))

def desert(s):
    kiosk(s,vec(1.865,1.945,.497),.701,2.704,jade)
    kiosk(s,vec(-.494,2.351,.82),.462,1.982,'296e71')
    for i in range(13):
        a=pi*(i+.5)/13
        q=vec(.666+.88*cos(a),1.82,.992+.893*sin(a))
        block(s,q,[.172,.28,.114],pick(['dfaf78','eecc81','cd8250']),0,rot(Y,-a))
        block(s,q-Y*.276,[.103,.04,.071],jade if i%2 else rim,9,rot(Y,-a))
    for d in [-1,1]:
        p=vec(.666+.88*d,1.82,.12)
        for k in range(6):
            block(s,p+Z*.144*k,[.183,.26,.09],pick(['ffc389','e5a677','b96a45']))
        lantern(s,p+vec(0,-.41,.85),.93)
    p=vec(.66,1.84,.79)
    block(s,p,[.732,.17,.81],iron)
    arch(s,p+vec(0,-.152,.13),.652,.79,.063,wood,4)
    for j in range(9):
        x=.134*(j-4)
        height=.87+.72*sqrt(1-(x/.69)**2)
        block(s,p+vec(x,-.161,height*.5-.78),[.066,.052,height*.5],pick(timber),4)
    for j in range(3):
        for d in [-1,1]:
            v=p+vec(.33*d,-.227,.394*j-.51)
            block(s,v,[.273,.021,.033],gold,9)
            for side in [-1,1]:s.ball(v+X*.209*side-Y*.03,.018,rim,8,material=9)
    stairs(s,vec(.66,1.11,.032),1.46,4,.055,.14,True)

def watch(s,p,size):
    # The brick courses taper upward and their vertical joints are staggered.
    t=size
    s.tube([p,p+Z*1.94*t],[.52*t,.246*t],beam,44)
    for j in range(14):
        z=(j+.5)*.1383
        r=(.53-.137*z)*t
        for i in range(20):
            a=tau*(i+.5*(j%2))/20
            paint=pick(['bc3c25','9e3629','b03626']) if (j//4)%2==1 else pick(['f3e0ba','f5dbb1','efd5ac'])
            block(s,p+pol(a,r,z*t),[.054*t,r*.156,t*.072],paint,0,rot(Z,a)@rot(Y,-.137))
    for z in [.04,.56,1.887,1.94]:
        s.tube(circle(p+Z*t*z,(.589-.137*z)*t),.029*t,beam if z<1.8 else gold,8)
    for j in range(3):
        z=.31+.576*j
        port(s,p+vec(0,-.551+z*.137,z)*t,.235*t)
    s.ball(p+Z*1.969*t,[.526*t,.526*t,.064*t],iron,28,power=.38)
    for j in range(16):
        a=tau*j/16
        q=p+pol(a,.479*t,1.97*t)
        s.tube([q,q+Z*.227*t],.017*t,iron,5)
        if j%2==0:
            q=p+pol(a,.293*t,1.962*t)
            s.tube([q,q+Z*.472*t],.026*t,metalCol,6,9)
    for z in [2.04,2.207]:
        s.tube(circle(p+Z*z*t,.48*t),.016*t,iron,7)
    s.ball(p+Z*2.204*t,[.273*t,.273*t,.223*t],'ffe78e',32,material=5,power=.61)
    s.tube([p+Z*t*z for z in [2.436,2.51,2.556,2.82,2.996]],
           [.42*t,.43*t,.34*t,.065*t,.004], '963527',16,flat=.69)
    s.tube(circle(p+Z*2.49*t,.435*t),.026*t,gold,8,9)
    s.ball(p+Z*2.862*t,.056*t,rim,12,material=9)
    s.lamps.append((p+vec(0,-.376,2.234)*t,'ffcf74',1.79))

metalCol='66524a'

def wharf(s):
    # A cartographer's hut, sail drying on the dock and a small wooden dory.
    p=vec(.19,2.59,.09)
    block(s,p+Z*.471,[.875,.59,.53],plaster)
    for j in range(7):block(s,p+Z*(1+j*.078),[.845*(1-j*.125),.58,.043],plaster)
    gable(s,p+Z*1.595,1.062,.786,.732,tiles)
    port(s,p+vec(.41,-.62,.557),.394,shutters=True)
    block(s,p+vec(-.324,-.6,.386),[.26,.052,.389],'18465b')
    for j in range(6):block(s,p+vec(-.523+j*.078,-.654,.386),[.033,.033,.373],jade)
    s.ball(p+vec(-.181,-.691,.405),.033,gold,7,material=9)
    lantern(s,p+vec(.063,-.79,.791),.82)
    # The boat lies beside the pier, clear of the actual crossing.
    q=vec(4.377,-1.682,-.568)
    axis=rot(Z,.29)
    def hull(t,j):
        length=1.084*(.77+.23*j)
        return q+axis@vec(t*length,.343*(1-t*t)**.78*(.44+.56*j),.469*j+.094*(t*t))
    for side in [-1,1]:
        for j in range(6):
            strip=[]
            for f in [j/6,(j+.98)/6]:
                points=[]
                for t in np.linspace(-1,1,42):
                    a=axis.T@(hull(t,f)-q)
                    a[1]*=side
                    points.append(q+axis@a)
                strip.append(points)
            s.add(strip,pick(timber) if j<5 else jade,material=4)
            if j==5:s.tube(strip[1],.031,'e9c686',8,4)
    for j in range(3):
        w=.31 if j==1 else .274
        block(s,q+axis@vec(.43*(j-1),0,.408),[.098,w,.029],timber[3],4,axis)
    block(s,q+Z*.09,[.7,.145,.11],timber[1],4,axis,.67)
    for d in [-1,1]:
        a=q+axis@vec(-.68,d*.071,.447)
        b=q+axis@vec(.37,d*.115,.49)
        s.tube([a,b],.022,gold,6,4)
        block(s,b,[.119,.051,.029],timber[4],4,axis,.66)
    curve(s,q+axis@vec(.966,0,.499),vec(5.36,-1.02,.319),.29,.017,rim)

def mushroom(s):
    for x,y,h in [(-2.43,1.39,2.84),(2.52,1.36,2.47),(-1.43,2.34,1.78),(.07,2.37,1.39)]:
        p=vec(x,y-.152*h,.022)
        block(s,p+Z*.344,[.22,.223,.357],wood,4,soft=.57)
        for j in range(6):
            u=(j-2.5)*.058
            height=.345+sqrt(max(.0,.0324-u*u))
            block(s,p+vec(u,-.22,height*.5),[.027,.022,height*.49],['238e83','2e766f'][j%2])
        arch(s,p+vec(0,-.246,.344),.176,.18,.024,gold,9)
        s.ball(p+vec(.098,-.256,.237),.027,rim,7,material=9)
        q=p+vec(.04,-.155,h*.449)
        port(s,q,h*.143,'ffbd57')
        s.lamps.append((q-Y*.164,'ffb34e',.65))
        if h>1.9:
            for i in range(17):
                a=i*.162-2.103
                u=vec(x,y,0)+pol(a,.542,.044+.037*i)
                block(s,u,[.169,.063,.031],pick(timber),4,rot(Z,a))
    curve(s,vec(-2.616,1.976,1.77),vec(2.614,1.731,1.641),.656,.011,wood,21,'ffe599')

def observatory(s):
    p=vec(.345,1.964,1.629)
    for n,r in enumerate([1.32,.995,.881]):
        basis=rot(X,.35*n)@rot(Y,.44*n)
        s.tube([p+basis@vec(cos(a)*r,0,sin(a)*r) for a in np.linspace(0,tau,101)],.04 if n==0 else .025,gold,8,9)
        for j in range(24):
            v=basis@vec(cos(j*tau/24),0,sin(j*tau/24))
            s.tube([p+v*r,p+v*(r+.115 if j%3==0 else r+.059)],.014,rim,7,9)
    for n in range(8):
        v=rot(Y,n*pi/4)@Z
        q=p+v*.76
        s.tube([q,q+v*.28,q+v*.72],[.01,.098,.004],gold,7,9)
        s.ball(q+v*.18,.073,'fff3c7',10,material=5)
    s.tube([p-Z*.629,p,p+Z*.629],[.001,.251,.001],'98e7ff',6,material=5,flat=.85)
    s.lamps.append((p-.286*Y,'6cdfff',1.768))
    for d in [-1,1]:
        u=p+vec(d*1.266,-.113,-1.641)
        for j in range(5):
            block(s,u+Z*j*.166,[.282-.016*j,.36,.093],plaster)
        lantern(s,u+Z*.944,.98,'fce1a4')
    stairs(s,p+vec(0,-.873,-1.66),1.97,6,.049,.148,True)

def grove(s):
    # Split the stairs around the pool. Gold-inlaid stone follows the lip
    # of the waterfall without obstructing the animated spray.
    center=vec(1.378,2.799,1.98)
    for sign in [-1,1]:
        p=center+X*.773*sign-Y*.14
        for i in range(6):
            block(s,p+vec(0,0,.169*i-.224),[.204,.261,.095],pick(['797862','9c9562','737254']),6)
        lantern(s,p+vec(0,-.253,.861),.947,'7afaff')
        for k in range(5):
            base=p+vec(.1*rand(),-.275,.68)
            width=unif(.05,.154)
            h=unif(.79,1.37)
            path=[base+vec(.05*sin(i*.35),-.14*i/20,-h*i/20) for i in range(21)]
            s.tube(path,.01,'49512b',7,1)
            for i in range(2,19):
                s.ball(path[i],[width*.48,.016,width*.74],pick(['34853a','679331','91ac38']),7,rot(Y,(-1)**i*.56),material=1)
    for j in range(11):
        a=(j+.5)*pi/11
        q=center+vec(.787*cos(a),-.14,.59+.67*sin(a))
        block(s,q,[.189,.273,.11],pick(['75705a','959263','84806b']),0,rot(Y,-a))
        block(s,q-Y*.262,[.09,.036,.062],gold,9,rot(Y,-a))
    arch(s,center+vec(0,-.427,.59),.692,.591,.027,gold,9)
    for j in range(3):
        p=center+vec((j-1)*.211,-.31,1.226)
        curve(s,p,p-Z*(.31+.13*(j%2)),.0,.012,gold)
        s.ball(p-Z*(.356+.13*(j%2)),[.053,.052,.113],'61edff',10,material=5)
    s.lamps.append((vec(1.4,1.37,.38),'4be8ff',.98))
    # A bark-roofed pavilion above a bowed suspension walk.
    treehouse=vec(-1.599,2.305,1.69)
    for j in range(8):
        a=tau*j/8
        p=treehouse+pol(a,.51)
        s.tube([p-Z*1.79,p+Z*.69],[.072,.054],pick(timber),7,4)
        s.tube([p-Z*.72,p-Z*.045+pol(a,.24)],.047,timber[2],7,4)
    for j in range(9):
        block(s,treehouse+vec(0,(j-4)*.139,0),[.747,.069,.036],pick(timber),4)
    s.tube([treehouse+Z*.052,treehouse+Z*.68],[.402,.424],'b97537',12,4)
    port(s,treehouse+vec(0,-.412,.341),.361,'ffce72')
    s.lamps.append((treehouse+vec(0,-.574,.338),'ffd168',.56))
    for i in range(3):
        q=treehouse+Z*(.694+i*.154)
        r=.926-i*.214
        s.tube([q,q+Z*.23,q+Z*.354],[r,r*.529,.027],['184737','25604c','498556'][i],10,flat=.82)
        for j in range(10):
            u=q+pol(j*tau/10,r)
            s.tube([u,q+Z*.329],[.025,.01],timber[3],5,4)
        s.tube(circle(q,r,10),.025,wood,6,4)
    s.ball(treehouse+Z*1.38,.067,rim,9,material=9)
    u=treehouse+vec(.59,-.19,.06)
    v=vec(.71,2.44,2.059)
    for j in range(18):
        t=(j+.5)/18
        q=u+(v-u)*t-Z*.204*4*t*(1-t)
        block(s,q,[.047,.206,.023],pick(timber),4,rot(Z,.118)@rot(Y,.29-.98*t))
        for d in [-1,1]:
            a=q+Y*.185*d
            if j%3==0:s.tube([a,a+Z*.31],.012,rim,4)
    for d in [-1,1]:
        offset=Y*.188*d
        curve(s,u+offset,v+offset,.204,.023,wood)
        curve(s,u+offset+Z*.31,v+offset+Z*.31,.204,.016,rim,5 if d<0 else 0)
    curve(s,vec(-2.934,1.64,1.98),treehouse+vec(.37,-.62,.494),.264,.017,wood,6)

def details(s,biome):
    rng.seed(7823)
    if biome=='Snow':alpine(s)
    if biome=='Swamp':alpine(s,True)
    if biome=='Ocean':wharf(s)
    if biome=='Sky':observatory(s)
    if biome=='Volcano':basalt(s)
    if biome=='Mushroom':mushroom(s)
    if biome=='Desert':desert(s)
    if biome=='Jungle':grove(s)
    # Lamps frame the dock. Gilt pins and rope lashings stay outside the
    # creature path. Small warm reflectors continue along the rocky rim.
    for sign in [-1,1]:
        p=vec(5.36,-.52+sign*.52,.546)
        lantern(s,p,.638,'ffaf53',.83)
    for side in [-1,1]:
        p=vec(2.924*side,-1.874,0)
        q=p+Z*.419
        s.tube([p-Z*.252,q],[.064,.048],wood,7,4)
        lantern(s,q,.83,'ffb443',.86)
    # Scatter loose grass and low blossoms into the previously bare interior.
    for j in range(306):
        a=j*2.399963
        radius=unif(.42,.91)
        if abs(sin(a))<.17:continue
        x=cos(a)*4.18*radius
        y=sin(a)*3.53*radius
        p=vec(x,y,isle.turfheight(x,y)+.021)
        if biome in ['Snow','Volcano','Ocean','Desert']:
            for k in range(3):
                q=p+pol(k*2.11,.026*k)
                r1=unif(.009,.047)
                s.ball(q,[r1,r1*.741,r1*.485],pick(isle.stone) if biome!='Snow' else 'e5f4ff',6,material=7)
            continue
        for i in range(5):
            u=p+pol(i*2.399,.064)
            h=unif(.056,.179)
            d=pol(i*2.399+.52,.074,h)
            s.tube([u-Z*.05,u+.67*d,u+d],[.008,.009,.001],pick(isle.grass),3,1)
        if j%6==0:
            for i in range(3):
                u=p+pol(2.399*i,.068,.072)
                isle.bloom(u,.037,pick(['ffd887','ead1ed','fff5cc']))
