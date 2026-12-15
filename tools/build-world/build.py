"""Static build from the checked-in WGS84 source. No network or raster imagery required."""
from pathlib import Path
from library import library_district
import json, math, hashlib, struct
from shapely import Polygon, LineString, box, constrained_delaunay_triangles, union_all, get_parts


ROOT = Path(__file__).resolve().parents[2]
SOURCE=ROOT/'assets/source/osm.json'
OUTPUT=ROOT/'scenes/seu-lake'
ORIGIN=(118.81,31.894)
WATER_ID='332131128'
# Fixed local first-order WGS84 tangent scale. Use the same coefficients for inverse transforms.
phi=math.radians(ORIGIN[1])
e2=6.6943799901413165e-3
d=math.sqrt(1-e2*math.sin(phi)**2)
scale=[math.pi/180*6378137*math.cos(phi)/d, math.pi/180*6378137*(1-e2)/d**3]
def project(p):
    return [round((p[0]-ORIGIN[0])*scale[0],3),round((ORIGIN[1]-p[1])*scale[1],3)]

def polygons(g):
    if g.is_empty:return
    if g.geom_type=='Polygon':
        if g.area>1e-6: yield g
    elif hasattr(g,'geoms'):
        for p in g.geoms: yield from polygons(p)

def extract(source):
    ways={w['id']:{**w,'points':[project(p) for p in w['points']]} for w in source['ways']}
    lake=Polygon(ways[WATER_ID]['points'])
    assert lake.is_valid and lake.area>90000
    # Keep the original footprint and include paths all around the library.
    area=lake.buffer(245).union(box(145,300,580,733))
    library=library_district(ways, WATER_ID)
    roads=[]; buildings=[]; water=[]; woods=[]
    for key,w in ways.items():
        p=w['points']; tags=w['tags']
        line=LineString(p)
        if 'highway' in tags:
            if not line.intersects(area):continue
            clipped=line.intersection(box(-580,-480,580,880))
            for part in get_parts(clipped):
                if part.geom_type!='LineString':continue
                kind=tags['highway']
                width={'footway':2.5,'steps':3,'service':4,'cycleway':2.8,'primary':12,'secondary':10}.get(kind,6)
                if key=='912640875':width=11
                roads.append(dict(id=key,name=tags.get('name',''),kind=kind,width=width,bridge=tags.get('bridge')=='yes',points=list(part.coords)))
        elif len(p)>3 and p[0]==p[-1]:
            shape=Polygon(p)
            if not shape.intersects(area) or not shape.is_valid:continue
            if 'building' in tags:
                h=float(tags.get('height',int(tags.get('building:levels',0))*3.6)) or (24 if shape.area>2000 else 14 if shape.area>250 else 5)
                buildings.append(dict(id=key,name=tags.get('name',''),points=p[:-1],height=h,estimated='height' not in tags))
            elif tags.get('natural')=='water':water.append(dict(id=key,points=p[:-1]))
            elif tags.get('natural')=='wood':woods.append(p[:-1])
    return dict(schema=1,library=library,version='2026.12-m1',origin=ORIGIN,scale=scale,water=water,roads=roads,buildings=buildings,woods=woods,
                lakeId=WATER_ID,attribution=source['credit'],sourceSHA256=hashlib.sha256(SOURCE.read_bytes()).hexdigest(),
                verticalDatum='local assumed water level = 0 m',west=[-86,185],surveyed=False)

def surface(spec):
    return union_all([Polygon(w['points']) for w in spec['water']]).intersection(box(-700,-650,700,1000))

def make_bands(body):
    # Land grading from the very same zero line as navigation. Heights are synthetic.
    return [body]+[body.buffer(s,quad_segs=2) for s in [1.4,4,11,28]]

def tile(x,z,bands):
    bounds=box(x,z,x+100,z+100)
    # 20 m patches, with all shore break lines imposed as constraints. Triangles are
    # stored as signed X,Z millimetres in binary.
    shapes=[]
    for a in range(x,x+100,20):
        for b in range(z,z+100,20):
            cell=box(a,b,a+20,b+20)
            if bands[0].contains(cell):continue
            if not bands[-1].intersects(cell):
                shapes.append(cell);continue
            previous=bands[0]
            for current in bands[1:]:
                if current.intersects(cell) and not previous.contains(cell):
                    shapes.extend(polygons(cell.intersection(current).difference(previous)))
                previous=current
            shapes.extend(polygons(cell.difference(previous)))
    result=bytearray()
    for patch in shapes:
        for triangle in constrained_delaunay_triangles(patch).geoms:
            pts=[(round(a*1000),round(b*1000)) for a,b in list(triangle.exterior.coords)[:3]]
            (a,b),(c,d),(e,f)=pts
            det=(c-a)*(f-b)-(d-b)*(e-a)
            if not det:continue
            if det>0:pts.reverse()
            for a,b in pts:result.extend(struct.pack('<ii',a,b))
    return result

def build(spec=None, dest=OUTPUT):
    if spec is None:
        spec=extract(json.loads(SOURCE.read_text(encoding='utf8')))
    shape=surface(spec)
    bands=make_bands(shape)
    out=dest/'tiles';out.mkdir(parents=True,exist_ok=True)
    index=out/'index.json'
    cached=json.loads(index.read_text()) if index.exists() else {}
    recipe=Path(__file__).read_bytes()
    rebuilt=[]
    changed=0
    spec['tiles']=[]
    merged=bytearray()
    for x in range(-600,600,100):
        for z in range(-500,900,100):
            name=f'{x}_{z}'
            path=out/(name+'.bin')
            bounds=box(x,z,x+100,z+100)
            stamp=hashlib.sha256(recipe+b''.join(b.intersection(bounds).normalize().wkb for b in bands)).hexdigest()
            buf=path.read_bytes() if path.exists() else None
            if buf is None or cached.get(name)!=[stamp,hashlib.sha256(buf).hexdigest()]:
                buf=tile(x,z,bands)
                cached[name]=[stamp,hashlib.sha256(buf).hexdigest()]
                rebuilt.append(name)
            if not path.exists() or path.read_bytes()!=buf:
                path.write_bytes(buf);changed+=1
            spec['tiles'].append([x,z,len(merged)//4,len(buf)//4,hashlib.sha256(buf).hexdigest()])
            merged.extend(buf)
    index.write_text(json.dumps(cached))
    (dest/'terrain.bin').write_bytes(merged)
    (dest/'map.json').write_bytes((json.dumps(spec,ensure_ascii=False,separators=(',',':'))+'\n').encode())
    print('tiles changed',changed,'triangles',len(merged)//24,'buildings',len(spec['buildings']),'roads',len(spec['roads']),'water',len(spec['water']))
    return rebuilt
if __name__=='__main__': build()
