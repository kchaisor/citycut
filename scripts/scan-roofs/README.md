# Scanned roofs trial (North Melbourne)

Builds `public/scan-roofs/` for `?detail=roofs`: one 1 km square (MGA55 318500–319500 E, 5813800–5814800 N) of clean buildings with standard roofs.

Inputs, all City of Melbourne, CC BY: 2023 Building Footprints (outline pieces and roof type), 2018 Aerial Imagery true ortho (10 cm), 3D Point Cloud 2018 (photo-derived, about 7 points per m², RGB), and the land use census table of buildings (floors, use). Overture buildings fill the few gaps in the council footprints.

```sh
pip install remotezip pyproj laspy lazrs shapely geopandas pyogrio scipy mapbox_earcut pmtiles mapbox-vector-tile mercantile requests rasterio zipfile-deflate64
mkdir -p /tmp/nm/tile
python3 scripts/scan-roofs/fetch.py --ortho
python3 scripts/scan-roofs/prep.py
python3 scripts/scan-roofs/build.py /tmp/nm/tile /tmp/ortho/nm.tif
cp /tmp/nm/tile/* public/scan-roofs/
```

The aerial zip is 4.3 GB, packed with Deflate64 (hence `zipfile-deflate64`), and cutting the square out of its JPEG 2000 takes about 15 minutes.

`prep.py` picks the structures in the square, adds Overture buildings that appear in no council footprint set (2018, 2020 or 2023), and classifies the point cloud, which ships unclassified: ground is a 2 m grid minimum opened over 50 m, building points are those inside a footprint more than 1.5 m above it.

`build.py` works per council footprint piece. It closes slivers and notches, squares every edge within 15° of the structure's main direction, and moves outer edges by up to 1 m onto the strongest roof edge in the aerial photo. It then builds a flat, gable, hip or shed roof from the council's roof type, with eave and ridge heights and the ridge direction fitted to the scan points (pitch 12–45°), and colours each roof from the aerial photo. Buildings without a council roof type get one picked from the scan. Where the council stacks pieces, near-identical duplicates are dropped and a lower piece is fitted only where no higher piece covers it. The roof rise is capped at 40% of the building's height and 6 m, and a scan ridge more than 3 m from the council's top is replaced by the council's. Buildings put up after the 2018 scan have no points, so they take the council's heights with a low standard pitch. Output is one glb with a `_FACADE` attribute (floor height, use class, roof flag, ground AHD) for wall colour and ground height.

An earlier draft fitted roofs with roofer (3DBAG). The photo-derived cloud was too noisy for it, and roofs and outlines came out jagged.
