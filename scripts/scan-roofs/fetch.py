import json,re,sys,urllib.parse,urllib.request
from pyproj import Transformer
from remotezip import RemoteZip
from shapely.geometry import Polygon,box
import gzip,mercantile,mapbox_vector_tile,requests,geopandas as gpd,shapely
from pmtiles.reader import Reader
from shapely.geometry import shape
OVERTURE='https://tiles.overturemaps.org/2026-12-16.0/buildings.pmtiles'
X0,Y0,X1,Y1=318500,5813800,319500,5814800

def overture_buildings(w,s,e,n):
    reader=Reader(lambda off,ln: requests.get(OVERTURE,headers={'Range':f'bytes={off}-{off+ln-1}'}).content)
    rows=[]
    for t in mercantile.tiles(w,s,e,n,14):
        data=reader.get(14,t.x,t.y)
        if not data: continue
        if data[:2]==b'\x1f\x8b': data=gzip.decompress(data)
        b=mercantile.bounds(t)
        for f in mapbox_vector_tile.decode(data).get('building',{'features':[],'extent':4096})['features']:
            ext=4096
            g=shapely.transform(shape(f['geometry']),lambda c: c*[(b.east-b.west)/ext,(b.north-b.south)/ext]+[b.west,b.south])
            rows.append(dict(id=f['properties'].get('id'),geometry=g))
    return gpd.GeoDataFrame(rows,crs=4326).dissolve(by='id',as_index=False).to_crs(28355)
ZIP='https://opendatasoft-s3.s3.ap-southeast-2.amazonaws.com/attachments/CoM_Point_Cloud_2018_LAS.zip'
API='https://data.melbourne.vic.gov.au/api/explore/v2.1/catalog/datasets'
to_mga=Transformer.from_crs(4326,28355,always_xy=True)
to_ll=Transformer.from_crs(28355,4326,always_xy=True)
(lo0,la0),(lo1,la1)=to_ll.transform(X0,Y0),to_ll.transform(X1,Y1)
urllib.request.urlretrieve(f'{API}/city-of-melbourne-3d-point-cloud-2018/attachments/tile_index_kml','/tmp/nm/tiles.kml')
kml=open('/tmp/nm/tiles.kml',encoding='latin-1').read()
square=box(X0,Y0,X1,Y1)
names=[n for n,c in re.findall(r'CDATA\[(.*?)\]\].*?<coordinates>(.*?)</coordinates>',kml,re.S)
       if Polygon([to_mga.transform(*map(float,p.split(',')[:2])) for p in c.split()]).intersects(square)]
with RemoteZip(ZIP) as z:
    have=set(z.namelist())
    for n in names:
        if f'LAS/{n}.las' in have: z.extract(f'LAS/{n}.las','/tmp/nm/las')
for name,field,out in (('2023-building-footprints','geo_point_2d','fp2023.geojson'),('buildings-with-name-age-size-accessibility-and-bicycle-facilities','location','clue.json')):
    fmt='geojson' if out.endswith('geojson') else 'json'
    where=urllib.parse.quote(f'in_bbox({field},{la0},{lo0},{la1},{lo1})')
    urllib.request.urlretrieve(f'{API}/{name}/exports/{fmt}?where={where}',f'/tmp/nm/{out}')
for name in ('2018-building-footprints','2020-building-footprints'):
    where=urllib.parse.quote(f'in_bbox(geo_point_2d,{la0},{lo0},{la1},{lo1})')
    urllib.request.urlretrieve(f'{API}/{name}/exports/geojson?where={where}',f'/tmp/nm/{name}.geojson')
overture_buildings(lo0,la0,lo1,la1).to_file('/tmp/nm/overture.gpkg')
print(len(names),'point cloud tiles')

ORTHO='https://s3-ap-southeast-2.amazonaws.com/opendata-aerial-imagery/mga55_gda94_10cm_2018_CoM_true_ortho.zip'
if '--ortho' in sys.argv:
    import os,subprocess,zipfile_deflate64,rasterio
    from rasterio.windows import from_bounds
    os.makedirs('/tmp/ortho',exist_ok=True)
    if not os.path.exists('/tmp/ortho/ortho.zip'): subprocess.run(['curl','-sfo','/tmp/ortho/ortho.zip',ORTHO],check=True)
    zipfile_deflate64.ZipFile('/tmp/ortho/ortho.zip').extractall('/tmp/ortho/x')
    src='/tmp/ortho/x/mga55_gda94_10cm_2018_CoM_true_ortho/mga55_gda94_10cm_2018_CoM_true_ortho.jp2'
    with rasterio.open(src) as ds:
        w=from_bounds(X0-20,Y0-20,X1+20,Y1+20,ds.transform).round_offsets().round_lengths()
        a=ds.read([1,2,3],window=w); t=ds.window_transform(w)
        p=dict(driver='GTiff',width=a.shape[2],height=a.shape[1],count=3,dtype='uint8',crs=ds.crs,transform=t,compress='deflate',tiled=True)
    with rasterio.open('/tmp/ortho/nm.tif','w',**p) as o: o.write(a)
