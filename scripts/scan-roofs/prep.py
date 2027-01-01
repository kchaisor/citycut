import json,glob,numpy as np,laspy,geopandas as gpd,shapely
from shapely.ops import unary_union
from scipy import ndimage
x0,y0,x1,y1=318500,5813800,319500,5814800
m=20
fp=gpd.read_file('/tmp/nm/fp2023.geojson').to_crs(28355)
fp=fp[fp.footprint_type=='Structure']
# roofprints: one per structure
rows=[]
for sid,g in fp.groupby('structure_id'):
    geom=unary_union(g.geometry.buffer(0.01)).buffer(-0.01)
    if geom.geom_type=='MultiPolygon': geom=max(geom.geoms,key=lambda p:p.area)
    if geom.area<10: continue
    # council roof type of the largest piece
    big=g.iloc[g.geometry.area.argmax()]
    rows.append(dict(sid=str(sid),roof_type=big.roof_type,h_max=float(g.structure_max_elevation.max()),h_min=float(g.structure_min_elevation.min()),geometry=shapely.set_precision(geom,0.001)))
council=unary_union([gpd.read_file(f'/tmp/nm/{n}').to_crs(28355).geometry.union_all() for n in ('fp2023.geojson','2018-building-footprints.geojson','2020-building-footprints.geojson')])
ov=gpd.read_file('/tmp/nm/overture.gpkg')
ov=ov[(ov.geometry.area>=30)&(ov.geometry.intersection(council).area<0.05*ov.geometry.area)]
for i,geom in enumerate(ov.geometry):
    if geom.geom_type=='MultiPolygon': geom=max(geom.geoms,key=lambda p:p.area)
    rows.append(dict(sid=f'ov-{i}',roof_type=None,h_max=None,h_min=None,geometry=shapely.set_precision(geom,0.001)))
rp=gpd.GeoDataFrame(rows,crs=28355)
rp=rp[rp.geometry.centroid.within(shapely.box(x0,y0,x1,y1))]
rp.to_file('/tmp/nm/roofprints.gpkg',driver='GPKG')
print('roofprints',len(rp))
xs=[];ys=[];zs=[];r=[];g_=[];b=[]
for f in sorted(glob.glob('/tmp/nm/las/LAS/*.las')):
    L=laspy.read(f); k=(L.x>x0-m)&(L.x<x1+m)&(L.y>y0-m)&(L.y<y1+m)
    xs.append(L.x[k]);ys.append(L.y[k]);zs.append(L.z[k]);r.append(L.red[k]);g_.append(L.green[k]);b.append(L.blue[k])
X=np.concatenate(xs);Y=np.concatenate(ys);Z=np.concatenate(zs)
R=np.concatenate(r);G=np.concatenate(g_);B=np.concatenate(b)
print('points',len(X))
# ground: 2 m grid min over points, then grey opening 41 cells to drop roofs
cs=2.0
ix=((X-(x0-m))/cs).astype(int); iy=((Y-(y0-m))/cs).astype(int)
nx,ny=ix.max()+1,iy.max()+1
grid=np.full((nx,ny),np.inf); np.minimum.at(grid,(ix,iy),Z)
grid[np.isinf(grid)]=np.nanmax(grid[np.isfinite(grid)])
gr=ndimage.grey_opening(grid,size=(25,25))
gr=ndimage.uniform_filter(gr,size=9)
hag=Z-gr[ix,iy]
inside=shapely.contains_xy(unary_union(rp.geometry.buffer(0.3)),X,Y)
cls=np.ones(len(X),np.uint8)
cls[(hag<0.4)&~inside]=2
cls[inside&(hag>1.5)]=6
print('ground',(cls==2).sum(),'building',(cls==6).sum())
h=laspy.LasHeader(point_format=2,version='1.2'); h.offsets=[x0,y0,0]; h.scales=[0.001,0.001,0.001]
h.add_crs(__import__('pyproj').CRS.from_epsg(28355))
o=laspy.LasData(h); o.x=X;o.y=Y;o.z=Z;o.red=R;o.green=G;o.blue=B;o.classification=cls
o.write('/tmp/nm/nm.laz')
