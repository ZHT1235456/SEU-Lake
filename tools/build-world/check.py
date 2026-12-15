from build import *
from tempfile import TemporaryDirectory
from collections import Counter

with TemporaryDirectory() as folder:
    root=Path(folder)
    spec=extract(json.loads(SOURCE.read_text(encoding='utf8')))
    assert len(build(spec,root))==168
    assert not build(spec,root)
    terrain=(root/'terrain.bin').read_bytes()
    assert terrain==(OUTPUT/'terrain.bin').read_bytes()
    assert (root/'map.json').read_bytes()==(OUTPUT/'map.json').read_bytes()
    edges=Counter()
    area=0
    for a,b,c,d,e,f in struct.iter_unpack('<iiiiii',terrain):
        det=(c-a)*(f-b)-(d-b)*(e-a)
        assert det<0
        area-=det/2e6
        for p,q in [((a,b),(c,d)),((c,d),(e,f)),((e,f),(a,b))]:
            if (p[0]==q[0] and p[0]%100000==0 and abs(p[0])<600000) or (p[1]==q[1] and p[1]%100000==0 and -500000<p[1]<900000):
                edges[tuple(sorted([p,q]))]+=1
    assert set(edges.values())=={2}, [k for k in edges if edges[k]!=2][:3]
    error=area-box(-600,-500,600,900).difference(surface(spec)).area
    assert abs(error)<1
    ring=next(w['points'] for w in spec['water'] if w['id']==WATER_ID)
    x,z=point=min(ring,key=lambda p:math.dist(p,[-78,185]))
    point[0]+=2
    modified=build(spec,root)
    assert 0<len(modified)<12
    assert (root/'terrain.bin').read_bytes()!=terrain
    full=root/'reference'
    build(spec,full)
    assert (root/'terrain.bin').read_bytes()==(full/'terrain.bin').read_bytes()
    print(len(edges),'matched seam edges. Area delta',round(error,5),'m2. Moved',x,z,'by 2m. Rebuilt',modified)
