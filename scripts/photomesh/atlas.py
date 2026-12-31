import sys, json, os, re, math
from PIL import Image
mtl, srcdir, out_img, out_json, max_scale, size = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4], float(sys.argv[5]), int(sys.argv[6])
names = sorted(set(re.findall(r"map_Kd\s+(\S+)", open(mtl).read())))
sizes = {}
for n in names:
    with Image.open(os.path.join(srcdir, n)) as im: sizes[n] = im.size
total = sum(w * h for w, h in sizes.values())
scale = min(max_scale, math.sqrt(0.72 * size * size / total))
pad = 1
def layout(scale):
    dims = {n: (max(4, int(w * scale)), max(4, int(h * scale))) for n, (w, h) in sizes.items()}
    order = sorted(names, key=lambda n: -dims[n][1])
    x = y = row = 0; places = {}
    for n in order:
        w, h = dims[n]
        if x + w + 2*pad > size: x, y, row = 0, y + row, 0
        if y + h + 2*pad > size: return None
        places[n] = (x + pad, y + pad, w, h)
        x += w + 2*pad; row = max(row, h + 2*pad)
    return places
places = layout(scale)
while places is None:
    scale *= 0.92; places = layout(scale)
atlas = Image.new("RGB", (size, size)); mapping = {}
for n, (x, y, w, h) in places.items():
    with Image.open(os.path.join(srcdir, n)) as im:
        im.draft("RGB", (w * 2, h * 2))
        atlas.paste(im.convert("RGB").resize((w, h), Image.LANCZOS), (x, y))
    mapping[n] = [x/size, y/size, w/size, h/size]
atlas.save(out_img, quality=85)
json.dump(mapping, open(out_json, "w"))
print(len(mapping), "textures, scale", round(scale, 4))
