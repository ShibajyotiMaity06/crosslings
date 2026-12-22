"""Periodic height maps and refracted sunlight. Three fields packed into water.png."""
from studio import *
np.random.seed(200)
size=768
def field(scale):
    m=gaussian_filter(np.random.normal(size=(size,size)).astype('f'),scale,mode='wrap')
    return m/m.std()
def delta(v,i):
    return (np.roll(v,1,i)-np.roll(v,-1,i))*.5
def focus(f):
    # Sum energy arriving at each texel on the seabed as refracted rays converge.
    n=len(f)
    y,x=np.mgrid[:n,:n]
    xx=(x+delta(f,1))%n
    yy=(y+delta(f,0))%n
    ix=np.int32(xx);iy=np.int32(yy)
    fx=xx-ix;fy=yy-iy
    b=np.zeros_like(f)
    for j,w in [(0,1-fy),(1,fy)]:
        for i,h in [(0,1-fx),(1,fx)]:
            np.add.at(b,((iy+j)%n,(ix+i)%n),w*h)
    return gaussian_filter(b,1.9,mode='wrap')
f=field(21)*492+field(9.1)*48+field(5.5)*8
g=field(27.3)*624+field(10.4)*64
broad=field(50)+field(18)*.56+field(6)*.26+field(3)*.09
fine=field(8)*.78+field(17)*.66+field(4)*.22+field(2)*.095
w=focus(f)*.66+focus(g)*.36
raw=np.stack([128+broad*39,125+fine*45,(w-.36)*74],axis=-1)
Path('public/art').mkdir(parents=True,exist_ok=True)
Image.fromarray(np.uint8(np.clip(raw,0,255))).save('public/art/water.png')
