# Scanned roofs trial (North Melbourne)

Builds `public/scan-roofs/` for `?detail=roofs`: one 1 km square (MGA55 318500–319500 E, 5813800–5814800 N) with roofs fitted by [roofer](https://github.com/3DBAG/roofer) v1.1.0-beta.2, the 3DBAG tool (GPLv3, run offline, not shipped).

Inputs, all City of Melbourne, CC BY: 3D Point Cloud 2018 (photo-derived, 7.5 cm, RGB, about 7 points per m²), 2023 Building Footprints, and the land use census table of buildings (floors, build year, use).

```sh
pip install remotezip pyproj laspy lazrs shapely geopandas pyogrio scipy mapbox_earcut pmtiles mapbox-vector-tile mercantile requests
mkdir -p /tmp/nm/tile
python3 scripts/scan-roofs/fetch.py
python3 scripts/scan-roofs/prep.py
roofer -j 4 --id-attribute sid --h-roof-attribute h_max --h-terrain-attribute h_min --lod22 --plane-detect-epsilon 0.5 --plane-detect-min-points 40 --complexity-factor 0.7 /tmp/nm/nm.laz /tmp/nm/roofprints.gpkg /tmp/nm/out
python3 scripts/scan-roofs/build.py /tmp/nm/tile
cp /tmp/nm/tile/* public/scan-roofs/
```

`prep.py` merges the footprint pieces into one roofprint per structure and classifies the point cloud, which ships unclassified: ground is a 2 m grid minimum opened over 50 m, building points are those inside a roofprint more than 1.5 m above it. `build.py` triangulates the LoD2.2 solids, takes each roof plane's colour from the points on it, labels the roof (flat under 30% pitched area at 12°, else shed, gable or hip from the slope directions), joins the census, and writes one glb with a `_FACADE` attribute (floor height, use class, roof flag, ground AHD) for the window shader.

The smoother plane settings suit this photo-derived cloud, which is noisier than laser: they cut roof faces by about a third and remove most of the stepped, jagged roof edges. Overture buildings that appear in no council footprint set (2018, 2020 or 2023) but stand in the 2018 scan, such as 86–108 Laurens Street, are added as extra roofprints. Buildings the council dropped between 2020 and 2023 are left out as demolished.
