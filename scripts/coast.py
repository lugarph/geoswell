"""Bake Siargao shoreline and elevation into separate local metre grids.
Pass a local OSM map XML extract as the first argument (bounds in REFERENCES.md).
"""
import xml.etree.ElementTree as ET, sys, json, io
from PIL import Image
import numpy as np, requests
from scipy.ndimage import map_coordinates
from shapely.geometry import Polygon
from shapely import contains_xy
from scipy.ndimage import distance_transform_edt
r=ET.parse(sys.argv[1]).getroot()
n={p.get('id'):((float(p.get('lon'))-126.167)*109700,(9.814-float(p.get('lat')))*110600) for p in r.findall('node')}
def way(i):return [n[k.get('ref')] for k in r.find(f"way[@id='{i}']").findall('nd')]
def local(e,s):return (.259*e+.966*s,-.966*e+.259*s)
shore=way(332263977)+way(436976729)[1:]
pier=way(1223994870)[:-1]+way(233593879)+[n['3393578886']]
poly=Polygon(shore+[(-3600,5000),(0,5000)]).buffer(0)
x,z=np.meshgrid(np.arange(-1600,1600,2),np.arange(-1600,1600,2))
east=x*.259-z*.966
south=x*.966+z*.259
land=contains_xy(poly,east,south)
d=distance_transform_edt(land)-distance_transform_edt(~land)
Image.fromarray(np.clip(d*2+128,0,255).astype('uint8')).save("public/coast.png")
json.dump([[round(v,2) for v in local(*p)] for p in pier],open('src/terrain/pier.json','w'))
# Mapzen Terrarium, level 11, ~75 m samples
x,z=np.meshgrid(np.arange(-12000,12000,40),np.arange(-12000,12000,40))
lon=126.167+(x*.259-z*.966)/109700
lat=9.814-(x*.966+z*.259)/110600
u=(lon/180+1)*1024
v=(1-np.arcsinh(np.tan(np.deg2rad(lat)))/np.pi)*1024
dem=np.zeros_like(u)
for i in range(int(u.min()),int(u.max())+1):
 for j in range(int(v.min()),int(v.max())+1):
  url=f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/11/{i}/{j}.png'
  response=requests.get(url); response.raise_for_status()
  tile=np.array(Image.open(io.BytesIO(response.content)),dtype=float)
  ht=tile[:,:,0]*256+tile[:,:,1]-32768+tile[:,:,2]/256
  mask=(np.floor(u)==i)&(np.floor(v)==j)
  dem[mask]=map_coordinates(ht,[(v[mask]-j)*256,(u[mask]-i)*256],order=1,mode='nearest')
Image.fromarray(np.clip(dem,0,255).astype('uint8')).save('public/land.png')
