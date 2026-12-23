"""Trace diffuse accessibility, direct sun and local lantern visibility onto
the UV charts emitted by 'node --import tsx tools/quays.mjs'. Lighting is
sampled on real static triangles, including shutters, bracing and piers.
No WebGL ray tracing or mesh read-back is needed when playing Crosslings.
"""
from pathlib import Path
import math,json,sys,time,argparse
from studio import EmbreeScene,TriangleMesh,vec,norm,dot,Image,F,np,X,Y,Z
from scipy.ndimage import gaussian_filter

def texels(charts):
    positions=[]
    normals=[]
    coords=[]
    for chart in charts:
        p=np.array(chart['points'],dtype=F).reshape(-1,3)
        x,y,w,h=chart['rect']
        j,k=np.meshgrid(np.arange(w),np.arange(h))
        u=np.clip(j.flatten().astype(F)[:,None]/(w-1),.008,.992)
        v=np.clip(k.flatten().astype(F)[:,None]/(h-1),.008,.992)
        if len(p)==4:
            a=p[0]+u*(p[1]-p[0])
            b=p[3]+u*(p[2]-p[3])
            pts=a+(b-a)*v
        else:
            u=np.clip(u,v*.5+.001,1-v*.5-.001)
            pts=p[0]+(p[1]-p[0])*(u-v*.5)+(p[2]-p[0])*v
        normal=norm(np.cross(p[1]-p[0],p[-1]-p[0]))
        positions.append(pts)
        normals.append(np.broadcast_to(normal,pts.shape))
        coords.append(np.stack((j.flatten()+x,k.flatten()+y),-1))
    return [np.ascontiguousarray(np.concatenate(a)) for a in [positions,normals,coords]]


def burn(args,region):
    start=time.perf_counter()
    stage=json.loads((args.dest/(region+'.json')).read_text())
    w,h=stage['pageSize'],stage['sheetHeight']
    faces=np.array(stage['indices'],'i').reshape(-1,3)
    mesh=np.array(stage['points'],F).reshape(-1,3)
    scene=EmbreeScene()
    accel=TriangleMesh(scene,mesh,faces)
    sky,az=[math.radians(stage[k]) for k in ['elevation','azimuth']]
    solar=vec(math.cos(sky)*math.sin(az),math.sin(sky),-math.cos(az)*math.cos(sky))
    across=norm(np.cross(solar,Y))
    up=np.cross(across,solar)
    rgb=np.zeros((h,w,3),dtype=F)
    rgb[:]=vec(1,1,0)
    sources=np.array(stage['lamps'],F)
    points,normal,coords=texels(stage['charts'])
    count=len(points)
    print(region, len(faces),'faces',count,'texels',args.samples,'samples',flush=True)
    rng=np.random.default_rng(188)
    for i in range(0,count,32768):
        block=slice(i,i+32768)
        n=normal[block]
        p=points[block]+n*.017
        t=norm(np.cross(n,np.where(abs(n[:,1:2])<.956,Y,Z)))
        b=np.cross(n,t)
        stride=len(p)
        sky_access=np.zeros(stride,F)
        sun=sky_access.copy()
        local=sky_access.copy()
        jitter=rng.random((stride,1),dtype=F)
        phase=rng.random((stride,1),dtype=F)*math.tau
        direct=max(8,args.samples//3)
        for j in range(args.samples):
            angle=j*2.399963229+phase
            r=(j+jitter)/args.samples
            c,s=np.cos(angle),np.sin(angle)
            d=n*np.sqrt(1-r)+(t*c+b*s)*np.sqrt(r)
            hit=scene.run(p,d,output=1)
            dist=hit['tfar']
            # The diffuse falloff incorporates fill from the water below
            # the quay and the stronger sky contribution at the zenith.
            visibility=np.where(hit['primID']<0,1,1-np.exp(-.142*np.minimum(70,dist)))
            sky_access+=visibility*(1+.29*d[:,1])
            if j<direct:
                v=norm(solar+(across*c+up*s)*np.sqrt((j+jitter)/direct)*.055)
                sun+=scene.run(p,v,query='OCCLUDED')<0
        sky_access/=args.samples*np.maximum(.32,1+.195*n[:,1])
        sun/=direct
        for x,y,z,scale in sources:
            d=vec(x,y,z)-p
            distance=dot(d,d)
            light=np.flatnonzero((distance<56)&(dot(n,d)>0))
            if not len(light):continue
            toward=norm(d[light])
            r=np.sqrt(distance[light])
            hit=scene.run(p[light],toward,output=1)
            ndl=np.maximum(0,dot(toward,n[light]))
            unblocked=(hit['primID']<0)|(hit['tfar']>=r-.247)
            local[light]+=unblocked*scale**2*(.17+ndl*.83)/(r*r+.28)
        col=np.stack([sky_access,sun,np.sqrt(np.clip(local,0,1))],-1)
        xy=coords[block]
        rgb[xy[:,1],xy[:,0]]=col
    # Dilate each chart independently for sub-texel filtering. A weak
    # denoise remains inside its own UV island.
    for chart in stage['charts']:
        x,y,n,m=chart['rect']
        body=rgb[y:y+m,x:x+n]
        if min(n,m)>3:
            body[:]=gaussian_filter(body,[.46,.46,0],mode='nearest')
        rgb[y-1:y+m+1,x-1:x+n+1]=np.pad(body,((1,1),(1,1),(0,0)),mode='edge')
    atlas=Image.fromarray(np.rint(np.clip(rgb,0,1)*255).astype('uint8'))
    out=args.dest/(region.lower()+'.webp')
    atlas.save(out,lossless=True,method=5)
    print('Wrote',out,round(time.perf_counter()-start,1),'seconds',flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--samples',type=int,default=144)
    parser.add_argument('--dest',type=Path,default=Path('.cache/quays'))
    parser.add_argument('regions',nargs='*')
    args=parser.parse_args()
    for name in args.regions or ['Range','Jungle','Snow','Desert','Ocean','Volcano','Mushroom','Sky','Swamp']:
        burn(args,name)
