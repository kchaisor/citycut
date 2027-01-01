import json,sys,struct,math,numpy as np,laspy,geopandas as gpd,shapely,mapbox_earcut as earcut
from pyproj import Transformer
from scipy.spatial import cKDTree
from collections import Counter
X0,Y0,X1,Y1=318500,5813800,319500,5814800
OUT=sys.argv[1]
to_ll=Transformer.from_crs(28355,4326,always_xy=True)
olon,olat=to_ll.transform((X0+X1)/2,(Y0+Y1)/2)
MLAT=111132.0; MLON=111320.0*math.cos(math.radians(olat))
rp=gpd.read_file('/tmp/nm/roofprints.gpkg').set_index('sid')
SLOPE=float(sys.argv[2]) if len(sys.argv)>2 else 12
fpc=gpd.read_file('/tmp/nm/fp2023.geojson').to_crs(28355)
fpc['a']=fpc.geometry.area
cw={}
for s_,g in fpc.groupby('structure_id'):
    t=g.groupby('roof_type').a.sum(); p=t.drop('Flat',errors='ignore')
    cw[str(s_)]=('Hip' if p.idxmax()=='Pyramid' else p.idxmax()) if len(p) and p.sum()>0.3*t.sum() else 'Flat'
clue=json.load(open('/tmp/nm/clue.json'))
latest={}
for r in clue:
    k=r['property_id']
    if k not in latest or r['census_year']>latest[k]['census_year']: latest[k]=r
cl=gpd.GeoDataFrame(list(latest.values()),geometry=gpd.points_from_xy([r['longitude'] for r in latest.values()],[r['latitude'] for r in latest.values()]),crs=4326).to_crs(28355)
j=gpd.sjoin(cl,rp.reset_index()[['sid','geometry']],predicate='within')
census={}
for sid,g in j.groupby('sid'):
    fl=[int(x) for x in g.number_of_floors_above_ground if x not in (None,'') and x==x]
    yr=[int(x) for x in g.construction_year if x not in (None,'') and x==x]
    census[sid]=dict(floors=max(fl) if fl else None,year=min(yr) if yr else None,use=Counter(g.predominant_space_use).most_common(1)[0][0])
L=laspy.read('/tmp/nm/nm.laz'); k=L.classification==6
PX,PY,PZ=np.asarray(L.x)[k],np.asarray(L.y)[k],np.asarray(L.z)[k]
RGB=np.stack([L.red[k],L.green[k],L.blue[k]],1).astype(float)
if RGB.max()>255: RGB/=256
tree=cKDTree(np.stack([PX,PY],1))
def use_class(u,pitched):
    if u in ('Office','Retail - Shop','Retail - Showroom','Hospital/Clinic','Educational/Research','Commercial Accommodation','Residential Apartment','Community Use','Entertainment/Recreation - Indoor'): return 1
    if u in ('Workshop/Studio','Storage','Manufacturing','Wholesale','Equipment Installation','Parking - Private Covered','Retail - Cars','Transport'): return 2
    if u=='House/Townhouse': return 0
    return 0 if pitched else 1
import glob
lines=open(glob.glob((sys.argv[3] if len(sys.argv)>3 else '/tmp/nm/out')+'/*.city.jsonl')[0]).read().splitlines()
hdr=json.loads(lines[0]); sc=np.array(hdr['transform']['scale']); tr=np.array(hdr['transform']['translate'])
pos=[];col=[];attr=[];idx=[]
rows=[]
def tri(poly3):
    rings=[np.asarray(r) for r in poly3]
    o=rings[0]; n=np.zeros(3)
    for a,b in zip(o,np.roll(o,-1,0)): n+=np.cross(a,b)
    if np.linalg.norm(n)<1e-9: return None,None
    n/=np.linalg.norm(n)
    u=np.cross(n,[0,0,1]) if abs(n[2])<0.9 else np.cross(n,[1,0,0]); u/=np.linalg.norm(u); v=np.cross(n,u)
    allv=np.concatenate(rings); P=np.stack([allv@u,allv@v],1)
    ends=np.cumsum([len(r) for r in rings]).astype(np.uint32)
    t=earcut.triangulate_float64(P,ends)
    return allv,np.asarray(t).reshape(-1,3),n
def tri2(poly3):
    r=tri(poly3)
    return r if len(r)==3 else (None,None,None)
for line in lines[1:]:
    f=json.loads(line); V=np.asarray(f['vertices'])*sc+tr
    for oid,o in f['CityObjects'].items():
        if o['type']!='BuildingPart': continue
        sid=oid.rsplit('-',1)[0]; pa=f['CityObjects'][sid]['attributes']
        geo=[g for g in o['geometry'] if g['lod'] in ('2.2','1.1')]
        if not geo: continue
        g=geo[0]; sem=g['semantics']; stypes=[s['type'] for s in sem['surfaces']]
        faces=g['boundaries'][0]; vals=sem['values'][0]
        if pa.get('rf_h_ground') is None and pa.get('h_min') is None: continue
        ground=float(pa.get('rf_h_ground') or pa['h_min'])
        roofs=[]; allf=[]
        for face,sv in zip(faces,vals):
            st=stypes[sv] if sv is not None else 'WallSurface'
            poly=[V[r] for r in face]
            allv,T,n=tri2(poly)
            if allv is None or len(T)==0: continue
            area=0.5*np.linalg.norm(np.cross(allv[T[:,1]]-allv[T[:,0]],allv[T[:,2]]-allv[T[:,0]]),axis=1).sum()
            allf.append((st,allv,T,n,area,poly[0]))
            if st=='RoofSurface': roofs.append((n,area,poly[0]))
        roof_area=sum(a for _,a,_ in roofs) or 1
        pitched=[(n,a) for n,a,_ in roofs if math.degrees(math.acos(min(1,abs(n[2]))))>SLOPE]
        parea=sum(a for _,a in pitched)
        big=[]
        if pa.get('rf_extrusion_mode')!='standard': label='fallback'
        elif parea/roof_area<0.3: label='Flat'
        else:
            dirs=Counter()
            for n,a in pitched:
                az=(math.degrees(math.atan2(n[0],n[1]))+360)%360
                dirs[az]+=a
            az_main=max(dirs,key=dirs.get)
            bins=Counter()
            for az,a in dirs.items(): bins[int(((az-az_main+45)%360)//90)]+=a
            big=[b for b,a in bins.items() if a>0.1*parea]
            label='Shed' if len(big)==1 else 'Gable' if len(big)==2 and set(big) in ({0,2},{1,3}) else 'Hip' if len(big)>=3 else 'Shed'
        height=float(pa.get('rf_h_roof_70p') or pa['h_max'])-ground
        cen=census.get(sid,{})
        floors=cen.get('floors') or max(1,round(height/(3.0 if parea/roof_area>=0.3 else 3.6)))
        floor_h=max(2.6,min(5.0,(height/floors) if floors else 3.0))
        uc=use_class(cen.get('use'),parea/roof_area>=0.3)
        council=cw.get(sid)
        slopes=[math.degrees(math.acos(min(1,abs(n[2])))) for n,a in pitched]
        rows.append(dict(pfrac=parea/roof_area,mslope=float(np.average(slopes,weights=[a for _,a in pitched])) if pitched else 0,nbins=len(big) if parea/roof_area>=0.3 and pa.get('rf_extrusion_mode')=='standard' else 0,area=float(rp.loc[sid].geometry.area) if sid in rp.index else 0,sid=sid,label=label,council=council,floors=floors,use=cen.get('use'),year=cen.get('year'),extrusion=pa.get('rf_extrusion_mode')))
        for st,allv,T,n,area,ring0 in allf:
            if st=='GroundSurface': continue
            if st=='RoofSurface':
                xy=allv[:,:2]; c=xy.mean(0); rr=np.max(np.linalg.norm(xy-c,axis=1))
                cand=tree.query_ball_point(c,rr)
                rgb=None
                if cand:
                    cand=np.asarray(cand); inside=shapely.contains_xy(shapely.Polygon(allv[:,:2]).buffer(0),PX[cand],PY[cand])
                    cand=cand[inside]
                    if len(cand)>=5:
                        d0=np.dot(allv[0],n); dist=np.abs(PX[cand]*n[0]+PY[cand]*n[1]+PZ[cand]*n[2]-d0)
                        cand=cand[dist<0.6]
                        if len(cand)>=5: rgb=np.median(RGB[cand],0)/255
                c3=rgb if rgb is not None else np.array([0.62,0.62,0.6])
                kind=1.0
            else:
                c3=np.array([1.0,1.0,1.0]); kind=0.0
            base=len(pos)
            lon,lat=to_ll.transform(allv[:,0],allv[:,1])
            e=(np.asarray(lon)-olon)*MLON; nn=(np.asarray(lat)-olat)*MLAT
            for i in range(len(allv)):
                pos.append((e[i],allv[i,2]-ground,-nn[i])); col.append((*c3,1.0)); attr.append((floor_h,uc,kind,ground))
            idx.extend((T+base).ravel().tolist())
P=np.asarray(pos,np.float32); C=np.asarray(col,np.float32); A=np.asarray(attr,np.float32); I=np.asarray(idx,np.uint32)
print('buildings',len(rows),'verts',len(P),'tris',len(I)//3)
json.dump(rows,open('/tmp/nm/labels.json','w'))
bv=[];views=[];acc=[];off=0
def add(arr,target,comp,typ):
    global off
    b=arr.tobytes(); pad=(4-len(b)%4)%4; bv.append(b+b'\0'*pad)
    views.append(dict(buffer=0,byteOffset=off,byteLength=len(b),target=target)); off+=len(b)+pad
    a=dict(bufferView=len(views)-1,componentType=5126 if arr.dtype==np.float32 else 5125,count=len(arr),type=typ)
    if typ=='VEC3' and comp=='pos': a['min']=arr.min(0).tolist(); a['max']=arr.max(0).tolist()
    acc.append(a); return len(acc)-1
ip=add(P,34962,'pos','VEC3'); ic=add(C,34962,'c','VEC4'); ia=add(A,34962,'a','VEC4'); ii=add(I,34963,'i','SCALAR')
gj=dict(asset=dict(version='2.0',generator='citycut roofer trial'),scene=0,scenes=[dict(nodes=[0])],nodes=[dict(mesh=0,name='ScanRoofs')],
  meshes=[dict(name='ScanRoofs',primitives=[dict(attributes=dict(POSITION=ip,COLOR_0=ic,_FACADE=ia),indices=ii,material=0)])],
  materials=[dict(name='ScanRoofs',pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=1))],
  buffers=[dict(byteLength=off)],bufferViews=views,accessors=acc)
js=json.dumps(gj).encode(); js+=b' '*((4-len(js)%4)%4); bin_=b''.join(bv)
with open(OUT+'/north-melbourne.glb','wb') as fh:
    fh.write(struct.pack('<III',0x46546C67,2,12+8+len(js)+8+len(bin_))); fh.write(struct.pack('<II',len(js),0x4E4F534A)); fh.write(js); fh.write(struct.pack('<II',len(bin_),0x004E4942)); fh.write(bin_)
cl_=[to_ll.transform(x,y) for x,y in ((X0,Y0),(X1,Y1))]
json.dump(dict(origin=[olon,olat],extent=[(cl_[0][0]-olon)*MLON,(cl_[1][0]-olon)*MLON,(cl_[0][1]-olat)*MLAT,(cl_[1][1]-olat)*MLAT],buildings=len(rows),fitted=sum(r['label']!='fallback' for r in rows),tiles=['north-melbourne.glb']),open(OUT+'/manifest.json','w'))
