"""Build a minimal ODbL source snapshot from an OSM 0.6 map response (no user metadata)."""
from pathlib import Path
import hashlib, json, sys, xml.etree.ElementTree as ET

BASE = Path(__file__).resolve().parents[2]
source = Path(sys.argv[1]) if len(sys.argv)>1 else BASE/'out/osm.xml'
data = source.read_bytes()
osm = ET.fromstring(data)
nodes = {n.get('id'): [float(n.get('lon')),float(n.get('lat'))] for n in osm.findall('node')}
ways = []
for way in osm.findall('way'):
    tags = {t.get('k'):t.get('v') for t in way.findall('tag')}
    drain = way.get('id') in {'300163635', *(str(i) for i in range(912640860,912640873))}
    if not (drain or 'building' in tags or 'highway' in tags or tags.get('natural') in ['water','wood']): continue
    points = [nodes[n.get('ref')] for n in way.findall('nd')]
    if len(points)<2: continue
    ways.append(dict(id=way.get('id'),date=way.get('timestamp'),version=int(way.get('version')),
                     tags={k:v for k,v in tags.items() if k in ('name','building','highway','natural','bridge','building:levels','height','water','waterway')},
                     points=points))
bounds = osm.find('bounds')
snapshot=dict(crs='EPSG:4326',credit='© OpenStreetMap contributors, ODbL 1.0',
    copyright='https://www.openstreetmap.org/copyright',retrieved='2026-12-13',
    url='https://api.openstreetmap.org/api/0.6/map?bbox='+','.join(bounds.get(k) for k in ('minlon','minlat','maxlon','maxlat')),
    xmlSHA256=hashlib.sha256(data).hexdigest(),ways=ways)
out=BASE/'assets/source/osm.json'
out.parent.mkdir(exist_ok=True,parents=True)
out.write_text(json.dumps(snapshot,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8',newline='\n')
print(len(ways), 'ways')
