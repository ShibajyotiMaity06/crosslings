"""Foreground botanical accents and satellite reef."""
import island as isle
from island import *
def reset():
    isle.S=Stage()
    isle.ball=isle.S.ball
    isle.tube=isle.S.tube
reset()
for k in range(6):
    a=.1+.235*k
    q=vec(-2.38,-2.1,.3)
    frond(q,a,unif(2.35,4),unif(.4,.64),unif(1.1,2.4),unif(.3,1.46),pick(['41981f','13a858','79b924','279d5b']),True)
plant(vec(-1.7,-1.4,0),1.45,8)
garden(vec(-1.76,-1.58,.04),.96,7)
frame=isle.S.render(720,630,span=5,center=.66,samples=9)
save(frame,'public/art/leaves.webp')
reset()
for s in [1.37,1.1,.84,.56,.32,.14]:
    rock(unif(-1,1),unif(-.55,.42),-.5,[s,s*.75,s*.85],s>.67)
plant(vec(-.48,.1,.13),.81)
garden(vec(.21,-.24,.25),.68,5)
palm(.41,.26,1.66,.62)
for i in range(8):
    a=rand()*tau
    rock(*list(pol(a,unif(1.26,2),-.49)),unif(.15,.35))
frame=isle.S.render(660,528,span=6.75,center=.71,samples=9)
save(frame,'public/art/reef.webp')
