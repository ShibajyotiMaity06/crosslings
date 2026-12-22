import biomes as bio
import island as isle
from studio import *
def generate(biome,width,samples,name,scale):
    rng.seed(2409)
    bio.S=isle.S=Stage()
    bio.ball=isle.ball=bio.S.ball
    bio.tube=isle.tube=bio.S.tube
    isle.grass,isle.stone=bio.palettes[biome]
    isle.terrain(biome)
    isle.shore()
    isle.pier()
    getattr(bio,biome.lower())()
    frame=bio.S.render(width,int(width*.75),samples=samples)
    save(frame,name,scale=scale)
if __name__=='__main__':
    preview='--preview' in sys.argv
    names=[k for k in sys.argv[1:] if not k.startswith('--')] or list(bio.palettes)
    for k in names:
        print(k,flush=True)
        if preview:generate(k,672,4,'test-results/'+k+'.png',1)
        else:generate(k,2400,16,'public/art/'+k.lower()+'.webp',.8)
