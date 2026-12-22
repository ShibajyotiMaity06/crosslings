"""Render the other seven island types on the same playable footprint."""
import island as isle
from island import *
palettes={
    'Snow':(['c8edff','d6f2ff','eafeff','82bad9','c4e6ff'],['8e9cad','868a99','658c9c','8287b6']),
    'Ocean':(['eec079','ffd987','ffeb9e','b68449','f2b760'],['b8846c','ae8066','a6897a','837d72']),
    'Desert':(['e6a051','efab54','ffc269','ad4f27','d98039'],['c8582f','ad4725','a95239','d67143']),
    'Volcano':(['756072','8d6973','a74538','523a4e','653e49'],['6f5262','493743','382a40','90504a']),
    'Mushroom':(['94c580','c9d66c','84bc56','9d5f68','6ab885'],['836396','816280','91617c','66487a']),
    'Sky':(['84dcc6','9ce9b9','dcff9b','5886ae','74dabf'],['b78ea8','c68dad','aea1c3','9c84b3']),
    'Swamp':(['7fa246','a2b545','bed248','5a7333','5c8f36'],['827065','755848','655046','74493f'])
}
def ring(p,r,h,c,n=12):
    ball(p,[r,r,h],c,n)
def fir(x,y,H):
    base=vec(x,y,0)
    tube([base,base+Z*H*.8],[H*.056,H*.024],'88543b',12,material=4)
    for i in range(4):
        z=H*(.16+i*.173)
        r=H*(.29-i*.047)
        h=H*(.289-i*.018)
        p=base+Z*z
        for c,dz,scale in [('16807c',0,1),('edfaff',h*.177,.974)]:
            v=p+Z*dz
            tube([v,v+Z*h*.11,v+Z*h*.94,v+Z*h],[r*.83,r*scale,r*.17,r*.01],c,18,flat=.66)
            for j in range(8):
                a=j*tau/8+i*.7
                ball(v+pol(a,r*.65,h*.13+unif(-.02,.02)),[r*.39,r*.31,r*.24],c,10,rot(Z,a)@rot(Y,.27))
def crystal(p,s,cols):
    for j in range(7):
        a=2.4*j
        r=unif(.11,.22)*s
        v=p+pol(a,unif(.04,.23)*s)
        ax=pol(a,.33,1)*s*unif(.44,1.31)
        c=color(pick(cols))
        tube([v,v+ax*.69,v+ax*.85,v+ax],[r*.87,r,r*.7,.001],[c*.72,c,c*1.17,rgb('f8fdff')],5,flat=1)
def snow():
    for x,y,h in [(-2.59,1.16,3.64),(-1.32,2.22,2.27),(-3.54,.4,2.16),(2.46,1.62,3.22),(3.36,.81,2.17)]:
        fir(x,y,h)
    for x,y,h in [(-.49,2.98,.79),(.56,2.8,.81),(1.64,2.32,.66),(-3.76,-.51,.86),(2.98,.37,.84),(2.64,-1.68,.53)]:
        rock(x,y,h*.29,[h*.64,h*.55,h*.68],True)
    p=vec(.29,2.39,.26)
    ball(p,[1.23,1.06,1.25],'87b0d9',36)
    for j in range(5):
        for i in range(18-j*2):
            a=tau*(i+.5*j)/(18-j*2)
            r=1.19*cos(j*.29)
            ball(p+pol(a,r,.255*j),[.154,.21*r+.025,.164],'c7f3ff',12,rot(Z,a)@rot(Y,-j*.18),power=.45)
    ring(p+Z*1.28,.53,.16,'f2fffc')
    q=p+vec(0,-1.24,.01)
    ball(q,[.49,.47,.54],'addefc',24,power=.55)
    ball(q+vec(0,-.368,-.043),[.34,.23,.433],'1c3973',22,power=.64)
    for j in range(9):
        a=j*pi/8
        ball(q+vec(.41*cos(a),-.43,.47*sin(a)),[.134,.19,.087],'dff9ff',12,rot(Y,-a),power=.44)
    for x,y,s in [(-3.36,-.91,.78),(-1.65,1.67,.69),(1.66,1.79,1.25),(2.74,.37,.8),(-2.41,-1.88,.42),(2.47,-1.97,.42)]:
        crystal(vec(x,y,0),s,['50d9ff','72ffff','72caff','56b5e9'])
    for i in range(70):
        a=rand()*tau
        p=pol(a,shape(a))*vec(3.73,3.08,0)
        s=rand()*.228+.105
        ring(p,s,s*.7,'edfbff')
    # Little snow sculpture with crooked twig arms and a knitted hat.
    p=vec(-2.73,-1.38,.21)
    ball(p,.322,'effbff',18)
    q=p+Z*.416
    ball(q,.232,'edf7ff',18)
    ring(q-Z*.18,.274,.068,'e23048')
    ring(q+Z*.17,.25,.076,'ff4861')
    ring(q+Z*.21,.209,.19,'bf1c3b')
    ball(q+Z*.423,.084,'fffdf7')
    for s in [-1,1]:
        ball(q+vec(s*.085,-.19,.066),.037,'341d35')
        v=p+vec(s*.51,0,.26)
        tube([p,v,v+vec(.08*s,0,.16)],.03,'78331b',6)
    tube([q-Y*.17,q-Y*.43+Z*.031],[.055,.004],'ff7826')
def coral(p,s,c):
    for i in range(7):
        a=i*2.4
        tip=p+pol(a,s*rand()*.57,s*unif(.36,.93))
        curve=[p,p+pol(a,.13*s,.27*s),tip-Z*.098*s,tip]
        tube(curve,[s*.12,s*.086,s*.067,s*.069],c,8)
        ball(tip,s*.073,c,8)
        for j in [-1,1]:
            v=tip-Z*.21*s
            u=v+pol(a+j,.16*s,.07*s)
            tube([v,u,u+Z*.093*s],[s*.067,s*.05,s*.045],c,6)
            ball(u+Z*.093*s,s*.05,c,6)
def lighthouse(p,s):
    for j in range(5):
        h=j*.38
        r=.56-h*.14
        tube([p+Z*h*s,p+Z*(h+.385)*s],[r*s,(r-.05)*s],'f34632' if j%2 else 'fff7cf',32)
    ring(p+Z*1.93*s,.535*s,.082*s,'41384b',24)
    ring(p+Z*1.97*s,.516*s,.07*s,'ffb556',24)
    ring(p+Z*2.21*s,.343*s,.31*s,'fff183',24)
    for i in range(7):
        a=tau*i/7
        pt=p+pol(a,.36*s,1.96*s)
        tube([pt,pt+Z*.48*s],.028*s,'603936',7)
    tube([p+Z*2.43*s,p+Z*2.76*s],[.53*s,.01],'db3a31',18,flat=.82)
    ball(p+Z*2.79*s,.068*s,'ffd138')
    for i in [0,1]:
        ball(p+vec(0,-.511+i*.14,.24+i*.82)*s,[.119*s,.043*s,.187*s],'313d55',16,power=.6)
def ocean():
    for x,y,z,r in [(-2.12,2.1,.29,1.12),(-.86,2.63,.12,.71),(-3.16,1.03,.13,.93),(2.56,1.02,.12,.89)]:
        rock(x,y,z,r)
    lighthouse(vec(-2.19,2.11,.93),1.12)
    palm(2.41,1.24,3.01,.85)
    palm(1.54,2.03,2.17,-.85)
    for x,y,s in [(-3.81,.34,1.15),(-1.03,2.24,.96),(-2.42,-1.8,.46),(2.84,-1.72,.49),(3.41,.39,.77)]:
        coral(vec(x,y,0),s,pick(['fb7474','ff643e','e64574','ffaf28']))
    for j in range(12):
        a=j*2.4
        p=pol(a,shape(a))*vec(3.7,2.91,.01)
        star(p+Z*.073,.18)
    for p,s in [((-3.56,-.72,0),.62),((-.65,2.39,0),.64),((2.94,.27,.15),.79),((1.98,1.71,.11),.86)]:
        garden(vec(*p),s,5)
    # Open pearl shell.
    p=vec(-2.9,-1.19,.09)
    for i in range(10):
        a=-.92+1.84*i/9
        for j in [0,1]:
            R=rot(X,j*1.12)@rot(Z,a)
            ball(p+R@vec(0,.44,.042),[.11,.511,.113],pick(['ff9aaa','ffcfac','ffd1da']),14,R)
    ball(p+vec(0,.14,.37),.231,'fff9ef',22)
    for x,y,s in [(-.91,2.31,.69),(-3.4,.81,.76),(-2.23,1.21,.81),(-1.36,1.4,.32),(1.95,-2.49,.26),(2.72,-1.77,.57),(3.58,.46,.53)]:
        plant(vec(x,y,.02),s,10,['099a86','94c12b','92c94c','239570'])
    for x,y,z,s in [(-2.65,1.36,.72,.6),(-2.02,1.39,.7,.49),(-3.02,.69,.73,.46),(-1.08,1.96,.44,.52),(2.83,.56,.68,.62)]:
        plant(vec(x,y,z),s,7)
    p=vec(-.14,2.49,0)
    tube([p,p+Z*1.64],.047,'d28147')
    for j in range(10):
        a=j*tau/10
        t=np.linspace(a,a+tau/10,7)
        hood=[]
        for r in [.01,.63,.92]:
            hood.append([p+pol(b,r,1.6-r*r*.46+.064*cos(10*b)*r) for b in t])
        S.add(hood,'fff4d9' if j%2 else '27b4e9')
    ball(p+Z*1.66,.09,'ed7c44')
def mesa(p,s,c):
    for i in range(5):
        h=s[2]*.21
        ball(p+Z*i*h,vec(s[0],s[1],h*1.33)*(1-i*.068),mix(c,'ffbd58',.095*i),16,rot(Z,.23),rough=.118,material=2,flat=.57,power=.49)
def cactus(p,s):
    tube([p,p+Z*s*.88],[s*.14,s*.132],'559627',14,flat=.66)
    ball(p+Z*.87*s,.133*s,'68a725')
    for sign in [-1,1]:
        u=p+vec(sign*.267,0,.45+sign*.08)*s
        v=u+Z*unif(.21,.42)*s
        tube([p+Z*.32*s,u-Z*.04*s,u,v],[.11*s,.101*s,.09*s,.088*s],'71ad29',10)
        ball(v,s*.09,'88bd3b')
        bloom(v+Z*.062*s,.09*s,'ff2f57')
    for i in range(26):
        a=i*2.4
        ball(p+pol(a,.14*s,s*unif(.06,.84)),s*.012,'fff29b',6)
def desert():
    for x,y,h in [(-2.54,1.44,2.22),(-1.71,2.24,3.01),(-.79,2.39,1.28),(2.01,1.66,1.58),(2.83,1.28,.99),(-3.65,-.62,.34)]:
        mesa(vec(x,y,.08),[.98,.77,h],pick(['ac461d','ba5020','de6037']))
    for x,y,h in [(-3.17,.62,1.85),(-2.94,-1.47,.88),(2.81,.29,2.03),(1.02,1.89,1.14),(-.91,1.83,.72)]:
        cactus(vec(x,y,0),h)
    for x,y,s in [(-3.78,-.09,.49),(-1.07,2.03,.69),(2.18,1.41,.73),(-2.37,-1.9,.38),(2.81,-1.61,.52),(3.29,.13,.49)]:
        plant(vec(x,y,0),s,12,['1a986b','3db38a','9ccc4c','518b35'])
        bloom(vec(x,y,s*.44),s*.32,'ff4360')
    for j in range(9):
        a=j*pi/8
        p=vec(.71+1.18*cos(a),2.4,1.09+1.074*sin(a))
        ball(p,[.36,.56,.375],mix('df6228','ffcc68',.3*rand()),14,rot(Y,-a),rough=.127,material=2,flat=.67,power=.55)
    for x,y,h in [(-2.49,.46,.9),(-.61,1.97,.64),(1.68,1.58,.58),(3.58,.14,.78),(-3.67,-.71,.79),(-2.68,-1.6,.6),(2.72,-1.51,.64),(1.85,-2.3,.29),(-1.56,-2.52,.28)]:
        garden(vec(x,y,0),h,6)

def fungus(x,y,s,c):
    p=vec(x,y,0)
    top=p+vec(.128*s,0,s*.89)
    tube([p,p+Z*.05*s,p+vec(0,0,s*.48),top],[.28*s,.27*s,.145*s,.19*s],
        [rgb('daa171'),rgb('ffca8e'),rgb('ffdfa4'),rgb('cd8165')],22)
    ring(top-Z*.05*s,.62*s,.137*s,'ffc581',26)
    for i in range(22):
        a=tau*i/22
        ball(top+pol(a,.377*s,-.139*s),vec(.213,.036,.047)*s,'ffe094',8,rot(Z,a))
    q=top+Z*.06*s
    ball(q,vec(.65,.65,.404)*s,c,34,rough=.03)
    for j in range(21):
        a=j*2.4;d=unif(.16,.605)
        v=q+pol(a,d*s,(.402*sqrt(1-(d/.65)**2))*s)
        sz=unif(.035,.093)*s
        ball(v,[sz,sz,sz*.35],'fff8cc',12,rot(Z,a)@rot(Y,d*1.72))
    for j in range(7):
        a=tau*j/7
        ball(q+pol(a,.65*s,.035*s),.024*s,'fff48d',8,material=5)
def mushroom():
    for x,y,h,c in [(-2.49,1.39,2.84,'e74236'),(-3.54,.58,1.62,'ff6543'),(-1.49,2.34,1.78,'f78b27'),
            (2.52,1.36,2.47,'ae40d4'),(3.37,.38,1.43,'f9558f'),(.15,2.37,1.39,'4bb3e9'),
            (-3.24,-1.01,.91,'8d49c6'),(-2.76,-1.35,.62,'ff505a'),(3.26,-1.19,.82,'ff8133')]:
        fungus(x,y,h,c)
    for x,y,r in [(-.6,2.29,.64),(1.45,2,.78),(2.89,.58,.66),(-2.24,.84,.64),(-3.34,.13,.43),(-3.16,-1.26,.53)]:
        bushes(vec(x,y,0),r,'6bba57')
    for i in range(33):
        a=rand()*tau
        p=pol(a,shape(a))*vec(3.74,2.91,0)
        plant(p,unif(.19,.62),6,['10a187','61ce8b','bbd342','3db688'])
        if i%2==0:mush(p+pol(a,.12),unif(.28,.49))
    for x,y,z in [(-3.47,.27,.5),(-2.26,1.13,.45),(1.79,1.74,.5),(2.76,.75,.63),(3.62,-.43,.31),(-2.49,-1.86,.38),(2.36,-1.94,.49)]:
        garden(vec(x,y,.15),z,5)
def volcano():
    # Dark basalt cones, terraced magma pools and luminous veins.
    for x,y,h,r in [(-1.27,2.2,3.27,1.76),(2.06,2.1,2.11,1.28),(-3.16,.94,1.33,.95)]:
        p=vec(x,y,-.16)
        z=np.linspace(0,1,19)
        a=np.linspace(0,tau,57)
        def side(t):return r*(.356+.664*(1-t)**1.49)
        def at(t,u,add=0):return p+pol(u,side(t)*(1+.055*sin(u*11)) + add,h*t+.082*t*sin(7*u))
        points=[[at(t,u) for u in a] for t in z]
        palette=['362a46','4a354e','693d4a','543546','4d3444']
        colors=[[mix(palette[int(i*4)%5],'f44223',max(0,(t-.79)*4.7)) for i,u in enumerate(a)] for t in z]
        S.add(points,colors,material=2,smooth=.61)
        ball(p+Z*h,vec(.41*r,.41*r,.1),'e3350d',26,material=5)
        ball(p+Z*(h+.04),vec(.336*r,.336*r,.081),'ff7208',20,material=5)
        for j in range(19):
            v=p+pol(tau*j/19,r*.37,h+.025)
            ball(v,vec(.11,.11,unif(.046,.114))*r,'a83524',8,rough=.24,material=2,flat=.65)
        for j in range(14):
            v=p+pol(tau*j/14,r*unif(.04,.26),h+.14)
            ball(v,vec(.047,.047,.028)*r,'ffbf23',10,material=5)
        for k in range(7):
            phi=tau*k/7+.32
            path=[at(t,phi+.17*sin(k+8*t)+.046*sin(31*t),.012) for t in np.linspace(1,unif(.01,.42),39)]
            thickness=np.linspace(.063,.004,39)*r
            tube(path,thickness,'d12c08',8,material=5)
            tube([u+pol(phi,.035) for u in path],thickness*.43,'ff8a08',8,material=5)
    for x,y,s in [(-3.41,-.15,.79),(-2.63,.92,.89),(-.23,2.09,.62),(1.31,2.4,.83),(3.04,1.03,1.27),(3.4,.18,.64),(-3.13,-1.32,.49),(2.89,-1.62,.62)]:
        rock(x,y,s*.22,s)
        crystal(vec(x,y,s*.37),s,['ff8234','fb302e','c2335b'])
    for j in range(23):
        a=j*2.4
        p=pol(a,shape(a))*vec(3.85,3.06,0)
        if j%2:
            plant(p,.42,8,['ce2847','ff531e','e44e28','ff9d25'])
        else:
            ring(p,unif(.16,.25),.121,'ff4022')
            rock(*list(p-Z*.04),.28)
    for i in range(5):
        a=i*1.36
        path=[pol(a+.08*sin(11*t+i),shape(a)*t)*vec(4.05,3.16,0) for t in np.linspace(.65,.94,16)]
        for p in path:p[2]=turfheight(*p[:2])+.014
        tube(path,.035,'ff480d',6,material=5)
        tube([p+Z*.031 for p in path],.014,'ffbb15',6,material=5)
def tree(p,h,cols,willow=False):
    def trunk(t):return p+vec(.19*sin(t*6),.11*t,t*h)
    tube([trunk(t) for t in np.linspace(-.02,.94,16)],[h*(.132-.076*t) for t in np.linspace(0,1,16)],'814833',16,material=4)
    for i in range(7):
        a=i*2.4
        start=trunk(unif(.33,.59))
        end=p+pol(a,unif(.22,.33)*h,h*unif(.71,.89))
        tube([start,(start+end)*.5+pol(a,.22),end],[h*.062,h*.041,h*.02],'9c563e',10,material=4)
        tube([p+Z*.58,p+pol(a,h*.21,.084),p+pol(a,h*.34,-.06)],[h*.092,h*.051,.044],'653629',9,material=4)
        for k in range(4):
            v=end+pol(k*2.4,h*.128,rand()*h*.14)
            ball(v,vec(.236,.222,.185)*h,color(pick(cols))*unif(.9,1.11),14,rough=.14,material=1)
        if willow:
            for j in range(12):
                q=end+pol(tau*j/12,h*.201,-h*.06)
                length=h*unif(.16,.55)
                path=[q+pol(a,sin(t*6)*.092,-t*length) for t in np.linspace(0,1,11)]
                tube(path,np.linspace(.056,.012,11),pick(cols),7,material=1)
                for v in path[::2]:ball(v,[.056,.061,.145],pick(cols),8,rot(X,.363),material=1)
    ball(trunk(1),vec(.349,.344,.28)*h,pick(cols),18,rough=.18,material=1)
    for i in range(56):
        a=rand()*tau
        t=rand()*pi*.56
        q=p+pol(a,h*.64*sin(t),h*(.879+.35*cos(t)))
        ball(q,vec(.11,.114,.099)*h,color(pick(cols))*unif(.9,1.09),10,rough=.26,material=1)
        if not willow and i%4==0:bloom(q+Z*.18,h*.049,pick(['ff5279','fff8d6','ff7181']))
def cloud(p,s):
    for i in range(10):
        q=p+pol(i*2.4,s*.67,unif(-.12,.12)*s)
        ball(q,vec(.57,.51,.39)*s*unif(.77,1.36),'f0f4ff',16)
    ball(p+Z*.19*s,vec(.88,.84,.64)*s,'f6fdff',16)
def sky():
    tree(vec(-2.44,1.39,0),2.93,['ff88a5','ffc3c3','ffb4b1','ff87b7'])
    tree(vec(2.77,1.03,0),2.27,['feaae2','ffa4ca','ffc4dd'])
    for x,y,h in [(-3.51,.37,.96),(-1.21,1.96,1.55),(1.79,2.12,2.24),(3.68,.07,.81),(-2.83,-1.47,.67),(2.81,-1.68,.69)]:
        crystal(vec(x,y,0),h,['a292f7','c7a7f4','8ad4fa','ffb4e3'])
    for i in range(12):
        a=i*tau/12
        if i==0:continue
        p=pol(a,shape(a))*vec(4.49,3.69,0)
        cloud(p-Z*.23,unif(.43,.81))
    # A small rainbow above the back of the clearing.
    for j,c in enumerate(['ff7a9b','ffa658','ffe654','87df78','6dd9ff','b6a0ff']):
        tube([vec(.22+cos(a)*(1.54-j*.109),2.59,.48+sin(a)*(2.62-j*.11)) for a in np.linspace(0,pi,52)],.078,c,9,material=5)
    for x in [-1,1]:cloud(vec(x*1.39+.22,2.31,.53),.72)
    for p in [vec(-2.87,.81,0),vec(-1.81,1.79,0),vec(2.34,1.05,0),vec(3.19,-1.29,0)]:garden(p,.52,6)
def swamp():
    tree(vec(-2.56,1.45,0),3.18,['277354','4e972e','56a63b','7ca337'],True)
    tree(vec(2.67,1.04,0),2.61,['488836','218962','8fc83a','579638'],True)
    for x,y,s in [(-3.55,-.59,.78),(-.42,2.33,1.16),(1.53,1.98,.82),(3.09,-1.46,.53),(-2.59,-1.63,.52)]:
        p=vec(x,y,.026)
        ball(p,vec(1,.77,.06)*s,'219d91',24,material=3)
        for i in range(6):
            q=p+pol(2.4*i,unif(.3,.76)*s,.064)
            ring(q,s*.18,.025,'96c32d')
            if i%2==0:bloom(q+Z*.029,s*.125,'ff9ad9')
        for k in range(7):
            q=p+pol(k*.41,s*.84)
            h=unif(.42,1.17)*s
            v=q+pol(k,.097,h)
            tube([q,v],.019,'aaa828',6)
            ball(v,[.056,.056,.161],'b75124',8)
    for a in [1.08,2.52,2.96,3.66,5.44,6.21]:
        p=pol(a,shape(a))*vec(3.69,2.98,0)
        plant(p,.72,9,['21834c','55a842','8bbd1d'])
        for j in range(3):mush(p+pol(2.4*j,.38),unif(.24,.5))
