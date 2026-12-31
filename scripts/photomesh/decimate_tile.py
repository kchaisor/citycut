import bpy, sys, time, json, os
import numpy as np
args = sys.argv[sys.argv.index("--")+1:]
obj_path, atlas_img, atlas_json, out_glb, ox, oy, target_tris = args[0], args[1], args[2], args[3], float(args[4]), float(args[5]), int(args[6])
t0 = time.time()
mapping = json.load(open(atlas_json))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.wm.obj_import(filepath=obj_path, forward_axis='Y', up_axis='Z')
ob = bpy.context.selected_objects[0]
ob.location = (-ox, -oy, 0)
bpy.context.view_layer.objects.active = ob
bpy.ops.object.transform_apply(location=True)
me = ob.data
rects = np.zeros((len(me.materials), 4), dtype=np.float32)
for i, mat in enumerate(me.materials):
    name = None
    if mat and mat.node_tree:
        for n in mat.node_tree.nodes:
            if n.type == 'TEX_IMAGE' and n.image:
                name = os.path.basename(n.image.filepath); break
    if name in mapping:
        x, y, w, h = mapping[name]
        rects[i] = (x, 1 - y - h, w, h)
mi = np.zeros(len(me.polygons), dtype=np.int32); me.polygons.foreach_get("material_index", mi)
ls = np.zeros(len(me.polygons), dtype=np.int32); me.polygons.foreach_get("loop_total", ls)
loop_mat = np.repeat(mi, ls)
uv = me.uv_layers.active.data
arr = np.zeros(len(uv)*2, dtype=np.float32); uv.foreach_get("uv", arr); arr = arr.reshape(-1, 2)
arr = np.nan_to_num(np.clip(arr, 0, 1))
r = rects[loop_mat]
arr[:, 0] = r[:, 0] + arr[:, 0] * r[:, 2]
arr[:, 1] = r[:, 1] + arr[:, 1] * r[:, 3]
uv.foreach_set("uv", arr.ravel())
print("uv remapped", round(time.time()-t0,1), flush=True)
me.materials.clear()
mat = bpy.data.materials.new("photomesh")
nt = mat.node_tree if mat.node_tree else None
if nt is None:
    mat.use_nodes = True; nt = mat.node_tree
tn = nt.nodes.new("ShaderNodeTexImage"); tn.image = bpy.data.images.load(atlas_img)
bsdf = nt.nodes["Principled BSDF"]; nt.links.new(tn.outputs["Color"], bsdf.inputs["Base Color"])
bsdf.inputs["Roughness"].default_value = 1.0
me.materials.append(mat)
n0 = sum(len(p.vertices)-2 for p in me.polygons)
m = ob.modifiers.new("dec", "DECIMATE"); m.ratio = min(1.0, target_tris / n0)
bpy.ops.object.modifier_apply(modifier="dec")
n1 = sum(len(p.vertices)-2 for p in me.polygons)
print("decimated", n0, "->", n1, round(time.time()-t0,1), flush=True)
bpy.ops.export_scene.gltf(filepath=out_glb, use_selection=True, export_format='GLB', export_image_format='JPEG', export_jpeg_quality=82, export_yup=True)
print("done", round(time.time()-t0,1), flush=True)
