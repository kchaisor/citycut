import json, glob, os, sys
from pyproj import Transformer
t = Transformer.from_crs(int(sys.argv[2]), 4326, always_xy=True)
ox, oy = 320000, 5812000
ll = [t.transform(ox + e, oy + n) for e, n in [(0, 0), (1000, 0), (0, 1000)]]
a0, b0 = ll[0]
m = {"origin": [ox, oy], "crs": f"EPSG:{sys.argv[2]}",
     "lon": [a0, (ll[1][0]-a0)/1000, (ll[2][0]-a0)/1000], "lat": [b0, (ll[1][1]-b0)/1000, (ll[2][1]-b0)/1000],
     "tiles": sorted(os.path.basename(p) for p in glob.glob(os.path.join(sys.argv[1], "*.glb"))),
     "attribution": "City of Melbourne 3D Textured Mesh (Photomesh) 2020, CC BY 4.0"}
json.dump(m, open(os.path.join(sys.argv[1], "manifest.json"), "w"), indent=1)
print(m["tiles"])
