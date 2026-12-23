"""Paint a 4x4 atlas for the houses and fishing boats in the strait.
Each panel has one colour map and a packed surface map: two tangent slopes
and the fraction of warm light shining out through the shutters. Dilation
around the frame keeps tiled slate and planking clean under mipmapping.
"""
from pathlib import Path
import argparse
import sys

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'.cache'/'renderlib'))
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter
from PIL import Image


def clip(x):
    return np.clip(x,0,1)


def smooth(t):
    x=clip(t)
    return x*x*(3-2*x)


def color(rgb):
    return np.array([(rgb>>k)&255 for k in (16,8,0)],dtype='f')


def panel(size,which):
    rng=np.random.default_rng(705719+which*113)
    u,v=np.meshgrid((np.arange(size,dtype='f')+.5)/size,(np.arange(size,dtype='f')+.5)/size)
    def noise(n,m=None):
        if m is None:m=n
        grid=rng.normal(0,1,(m,n)).astype('f')
        return map_coordinates(grid,[v*m,u*n],order=3,mode='grid-wrap')
    clouds=noise(7)*.49+noise(22)*.24+noise(58)*.12+noise(146)*.13
    grain=noise(273)
    def fibres(a,b):
        wiggle=noise(7,5)*.016+noise(19,7)*.004
        return (.086*np.sin(327*(a+wiggle)+.55*np.sin(a*239))+
                .076*np.sin(881*(a+wiggle)-b*8.3)+.13*noise(86,14)+.11*clouds+.04*grain)
    vertical=fibres(u,v)
    across=fibres(v,u).T
    height=.0014*clouds+.00067*grain
    light=np.zeros_like(u)
    wall=0xf5d2a5 if which not in (8,9,10,15) else 0xf6e7cf
    base=color(wall)[None,None,:]*(.93+.18*clouds+.045*grain)[...,None]

    def coat(dist,tint,level,pattern=0,emission=0,edge=.003):
        t=smooth(dist/edge+.5)
        c=color(tint) if np.isscalar(tint) else tint
        if not np.isscalar(pattern):
            c=c*(1+pattern[...,None])
        base[:]+=(c-base)*t[...,None]
        height[:]+=t*(level+.004*pattern-height)
        light[:]+=t*(emission-light)
    def rect(x,y,w,h,tint,level,texture=None,emission=0,r=.002):
        if texture is None:texture=vertical if w<h else across
        dx=np.abs(u-x)-w*.5+r
        dy=np.abs(v-y)-h*.5+r
        d=-(np.maximum(dx,dy).clip(max=0)+np.hypot(np.maximum(0,dx),np.maximum(0,dy))-r)
        coat(d,tint,level,texture,emission,.0026)
    def disk(x,y,r,c,z,texture=0,emission=0):
        coat(r-np.hypot(u-x,v-y),c,z,texture,emission)
    def pin(x,y):
        rr=((u-x)**2+(v-y)**2)/.000042
        coat((1-rr)*.006,0xa98952,.037+.003*clip(1-rr))
    def bar(x,y,b,c,r,col,h):
        dx,dy=b-x,c-y
        k=clip(((u-x)*dx+(v-y)*dy)/max(.0001,dx*dx+dy*dy))
        d=r-np.hypot(u-x-k*dx,v-y-k*dy)
        coat(d,col,h,vertical if abs(dy)>abs(dx) else across)
    walnut=0x633a27
    honey=0xb7753e
    umber=0x442b25
    if which in (4,5,10):
        # Fire-clay scales, cedar shakes, and glazed Roman pantiles.
        n=12 if which==5 else 9
        rows=11 if which==5 else 8
        dy=v*rows+.018*grain+.022*clouds
        row=np.floor(dy).astype('i')
        x=u*n+(0 if which==10 else (row%2)*.5)+.011*grain
        dx=np.mod(x,1)
        lip=(dx-.5)**4*4 if which==4 else 0
        f=np.mod(dy,1)
        above=f<lip
        row-=above
        x-=np.where(above,.5,0)
        dx=x%1
        f+=above
        a=rng.random((rows,n))[row%rows,np.floor(x).astype('i')%n].astype('f')
        edge=np.minimum(dx,1-dx)
        chip=clip(.9+clouds*.28+grain*.14)
        crest=np.cos(dx*np.pi*2)
        face=smooth(edge*16)
        low=.26+.74*face
        tail=clip(1-f)
        wear=smooth((f-.033)*17)
        h=.012*tail+face*.005+(.012*crest if which==10 else 0)+.004*a
        shadow=(.54+.46*smooth((1-f)*4.5))*(.68+.32*wear)*(.64+.36*chip)
        shingle=0xd46540 if which==4 else 0x748398 if which==5 else 0x5e918a
        if which==5:shadow*=1+.24*vertical
        coat(1+u,shingle,h,(.89+.31*a+.12*clouds+.07*grain)*low*shadow-1)
    elif which==7:
        # Salt-softened blocks, alternating courses with bruised edges.
        v2=v+.008*clouds+.002*grain
        lines=np.floor(v2*9).astype('i')
        u2=u+.012*noise(9)+lines*.089+.004*grain
        x,y=u2*5%1,v2*9%1
        a=rng.random((9,5))[lines%9,np.floor(u2*5).astype('i')%5].astype('f')
        cut=.42-((np.abs(x-.5)*.974)**6+(np.abs(y-.5)*.961)**6)**(1/6)
        cut+=.036*clouds+.013*grain
        base[:]=color(0x665952)
        coat(cut,0xada091,.011+.007*a+.007*smooth(cut*4),.43*a-.23+.18*clouds+.081*grain,edge=.086)
    elif which==6 or which==12:
        seams=12 if which==12 else 3
        x=u*seams+clouds*.012+.003*grain
        f=x%1
        tile=np.floor(x).astype('i')
        seam=np.minimum(f,1-f)
        grain2=vertical.copy()
        for i in range(7):
            x0=(np.abs(u-rng.random())*.72)
            y0=(v-rng.random())*.32
            rr=np.hypot(x0,y0)
            grain2+=np.exp(-rr*39)*(.4*np.sin(rr*571+clouds)-.3)
        dye=rng.uniform(-.16,.22,seams).astype('f')[tile%seams]
        c=0x955635 if which==6 else 0xab7349
        coat(u+2,c,.013*smooth(seam*17),(.43+.57*smooth(seam*19))*(.97+dye+grain2)-1)
        if which==12:
            for y in [.084,.921]:
                for i in range(seams):
                    pin((i+.5)/seams,y)
    elif which==11:
        # Flax and stitching visible from the shore, with double-stitched hems.
        n=7
        fold=u*n+noise(4,3)*.019
        join=fold%1
        seam=np.minimum(join,1-join)
        weave=.032*np.sin(709*u)+.027*np.sin(819*v)
        shadow=.074*np.cos(fold*2*np.pi)-.17*(1-smooth(21*seam))
        coat(1+u,0xffe8ba,.005*(1-smooth(seam*34)),vertical*.18+.064*clouds+weave+shadow)
        for y in [.012,.988]:
            rect(.5,y,1.06,.023,0xce9961,.006)
            rect(.5,y,1.06,.0038,0xffe5ad,.011)
    elif which==13:
        # Riveted verdigris seams with brighter beaten borders.
        bell=clip(.62+clouds*.53+.16*grain)
        metal=bell[...,None]*color(0x68b0a4)+(1-bell[...,None])*color(0x725938)
        coat(u+2,metal,.005,clouds*.22+grain*.08)
        for x in [0,.25,.5,.75,1]:
            rect(x,.5,.018,1.04,0x315853,.016)
            rect(x,.5,.006,1.04,0xf6b850,.021)
        for y in [0,.5,1]:
            rect(.5,y,1.04,.012,0x657363,.02)
            for i in range(8):pin((i+.5)/8,y)
    else:
        # Lit windows sit behind the deep reveals. The tint and thickness
        # of the panes vary under a single moving warm light.
        def window(x0,y0,w,h,arched=False,fan=False):
            def shape(x,y,w,h,c,z,glow=0):
                if not arched:
                    rect(x,y,w,h,c,z,.12*clouds,glow)
                    return
                cut=np.maximum(abs(u-x)-w*.5,v-y-h*.5)
                arch=np.where(v<y-h*.5+w*.5,np.hypot(u-x,v-y+h*.5-w*.5)-w*.5,cut)
                coat(-arch,c,z,.09*clouds,glow)
            shape(x0,y0,w+.094,h+.105,umber,.013)
            shape(x0,y0,w+.062,h+.072,honey,.024)
            shape(x0,y0,w+.027,h+.032,walnut,.029)
            t=np.floor((u-x0)/w*4)
            r=np.floor((v-y0)/h*5)
            glow=clip(.74+.22*np.cos(t*41+r*17.8)+.31*(v-y0)/h+.032*grain)
            panes=0xf9b066 if not fan else 0xc88b50
            shape(x0,y0,w,h,panes,.006,glow)
            if fan:
                for j in range(-8,9):
                    for sign in [-1,1]:
                        a=(v-y0)*1.26+sign*(u-x0)*.96-.082*j
                        k=np.minimum(w*.5-abs(u-x0),h*.5-abs(v-y0))
                        coat(np.minimum(.005-abs(a),k),walnut,.017)
            else:
                rect(x0,y0,.026,h+.024,walnut,.029)
                for i in [-.22,.134,.355]:
                    rect(x0,y0+i*h,w+.012,.017,walnut,.027)
            rect(x0,y0+h*.5+.051,w+.162,.044,walnut,.036)
            rect(x0,y0+h*.5+.034,w+.17,.014,honey,.04)
        if which in (0,1,2,3,15):
            for x in [.023,.977]:
                rect(x,.5,.059,1.02,walnut,.019)
                rect(x-.021,.5,.01,1.01,honey,.021)
                for y in [.13,.84]:pin(x,y)
            for y in [.045,.929]:
                rect(.5,y,1.02,.094,walnut,.02)
                rect(.5,y-.035,1.01,.014,honey,.023)
            for sign in [-1,1]:
                a=.5+sign*.445
                b=.5+sign*.187
                bar(a,.42,b,.079,.028,walnut,.018)
                bar(a,.609,b,.882,.025,walnut,.018)
        if which==0:
            window(.5,.458,.339,.451,False)
            rect(.5,.843,.89,.031,walnut,.016)
            for x in (.269,.731):
                rect(x,.798,.033,.183,walnut,.022)
        elif which==1:
            rect(.5,.57,.56,.9,walnut,.021)
            rect(.5,.58,.472,.824,umber,.023)
            for i in range(7):
                rect(.31+i*.063,.62,.059,.738,0x96522e,.026)
            window(.5,.389,.346,.185)
            for y in [.629,.884]:
                rect(.5,y,.432,.041,umber,.027)
                for x in [.329,.675]:pin(x,y)
            disk(.626,.709,.033,0x462c20,.034)
            disk(.62,.704,.024,0xdbb56e,.037)
        elif which==2:
            window(.5,.48,.33,.38)
            for x in [.184,.816]:
                rect(x,.48,.193,.48,0x214c4c,.032)
                for j in range(11):
                    rect(x,.289+.038*j,.158,.031,0x407d72,.036)
                for y in [.274,.661]:rect(x,y,.19,.018,walnut,.043)
        elif which==3:
            for s in [-1,1]:
                bar(.5,.5,.5+s*.36,.085,.029,walnut,.028)
                bar(.5,.5,.5+s*.36,.871,.029,walnut,.028)
            rect(.5,.5,.064,.798,walnut,.032)
        elif which==8:
            for x in [.281,.718]:
                window(x,.454,.258,.551,True)
            for y in [.037,.91]:
                rect(.5,y,1.04,.043,0xa35738,.014)
                rect(.5,y+.027,1.04,.016,0xdeab66,.022)
        elif which==9:
            window(.5,.438,.324,.51,False,True)
            for x in [.21,.79]:
                rect(x,.458,.137,.57,0x215270,.023)
                for j in range(7):rect(x,.232+.073*j,.114,.062,0x456c82,.028)
        elif which==14:
            window(.5,.461,.497,.638,True)
            for x in [.099,.901]:
                rect(x,.5,.062,1.02,0xab7f54,.013)
                for y in [.093,.926]:rect(x,y,.105,.055,0x815330,.025)
        else:
            disk(.5,.486,.246,walnut,.018)
            disk(.5,.486,.209,honey,.024)
            disk(.5,.486,.186,0xffb567,.019,clouds*.09,.841)
            for k in range(8):
                a=k*np.pi/4
                bar(.5,.486,.5+.191*np.cos(a),.486+.191*np.sin(a),.009,umber,.023)
            disk(.5,.486,.057,walnut,.027)

    height=gaussian_filter(height,.0016*size)
    valley=clip((gaussian_filter(height,.022*size)-height)*53)
    rim=clip((height-gaussian_filter(height,.0061*size))*78)
    base*=np.maximum(.43,1-.53*valley+.22*rim)[...,None]
    dy,dx=np.gradient(height*size)
    norm=1/np.sqrt(1+dx*dx+dy*dy)
    packed=np.stack([.5-.5*dx*norm,.5+.5*dy*norm,light],-1)*255
    return [np.clip(a,0,255).astype(np.uint8) for a in [base,packed]]


def bake(args):
    args.dest.mkdir(exist_ok=True,parents=True)
    n=args.size
    pads=max(4,n//64)
    albedo=Image.new('RGB',(n*4,n*4))
    normal=Image.new('RGB',albedo.size)
    for i in range(16):
        pair=panel((n-pads*2)*args.aa,i)
        for p,out in zip(pair,[albedo,normal]):
            image=Image.fromarray(p).resize((n-2*pads,n-2*pads),Image.Resampling.LANCZOS)
            tile=np.pad(np.array(image),((pads,pads),(pads,pads),(0,0)),mode='edge')
            out.paste(Image.fromarray(tile),(i%4*n,i//4*n))
        print('Panel',i,flush=True)
    for out,suffix in [(albedo,''),(normal,'-nr')]:
        out.save(args.dest/('harbour'+suffix+'.webp'),quality=87,method=6)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--dest',type=Path,default=Path('.cache/harbour'))
    parser.add_argument('--size',type=int,default=512)
    parser.add_argument('--aa',type=int,default=2)
    bake(parser.parse_args())
