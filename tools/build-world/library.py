"""Library water layer. All radii are visual estimates, never surveyed widths."""
from math import dist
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
    north = [rim[0], *curve(rim[1:8], 1.8), *rim[8:10]]
    south = [rim[10], *curve(rim[11:22], 1.8), rim[22]]
    assert Polygon(north+south).is_valid
    ways["332132208"]["points"] = north+south+[rim[0]]
    return dict(revision="library-m20.1", northCount=len(north),
                channel=stream, ways=ids, estimated=True)
