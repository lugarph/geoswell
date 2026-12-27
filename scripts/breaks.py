"""Bake OSM land masks and Mapzen terrain for the additional breaks.
Usage: python3 scripts/breaks.py /tmp (expects {id}.osm map extracts there).
"""

import sys
from pathlib import Path
import xml.etree.ElementTree as ET
from math import sin, cos, radians
import numpy as np
from shapely import contains_xy
from shapely.geometry import LineString, Point, box
from shapely.ops import linemerge, nearest_points, polygonize, unary_union
from scipy.ndimage import distance_transform_edt, map_coordinates
from PIL import Image
import requests
from concurrent.futures import ThreadPoolExecutor

root = Path(sys.argv[1])
breaks = {
    "bondi": (-33.8931, 151.2776, 146),
    "esperance": (-33.8791, 121.8763, 183),
    "uluwatu": (-8.8143, 115.0864, 310),
    "waikiki": (21.2732, -157.8286, 212),
    "pipeline": (21.66555, -158.0534, 322),
    "teahupoo": (-17.86673, -149.2537, 225),
    "guiuan": (10.9487, 125.83735, 68),
    "sanjuan": (16.657, 120.3175, 299),
    "sabang": (15.7629, 121.5697, 43),
    "elnido": (11.353, 119.461, 325),
    "longbeach": (10.606, 119.322, 284),
    "mavericks": (37.4914, -122.5007, 250),
    "nazare": (39.607, -9.0883, 283),
    "unstad": (68.2688, 13.5714, 325),
}


def bake(name):
    lat, lon, bearing = breaks[name]
    dx, dy = 111320 * cos(radians(lat)), 110900
    c, s = cos(radians(bearing)), sin(radians(bearing))

    def local(a, b):
        e, t = (b - lon) * dx, (lat - a) * dy
        return c * e + s * t, -s * e + c * t

    osm = ET.parse(root / (name + ".osm"))
    pts = {
        n.get("id"): local(float(n.get("lat")), float(n.get("lon")))
        for n in osm.findall("node")
    }
    lines = []
    islands = []
    for w in osm.findall("way"):
        if w.find("tag[@v='coastline']") is not None:
            line = [pts[n.get("ref")] for n in w.findall("nd")]
            if line[0] != line[-1]:
                lines.append(line)
            else:
                islands.append(LineString(line))
    mainland = linemerge(lines) if lines else LineString()
    if mainland.geom_type == "MultiLineString":
        # Pillar Point also has a detached harbor breakwater, open outside the crop.
        mainland = max(mainland.geoms, key=lambda g: g.length)
    coords = list(mainland.coords)
    # Continue open ends beyond the sampled square along the local shoreline.
    for _ in range(2 if coords else 0):
        coords.reverse()
        end = np.array(coords[-1])
        coords.append(end + 30 * (end - np.array(coords[-6])))
    boundary = box(-1600, -1600, 1600, 1600)
    coastline = unary_union([LineString(coords), *islands]).intersection(boundary)
    land = unary_union(
        [
            p
            for p in polygonize(unary_union([boundary.boundary, coastline]))
            if not p.contains(Point(0, 0))
        ]
    )
    nearest = nearest_points(coastline, Point(0, 0))[0]
    print(name, round(coastline.distance(Point(0, 0))), nearest, flush=True)
    assert nearest.y > 0
    assert coastline.distance(Point(0, 0)) > 110 and land.area > 0
    if "--check" in sys.argv:
        return

    def grid(radius, step):
        v = np.arange(-radius, radius, step)
        return np.meshgrid(v, v)

    x, z = grid(1600, 2)
    mask = contains_xy(land, x, z)
    d = distance_transform_edt(mask) - distance_transform_edt(~mask)
    Image.fromarray(np.clip(128 + 2 * d, 0, 255).astype("uint8")).save(
        "public/" + name + "-coast.png"
    )
    # Preserve the steep ridge lines on Tahiti at the source DEM resolution.
    zoom = 13 if name == "teahupoo" else 11
    tiles = 2 ** (zoom - 1)
    x, z = grid(12000, 20 if zoom == 13 else 40)
    u = ((lon + (c * x - s * z) / dx) / 180 + 1) * tiles
    v = (1 - np.arcsinh(np.tan(np.deg2rad(lat - (s * x + c * z) / dy))) / np.pi) * tiles
    dem = np.zeros_like(u)
    for i in range(int(u.min()), int(u.max()) + 1):
        for j in range(int(v.min()), int(v.max()) + 1):
            mask = (np.floor(u) == i) & (np.floor(v) == j)
            if not mask.any():
                continue
            cache = root / f"geo-{zoom}-{i}-{j}.png"
            if not cache.exists():
                url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{zoom}/{i}/{j}.png"
                response = requests.get(url, timeout=30)
                response.raise_for_status()
                cache.write_bytes(response.content)
            tile = np.array(Image.open(cache), dtype=float)
            h = tile[:, :, 0] * 256 + tile[:, :, 1] - 32768 + tile[:, :, 2] / 256
            dem[mask] = map_coordinates(
                h, [(v[mask] - j) * 256, (u[mask] - i) * 256], order=1, mode="nearest"
            )
    # Tall mountains need more than 255 m in one byte. Island.ts has the same scale.
    scale = {"teahupoo": 6, "unstad": 4}.get(name, 1)
    Image.fromarray(np.clip(dem / scale, 0, 255).astype("uint8")).save(
        "public/" + name + "-land.png"
    )


names = [arg for arg in sys.argv[2:] if arg != "--check"]
with ThreadPoolExecutor(3) as pool:
    list(pool.map(bake, names or breaks))
