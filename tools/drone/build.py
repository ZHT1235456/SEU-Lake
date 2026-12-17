"""Build the editable SEU-410 master and a small, self-contained GLB in Blender.

The lab footage and still are a visual reference only. Dimensions below are millimetres.
+X is right, -Y points out of the end with the perforated bracket, Z is up. Ground is Z=0.
"""
from collections import defaultdict
from math import atan2, cos, degrees, sin, pi, radians, sqrt
from pathlib import Path

import bpy
import bmesh
from mathutils import Matrix, Vector, geometry

BASE = Path(__file__).resolve().parents[2]
OUT = BASE / "out/drone"
MODEL = BASE / "apps/desktop/src/models/seu-410.glb"
OUT.mkdir(exist_ok=True, parents=True)
MODEL.parent.mkdir(exist_ok=True, parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.length_unit = 'MILLIMETERS'
bpy.context.preferences.filepaths.save_version = 0
scene["source"] = "SEU 2026-12-16 / exterior study"
scene["motor_diagonal_mm"] = 410.0
scene["nominal_height_mm"] = 280.0
V = Vector
Z = V((0, 0, 1))
origin = V((0, 0, 0))
groups = {}
pivots = {}
objects = defaultdict(list)
paints = {}


def group(name, pivot=(0, 0, 0)):
    global current
    current = name
    if name not in groups:
        col = bpy.data.collections.new(name)
        scene.collection.children.link(col)
        groups[name] = col
        pivots[name] = V(pivot)


def finish(name, rgb, metal=0.12, roughness=0.44):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    color = tuple(((n / 255 + .055) / 1.055) ** 2.4
                  for n in bytes.fromhex(rgb)) + (1.,)
    mat.diffuse_color = color
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = color
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = metal
    paints[name] = mat
    return name


shell = finish("Graphite ABS", "3E3E42")
deck_paint = finish("Satin deck", "49484B")
drum_paint = finish("Top disk", "535057",.36)
rim = finish("Edge bevel", "515761")
black = finish("Black alloy", "20242C", .48)
rubber = finish("Elastomer", "15181C", .03, .66)
carbon = finish("Twill tube", "363941", .27)
slate = finish("Slate", "616974")
prop = finish("Propeller", "393B40", .21, .37)
seam = finish("Reflective tape edge", "989A9F")
gray = finish("Tracking markers", "D6D7D8", .04, .78)
metal = finish("Machined aluminium", "BAC1C8", .62)
silver = finish("Satin case", "D5D8DB", .37)
cream = finish("Loop", "FFFAE5", .04)
wrap = finish("Tape", "D1BE94")
white = finish("White", "F9F9F6")
gold = finish("Brass", "CF963A", .64)
copper = finish("Copper", "B86932", .56)
red = finish("Red", "D64137")
laminate = finish("Carbon laminate", "33343B", .35, .32)
stencil = finish("Label border", "B97567", .03)
board = finish("PCB", "284C45")


def part(name, points, faces, paint, center=origin, bevel=0, smooth=False):
    data = bpy.data.meshes.new(name)
    data.from_pydata(points, [], faces)
    bm = bmesh.new()
    bm.from_mesh(data)
    if bevel:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2,
                        affect='EDGES', clamp_overlap=True)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.normal_update()
    for f in bm.faces:
        f.smooth = smooth
    if smooth:
        for e in bm.edges:
            e.smooth = e.calc_face_angle(0) < .78
    bm.to_mesh(data)
    bm.free()
    data.transform(Matrix.Scale(.001, 4))
    data.update()
    data.materials.append(paints[paint])
    obj = bpy.data.objects.new(name, data)
    obj.location = V(center) * .001
    groups[current].objects.link(obj)
    objects[current].append(obj)
    return obj


def skin(name, rows, paint, center=origin, bevel=0, smooth=False, loop=False):
    n, m = len(rows[0]), len(rows)
    faces = []
    for j in range(m if loop else m - 1):
        a, b = j * n, ((j + 1) % m) * n
        for i in range(n):
            k = (i + 1) % n
            faces.append((a + i, a + k, b + k, b + i))
    if not loop:
        faces.extend([tuple(reversed(range(n))), tuple(range(n*(m-1), n*m))])
    return part(name, [v for row in rows for v in row], faces, paint, center, bevel, smooth)


def case(name, center, dims, paint, bevel=0, angle=0):
    x, y, z = (v/2 for v in dims)
    rot = Matrix.Rotation(radians(angle), 3, 'Z')
    rows = [[rot @ V((i*x, j*y, k*z)) for i, j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
            for k in [-1, 1]]
    return skin(name, rows, paint, center, bevel)


def round_part(name, center, axis, profile, paint, n=20, loop=False):
    rot = Z.rotation_difference(V(axis).normalized())
    rows = [[rot @ V((r*cos(i*2*pi/n), r*sin(i*2*pi/n), h)) for i in range(n)]
            for h, r in profile]
    return skin(name, rows, paint, center, smooth=True, loop=loop)


def tube(name, a, b, radius, paint, n=12):
    a, b = V(a), V(b)
    d = (b-a)/2
    return round_part(name, (a+b)/2, d, [(-d.length,radius),(d.length,radius)], paint, n)


def disk(name, p, r, height, paint, n=24):
    return round_part(name, p, Z, [(-height/2,r),(height/2,r)], paint, n)


def carbon_tube(name, a, b, r):
    # Break long tubes into rings for a faint diagonal twill in vertex colour.
    a, b = V(a), V(b)
    d = (b-a)/2
    count = round(d.length/3.5)
    tube = round_part(name, (a+b)/2, d, [((2*i/count-1)*d.length,r)
                       for i in range(count+1)], carbon, 16)
    tube["weave"] = True


def cable(name, path, r, paint):
    # Parallel transport keeps the cross-section continuous across a bend.
    path = list(map(V, path))
    rows = []
    for i, point in enumerate(path):
        tangent = (path[min(i+1,len(path)-1)] - path[max(0,i-1)]).normalized()
        normal = tangent.orthogonal().normalized() if not i else (normal - tangent*normal.dot(tangent)).normalized()
        other = tangent.cross(normal)
        rows.append([point + r*(normal*cos(j*pi/3)+other*sin(j*pi/3)) for j in range(6)])
    return skin(name, rows, paint, smooth=True)


def plate(name, edges, openings, z, thick, paint):
    # Triangulate the flat sheet and omit the interior of each cutout.
    points, regions = [], []
    for loop in [edges] + openings:
        regions.append(list(range(len(points),len(points)+len(loop))))
        points.extend(V(p) for p in loop)
    pts, _, tris, _, _, owners = geometry.delaunay_2d_cdt(points, [], regions, 1, .0001)
    front = [tuple(t) for t,owners_here in zip(tris,owners) if len(owners_here)==1]
    boundary = set()
    for a,b,c in front:
        for i,j in [(a,b),(b,c),(c,a)]:
            if (j,i) in boundary:
                boundary.remove((j,i))
            else:
                boundary.add((i,j))
    n = len(pts)
    verts = [(x,y,h) for h in (z,z-thick) for x,y in pts]
    faces = front + [(c+n,b+n,a+n) for a,b,c in front]
    faces.extend((j,i,i+n,j+n) for i,j in sorted(boundary))
    part(name,verts,faces,paint)


def hole(x,y,r,n=12):
    return [(x+r*cos(a*2*pi/n),y+r*sin(a*2*pi/n)) for a in range(n)]


def slot(x,y,r,d):
    return [(x+r*cos(pi*(s+i/4)), y+r*sin(pi*(s+i/4))+(-d if s else d))
            for s in (0,1) for i in range(5)]


def slit(a, b, r):
    # Capsule cutout along an arbitrary line in a sheet.
    axis = V(b) - V(a)
    angle = atan2(axis.y, axis.x)
    return [(x + r*cos(angle + pi*(j/4 - .5 + k)),
             y + r*sin(angle + pi*(j/4 - .5 + k)))
            for k,(x,y) in enumerate((b,a)) for j in range(5)]


def clipped_box(x,y,w,h,c):
    u,v=w/2,h/2
    return [(x+i,y+j) for i,j in [(-u+c,-v),(u-c,-v),(u,-v+c),(u,v-c),
            (u-c,v),(-u+c,v),(-u,v-c),(-u,-v+c)]]


def recess(x,y,z,size=2.7):
    # Underside fasteners have the countersink facing -Z.
    disk("Inset washer",(x,y,z),size*1.28,.7,rubber,16)
    disk("Steel rim",(x,y,z-.46),size,.56,metal,16)
    disk("Screw drive",(x,y,z-.79),size*.52,.2,black,6)


def grill_openings():
    # Three 120-degree sets of louvres in the silver cover (00:41).
    # Clip the parallel slot centre lines against the rim and radial ribs.
    result=[]
    for i in range(3):
        theta = radians(120*i-90)
        direction = V((cos(theta+2*pi/3),sin(theta+2*pi/3)))
        for j in range(-7,8):
            h=j*3.55
            p=V((-direction.y,direction.x))*h
            b=sqrt(25.6**2-h*h)
            lo,hi=-b,b
            for side in (-1,1):
                t=theta+side*pi/6
                normal=V((cos(t),sin(t)))
                slope=normal.dot(direction)
                gap=1.93-normal.dot(p)
                if abs(slope)<.0001:
                    if gap>0: hi=lo
                elif slope>0: lo=max(lo,gap/slope)
                else: hi=min(hi,gap/slope)
            if hi-lo>1.4:
                result.append(slit(p+direction*lo+V((0,-13)),
                                   p+direction*hi+V((0,-13)),1.04))
    return result


def marker(x, y, base, size=7.8):
    disk("Marker foot", (x,y,base+1), size*.99, 2, rubber, 16)
    disk("Marker ring",(x,y,base+1.8),size*.84,1,slate,20)
    disk("Marker pin", (x,y,base+2.8), size*.34, 2.8, slate, 10)
    profile = [(size*sin(pi*j/14),size*cos(pi*j/14)) for j in range(-7,8)]
    # Leave a tiny flat cap at each pole for valid normals on export.
    round_part("Reflective sphere", (x,y,base+3+size), Z,
               [(h,max(.18,r)) for h,r in profile], gray, 28)
    # Narrow strips of reflective film meet at the seams.
    axis = V((.61*sin(y),.8*cos(x),.15)).normalized()
    for a in (axis,(Z.cross(axis)+Z*.24).normalized()):
        round_part("Marker seam",(x,y,base+3+size),a,
                   [(-.1,size-.21),(-.1,size+.05),(.1,size+.05),(.1,size-.21)],
                   seam,32,loop=True)


def bolt(p, size=1.8):
    disk("Socket screw",p,size,1,metal,10)
    disk("Socket recess",V(p)+Z*.57,size*.5,.22,black,6)


# The upper shoulders widen at each boom and step back above the skid legs.
# The nose face slopes down towards a narrow two-window crosspiece.
group("Airframe")


def section(z, w, inset, nose, rear, tip):
    side = [(tip,-nose), (w-6,-45), (w,-38), (w,-30), (inset,-26),
            (inset,26), (w,30), (w,42), (w-9,53), (25,rear)]
    return [(x,y,z) for x,y in side] + [(-x,y,z) for x,y in side[::-1]]


skin("Belly", [section(139,49,41,67,68,24), section(153,60,47,79,74,32)], black, bevel=.9)
skin("Seal", [section(z,60,47,79,74,32) for z in (152,156)], rubber, bevel=.4)
skin("Shoulders", [
    section(155,61,47,79,75,32), section(185,63,47,82,75,33),
    section(195,63,47,67,73,34), section(205,47,39,52,71,27),
    section(211,32,31,43,66,23)], shell, bevel=.65)
case("Rear panel",(0,75,169),(47,2,21),black,1)
case("Rear insert",(0,76.5,168),(32,2,11),rubber,.85)
case("Rear socket",(0,77.7,168),(14,1.5,6),rim,.43)
for k in (-1,1):
    case("Rear latch",(k*20,76.4,169),(4.5,2,9.4),carbon,.45)
# The plan view at 00:55 shows a single marker on the port shoulder.
# The other side has two. The two front markers sit on the sloping hatches.
group("UpperDeck")
case("Centre gasket",(0,1,211.3),(55,79,1.5),black,.6)
plate("Equipment cover",clipped_box(0,1,53.6,77,1.1),
      [slot(0,29,3.9,3.3),hole(-14,32,1.16),hole(14,32,1.16)],212.75,1.15,deck_paint)
case("Lead slot",(0,29,212.09),(8.3,15,.12),rubber,.05)
# Low-contrast lettering visible between the rails in the supplied still.
# The last glyph is under the rail. Omit the unreadable smaller line.
lettering = [
    [[(0,6),(2.35,0),(4.7,6)],[(1.1,4),(3.6,4)]],
    [[(0,6),(0,0),(2.5,3.3),(5,0),(5,6)]],
    [[(2,0),(.6,.6),(0,2),(0,4),(.6,5.4),(2,6),(3,6),(4.4,5.4),
      (5,4),(5,2),(4.4,.6),(3,0),(2,0)]],
    [[(0,0),(2.4,6),(4.8,0)]],
    [[(0,0),(0,6),(4.2,6)]],
    [[(0,6),(2.35,0),(4.7,6)],[(1.1,4),(3.6,4)]],
    [[(0,0),(0,6),(3.1,6),(4.1,5.3),(4.1,3.8),(3,3),(0,3)],
     [(0,0),(3,0),(4,.7),(4,2.2),(3,3)]],
]
for col, glyph in enumerate(lettering):
    for stroke in glyph:
        for i, ((a,b),(c,d)) in enumerate(zip(stroke,stroke[1:])):
            pt=(18.15-col*5.74-(a+c)/2, (b+d)/2-6, 212.85+.006*i)
            case("Deck marking",pt,(sqrt((c-a)**2+(d-b)**2)+.27,.84,.16),
                 black,0,degrees(atan2(d-b,a-c)))

for s in (-1,1):
    # The rails are bent thin metal, open under their raised bridges.
    x = s*23
    case("Rail gasket",(x,1,212.84),(9.6,60,1.12),rubber,.42)
    # Form each clip from a pair of ramps and a notched bridge.
    # The dark gasket is visible through the notch at oblique angles.
    for y in (-12,14):
        for k in (-1,1):
            fold = [(k*9,0),(k*5,6),(k*5,4.65),(k*7.45,0)]
            skin("Clip ramp",[[(u,v,h) for v,h in fold] for u in (-4,4)],
                 white,(x,y,214),.12)
        plan = [(-4,-5),(4,-5),(4,-2.7),(1,-2.7),(1,2.7),(4,2.7),(4,5),(-4,5)]
        plate("Notched clip",[(x+s*u,y+v) for u,v in plan[::s]],[],220,1.35,white)
        case("Folded lip",(x-3.55*s,y,217.5),(.86,9.8,2.8),silver,.16)
        for k in (-1,1):
            case("Pressed edge",(x+2.5*s,y+3.8*k,218.65),(3,2.2,1.35),silver,.17)
    for y in (-24,1,26):
        case("Rail foot",(x,y,213.7),(8,10,1.2),white,.22)
        disk("Washer shadow",(x,y,214.3),2.96,.34,slate,20)
        round_part("Captive washer",(x,y,214.41),Z,
                   [(0,2.85),(.45,2.85),(.66,2.5),(.66,1.75),(0,1.75)],silver,20,True)
        round_part("Raised head",(x,y,214.8),Z,[(0,1.9),(.62,1.85),(1,1.54)],metal,16)
        for angle in (20,110):
            case("Phillips drive",(x,y,215.82),(.52,2.59,.12),slate,0,angle)
    # Narrow louvres turn down the chamfer on either side of the deck.
    for i in range(9):
        y = -24+i*6
        path = [(s*27.6,y,212.25),(s*31.5,y-1.8,211.3),
                (s*36,y-2.4,208.55),(s*36,y+.8,208.6)]
        cable("Louvre",path,.61,rubber)
        cable("Louvre lip",[(u,v+.69,h-.05) for u,v,h in path[:3]],.35,rim)
    for y in (-31, 33):
        bolt((s*24,y,213),1.25)
    # Raised side cheeks. Inboard facet and chamfer follow the shell.
    side = [(28,-37,211.3),(43,-46,207.6),(54,-40,201.5),(54,-31,201.5),
            (40,-25,205.2),(40,25,205.2),(54,31,201.5),(54,42,201.5),
            (43,49,207.6),(28,36,211.3)]
    skin("Side cheek",[[(s*x,y,z+h) for x,y,z in side] for h in (-2,.1)],
         carbon,bevel=.28)
    cable("Shoulder chamfer",[(s*x,y,z+.1) for x,y,z in side],.46,black)
    targets = [(40,0,205.5)] if s<0 else [(45,-35,206),(44,37,206)]
    for x,y,h in targets:
        round_part("Inclined shoe",(s*x,y,h-2.45),(s*.44,0,1),
                   [(-1.2,9.25),(.4,9.25),(1.25,8.5)],rubber,24)
        round_part("Mount pad",(s*x,y,h-2.3),Z,
                   [(-.7,8.74),(2.3,8.74),(3,8.03)],slate,24)
        marker(s*x,y,h,7.2)
    case("Recessed flank",(s*47,0,171),(3,49,24),black,1.4)
    case("Leg socket",(s*50,0,168),(9,23,19),carbon,1)
    case("Side port",(s*49,17,168),(3,9,6),slate,.8)
    case("Connector",(s*50.7,17,168),(1,6,4),rubber)
    # Two polygonal hatches following the slope of the nose.
    shape = [(1,-57),(7,-45),(22,-45),(29,-51),(28,-74),(6,-77),(2,-69)]
    def point(x,y,dz):
        return V((s*x, y, 211 + (y+43)*2/3 + dz))
    skin("Nose hatch",[[point(x,y,h) for x,y in shape] for h in (-.6,1.2)],carbon,bevel=.32)
    cable("Hatch seam",[point(x,y,1.15) for x,y in shape+[shape[0]]],.51,rubber)
    n=V((0,-2,3)).normalized()
    base=point(23,-76,.5)
    round_part("Fastener seat",base,n,[(0,8),(2.7,8),(3.6,7.1)],black,24)
    tube("Fastener",base+n*3.4,base+n*4.3,4.2,carbon,20)
    tube("Socket",base+n*4,base+n*4.6,2.1,rubber,6)
    round_part("Inclined foot",point(22,-59,1.2),n,
               [(-.45,9.1),(1.6,9.1),(2.15,8.5)],slate,28)
    round_part("Nose isolator",point(22,-59,1.7),n,
               [(1.6,8.6),(3.7,8.6),(4,7.6)],rubber,28)
    marker(s*22,-59,205,7.35)

group("SensorHead")
# Projecting rear mounting deck and flanged drum, with an off-centre ball.
skin("Drum shelf",[[(x,y,z) for x,y in [(-28,40),(28,40),(28,72),
     (18,87),(-18,87),(-28,72)]] for z in (204,211)],black,bevel=.75)
round_part("Raised cylinder",(0,66,210),Z,[(0,24),(2,24),(3,23),(6,23),
             (6.5,22),(8,22),(9,23),(11,23),(12,21.8),(42.5,21.3),
             (43,20.5),(44,20.5)],rubber,48)
disk("Lower rim",(0,66,217.4),23.3,1.15,carbon,48)
disk("Upper rim",(0,66,254.5),21.3,1.4,black,48)
round_part("Drum lid",(0,66,255.1),Z,[(0,21),(.7,21),(1.45,20.3)],drum_paint,48)
disk("Marker washer",(-3,72,257),11,1.5,black,32)
round_part("Marker collar",(-3,72,257.5),Z,[(0,9.9),(2.6,9.9),(3.6,8.7)],carbon,28)
marker(-3,72,261,8)
# Split the bundle into two loose plugs above the rear cable exit.
for i, color in enumerate([red,board,black,red]):
    x=5+i*1.45
    cable("Cylinder lead",[(x,46.6,235),(x,42,231),(x-.4,39,226),
          (x-1,37,222),(i*1.35,35,217),(i*1.42-2.1,31,214),
          (i*1.4-2.1,29,211.8)],.64,color)
for i,color in enumerate([red,black,board]):
    cable("Short return",[(-6+i*1.2,44,228),(-6+i,40,226),(-4+i,38,223),
        (-1+i,38,222),(4+i,39,224),(6+i,42,226)],.57,color)
for x,y,z,angle,n in [(7,43.8,234,19,4),(-4.75,43.2,229,-8,3)]:
    w=1.4*n+1.6
    case("Signal plug",(x,y,z),(w,5,5.7),white,.48,angle)
    case("Plug latch",(x,y-2.5,z-.2),(w-2,1.35,2.2),silver,.27,angle)
    for i in range(n):
        d=(i-(n-1)/2)*1.38
        a=x+d*cos(radians(angle))
        b=y+d*sin(radians(angle))
        case("Contact recess",(a,b,z+2.86),(.94,1.9,.14),slate,0,angle)
        case("Contact pin",(a,b,z+2.96),(.49,1.2,.1),metal,0,angle)
# The still reveals two dark recesses and fasteners, with no glass inserts.
case("Front crossbar",(0,-82,172),(65,9,25),black,2)
for s in (-1,1):
    case("Front recess",(s*14,-86.5,173),(21,2.3,14),rubber,1.05)
    case("Window stile",(s*29,-88,173),(4,7,20),black,.85)
tube("Nose hub",(0,-85,184),(0,-91,188),6.8,carbon,24)
tube("Central socket",(0,-89,187),(0,-92,189),3.1,rubber,8)
case("Middle stile",(0,-88,173),(4,7,20),black,.85)
for z in (164,182):
    case("Crosspiece",(0,-88,z),(61,7,4),carbon,.75)

# The four motor centres form a square. The 290 mm note rounds the side of
# the measured diagonal. The blade tips and white rings extend beyond it.
HALF = 410 / sqrt(8)
ROTOR_Z = 216
blade_angles = {"FL":-78,"FR":-55,"RL":47,"RR":2}


def blade(center, angle, twist):
    # Taper, sweep and pitch change along the span; the opposite leaf is
    # rotated about the same hub. The airfoil has a thicker leading edge.
    rows = []
    rot = Matrix.Rotation(radians(angle), 3, 'Z')
    sections = [(3,4,0,8),(12,5,0,20),(22,10,1,24),(39,13,2.5,20),
                (60,12.4,3.7,16),(88,10.3,3,12),(108,7.6,1.5,9),
                (119,4.6,-.8,7),(122,1.8,-2.4,6)]
    for span, width, offset, pitch in sections:
        section = Matrix.Rotation(radians(pitch*twist),3,'X')
        profile = [(-1,.0),(-.78,.62),(-.28,1.2),(.27,1.38),(.8,.97),(1,.34),
                   (.91,-.64),(.43,-.94),(-.1,-.88),(-.74,-.49)]
        rows.append([rot @ (V((span,offset*twist,0)) +
                     section @ V((0,u*width,v*(1.26-.005*span)))) for u,v in profile])
    skin("Twisted blade",rows,prop,center,smooth=True)


for sx, sy, name in [(-1,-1,"FL"),(1,-1,"FR"),(-1,1,"RL"),(1,1,"RR")]:
    group("Arm_"+name)
    d = V((sx,sy,0)).normalized()
    x,y = sx*HALF,sy*HALF
    def arm(t):
        return d*t+Z*174
    carbon_tube("Carbon boom",arm(58),arm(206),6.5)
    tube("Root collar",arm(64),arm(86),10,black,16)
    tube("Sleeve",arm(81),arm(86),10.6,rim,16)
    tube("Wrap",arm(151),arm(166),6.9,wrap,20)
    if name=="RL":
        tube("Identification band",arm(98),arm(132),7.05,white,20)
    for i in (149,166.7):
        tube("Tape edge",arm(i),arm(i+1.1),7.05,slate)
    tube("End shoe",arm(180),arm(211),8.3,black,16)
    case("Motor plate",(x,y,178),(34,32,6),black,2,45)
    disk("Stator base",(x,y,184),13,8,black)
    disk("Motor seam",(x,y,188),13.2,1.2,carbon)
    disk("Motor core",(x,y,192),12.7,14,rubber)
    for j in range(12):
        a = j*pi/6
        disk("Copper coil",(x+10.7*cos(a),y+10.7*sin(a),196),2.3,5,copper,8)
        if j%3 == 0:
            disk("Motor support",(x+11.2*cos(a),y+11.2*sin(a),193),1.9,12,black,8)
    round_part("Rotor bell",(x,y,197),Z,[(0,13),(4,13),(6,11),(7,7)],black,24)
    for j in range(6):
        a = j*pi/3
        disk("Winding",(x+8.9*cos(a),y+8.9*sin(a),203),1.9,2,copper,8)
    disk("Drive shaft",(x,y,209),4,12,metal,16)
    # The white attachment is a ring offset radially below each motor.
    case("Loop tab",arm(219)-Z*5,(36,24,5),cream,2,45*sx*sy)
    round_part("Outer loop",arm(240)-Z*5,Z,
               [(-5,13),(-5,25),(-4,26),(4,26),(5,25),(5,13),(4,12),(-4,12)],
               cream,32,loop=True)
    case("Loop backing",(x,y,165.5),(28,26,3.5),cream,1.69,45*sx*sy)
    for i in (-1,1):
        for j in (-1,1):
            recess(x+i*6.5,y+j*6.5,163.6,1.58)
    recess(x,y,163.48,3.3)
    for j in (-1,1):
        bolt((x+j*9,y-j*sx*sy*9,181.6),1.3)
    mx,my,_=arm(179)
    marker(mx,my,182,6.6)
    hub=V((x,y,ROTOR_Z))
    group("Rotor_"+name,hub)
    disk("Blade root",hub,8.5,7.5,prop,20)
    disk("Locknut",hub+Z*4.7,5.6,3,metal if sx==sy else black,10)
    disk("Cap",hub+Z*6.5,3.9,1,white if sx==sy else rim,12)
    for a in [blade_angles[name],blade_angles[name]+180]:
        blade(hub,a,sx*sy)

group("Skids")
for s in (-1,1):
    x=96*s
    carbon_tube("Runner",(x,-114,10.5),(x,114,10.5),8.4)
    for k in (-1,1):
        tube("Rubber foot",(x,k*96,10.5),(x,k*120,10.5),10.5,rubber,20)
        tube("Collar",(x,k*96,10.5),(x,k*99,10.5),10.5,black,20)
        tube("End plug",(x,k*120,10.5),(x,k*121,10.5),8,black,16)
    carbon_tube("Splayed leg",(s*56,0,163),(x,0,13),8.3)
    tube("Upper cuff",(s*55.6,0,165),(s*62,0,141),11.7,black)
    tube("Lower cuff",(x,0,12),(s*92,0,28),11,black)
    tube("Tee",(x,-16,10.5),(x,16,10.5),10.5,black,20)
    case("Leg fitting",(s*55,0,158),(23,25,22),black,3)
    tube("Clamping band",(s*78,0,80),(s*79,0,76),9,rubber)
    for k in (-1,1):
        bolt((s*62,k*8,169))
    cable("Gear wire",[(s*58,10,162),(s*69,12,119),(s*84,11,62),(s*93,10,23)],1.25,rubber)

group("Electronics")
# Vented forward guard and sandwich of boards and power electronics.
case("Mounting deck",(0,0,135),(99,140,5),carbon,1.7)
case("Isolation plate",(0,5,128),(94,128,5),rubber,1.6)
case("Board",(0,2,118),(92,123,2.8),board,.65)
case("Carrier",(0,0,109),(105,129,3),black,1)
for s in (-1,1):
    for k in (-1,1):
        disk("Board spacer",(s*40,k*52,122),3.2,25,gold,10)
    for j in range(4):
        case("Socket",(s*42,16+j*9,122),(10,6,6),gold,1.2)
# The lighter, long lower casing is visible behind the black X plate.
# Leave a shadow gap between the cut sheet and the recessed fan.
group("Cooling")
case("Silver module",(0,5,87),(89,132,40),silver,3.4)
case("Module seam",(0,5,99),(89.6,132.4,1.2),metal,.4)
case("Inner backing",(0,5,66),(85,127,2),rim,.65)
disk("Fan well",(0,-13,65),28,1.6,rubber,48)
for i in range(9):
    t=i*2*pi/9
    shape=[(5,-1),(11,-2),(21,1),(24,6),(21,9),(12,5),(4,3)]
    rows=[[(u*cos(t)-v*sin(t),-13+u*sin(t)+v*cos(t),z) for u,v in shape]
          for z in (63.3,64.4)]
    skin("Impeller blade",rows,carbon)
disk("Fan centre",(0,-13,63.5),7,2,slate,24)
plate("Three-way vent",clipped_box(0,5,88,131,3),grill_openings(),61.6,1.4,silver)
for s in (-1,1):
    case("Side rail",(s*43,5,64),(1.9,125,7.25),silver,.7)
    case("End rail",(0,5+s*64.25,64),(82,2.2,7.25),silver,.68)
    for k in (-1,1):
        recess(39*s,5+k*60,60.1,1.25)
    for j in range(6):
        case("Cooling flute",(s*44.55,-40+j*5.1,86),(1.2,2.2,17),slate,.54)
    case("I/O flange",(s*44.6,26,84),(1,32,16),metal,.45)
    for j in (-1,1):
        case("Connector bezel",(s*45.3,26+j*7.3,84),(1.6,11,9),slate,.71)
        case("Inset socket",(s*46.1,26+j*7.3,84),(1,9.3,6.6),rubber,.45)
        case("Socket tongue",(s*46.7,26+j*7.3,85),(.4,7,1.2),board)
# Printed areas are simplified shapes without a real serial or inventory code.
case("Panel legend rim",(0,-49,60.08),(39,16,.24),stencil)
case("Panel legend",(0,-49,59.91),(37.8,14.8,.14),white)
for x in (-5,5):
    case("Printed mark",(x,-49,59.8),(.7,6,.08),slate)
    for k in (-1,1):
        case("Printed chevron",(x+k,-50.7,59.77),(.75,3.1,.08),slate,0,k*39)
disk("Gold seal",(26,57,59.95),6.4,.38,gold,24)
disk("Seal centre",(26,57,59.72),5.1,.19,cream,24)
for i in range(3):
    t=i*pi*2/3
    case("Seal tick",(26+2.2*sin(t),57+2.2*cos(t),59.57),(2.1,3.3,.15),gold,0,-120*i)
for x in (-26,-15,-4,7):
    case("Small stamp",(x,59,60.04),(4.7,4.9,.22),stencil)
    case("Blank in stamp",(x,59,59.85),(3.05,3.8,.18),silver)

group("Electronics")
# Video at 00:36 and 00:56 shows a horizontal slotted shelf over the silver box.
front_edge=[(-62,-106),(-40,-130),(40,-130),(62,-106),(62,-52),(-62,-52)]
vents=[slot(i*6,-68,1.83,5.65) for i in range(-8,9)]
vents+=[slot(i*6,-88,1.85,5.6) for i in range(-9,10) if i not in (-6,0,6)]
vents+=[slot(i*6,-109,1.84,6.6) for i in range(-8,9) if i not in (-6,0,6)]
for s in (-1,1):
    vents.append(slot(s*56,-65,3,6))
    vents.append(hole(s*36,-87,1.84))
    vents.append(hole(s*36,-108,1.84))
vents.append(hole(0,-88,1.75))
plate("Vented shelf",front_edge,vents,109,2.1,laminate)
for s in (-1,1):
    tube("Grille stay",(s*54,-63,107),(s*51,-63,136),2.1,black)
    case("Support shoe",(s*44,-68,132),(13,21,12),carbon,.95)
case("Front block",(0,-66,136),(86,32,39),rubber,2.8)
case("Inset",(0,-82,137),(76,1.4,22),shell,.55)
case("Horizontal vent",(0,-83,136),(32,1.4,5),black,.5)
# One pierced carbon plate with generous diagonal slots. The centre pod is
# aft of the fan. The corner supports terminate on the same four bolt axes.
group("Underframe")
right=[(18,4),(56,-35),(61,-37),(65,-34),(65,-29),(26,13),
       (26,35),(65,67),(66,72),(62,77),(56,76),(18,44)]
outline=right+[(-x,y) for x,y in reversed(right)]
openings=[]
for s in (-1,1):
    openings += [slit((s*29,1),(s*50,-21),2.28),
                 slit((s*29,46),(s*50,63),2.28)]
    for y in (-31,71):
        x=s*60
        openings.append(hole(x,y,2.2))
        disk("Standoff",(x,y,75.8),2.85,59.8,black,12)
        for z in (50,101):
            disk("Ferrule",(x,y,z),3.35,6,carbon,12)
        recess(x,y,43.15,2.7)
        case("Mounting lug",(s*53,y,107),(20,9,4),carbon,1.2)
        tube("Tie rod",(x,y,107),(s*45,y*.8,126),1.9,black,10)
plate("Slotted X plate",outline,openings,47,3.5,laminate)
case("Socket bed",(0,24,42),(49,40,6),black,2.4)
skin("Twin port cover",[[(x,y,z) for x,y in clipped_box(0,24,w,h,c)]
                        for z,w,h,c in [(28,37,24,4),(33,45,33,5),(42,45,34,4)]],
     carbon,bevel=.64)
for s in (-1,1):
    x=s*7.8
    round_part("Port bezel",(x,25,28),Z,[(.9,5.8),(-1.8,5.8),(-2.55,5.2),
               (-2.55,4.35),(-1.65,3.95),(.9,3.95)],metal,24,loop=True)
    disk("Dark insert",(x,25,27.8),4,.84,rubber,24)
    disk("Inset",(x,25,27.25),2.85,.45,black,20)
    disk("Contact",(x+.77,24.3,26.9),.67,.36,slate,10)
    for y in (8.4,39.6):
        recess(s*18,y,39.1,1.5)
disk("Lower centre rim",(0,33,27.94),3.28,.98,black,16)
disk("Lower centre port",(0,33,27.38),1.93,.44,rubber,16)
case("Rear lip",(0,42.1,38),(23,3,6),rubber,.9)
for i in range(-4,5):
    case("Rear fins",(2.3*i,43,38),(1.15,2,4.8),carbon,.24)

# The square bracket is fitted in the still and absent in the moving footage.
# Keep it independently removable along with its short loose lead.
group("FrontPlate")
frame = [(-29,-137),(29,-137),(29,-83),(-29,-83)]
holes = [hole(0,-111,19.5,32)]+[hole(s*23,y,2.2) for s in (-1,1) for y in (-131,-90)]
plate("Open mount",frame,holes,153,2,black)
case("Angle flange",(0,-84,157),(58,2,9),black,.45)
for s in (-1,1):
    tube("Bracket screw",(s*23,-85,157),(s*23,-86.5,157),2.1,slate,12)
    tube("Diagonal",(s*28,-86,160),(s*28,-129,152),1.4,black,8)
for i,color in enumerate([rubber,red,board,black]):
    cable("Socket lead",[(i-4,-86,159),(i-2,-91,159),(i+3,-97,157),
          (i+5,-107,158),(i+1,-114,158),(i-7,-111,159)],.63,color)
case("Multipin plug",(-7,-111,159),(12,5,4),white,.5,-20)
for i in range(-3,4):
    case("Plug contact",(-7+1.28*i,-111-.47*i,161),(.6,2,.4),metal,.06,-20)

group("Harness")
cable("Return loop",[(33,54,121),(39,68,111),(44,74,87),(43,85,76),
      (39,87,71),(29,86,68),(19,75,72),(18,71,83)],1.35,rubber)
cable("Rear lead",[(2,44,42),(5,57,43),(5,69,46),(4,84,52),(4,103,54)],1.4,black)
cable("Lead tip",[(4,103,54),(5,107,53),(10,109,53),(20,110,53)],.78,metal)
for i,paint in enumerate([rubber,red,wrap]):
    cable("Loom",[(-42,41+i,116),(-49,48+i,105),(-51,55+i,94),(-51,65+i,75),
          (-47,69+i,66),(-38,69+i,65)],.8,paint)
case("Harness end",(-42,69,65),(9,7,5),white,.73)

for i,color in enumerate([rubber,red,cream]):
    x=47+i*1.8
    cable("Signal harness",[(x,37,122),(x+8,41,121),(x+17,35,132),(x+14,24,144),
        (x+5,-4,145),(x+8,-18,132),(x,-24,116)],.94,color)
cable("Power cable",[(-36,-44,138),(-51,-44,119),(-61,-28,113),(-67,-2,109),
                      (-61,34,96),(-47,48,98)],2,black)
cable("Paired lead",[(-37,-44,139),(-51,-44,121),(-61,-28,116),(-67,-2,112),
                      (-61,35,100),(-47,48,101)],1.3,red)
case("Plug",(-52,43,131),(11,16,12),gold,1.8)
for s in (-1,1):
    tube("Aerial",(s*35,61,113),(s*46,108,74),1.05,black,8)
    tube("Aerial cap",(s*46,108,74),(s*47,111,71),1.65,black,8)


# Save the editable, unjoined assembly. Give each rotor a hub pivot in the
# master too, so the whole pair of blades can be turned about its shaft.
for name, pieces in objects.items():
    if name.startswith("Rotor_"):
        hub = bpy.data.objects.new("Pivot_"+name, None)
        groups[name].objects.link(hub)
        hub.location = pivots[name] * .001
        hub.empty_display_type = 'CIRCLE'
        hub.empty_display_size = .013
        for obj in pieces:
            obj.parent = hub
            obj.location -= hub.location

for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            view=area.spaces.active
            view.clip_start=.001
            view.overlay.show_floor=False
            view.shading.color_type='MATERIAL'
            view.region_3d.view_distance=.92
            view.region_3d.view_location=V((0,0,.14))
            view.region_3d.view_rotation=V((.48,-.79,.57)).to_track_quat('Z','Y')
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / 'SEU-410.blend'),copy=True,compress=True)

# Single vertex-coloured mesh per assembly in the runtime export. Preserve
# authored normals, the four separate propeller pivots, and real scale.
def pack(name, pieces):
    pivot = pivots[name] * .001
    vertices, faces, colors, smooth = [], [], [], []
    # Per-vertex finish for the close-up shader, without extra draw calls.
    finishes = []
    for obj in pieces:
        mesh = obj.data
        start = len(vertices)
        vertices.extend(obj.matrix_world @ v.co - pivot for v in mesh.vertices)
        paint = mesh.materials[0].name
        if paint == laminate or obj.get("weave"):
            finish_id = 1
        elif paint in (metal, silver):
            finish_id = 2
        elif paint == gray:
            finish_id = 3
        elif paint in (shell, deck_paint, drum_paint):
            finish_id = 4
        else:
            finish_id = 0
        finishes.extend([finish_id] * len(mesh.vertices))
        rgb = tuple(mesh.materials[0].diffuse_color)
        if obj.name.startswith("Reflective sphere"):
            for i in range(len(mesh.vertices)):
                factor=.94+.11*((i*71+i*i*19)%101)/100
                colors.append(tuple(c*factor for c in rgb[:3])+(1.,))
        elif obj.get("weave"):
            for i in range(len(mesh.vertices)):
                row, col = divmod(i,16)
                factor = (.75,1.2,1.31,.93)[(row*2+col)%4]
                colors.append(tuple(c*factor for c in rgb[:3]) + (1.,))
        else:
            colors.extend([rgb] * len(mesh.vertices))
        for poly in mesh.polygons:
            faces.append(tuple(start+i for i in poly.vertices))
            smooth.append(poly.use_smooth)
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices,[],faces)
    data.polygons.foreach_set("use_smooth",smooth)
    data.set_sharp_from_angle(angle=.78)
    data.attributes.new("_finish",'FLOAT','POINT').data.foreach_set("value",finishes)
    layer = data.color_attributes.new("Color",'BYTE_COLOR','POINT')
    layer.data.foreach_set("color",[v for color in colors for v in color])
    data.update()
    obj = bpy.data.objects.new(name,data)
    scene.collection.objects.link(obj)
    obj.location=pivot
    obj.select_set(True)


bpy.ops.object.select_all(action='DESELECT')
for name,pieces in objects.items():
    pack(name,pieces)
bpy.context.view_layer.update()
bpy.ops.export_scene.gltf(filepath=str(MODEL),export_format="GLB",use_selection=True,
                          export_yup=True,export_materials='NONE',export_vertex_color='ACTIVE',
                          export_texcoords=False,export_all_vertex_colors=True,export_attributes=True,
                          export_cameras=False,export_lights=False,export_animations=False)
print("SEU-410",sum(map(len,objects.values())),"parts,",len(objects),"assemblies,",MODEL.stat().st_size,"bytes")
