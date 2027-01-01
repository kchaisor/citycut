import json,sys,struct,math,os,numpy as np,laspy,geopandas as gpd,shapely,mapbox_earcut as earcut
from pyproj import Transformer
from scipy.spatial import cKDTree
from collections import Counter
from shapely.geometry import Polygon,LineString,box
from shapely import affinity
X0,Y0,X1,Y1=318500,5813800,319500,5814800
OUT=sys.argv[1]
ORTHO=sys.argv[2] if len(sys.argv)>2 else '/tmp/ortho/nm.tif'
to_ll=Transformer.from_crs(28355,4326,always_xy=True)
olon,olat=to_ll.transform((X0+X1)/2,(Y0+Y1)/2)
MLAT=111132.0; MLON=111320.0*math.cos(math.radians(olat))
MIN_PITCH,MAX_PITCH=math.tan(math.radians(12)),math.tan(math.radians(45))

fp=gpd.read_file('/tmp/nm/fp2023.geojson').to_crs(28355)
fp=fp[fp.footprint_type=='Structure']
rp=gpd.read_file('/tmp/nm/roofprints.gpkg')
keep=set(rp.sid)
pieces=[dict(sid=str(r.structure_id),roof=('Hip' if r.roof_type=='Pyramid' else r.roof_type),geom=r.geometry,top=r.footprint_max_elevation,eave=r.footprint_min_elevation) for r in fp.itertuples() if str(r.structure_id) in keep]
pieces+=[dict(sid=r.sid,roof=None,geom=r.geometry,top=None,eave=None) for r in rp.itertuples() if r.sid.startswith('ov-')]

clue=json.load(open('/tmp/nm/clue.json'))
latest={}
for r in clue:
    k=r['property_id']
    if k not in latest or r['census_year']>latest[k]['census_year']: latest[k]=r
cl=gpd.GeoDataFrame(list(latest.values()),geometry=gpd.points_from_xy([r['longitude'] for r in latest.values()],[r['latitude'] for r in latest.values()]),crs=4326).to_crs(28355)
j=gpd.sjoin(cl,rp[['sid','geometry']],predicate='within')
census={}
for sid,g in j.groupby('sid'):
    fl=[int(x) for x in g.number_of_floors_above_ground if x not in (None,'') and x==x]
    census[sid]=dict(floors=max(fl) if fl else None,use=Counter(g.predominant_space_use).most_common(1)[0][0])
def use_class(u,pitched):
    if u in ('Office','Retail - Shop','Retail - Showroom','Hospital/Clinic','Educational/Research','Commercial Accommodation','Residential Apartment','Community Use','Entertainment/Recreation - Indoor'): return 1
    if u in ('Workshop/Studio','Storage','Manufacturing','Wholesale','Equipment Installation','Parking - Private Covered','Retail - Cars','Transport'): return 2
    if u=='House/Townhouse': return 0
    return 0 if pitched else 1

L=laspy.read('/tmp/nm/nm.laz')
LX,LY,LZ,LC=np.asarray(L.x),np.asarray(L.y),np.asarray(L.z),np.asarray(L.classification)
RGB=np.stack([L.red,L.green,L.blue],1).astype(float); RGB/=(256 if RGB.max()>255 else 1)
kb=LC==6; BX,BY,BZ,BRGB=LX[kb],LY[kb],LZ[kb],RGB[kb]
kg=LC==2; GX,GY,GZ=LX[kg],LY[kg],LZ[kg]
btree=cKDTree(np.stack([BX,BY],1)); gtree=cKDTree(np.stack([GX,GY],1))

img=None
if os.path.exists(ORTHO):
    import rasterio
    with rasterio.open(ORTHO) as ds: img=ds.read([1,2,3]).astype(np.float32); itr=~ds.transform
    lum=img.mean(0)
def sample(a,x,y):
    c,r=itr*(np.asarray(x),np.asarray(y)); c=np.clip(np.round(c).astype(int),0,a.shape[-1]-1); r=np.clip(np.round(r).astype(int),0,a.shape[-2]-1)
    return a[...,r,c]

def theta_of(polys):
    h=Counter()
    for p in polys:
        for ring in [p.exterior,*p.interiors]:
            c=np.asarray(ring.coords)
            for a,b in zip(c[:-1],c[1:]):
                d=b-a; l=math.hypot(*d)
                if l>0.2: h[round(math.degrees(math.atan2(d[1],d[0]))%90)%90]+=l
    if not h: return 0.0
    s={a:sum(h[(a+k)%90]*(1-abs(k)/4) for k in range(-3,4)) for a in range(90)}
    return math.radians(max(s,key=s.get))

moved=[]
def snap_offset(a,b,n):
    if img is None: return 0.0
    l=math.hypot(*(b-a))
    if l<2.5: return 0.0
    t=np.linspace(0.15,0.85,max(4,int(l/0.2)))
    pts=a+np.outer(t,b-a); off=np.arange(-1.0,1.01,0.1)
    P=pts[None,:,:]+off[:,None,None]*n
    prof=sample(lum,P[...,0],P[...,1]).mean(1)
    g=np.abs(np.gradient(prof)); score=g-4*np.abs(off)
    k=int(np.argmax(score)); k0=len(off)//2
    if g[k]>12 and g[k]>1.5*g[k0]: return float(off[k])
    return 0.0

def square_ring(coords,th,outer,shared):
    c=np.asarray(coords)[:-1]
    if len(c)<3: return None
    dirs=[np.array([math.cos(th+k*math.pi/2),math.sin(th+k*math.pi/2)]) for k in range(2)]
    lines=[]
    for i in range(len(c)):
        a,b=c[i],c[(i+1)%len(c)]; d=b-a; l=math.hypot(*d)
        if l<1e-6: continue
        d=d/l; best=max(dirs,key=lambda u:abs(d@u))
        if abs(d@best)>math.cos(math.radians(15)): d=best*np.sign(d@best)
        lines.append([d,(a+b)/2,l,a,b])
    merged=[]
    for ln in lines:
        if merged:
            d0,m0,l0,a0,_=merged[-1]; n0=np.array([-d0[1],d0[0]])
            if abs(ln[0]@d0)>0.999 and abs((ln[1]-m0)@n0)<0.5:
                w=l0+ln[2]; merged[-1]=[d0,(m0*l0+ln[1]*ln[2])/w,w,a0,ln[4]]; continue
        merged.append(ln)
    if len(merged)>2 and abs(merged[0][0]@merged[-1][0])>0.999:
        d0,m0,l0,a0,b0=merged[-1]; d1,m1,l1,a1,b1=merged[0]; n0=np.array([-d0[1],d0[0]])
        if abs((m1-m0)@n0)<0.5: merged[0]=[d1,(m0*l0+m1*l1)/(l0+l1),l0+l1,a0,b1]; merged.pop()
    if len(merged)<3: return None
    for ln in merged:
        n=np.array([-ln[0][1],ln[0][0]])
        if outer and not shared(ln[3],ln[4]):
            o=snap_offset(ln[3],ln[4],n)
            if o: ln[1]=ln[1]+o*n; moved.append(abs(o))
    out=[]
    for i in range(len(merged)):
        d0,m0=merged[i-1][0],merged[i-1][1]; d1,m1=merged[i][0],merged[i][1]
        A=np.array([d0,-d1]).T
        if abs(np.linalg.det(A))<1e-3:
            v=merged[i][3]; out+= [m0+((v-m0)@d0)*d0, m1+((v-m1)@d1)*d1]
        else:
            s=np.linalg.solve(A,m1-m0); out.append(m0+s[0]*d0)
    return out

def square(poly,th,shared):
    p=poly.buffer(0.3,join_style='mitre').buffer(-0.6,join_style='mitre').buffer(0.3,join_style='mitre')
    if p.is_empty: p=poly
    if p.geom_type=='MultiPolygon': p=max(p.geoms,key=lambda q:q.area)
    p=p.simplify(0.25)
    ext=square_ring(p.exterior.coords,th,True,shared)
    holes=[h for h in (square_ring(r.coords,th,False,shared) for r in p.interiors) if h and len(h)>=3]
    if ext is None: return p
    q=Polygon(ext,holes)
    if not q.is_valid: q=q.buffer(0)
    if q.geom_type=='MultiPolygon': q=max(q.geoms,key=lambda g:g.area)
    if q.is_empty or not 0.85<q.area/poly.area<1.15 or q.hausdorff_distance(poly)>1.5: return p
    return q

def frame(poly,th):
    c=poly.centroid; r=affinity.rotate(poly,-th,origin=c,use_radians=True)
    u0,v0,u1,v1=r.bounds
    ang=th if (u1-u0)>=(v1-v0) else th+math.pi/2
    r=affinity.rotate(poly,-ang,origin=c,use_radians=True); u0,v0,u1,v1=r.bounds
    return c.x,c.y,ang,(u0+u1)/2-c.x,(v0+v1)/2-c.y,(u1-u0)/2,(v1-v0)/2

def to_uv(F,x,y):
    cx,cy,a,uc,vc,_,_=F; dx,dy=np.asarray(x)-cx,np.asarray(y)-cy
    return dx*math.cos(a)+dy*math.sin(a)-uc, -dx*math.sin(a)+dy*math.cos(a)-vc
def to_xy(F,u,v):
    cx,cy,a,uc,vc,_,_=F; u,v=np.asarray(u)+uc,np.asarray(v)+vc
    return cx+u*math.cos(a)-v*math.sin(a), cy+u*math.sin(a)+v*math.cos(a)

def hfun(kind,F,x,y):
    A,B=F[5],F[6]; u,v=to_uv(F,x,y)
    if kind=='gable_u': return np.clip(1-np.abs(v)/B,0,1),B
    if kind=='gable_v': return np.clip(1-np.abs(u)/A,0,1),A
    if kind=='hip': return np.clip(np.minimum(A-np.abs(u),B-np.abs(v))/B,0,1),B
    if kind.startswith('shed'):
        s={'shed_n':(v+B)/(2*B),'shed_s':(B-v)/(2*B),'shed_e':(u+A)/(2*A),'shed_w':(A-u)/(2*A)}[kind]
        return np.clip(s,0,1),(2*B if kind in('shed_n','shed_s') else 2*A)
    return np.zeros_like(u),1

def cells(kind,F):
    A,B=F[5],F[6]
    def P(pts): return Polygon(np.stack(to_xy(F,*np.asarray(pts,float).T),1))
    if kind=='gable_u': return [P([(-A,0),(A,0),(A,B),(-A,B)]),P([(-A,-B),(A,-B),(A,0),(-A,0)])]
    if kind=='gable_v': return [P([(0,-B),(A,-B),(A,B),(0,B)]),P([(-A,-B),(0,-B),(0,B),(-A,B)])]
    if kind=='hip':
        r=A-B
        return [P([(-A,-B),(A,-B),(r,0),(-r,0)]),P([(A,B),(-A,B),(-r,0),(r,0)]),P([(-A,B),(-A,-B),(-r,0)]),P([(A,-B),(A,B),(r,0)])]
    return [P([(-A,-B),(A,-B),(A,B),(-A,B)])]

def fit(kinds,F,poly,ground,region=None):
    inner=(region if region is not None else poly).buffer(-0.4)
    if inner.is_empty: inner=poly
    x0,y0,x1,y1=poly.bounds
    cand=btree.query_ball_point(((x0+x1)/2,(y0+y1)/2),math.hypot(x1-x0,y1-y0)/2)
    cand=np.asarray(cand,int)
    if len(cand): cand=cand[shapely.contains_xy(inner,BX[cand],BY[cand])]
    if len(cand)<15: return None
    x,y,z=BX[cand],BY[cand],BZ[cand]
    best=None
    for k in kinds:
        h,run=hfun(k,F,x,y)
        if k=='flat':
            top=float(np.percentile(z,75)); e,r=top,0.0; res=np.sqrt(np.mean((z-top)**2))
        else:
            Am=np.stack([np.ones_like(h),h],1); (e,r),*_=np.linalg.lstsq(Am,z,rcond=None)
            r=float(np.clip(r,MIN_PITCH*run,MAX_PITCH*run)); e=float(np.median(z-r*h)); res=np.sqrt(np.mean((z-e-r*h)**2))
        if best is None or res<best[3]: best=(k,e,r,res)
    best=list(best)
    best[1]=max(best[1],ground+2.2)
    return best,cand

def auto_kind(F,poly,ground,region=None):
    f=fit(['flat'],F,poly,ground,region)
    if f is None: return None
    p=fit(['gable_u','gable_v','hip','shed_n','shed_s','shed_e','shed_w'],F,poly,ground,region)
    if p[0][2]>0.8 and p[0][3]<0.65*f[0][3]: return p
    return f

def ground_of(poly):
    ring=poly.buffer(6).difference(poly.buffer(1.5))
    c=poly.centroid; i=np.asarray(gtree.query_ball_point((c.x,c.y),math.sqrt(poly.area)+8),int)
    if len(i): i=i[shapely.contains_xy(ring,GX[i],GY[i])]
    if len(i)>=5: return float(np.median(GZ[i]))
    _,i=gtree.query((c.x,c.y),k=20); return float(np.median(GZ[i]))

pos=[];col=[];attr=[];idx=[];rows=[];outlines=[]
def emit(xy,z,T,c3,fa):
    base=len(pos); lon,lat=to_ll.transform(xy[:,0],xy[:,1])
    e=(np.asarray(lon)-olon)*MLON; nn=(np.asarray(lat)-olat)*MLAT
    for i in range(len(xy)): pos.append((e[i],z[i],-nn[i])); col.append((*c3,1.0)); attr.append(fa)
    idx.extend((np.asarray(T)+base).ravel().tolist())

def roof_mesh(geom,zf,c3,fa):
    for g in getattr(geom,'geoms',[geom]):
        if g.geom_type!='Polygon' or g.area<0.05: continue
        g=shapely.orient_polygons(g) if hasattr(shapely,'orient_polygons') else shapely.geometry.polygon.orient(g)
        rings=[np.asarray(g.exterior.coords)[:-1]]+[np.asarray(r.coords)[:-1] for r in g.interiors]
        V=np.concatenate(rings); ends=np.cumsum([len(r) for r in rings]).astype(np.uint32)
        T=np.asarray(earcut.triangulate_float64(V,ends)).reshape(-1,3)
        if len(T): emit(V,zf(V[:,0],V[:,1]),T,c3,fa)

def wall_mesh(poly,zf,breaks,ground,fa,bottom=-0.3):
    for ring in [poly.exterior,*poly.interiors]:
        c=np.asarray(ring.coords)
        for a,b in zip(c[:-1],c[1:]):
            seg=LineString([a,b]); ts=[0.0,1.0]
            for bl in breaks:
                x=seg.intersection(bl)
                for p in getattr(x,'geoms',[x]):
                    if p.geom_type=='Point': ts.append(seg.project(p,normalized=True))
            ts=sorted(set(round(t,6) for t in ts))
            P=np.array([a+(b-a)*t for t in ts]); zt=zf(P[:,0],P[:,1])
            for i in range(len(P)-1):
                xy=np.array([P[i],P[i+1],P[i+1],P[i]]); z=np.array([bottom,bottom,zt[i+1]-ground,zt[i]-ground])
                emit(xy,z,[[0,1,2],[0,2,3]],(1.0,1.0,1.0),(*fa[:2],0.0,fa[3]))

by_sid={}
for p in pieces: by_sid.setdefault(p['sid'],[]).append(p)
agree=Counter()
for sid,ps in by_sid.items():
    ps=sorted(ps,key=lambda q:-(q['top'] if q['top'] is not None else 0))
    kept=[]
    for q in ps:
        if q['geom'].area<4: continue
        if any(q['geom'].intersection(o['geom']).area>0.9*q['geom'].union(o['geom']).area for o in kept): continue
        kept.append(q)
    ps=kept
    if not ps: continue
    th=theta_of([p['geom'] for p in ps])
    union=shapely.union_all([p['geom'].buffer(0.05) for p in ps])
    ground=ground_of(union)
    cen=census.get(sid,{})
    for n,p in enumerate(ps):
        others=[q['geom'] for q in ps if q is not p]
        rest=shapely.union_all(others) if others else None
        def shared(a,b,rest=rest): return rest is not None and rest.distance(LineString([a,b]).interpolate(0.5,normalized=True))<0.4
        poly=square(p['geom'],th,shared)
        F=frame(poly,th)
        higher=shapely.union_all([q['geom'] for q in ps[:n]]).buffer(0.5) if n else None
        region=poly.difference(higher) if higher is not None else poly
        covered=region.area<0.3*poly.area
        base=p['eave'] if p['eave'] is not None and p['eave']-ground>1 else ground
        council=p['roof']
        kinds={'Flat':['flat'],'Gable':['gable_u','gable_v'],'Hip':['hip'],'Shed':['shed_n','shed_s','shed_e','shed_w']}.get(council,['flat'])
        if covered: f=auto=None
        elif council:
            f=fit(kinds,F,poly,ground,region); auto=auto_kind(F,poly,ground,region)
            if auto: agree[(council=='Flat')==(auto[0][0]=='flat')]+=1
        else:
            f=auto_kind(F,poly,ground,region); auto=f
        fitted=f is not None
        _,run=hfun(f[0][0] if f else kinds[0],F,np.array([F[0]]),np.array([F[1]]))
        if f is None:
            k=kinds[0] if council else 'flat'; ridge=p['top'] if p['top'] is not None else base+6; cand=np.array([],int)
            r=0.0 if k=='flat' else MIN_PITCH*run*2
        else:
            (k,e,r,_),cand=f; ridge=e+r
            if p['top'] is not None and abs(ridge-p['top'])>3: ridge=p['top']
        if k!='flat': r=float(np.clip(r,MIN_PITCH*run,min(MAX_PITCH*run,0.4*(ridge-base),6.0)))
        e=max(ridge-r,base+2.2); r=ridge-e if k!='flat' else 0.0
        if k!='flat' and r<0.3: k,r='flat',0.0
        zf=lambda x,y,k=k,e=e,r=r,F=F: e+r*hfun(k,F,x,y)[0]
        if img is not None:
            inner=poly.buffer(-0.5)
            if inner.is_empty: inner=poly
            xs=np.random.default_rng(0).uniform(*inner.bounds[::2],4000); ys=np.random.default_rng(1).uniform(*inner.bounds[1::2],4000)
            m=shapely.contains_xy(inner,xs,ys)
            c3=np.median(sample(img,xs[m],ys[m]),1)/255 if m.sum()>20 else np.array([0.62,0.62,0.6])
        elif len(cand): c3=np.median(BRGB[cand],0)/255
        else: c3=np.array([0.62,0.62,0.6])
        height=float(zf(np.array([F[0]]),np.array([F[1]]))[0])-ground if k=='flat' else e+r-ground
        floors=cen.get('floors') or max(1,round((e-ground)/3.0))
        fa=(max(2.6,min(5.0,(e-ground)/floors)),use_class(cen.get('use'),k!='flat'),1.0,ground)
        for cell in cells(k,F):
            roof_mesh(poly.intersection(cell),lambda x,y,zf=zf,g=ground:zf(x,y)-g,tuple(c3),fa)
        breaks=[LineString(c.exterior.coords) for c in cells(k,F)] if k!='flat' else []
        wall_mesh(poly,zf,breaks,ground,fa,base-ground-0.3 if base>ground else -0.3)
        outlines.append((sid,poly))
        rows.append(dict(e=e,r=r,ground=ground,ctop=p['top'],ceave=p['eave'],npts=len(cand),area=poly.area,cx=poly.centroid.x,cy=poly.centroid.y,A=F[5],B=F[6],sid=sid,council=council,kind=k,auto=auto[0][0] if auto else None,fitted=fitted,height=round(height,1),verts_before=len(p['geom'].exterior.coords)-1,verts_after=len(poly.exterior.coords)-1))

P=np.asarray(pos,np.float32); C=np.asarray(col,np.float32); A=np.asarray(attr,np.float32); I=np.asarray(idx,np.uint32)
print('pieces',len(rows),'structures',len(by_sid),'tris',len(I)//3,'fitted',sum(r['fitted'] for r in rows))
print('flat-vs-pitched agreement (scan-picked vs council)',agree[True],'/',agree[True]+agree[False])
print('edges moved to photo edges',len(moved),'median',float(np.median(moved)) if moved else 0)
print('corners per piece median before/after',np.median([r['verts_before'] for r in rows]),np.median([r['verts_after'] for r in rows]))
json.dump(rows,open('/tmp/nm/labels.json','w'))
gpd.GeoDataFrame(dict(sid=[a for a,_ in outlines]),geometry=[b for _,b in outlines],crs=28355).to_file('/tmp/nm/outlines.gpkg')
bv=[];views=[];acc=[];off=0
def add(arr,target,comp,typ):
    global off
    b=arr.tobytes(); pad=(4-len(b)%4)%4; bv.append(b+b'\0'*pad)
    views.append(dict(buffer=0,byteOffset=off,byteLength=len(b),target=target)); off+=len(b)+pad
    a=dict(bufferView=len(views)-1,componentType=5126 if arr.dtype==np.float32 else 5125,count=len(arr),type=typ)
    if typ=='VEC3' and comp=='pos': a['min']=arr.min(0).tolist(); a['max']=arr.max(0).tolist()
    acc.append(a); return len(acc)-1
ip=add(P,34962,'pos','VEC3'); ic=add(C,34962,'c','VEC4'); ia=add(A,34962,'a','VEC4'); ii=add(I,34963,'i','SCALAR')
gj=dict(asset=dict(version='2.0',generator='citycut scanned roofs trial'),scene=0,scenes=[dict(nodes=[0])],nodes=[dict(mesh=0,name='ScanRoofs')],
  meshes=[dict(name='ScanRoofs',primitives=[dict(attributes=dict(POSITION=ip,COLOR_0=ic,_FACADE=ia),indices=ii,material=0)])],
  materials=[dict(name='ScanRoofs',pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=1))],
  buffers=[dict(byteLength=off)],bufferViews=views,accessors=acc)
js=json.dumps(gj).encode(); js+=b' '*((4-len(js)%4)%4); bin_=b''.join(bv)
with open(OUT+'/north-melbourne.glb','wb') as fh:
    fh.write(struct.pack('<III',0x46546C67,2,12+8+len(js)+8+len(bin_))); fh.write(struct.pack('<II',len(js),0x4E4F534A)); fh.write(js); fh.write(struct.pack('<II',len(bin_),0x004E4942)); fh.write(bin_)
cl_=[to_ll.transform(x,y) for x,y in ((X0,Y0),(X1,Y1))]
json.dump(dict(origin=[olon,olat],extent=[(cl_[0][0]-olon)*MLON,(cl_[1][0]-olon)*MLON,(cl_[0][1]-olat)*MLAT,(cl_[1][1]-olat)*MLAT],buildings=len(by_sid),fitted=len({r['sid'] for r in rows if r['fitted']}),tiles=['north-melbourne.glb']),open(OUT+'/manifest.json','w'))
