# Photo mesh trial pipeline

Turns City of Melbourne Photomesh 2020 OBJ tiles (CC BY 4.0) into small glTF tiles for the `?detail=photo` trial view.

1. Find tiles: query `https://services1.arcgis.com/KGdHCCUjGBpOPPac/arcgis/rest/services/Photomesh_2020_OBJ_Grid/FeatureServer/0` with the frame envelope; each row has `Region` and `Download_URL`.
2. Download and unzip each tile (325–600 MB zip).
3. `python3 atlas.py <tile.mtl> <tile dir> <region>.jpg <region>.atlas.json 0.04 2048` packs the tile's photos into one 2048 px atlas.
4. `python -c "import sys,runpy; sys.argv=['b','--',<obj>,<atlas.jpg>,<atlas.json>,<out.glb>,'320000','5812000','120000']; runpy.run_path('decimate_tile.py', run_name='__main__')"` with `pip install bpy` remaps UVs to the atlas, decimates, and exports glb. Coordinates are MGA zone 55 minus (320000, 5812000), height AHD.
5. `gltfpack -i out.glb -o packed.glb -cc` compresses the geometry.
6. `python manifest.py <dir> 28355` writes `manifest.json` with the MGA to lon/lat fit the app uses to place the tiles.

Serve the folder and open the app with `?detail=photo&photomesh=<folder url>`.
