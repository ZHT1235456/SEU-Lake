"""Run with Blender --background --factory-startup --python tools/build-world/models.py.
Blender -Y maps to glTF +Z. Boat bow points to Blender +Y (glTF -Z).
"""
import bpy, json, struct
from pathlib import Path
from mathutils import Vector
from math import atan2, hypot
root=Path(__file__).resolve().parents[2]/'scenes/seu-lake'
def clear():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    bpy.context.scene.unit_settings.system='METRIC'
    bpy.context.scene.unit_settings.scale_length=1
def mat(name,c,metal=0.0):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*c,1)
    m.metallic=metal
    m.roughness=.34
    m.use_nodes=True
    shader=m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=(*c,1)
    shader.inputs['Metallic'].default_value=metal
    shader.inputs['Roughness'].default_value=.34
    return m
def box(name,p,size,m,bevel=.012,angle=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=p)
    obj=bpy.context.object
    obj.name=name
    obj.scale=size
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    obj.rotation_euler[2]=angle
    obj.data.materials.append(m)
    if bevel:
        b=obj.modifiers.new('edge','BEVEL')
        b.width=bevel
        b.segments=3
def export(name):
    # Optional editable sources, kept separate from generated runtime assets.
    import sys
    if '--sources' in sys.argv:
        output=root.parents[1]/'out'/'blender'
        output.mkdir(parents=True,exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=str(output/(name+'.blend')),copy=True,compress=True)
        return
    # Collapse by material while retaining the common scene origin.
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.join()
    bpy.context.scene.cursor.location=(0,0,0)
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    obj=bpy.context.object
    obj.name=name
    bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
    print(name,tuple(obj.dimensions))
    path=root/(name+'.glb')
    bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_yup=True,export_cameras=False,export_lights=False)
    data=path.read_bytes()
    gltf=json.loads(data[20:20+struct.unpack_from('<I',data,12)[0]])
    assert not gltf.get('images') and gltf['materials']
    assert all('uri' not in b for b in gltf['buffers'])
    assert all(n.get('translation',[0,0,0])==[0,0,0] for n in gltf['nodes'])
clear()
ivory=mat('ceramic',(.82,.85,.79))
ink=mat('graphite',(.012,.027,.041))
orange=mat('signal',(.98,.21,.019))
steel=mat('brushed',(.31,.38,.41),.78)
for side in (-1,1):
    x=.32*side
    box('float',(x,0,.03),(.235,1.55,.32),orange,.105)
    box('rubber',(x,-.02,.071),(.247,1.5,.065),ink,.032)
    box('deck',(x,0,.19),(.19,1.35,.055),ivory,.025)
    for y in (-.36,.36):
        box('rail',(x,y,.25),(.04,.32,.064),steel)
        box('tie',(x,y,.28),(.047,.14,.023),ink)
for y in (-.4,.4):
    box('beam',(0,y,.212),(.67,.09,.055),ink)
box('housing',(0,0,.31),(.45,.98,.18),ivory,.05)
box('cover',(0,0,.401),(.38,.9,.035),ink)
box('lid',(0,.19,.428),(.33,.39,.037),orange)
box('mast',(0,-.33,.55),(.043,.045,.26),steel)
box('sensor',(0,-.33,.692),(.16,.125,.065),ivory)
assert max(abs((o.matrix_world@Vector(v)).y) for o in bpy.context.scene.objects for v in o.bound_box)<.81
export('launch')
clear()
# Speculative architectural detailing along the west faces of footprint 1056927538.
stone=mat('sandstone',(.64,.535,.39))
bronze=mat('bronze',(.23,.135,.073),.45)
for a,b in [((57.262,147.909),(58.048,173.236)),((72.928,173.236),(94.46,219.608))]:
    dx,dz=b[0]-a[0],b[1]-a[1]
    length=hypot(dx,dz)
    angle=atan2(-dz,dx)
    def wall(t,depth,h,w,d,thick,m):
        box('screen',(a[0]+dx*t-dz/length*depth,-a[1]-dz*t-dx/length*depth,h),(w,d,thick),m,.025,angle)
    for y in [6.4,10.35,14.3]:
        wall(.5,.23,y,length+.54,.92,.26,stone)
    wall(.5,1.5,6.3,length+.6,3.5,.32,bronze)
    for j in range(round(length/3)+1):
        t=j/round(length/3)
        wall(t,.2,10.4,.24,.76,8,bronze)
        wall(t,2.6,4.1,.32,.32,4.3,stone)
export('east')
