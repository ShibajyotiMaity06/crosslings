"""Offline supersampled lighting for the Crosslings cutouts.
The runtime only uses the baked WebP. Uses the project's existing Embree
triangle buffers. Orthographic camera looks north, Z is up.
"""
from studio import *

def rgbf(c):
    return (color(c)/255)**2.2

def hemisphere(N, U, V, angle, radius):
    r=np.sqrt(radius)
    return U*(r*np.cos(angle))+V*(r*np.sin(angle))+N*np.sqrt(1-radius)

def lighting(stage,width,height,span,center,tilt,samples,*,light=(-.72,-.35,.88),sky='c9dff2',sun='ffe5bb',bounce='b49c76',key=1.48,fill=.72,opacity=.95,ground=None,seed=512,ao_radius=1.85,soft=.16,cut=None,evening=None):
    before=time.perf_counter()
    V,N,C,I,M=[np.ascontiguousarray(np.concatenate(v)) for v in (stage.v,stage.n,stage.c,stage.f,stage.mat)]
    print(width,height,len(I),'faces',flush=True)
    scene=EmbreeScene()
    triangles=TriangleMesh(scene,V,I)
    cam=vec(0,-sqrt(1-tilt*tilt),tilt)
    up=vec(0,tilt,sqrt(1-tilt*tilt))
    keyDir=norm(vec(*light)); halfvec=norm(keyDir+cam)
    basecol=rgbf(bounce);keycol=rgbf(sun);skycol=rgbf(sky)
    gen=np.random.default_rng(seed)
    image=np.zeros((height,width,4),'f')
    if evening is not None:
        evening.fill(0)
    tile=int(92000/width)
    progress=0
    for y0 in range(0,height,tile):
        if width>=2048 and y0*10//height>progress:
            progress=y0*10//height
            print(progress*10,'percent',round(time.perf_counter()-before,2),'seconds',flush=True)
        y1=min(height,y0+tile)
        x,y=np.meshgrid(np.arange(width,dtype=F)+.5,np.arange(y0,y1,dtype=F)+.5)
        start=(X*(x.reshape(-1,1)-width/2)*span/width+up*((height/2-y.reshape(-1,1))*span/width+center)+cam*35)
        hit=scene.run(start,np.broadcast_to(-cam,start.shape).copy(),output=1)
        visible=(hit['primID']>=0)
        if not visible.any():continue
        p=start[visible]-cam*hit['tfar'][visible,None]
        ids=hit['primID'][visible];f=I[ids]
        u=hit['u'][visible,None];v=hit['v'][visible,None]
        def interp(a):return a[f[:,0]]*(1-u-v)+a[f[:,1]]*u+a[f[:,2]]*v
        mat=M[ids,0]
        smooth=M[ids,1:2]
        face=norm(hit['Ng'][visible]);face[dot(face,cam)<0]*=-1
        normal=norm(interp(N))
        normal[dot(normal,face)<0]*=-1
        normal=norm(smooth*normal+(1-smooth)*face)
        base=interp(C)
        count=len(ids)
        rough=np.full((count,1),.76,'f')
        leaf=(mat==1)[:,None];metal=(mat==9)[:,None]
        stone=(mat==2)[:,None];water=(mat==3)[:,None]
        wood=(mat==4)[:,None];glow=(mat==5)[:,None]
        scale=(.96+.048*noise(p,24)+.045*noise(p,87)+.025*noise(p,197))[:,None]
        base=base*scale
        base*=1+wood*(.08*noise(p*vec(5,5,.28),16)+.087*noise(p*vec(11,11,.35),23))[:,None]
        rough-=.23*leaf+.3*water+.47*metal
        if ground is not None:
            base,normal,rough=ground(base,p,normal,mat,rough)
        albedo=(np.maximum(base,0)/255)**2.2
        # Quasi-random coverage of a solar disk and the cosine-weighted
        # hemisphere. Scramble each pixel independently to avoid banding.
        origin=p+face*max(span/24000,.00015)
        direct=np.zeros((count,1),'f')
        skyVis=direct.copy(); occ=direct.copy()
        phase=gen.random((count,1),dtype=F)*tau
        offset=gen.random((count,1),dtype=F)
        U=norm(np.cross(normal,np.where(abs(normal[:,2:3])<.95,Z,X)))
        V0=np.cross(normal,U)
        su=norm(np.cross(keyDir,X));sv=np.cross(keyDir,su)
        secondary=np.zeros_like(albedo)
        bounce_count=min(samples,12)
        for s in range(samples):
            theta=phase+s*2.39996323
            rad=(s+offset)/samples
            ray=norm(keyDir+(np.cos(theta)*su+np.sin(theta)*sv)*np.sqrt(rad)*soft)
            sunlight=scene.run(origin,ray,query='OCCLUDED')<0
            direct[:,0]+=sunlight
            ray=hemisphere(normal,U,V0,theta+1.177,rad)
            if evening is not None and s<bounce_count:
                # Reuse the first cosine-weighted ambient paths to gather
                # reflected colour. Misses are supplied by the skylight.
                trace=scene.run(origin,ray,output=1)
                ok=trace['primID']>=0
                distance=np.where(ok,trace['tfar'],ao_radius+1)
                if ok.any():
                    tri=I[trace['primID'][ok]]
                    reflectance=sat(C[tri[:,0]]/255.)**2.2
                    spread=1./(1.+distance[ok]*1.9)
                    facing=.52+.48*sat(dot(norm(trace['Ng'][ok]),keyDir))
                    secondary[ok]+=reflectance*(spread*facing)[:,None]/bounce_count
            else:
                distance=scene.run(origin,ray,query='DISTANCE')
            # Embree can report a very large far clip for misses. Saturate
            # before the small-radius divide to avoid float overflow.
            distance=np.minimum(distance,ao_radius)
            vis=sat(distance/ao_radius)
            skyVis[:,0]+=vis
            occ[:,0]+=sat(distance/(ao_radius*.15))
        direct/=samples;skyVis/=samples;occ/=samples
        keydot=dot(normal,keyDir)[:,None]
        lambert=sat(keydot)
        ndv=sat(dot(normal,cam))[:,None]
        ndh=sat(dot(normal,halfvec))[:,None]
        front=sat(normal[:,2:3]*.5+.5)
        shadow=direct*opacity+1-opacity
        diffuse=key*keycol*shadow*(lambert+leaf*sat(-keydot)*.55)
        ambient=(skycol*(.52+.48*front)+basecol*(1-front)*.67)
        ambient*=fill*(.21+.79*skyVis)*(.43+.57*occ)
        # Microfacet highlight with a roughness-dependent Smith masking term.
        a=rough**4; k=(rough+1)**2*.125
        D=a/(pi*np.maximum(.001,(ndh**2*(a-1)+1)**2))
        G=lambert/(lambert*(1-k)+k)*ndv/(ndv*(1-k)+k)
        fresnel=(.034+.89*metal)+(1-(.034+.89*metal))*(1-max(0,np.dot(halfvec,cam)))**5
        spec=D*G*fresnel/(4*ndv+.02)*shadow*key*keycol
        rgb=albedo*(diffuse+ambient)+spec
        rgb+=glow*(albedo*1.58+.27*keycol)
        rgb+=leaf*(.074*sat(-keydot)+.058*(1-ndv)**3)*shadow*vec(.61,1,.29)
        if evening is not None:
            local=np.zeros_like(albedo)
            # Distance-limited visibility rays stop at the lantern, even
            # when there is a roof, branch or wall immediately beyond it.
            for pos,tint,power in stage.lamps:
                delta=pos-p
                distance2=dot(delta,delta)
                mask=distance2<3.4*power
                if not mask.any():continue
                dist=np.sqrt(distance2[mask])
                direction=norm(delta[mask])
                energy=power*(1-distance2[mask]/(3.4*power))**2/(.085+distance2[mask])
                diffuseLocal=sat(dot(normal[mask],direction)*.84+.16)
                lit=(scene.run(origin[mask],direction,query='DISTANCE')>dist-.095)
                flux=energy*(.23+.77*diffuseLocal)*(.21+.79*lit)
                local[mask]+=flux[:,None]*rgbf(tint)
            # Golden bounce under verandas, cool highlights on wet stone.
            rgb+=albedo*(secondary*.78+.112*local)
            moon=vec(.32,.54,1.24)*(.142+.45*skyVis)*(.41+.59*occ)
            rake=vec(.16,.32,.77)*shadow*(lambert+.62*(1-ndv)**2)
            blue=albedo*(moon+rake+.25*secondary)+spec*vec(.22,.41,.86)
            blue+=(albedo+.033)*local*1.67
            blue+=glow*(albedo*4.25+.081*keycol)
            blue+=leaf*.052*(1-ndv)**3*vec(.33,.69,.94)
            blue=blue*(1.+blue*.106)/(1.0+blue*.737)
            eveningOut=evening[y0:y1].reshape(-1,4)
            eveningOut[visible,:3]=sat(blue)**(1/2.2)*255
            eveningOut[visible,3]=255
        rgb=rgb*(1+rgb*.15)/(1+rgb*.59)
        out=image[y0:y1].reshape(-1,4)
        out[visible,:3]=sat(rgb)**(1/2.2)*255
        out[visible,3]=255 if cut is None else 255*sat((p[:,2]-cut+.086)/.175)
    print('Shaded in',round(time.perf_counter()-before,2),'seconds',flush=True)
    return image
