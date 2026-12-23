"""Bake Seminyak's two local OSM extracts and Mapzen heights. See REFERENCES.md."""
import io
import sys
import xml.etree.ElementTree as ET
from math import cos, sin, radians

import numpy as np
import requests
from PIL import Image
from scipy.ndimage import distance_transform_edt, map_coordinates
from shapely import contains_xy
from shapely.geometry import Polygon

lat0, lon0 = -8.6915, 115.1554
c, s = cos(radians(236)), sin(radians(236))
nodes, ways = {}, {}
for path in sys.argv[1:]:
    root = ET.parse(path).getroot()
    for node in root.findall("node"):
        nodes[node.get("id")] = ((float(node.get("lon"))-lon0)*110050,
                                  (lat0-float(node.get("lat")))*110600)
    for way in root.findall("way"):
        ways[way.get("id")] = [nodes[p.get("ref")] for p in way.findall("nd")]

line = ways["1301634188"] + ways["542947833"][1:] + ways["542947832"][1:]
land = Polygon(line+[(4000,4000),(4000,-4000)]).buffer(0)

def grid(radius, step):
    a = np.arange(-radius, radius, step)
    x, z = np.meshgrid(a, a)
    return c*x - s*z, s*x + c*z

east, south = grid(1600, 2)
mask = contains_xy(land, east, south)
d = distance_transform_edt(mask) - distance_transform_edt(~mask)
Image.fromarray(np.clip(128 + 2*d, 0, 255).astype('uint8')).save("public/seminyak-coast.png")
print("Shore distance", -2*d[800,800])
east, south = grid(12000, 40)
u = ((lon0 + east / 110050)/180+1)*1024
v = (1-np.arcsinh(np.tan(np.deg2rad(lat0 - south / 110600)))/np.pi)*1024
dem = np.zeros_like(u)
for i in range(int(u.min()),int(u.max())+1):
    for j in range(int(v.min()),int(v.max())+1):
        url = f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/11/{i}/{j}.png'
        response=requests.get(url,timeout=30)
        response.raise_for_status()
        tile=np.array(Image.open(io.BytesIO(response.content)), dtype=float)
        height=tile[:,:,0]*256+tile[:,:,1]-32768+tile[:,:,2]/256
        mask=(np.floor(u)==i)&(np.floor(v)==j)
        dem[mask]=map_coordinates(height,[(v[mask]-j)*256,(u[mask]-i)*256],order=1,mode='nearest')
Image.fromarray(np.clip(dem,0,255).astype('uint8')).save('public/seminyak-land.png')
