"""Library water layer. All radii are visual estimates, never surveyed widths."""
from math import atan2, ceil, cos, dist, sin, sqrt, tau
from shapely import Polygon, LinearRing


def rounded(p):
    return [round(v, 3) for v in p]


def curve(points, step):
    """Interpolating arc through existing OSM corners, with open endpoints."""
    out = []
    for i, (a, b) in enumerate(zip(points, points[1:])):
        prev = points[max(i-1, 0)]
        after = points[min(i+2, len(points)-1)]
        n = max(1, round(dist(a[:2], b[:2])/step))
        for j in range(n):
            t = j/n
            out.append(rounded([
                x + t*.5*((y-w) + t*((2*w-5*x+4*y-z) + t*(-w+3*x-3*y+z)))
                for w, x, y, z in zip(prev, a, b, after)
            ]))
    return out + [points[-1]]


def fitted_arc(points):
    """Fit x² + z² = 2ax + 2bz + c to the original map vertices, in metres."""
    # Subtract the mean first to avoid large coordinates in the normal equations.
    n = len(points)
    x0, z0 = (sum(d)/n for d in zip(*points))
    q = [(x-x0, z-z0) for x, z in points]
    xx, xz, zz, xxr, zzr = (sum(col) for col in zip(*[
        (x*x, x*z, z*z, x*(x*x+z*z), z*(x*x+z*z)) for x, z in q
    ]))
    den = 2*(xx*zz-xz*xz)
    a, b = (zz*xxr-xz*zzr)/den, (xx*zzr-xz*xxr)/den
    radius = sqrt((xx+zz)/n+a*a+b*b)
    centre = [x0+a, z0+b]
    angles = [atan2(z-centre[1], x-centre[0]) for x,z in points]
    sweep = (angles[-1]-angles[0]+tau/2) % tau - tau/2
    count = ceil(radius*abs(sweep)/0.74)
    arc = []
    for j in range(count+1):
        angle = angles[0]+sweep*j/count
        arc.append(rounded([centre[0]+radius*cos(angle), centre[1]+radius*sin(angle)]))
    return arc, dict(center=rounded(centre), radius=round(radius,3),
                     maxOffset=round(max(abs(dist(p,centre)-radius) for p in points),3))


def library_district(ways, lake_id):
    # Use shared nodes in downstream order, including the gap under the
    # eastern footbridge. Do not join the eastern tip to the separate pool.
    ids = [912640861, 912640860, *range(912640862, 912640873), 300163635]
    samples = []
    for key in ids:
        way = ways[str(key)]
        assert way["tags"]["waterway"] == "drain"
        for p in way["points"]:
            if not samples or samples[-1] != p:
                samples.append(p)
    def radius(x, z):
        if z > 478:
            return 3.15 + min(2.5, (z-478)*.063)
        if z > 435:
            return 3.2 + max(0, 1-abs(z-453)/20)*4.85
        if x > 485:
            return 2.7 + max(0, 1-abs(z-406)/19)*1.05
        return 2.42 + max(0, 1-abs(x-331)/24)*1.02 + max(0, 1-abs(x-413)/27)*.87
    stream = curve([[x,z,radius(x,z)] for x,z in samples], 5)
    sides = [[], []]
    for i, (x,z,r) in enumerate(stream):
        a,b = stream[max(i-1,0)], stream[min(i+1,len(stream)-1)]
        length = dist(a[:2], b[:2])
        for k, sign in enumerate([-1,1]):
            sides[k].append(rounded([x-sign*r*(b[1]-a[1])/length, z+sign*r*(b[0]-a[0])/length]))
    # Clip out a single continuous wetted polygon. Preserve vertex zero and
    # winding so the western terrain corrections stay attached to the same shore.
    original = ways[lake_id]["points"]
    channel = Polygon(sides[0]+sides[1][::-1])
    assert channel.is_valid
    basin = Polygon(original).union(channel)
    assert basin.geom_type == "Polygon" and not basin.interiors
    loop = [rounded(p) for p in basin.exterior.coords[:-1]]
    if LinearRing(loop).is_ccw != LinearRing(original).is_ccw:
        loop.reverse()
    start = loop.index(original[0])
    loop = loop[start:]+loop[:start]
    assert Polygon(loop).is_valid
    ways[lake_id]["points"] = loop+[loop[0]]

    # The December walk shows single smooth arcs between the long straight
    # walls. Subdivide only those arcs, leaving the six bridge axes unaltered.
    rim = ways["332132208"]["points"]
    apron, inner = fitted_arc(rim[1:8])
    coping, outer = fitted_arc(rim[11:22])
    north = [rim[0], *apron, *rim[8:10]]
    south = [rim[10], *coping, rim[22]]
    assert Polygon(north+south).is_valid
    ways["332132208"]["points"] = north+south+[rim[0]]
    return dict(revision="library-m20.2", northCount=len(north), inner=inner, outer=outer,
                channel=stream, ways=ids, estimated=True)
