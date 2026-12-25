"""The studio both characters are rendered in, with the camera of the architecture on Home and About.

Needs Blender as a Python module (pip install bpy pillow numpy, Python 3.13). To render the sheets again:

    python gopher.py cells 0 208 --size 200      # and the same with puppy.py; parts of the range can run side by side
    python pack.py ../../public                  # writes both sheets, prints their cells for architectureRunners.ts

A character's script calls studio.main(build, pose):
    build(quality)   makes the model once, about 1 unit tall, on z=0 over the origin, facing -Y. 'draft' or 'final'.
    pose(phase)      None is standing still; 0 <= phase < 1 is one stride of its run.
Other commands: views [front back left right top bottom] [--final], and run <direction> [frames] for one strip.
The pictures land in a folder named after the character.
"""
import bpy, math, sys, os, time
from mathutils import Vector
DIRS, FRAMES = 16, 12
ELEVATION = math.asin(.55)   # the map's ground: right-down (1, .55), right-up (1, -.55)
SPAN = 1.7                   # units a sprite cell shows
FLOOR = .74                  # where the origin is in a cell, from its top
HERE = os.path.dirname(os.path.abspath(__file__))

def material(name, color, rough=.6, **inputs):
    """A Principled material; color is linear rgb or '#hex' (sRGB)."""
    if isinstance(color, str):
        c = [int(color[i:i+2], 16)/255 for i in (1, 3, 5)]
        color = [x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4 for x in c]
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color[:3], 1); b.inputs['Roughness'].default_value = rough
    for k, v in inputs.items(): b.inputs[k.replace('_', ' ')].default_value = v
    return m

def _light(kind, loc, energy, size, target=(0, 0, .5), color=(1, 1, 1)):
    d = bpy.data.lights.new(kind, 'AREA'); d.energy = energy; d.size = size; d.color = color
    o = bpy.data.objects.new(kind, d); bpy.context.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()

def _scene(threads):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.use_denoising = True
    s.render.threads_mode = 'FIXED'; s.render.threads = threads; s.render.film_transparent = True
    s.view_settings.view_transform = 'Standard'; s.render.image_settings.color_mode = 'RGBA'; s.render.use_persistent_data = True
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55
    # like the map's parts: light from the upper left and front, soft
    _light('key', (-3, -3.2, 4.2), 190, 2.6); _light('fill', (3.6, -2.4, 2), 45, 3); _light('rim', (1.5, 3.5, 3.4), 90, 2)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); bpy.context.collection.objects.link(cam); s.camera = cam; cam.data.type = 'ORTHO'
    return s, cam

def _aim(cam, direction, up, center, scale):
    d = Vector(direction).normalized(); z = d; x = Vector(up).cross(z).normalized(); y = z.cross(x)
    from mathutils import Matrix
    cam.matrix_world = Matrix.Translation(Vector(center)+d*10) @ Matrix((x, y, z)).transposed().to_4x4(); cam.data.ortho_scale = scale

VIEWS = {'front': ((0, -1, .08), (0, 0, 1)), 'back': ((0, 1, .08), (0, 0, 1)), 'left': ((1, 0, .08), (0, 0, 1)), 'right': ((-1, 0, .08), (0, 0, 1)),
         'top': ((0, -.02, 1), (0, 1, 0)), 'bottom': ((0, -.02, -1), (0, -1, 0))}  # 'left' faces the left of the picture

def _render(s, path, size, samples):
    s.render.resolution_x = s.render.resolution_y = size; s.cycles.samples = samples; s.render.filepath = path; bpy.ops.render.render(write_still=True)

def _root():
    """Everything the model made, under one empty that turns it."""
    r = bpy.data.objects.new('root', None); bpy.context.collection.objects.link(r)
    for o in list(bpy.context.scene.objects):
        if o is not r and o.parent is None and o.type not in ('LIGHT', 'CAMERA'): o.parent = r
    return r

def main(build, pose, name=None):
    from PIL import Image
    name = name or os.path.splitext(os.path.basename(sys.argv[0]))[0]; out = os.path.join(HERE, name); os.makedirs(out, exist_ok=True)
    a = [x for x in sys.argv[1:] if not x.startswith('--')]; final = '--final' in sys.argv; cmd = a[0] if a else 'views'
    size = int(sys.argv[sys.argv.index('--size')+1]) if '--size' in sys.argv else 192
    if '--size' in sys.argv: a.remove(str(size))
    s, cam = _scene(int(os.environ.get('THREADS', '2'))); build('final' if final or cmd == 'cells' else 'draft'); root = _root(); t = time.time()
    if cmd == 'views':
        names = a[1:] or list(VIEWS); pose(None); bpy.context.view_layer.update()
        for n in names:
            d, up = VIEWS[n]; _aim(cam, d, up, (0, 0, .5), 1.7); _render(s, f'{out}/{n}.png', 512, 96 if final else 24)
        W = Image.new('RGB', (512*3, 512*2), '#dfe1e4')
        for i, n in enumerate(['front', 'back', 'left', 'right', 'top', 'bottom']):
            if os.path.exists(f'{out}/{n}.png'): im = Image.open(f'{out}/{n}.png').convert('RGBA'); W.paste(im, (i % 3*512, i//3*512), im)
        W.save(f'{out}/views.png')
    else:
        el = ELEVATION; direction = (0, -math.cos(el), math.sin(el)); up = (0, 0, 1)
        mid = (FLOOR-.5)*SPAN/math.cos(el)  # puts the origin FLOOR down the cell
        _aim(cam, direction, up, (0, 0, mid), SPAN)
        def cell(d, f, n, path, px, samples):
            root.rotation_euler[2] = 2*math.pi*d/DIRS+math.pi/2; pose(f/n); bpy.context.view_layer.update(); _render(s, path, px, samples)
        if cmd == 'run':
            d = int(a[1]); n = int(a[2]) if len(a) > 2 else 8; ims = []
            for f in range(n): p = f'{out}/r{d}-{f}.png'; cell(d, f, n, p, 256, 24); ims.append(Image.open(p).convert('RGBA'))
            W = Image.new('RGB', (256*min(n, 6), 256*math.ceil(n/6)), '#8fd3e0')
            for i, im in enumerate(ims): W.paste(im, (i % 6*256, i//6*256), im)
            W.save(f'{out}/run-{d}.png')
        else:
            for c in range(int(a[1]), int(a[2])):
                p = f'{out}/cell-{c:03d}.png'
                if os.path.exists(p): continue
                d, f = divmod(c, FRAMES+1)
                # They only turn through these directions, so half of the steps will do
                if d in (3, 4, 5, 7, 8, 9, 11, 12, 13) and f < FRAMES and f % 2: continue
                if f < FRAMES: cell(d, f, FRAMES, p, size, 24)
                else: root.rotation_euler[2] = 2*math.pi*d/DIRS+math.pi/2; pose(None); bpy.context.view_layer.update(); _render(s, p, size, 24)
    print(f'{cmd} done in {time.time()-t:.0f}s -> {out}')
