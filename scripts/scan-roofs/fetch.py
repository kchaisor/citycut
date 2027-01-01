import json,re,sys,urllib.parse,urllib.request
from pyproj import Transformer
from remotezip import RemoteZip
from shapely.geometry import Polygon,box
X0,Y0,X1,Y1=318500,5813800,319500,5814800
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
print(len(names),'point cloud tiles')
