"""Procedural field guide. One rooted specimen per atlas cell.
The renderer uses supersampled visibility, area shadows and a thin leaf lobe.
Coordinates are Z-up, in metres relative to a roughly one-metre plant.
"""
import argparse
from raylight import *

ROOT=vec(0,0,0)
SAGE='497242'
TIP='aac458'
AZURE='465cda'
VIOLET='8554dc'

# Curved leaves and individual petals. Curl across the midrib, twist the
# edges and let some blades arch back toward the earth.
def blade(scene,p,a,rise,span,half,low,high,arch=0,cupping=.26,curve=.0,
          power=.79,fan=.0,flute=0,wave=.0,leaf=False):
    m,n=13,11
    f=np.linspace(0,1,m,dtype=F)[:,None,None]
    b=np.linspace(-1,1,n,dtype=F)[None,:,None]
    rad=pol(a,1)
    wide=pol(a+pi/2,1)
    width=(.009+.991*np.sin(pi*f*.999)**power)*(1+fan*(f-.5))
    width*=1+flute*np.sin(f*33)**2
    long=f*span
    q=p+rad*long+Z*(rise*f+np.sin(pi*f)*arch)+wide*(curve*f*f)
    slope=Z*span-rad*(rise+pi*arch*np.cos(pi*f))
    bulge=b*b*cupping+.24*np.exp(-abs(b)*9)+wave*np.sin(f*17+b*8+1.5)*b*b
    v=q+width*half*(wide*b+bulge*norm(slope))
    c=mix(low,high,np.sqrt(f))
    c=c*(1+.063*np.sin(17*b+5*f)+.07*abs(b))+.063*color(high)*np.exp(-abs(b)*19)
    scene.add(v,c,material=1 if leaf else 0)
    if leaf:
        line=v[:,n//2]+Z*.0009
        scene.tube(line,np.linspace(.0019,.0004,m),mix(high,'f5ebaa',.32),5,1)
        for j in [2,4,6,8]:
            for side in [-1,1]:
                path=[v[j,5],v[j+1,5+2*side],v[j+2,5+4*side]]
                scene.tube(A(path)+Z*.0004,[.00086,.00074,.00027],mix(low,high,.81),4,1)

def stem(scene,base,upper,lean,w,c='76954a'):
    t=np.linspace(0,1,15,dtype=F)[:,None]
    path=base*(1-t)+upper*t+np.sin(t*pi)*lean
    scene.tube(path,np.linspace(w,.36*w,len(t)),[mix('264c36',c,i/14) for i in range(15)],7,1)
    return path

def basal(scene,c=ROOT,count=18,scale=1,low='285533',high='90b347'):
    for j in range(count):
        a=j*2.399+rand()*.31
        r=scale*unif(.166,.35)
        blade(scene,c+pol(a,.034,-.008),a,unif(.038,.269)*scale,r,
          unif(.036,.073)*scale,low,mix(high,'eee590',rand()*.22),
          .12*scale,.42,unif(-.088,.088)*scale,flute=.021,wave=.17,leaf=True)

def pod(scene,base,a,rise,r,low,high,curve=.0,lip=0,glow=False):
    angle=np.linspace(0,tau,17,dtype=F)[None,:,None]
    f=np.linspace(0,1,13,dtype=F)[:,None,None]
    axis=norm(pol(a,curve,rise))
    left=pol(a+pi/2,1)
    side=np.cross(left,axis)
    q=base+f*pol(a,curve,rise)
    radial=left*np.sin(angle)+side*np.cos(angle)
    width=r*(np.sin(f*pi*(.999-.41*lip))**.69+.018)*(1.+.113*np.cos(5.*angle))
    v=q+radial*width+axis*lip*.34*r*np.cos(5*angle)*f**5
    colors=mix(low,high,np.sqrt(f))*(.97+.067*np.cos(5.*angle)+.053*np.sin(15.*angle))
    scene.add(v,colors,material=5 if glow else 0)
    if lip:
        rim=v[-1]
        scene.tube(rim,.00146,high,5)

def head(scene,p,scale,kind,tilt=0,angle=0):
    # Work in a local flower frame so that stem, receptacle, stamens and
    # overlapping petals all tilt together.
    start=len(scene.v)
    count,radius,width,rise,low,tip=(
        (15,.091,.014,.012,'ffd963','fffefa'),
        (6,.102,.064,.045,'850927','ff4123'),
        (6,.143,.047,.086,'ffd36a','fff6e5'),
        (7,.109,.047,.034,'3e2cc4','928fff'),
        (10,.082,.023,.038,'ff5512','ffe530'),
        (7,.103,.048,.076,'3942b2','99dfff')
    )[kind]
    scene.ball(ROOT,(.022,.023,.014),'748437',10)
    for j in range(count):
        a=tau*j/count+.087*rand()
        lean=unif(.88,1.11)
        blade(scene,pol(a,.012,.003+j*.00025),a,rise*lean+rand()*.018,
          radius*lean,width,low,tip,unif(.009,.027),.52,unif(-.011,.01),
          power=.54 if kind==1 else .78,fan=.69,wave=.24,flute=.021)
    dark=kind==1
    scene.ball(Z*.02,(.026,.026,.018),'3e253e' if dark else 'e88214',14)
    for j in range(31 if kind!=2 else 8):
        a=j*2.399
        r=.026*sqrt((j+1)/31)
        tip=pol(a,r,.019+.017*sqrt(max(0,1-(r/.028)**2)))
        if kind==2:
            tip+=pol(a,.039,.08+rand()*.027)
            scene.tube([ROOT,tip*.71,tip],[.002,.0016,.0013],'ffc97d',4)
        scene.ball(tip,(.0037,.0037,.015 if kind==2 else .0047),
            pick(['302a3b','432338']) if dark else pick(['ffa431','ffe76a']),6)
    R=rot(Z,angle)@rot(X,tilt)
    for j in range(start,len(scene.v)):
        scene.v[j]=scene.v[j]@R.T*scale+p
        scene.n[j]=scene.n[j]@R.T

def daisies(scene,kind):
    basal(scene,count=14,scale=.89)
    count=5 if kind==2 else 9
    for j in range(count):
        a=j*2.399+.55
        h=unif(.45,.79)+.19*(1.-j/count)
        b=pol(a,rand()*.16)
        p=pol(a,unif(.13,.359),h)
        path=stem(scene,b,p,pol(a+.76,.078),.008)
        for k in range(6):
            q=path[1+k*2]
            blade(scene,q,k*2.399+a,.14,.097,.029,SAGE,TIP,.033,.36,-.022,leaf=True)
        head(scene,p,unif(.68,1.17),kind,unif(.287,1.09),unif(-1.43,1.5))
    for j in range(4):
        a=rand()*tau
        end=pol(a,.27,unif(.36,.57))
        stem(scene,pol(a,.08),end,pol(a-.45,.049),.007)
        pod(scene,end,a,.054,.021,'4c7230','f8b64f',curve=.02)

def spires(scene,kind):
    basal(scene,count=19,scale=.95,low='174335',high='8eb850')
    colors=[('342c9f','578cff','e1defe'),('af235f','ff5e9e','ffd9ee'),
            ('5d2e88','bc69ee','ffddfd'),('863227','ff5436','ffb537')]
    low,mid,top=colors[kind]
    number=[6,5,14,6][kind]
    for j in range(number):
        a=j*2.399+.9
        rise=unif(.676,.94) if j else 1.
        p=pol(a,(.18+rand()*.19) if j else .054,rise)
        path=stem(scene,pol(a,.115),p,pol(a-.8,.051),.009)
        for k in range(5):
            q=path[2+k]
            for side in range(5 if kind==0 else 1):
                phase=k*2.399+a+side*.54
                blade(scene,q,phase,.084,unif(.11,.187),.025,SAGE,TIP,.045,.46,.012,leaf=True)
        n=[62,21,23,30][kind]
        for i in range(n):
            b=2.399*i+.21
            f=i/n
            h=[.446,.34,.226,.33][kind]
            size=.44+.69*(1.-f)**.58
            center=(1-f)*h/rise
            q=p*(1-center)+pol(a,.115)*center+pol(a-.8,.051)*sin(pi*center)
            c=mix(low,mid,.15+.85*f)
            tip=mix(mid,top,.07+f**3*.93)
            if kind==1:
                pod(scene,q,b,-.042*size,.034*size,c,tip,.083*size,.98)
                for m in range(5):
                    spot=q+pol(b,.061*size,-.048*size)+pol(b+1.57,(m-2)*.007*size)
                    scene.ball(spot,.0034,low,6)
            elif kind==3:
                blade(scene,q,b,.103*size,.065*size,.034*size,c,tip,.013,.84,leaf=True)
                pod(scene,q,b,.077*size,.018*size,c,tip,.025*size)
            else:
                r=.043 if kind==0 else .024
                blade(scene,q,b,r*.78*size,r*1.34*size,r*.51*size,c,tip,
                      -.006,.52,power=.62,fan=.45)
                for d in [-1,1]:
                    blade(scene,q,b+.26*d,r*.27*size,r*size,r*.33*size,mid,tip,.007,.45)
        pod(scene,p,a,.045,.013,mid,top,.01)

def bells(scene):
    basal(scene,count=19,scale=1.08)
    for j in range(10):
        a=j*2.399
        start=pol(a,.09)
        p=pol(a,.24,unif(.42,.94))
        path=stem(scene,start,p,pol(a+.73,.052),.008)
        for k in range(5):
            blade(scene,path[k],a+k*2.313,.26,.208,.028,SAGE,TIP,.153,.23,leaf=True)
        for k in range(4):
            b=a+k*2.39
            end=path[-1-k]+pol(b,.095,.042)
            scene.tube([path[-2-k],end+pol(b,-.028,.033),end],.0027,'669541',6)
            pod(scene,end,b,-.084,.048,'28288c','76a4ff',.039,.87)
            for s in range(3):
                scene.ball(end+pol(b,.052,-.097)+pol(s*2.09,.011),(.003,.003,.014),'ffd775',6)

def plume(scene,white=False):
    count=13 if white else 19
    for j in range(count):
        a=2.399*j
        start=pol(a,.086)
        h=unif(.46,.96)
        p=pol(a,unif(.15,.388),h)
        stem(scene,start,p,pol(a+.87,.088),.005,'dbb668')
        for k in range(4):
            blade(scene,start,k*2.399+a,unif(.2,.56),unif(.06,.33),.014,
                '405b36','acb26b' if white else 'e6b054',.18,.16,leaf=True)
        if white:
            scene.ball(p,(.046,.041,.049),'f2f5df',14,rough=.13)
        else:
            scene.tube([p,p+pol(a,.045,.128)],.004,'ffe2aa',5)
        for k in range(84 if white else 48):
            b=k*2.39
            f=k/84 if white else k/48
            base=p if white else p+pol(a,.045*f,.13*f)
            end=base+pol(b,.052 if white else .021,(f-.43)*.12 if white else .058)
            if not white:
                pod(scene,base,b,.028,.009,'ad6e29','ffe6ad',.015)
            scene.tube([base,(base+end)/2+Z*.01,end],[.0021,.0017,.00043],
                'fffdfa' if white else 'ffedbb',4,1)

def tropical(scene):
    basal(scene,count=11,scale=1.22)
    for j in range(10):
        a=j*2.399
        p=pol(a,.179,unif(.22,.55))
        stem(scene,pol(a,.093),p,pol(a+.74,.053),.017,'a8ba49')
        blade(scene,p,a,.18,.317,.114,'154a3f','68b654',.13,.72,.044,
              wave=.28,leaf=True,flute=.055)
    for j in range(4):
        a=j*2.399+.5
        p=pol(a,.215,unif(.57,.83))
        stem(scene,pol(a,.087),p,pol(a-.43,.071),.012)
        blade(scene,p,a,.046,.236,.073,'be1941','ed6354',-.021,.91,leaf=True)
        for s in range(7):
            b=a+unif(-.77,.69)
            blade(scene,p+pol(a,.128*s/7),b,unif(.104,.237),.104,.021,
                'eb2721','ffcf45',.031,.74)
        blade(scene,p+pol(a,.114),a,.133,.125,.023,'1a1455','675ce5',.038,.73)

def fern(scene):
    for j in range(16):
        a=j*2.399
        h=unif(.18,.72)
        arc=unif(.164,.36)
        r=unif(.272,.49)
        def center(t):return pol(a,r*t,h*t+sin(t*pi)*arc)
        scene.tube([center(i/16) for i in range(17)],np.linspace(.009,.001,17),'869543',7,1)
        for k in range(1,20):
            f=k/20
            for d in [-1,1]:
                width=(.045+.116*sin(f*pi))*(1-f**2*.51)
                blade(scene,center(f),a+d*1.114,.032*(1-2*f)+.028,
                    width,.026,'275839','9dbf41',.032,.31,.014*d,
                    power=.61,flute=.08,wave=.22,leaf=k%2==0)

def aloe(scene):
    for j in range(36):
        t=j/36
        a=j*2.399
        rise=unif(.28,.47)*(1.1-t*.87)
        blade(scene,ROOT,a,rise,.056+t*.39,.049+rand()*.021,
              '305352','b1bc65',.079,.77,flute=.051,leaf=True)
    for j in range(3):
        a=j*2.399
        p=pol(a,.129+j*.055,.976-j*.165)
        stem(scene,ROOT,p,pol(a+.86,.076),.012,'d37e24')
        for k in range(55):
            phase=k*2.399
            t=k/55
            q=p+pol(a,-t*.03,-t*.22)
            c=mix('fb211a','ff922c',t)
            pod(scene,q,phase,.032-.109*t,.012,c,'ffdf62',.053,.67)

def mushrooms(scene,water):
    basal(scene,count=19,scale=.66)
    for j in range(12 if water else 7):
        a=j*2.399+.48
        h=unif(.26,.64) if j else .83
        p=pol(a,unif(.19,.36) if j else .033,h)
        radius=unif(.078,.163) if j else .232
        stem(scene,pol(a,.137),p,pol(a+.78,.072),radius*.219,
             'a2eadb' if water else 'ffdbaf')
        start=len(scene.v)
        A0=np.linspace(0,tau,41,dtype=F)[None,:,None]
        f=np.linspace(0,1,19,dtype=F)[:,None,None]
        rad=radius*np.sin(1.72*f)
        outline=.97+.038*np.sin(A0*6+.72*f)+.029*np.cos(A0*11)
        radial=X*np.cos(A0)+Y*np.sin(A0)
        v=rad*radial*outline+Z*(radius*(np.cos(f*1.63)+outline*.039))
        c=mix('63e2ff' if water else 'ff9139','3143a6' if water else 'b81226',f)
        scene.add(v,c*(.93+.074*np.cos(A0*11)),material=0)
        for k in range(54):
            b=tau*k/54
            scene.tube([ROOT-Z*.029,pol(b,radius*.73,-.031),pol(b,radius*.98,-.006)],radius*.025,'7bfdf4' if water else 'ffdeba',5,5 if water else 0)
        for k in range(30):
            t=rand()*1.42
            b=rand()*tau
            q=pol(b,radius*sin(t),radius*cos(t))
            scene.ball(q,.004+radius*.068*rand(),'bdfef4' if water else 'fff5d3',6,material=5 if water else 0)
        R=rot(Z,a)@rot(X,unif(-.33,.43))
        for k in range(start,len(scene.v)):
            scene.v[k]=scene.v[k]@R.T+p
            scene.n[k]=scene.n[k]@R.T

def lanterns(scene):
    basal(scene,count=12,scale=.86)
    for j in range(6):
        a=j*2.399
        p=pol(a,unif(.105,.264),.91-j*.067)
        path=stem(scene,pol(a,.044),p,pol(a+.58,.067),.008)
        for k in range(7):
            b=a+2.399*k
            blade(scene,path[k*2],b,.098,.173,.071,'485533','d8b342',.084,.28,flute=.047,leaf=True)
        for k in [6,10,14]:
            b=a+2.399*k
            fruit=path[k]+pol(b,.123,.057)
            scene.tube([path[k],fruit+Z*.033,fruit],.003,'cba759',6)
            pod(scene,fruit,b,-.139,.059,'b23716','ffb423',0)
            for side in range(6):
                angle=side*tau/6
                pts=[fruit+pol(angle,.061*sin(.999*pi*i/12),-.139*i/12) for i in range(13)]
                scene.tube(pts,.0021,'ffbe59',4)
            scene.ball(fruit-Z*.066,.043,'ff8c27',10,material=5)

def plant(index):
    rng.seed(7931+index)
    s=Stage()
    [lambda:spires(s,0),lambda:spires(s,1),lambda:daisies(s,0),lambda:daisies(s,1),
     lambda:plume(s),lambda:bells(s),lambda:tropical(s),lambda:fern(s),
     lambda:aloe(s),lambda:plume(s,True),lambda:spires(s,2),lambda:daisies(s,3),
     lambda:mushrooms(s,True),lambda:lanterns(s),lambda:daisies(s,2),lambda:mushrooms(s,False)][index]()
    # Fit to a common upright square, with all stems rooted just above
    # the bottom gutter. Leave transparent texels around each crown.
    points=np.concatenate(s.v)
    reach=max(abs(points[:,0]).max()*2.21,(points[:,2]+.097*points[:,1]).max()*1.154)
    for k in range(len(s.v)):s.v[k]/=reach
    return s

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--width',type=int,default=1536)
    parser.add_argument('--samples',type=int,default=72)
    parser.add_argument('--folder',default='.cache/botanical')
    parser.add_argument('--index',type=int,nargs='*',default=list(range(16)))
    parser.add_argument('--assemble',action='store_true')
    args=parser.parse_args()
    folder=Path(args.folder)
    folder.mkdir(exist_ok=True,parents=True)
    if args.assemble:
        img=Image.new('RGBA',(2048,2048))
        for i in range(16):
            tile=Image.open(folder/f'plant-{i}.png')
            img.paste(tile.resize((512,512),Image.Resampling.LANCZOS),((i%4)*512,(i//4)*512))
        img.save('public/wild/botanical.webp',quality=95,method=6)
    else:
        for i in args.index:
            print('Specimen',i,flush=True)
            start=time.perf_counter()
            result=lighting(plant(i),args.width,args.width,1,.439,.096,args.samples,light=(-.51,-.69,1.11),
                key=1.57,fill=.91,bounce='a78c62',ao_radius=.115,soft=.267,opacity=.91)
            Image.fromarray(np.clip(result,0,255).astype('uint8')).save(folder/f'plant-{i}.png')
            print('Complete',i,round(time.perf_counter()-start,2),'s',flush=True)
