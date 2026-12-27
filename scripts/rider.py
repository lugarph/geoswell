"""Build public/rider.glb from MakeHuman's CC0 body, skin and hair.

    python3 scripts/rider.py <data> <assets>

<data> holds base.obj, default.mhskel, default_weights.mhw and the
caucasian-male-young, asian-male-young and uni-maxmuscle targets from
github.com/makehumancommunity/makehuman (makehuman/data). <assets> is
makehuman_system_assets_cc0.zip, unpacked.

The joints are the ones Surfer.ts poses, so the shape can change here
without touching the way the surfer moves.
"""
import io
import json
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt

data, assets = map(Path, sys.argv[1:3])
out = Path(sys.argv[3]) if len(sys.argv) > 3 else Path(__file__).parents[1] / 'public/rider.glb'
SCALE = 0.1
BODY = 13380
HAIR, BROW, LASH = 'short01', 'eyebrow009', 'eyelashes01'
JOINTS = {
    'pelvis': (0, 0.120685, 0.00675),
    'spine-4': (0, 0.20851, -0.025325),
    'neck': (0, 0.68635, 0.01503),
    'upper-leg': (0.109765, 0.115215, -0.00383),
    'knee': (0.1525275, -0.3108825, 0.03075),
    'ankle': (0.1963575, -0.7457725, 0.018915),
    'shoulder': (0.188175, 0.581505, 0.0214175),
    'elbow': (0.35528625, 0.38989375, 0.01922625),
    'hand': (0.4882475, 0.26344375, 0.20683),
}
names = ['pelvis', 'spine-4', 'neck']
rest = [JOINTS[n] for n in names]
for side, sign in (('l', 1), ('r', -1)):
    for n in ('upper-leg', 'knee', 'ankle', 'shoulder', 'elbow', 'hand'):
        x, y, z = JOINTS[n]
        names.append(f'{side}-{n}')
        rest.append((sign * x, y, z))
rest = np.array(rest)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def unit(v):
    return v / np.maximum(1e-12, np.linalg.norm(v, axis=-1, keepdims=True))


def obj(path):
    v, vt, faces, group = [], [], [], ''
    for line in open(path, encoding='utf8'):
        s = line.split()
        if not s:
            continue
        if s[0] == 'v':
            v.append([float(x) for x in s[1:4]])
        elif s[0] == 'vt':
            vt.append([float(x) for x in s[1:3]])
        elif s[0] == 'g':
            group = s[1]
        elif s[0] == 'f':
            corner = [[int(i) - 1 for i in c.split('/')[:2]] for c in s[1:]]
            for k in range(1, len(corner) - 1):
                faces.append((group, [corner[0], corner[k], corner[k + 1]]))
    return np.array(v), np.array(vt), faces


def target(name):
    d = np.zeros_like(base)
    for line in open(data / f'{name}.target', encoding='utf8'):
        s = line.split()
        if len(s) == 4 and s[0].isdigit():
            d[int(s[0])] = [float(x) for x in s[1:]]
    return d * SCALE


base, base_uv, base_faces = obj(data / 'base.obj')
base = base * SCALE
skeleton = json.load(open(data / 'default.mhskel'))
weights = json.load(open(data / 'default_weights.mhw'))['weights']


def joint(v, name):
    return v[skeleton['joints'][name]].mean(0)


# Fold MakeHuman's 160 bones into the 15 that Surfer.ts poses. The spine and
# neck share their bend over several rings of skin.
def fold(bone):
    n, _, side = bone.partition('.')
    k = 0 if side == 'L' else 6
    spine = {'spine05': 0.25, 'spine04': 0.6, 'spine03': 0.9, 'spine02': 1, 'spine01': 1}
    if n in ('root', 'pelvis'):
        return {0: 1}
    if n in spine:
        return {0: 1 - spine[n], 1: spine[n]}
    if n in ('breast', 'clavicle'):
        return {1: 1}
    if n == 'shoulder01':
        return {1: 0.7, 6 + k: 0.3}
    if n.startswith('upperarm'):
        return {6 + k: 1}
    if n.startswith('lowerarm'):
        return {7 + k: 1}
    if n.startswith(('wrist', 'metacarpal', 'finger')):
        return {8 + k: 1}
    if n.startswith('upperleg'):
        return {3 + k: 1}
    if n.startswith('lowerleg'):
        return {4 + k: 1}
    if n.startswith(('foot', 'toe')):
        return {5 + k: 1}
    if n in ('neck01', 'neck02'):
        up = 0.35 if n == 'neck01' else 0.75
        return {1: 1 - up, 2: up}
    return {2: 1}


skin = np.zeros((len(base), 15))
for bone, pairs in weights.items():
    ids = np.array([p[0] for p in pairs], int)
    w = np.array([p[1] for p in pairs])
    if len(ids):
        for j, share in fold(bone).items():
            np.add.at(skin[:, j], ids, w * share)
skin /= np.maximum(1e-9, skin.sum(1, keepdims=True))

# --- Shape ---------------------------------------------------------------
young = base + target('caucasian-male-young')
other = base + target('asian-male-young')
body = young.copy()

# Train the body without moving its joints.
muscle = 0.62 * target('uni-maxmuscle')
near = {n: joint(young, n) for n in skeleton['joints']}
drift = []
for p in rest:
    closest = min(near, key=lambda n: np.linalg.norm(near[n] - p))
    drift.append(muscle[skeleton['joints'][closest]].mean(0))
drift = np.array(drift)
move = np.zeros_like(body)
ends = {1: 2, 3: 4, 4: 5, 6: 7, 7: 8, 9: 10, 10: 11, 12: 13, 13: 14}
for j in range(15):
    if j in ends:
        axis = rest[ends[j]] - rest[j]
        t = np.clip((young - rest[j]) @ axis / (axis @ axis), 0, 1)[:, None]
        move += skin[:, j : j + 1] * (drift[j] * (1 - t) + drift[ends[j]] * t)
    else:
        move += skin[:, j : j + 1] * drift[j]
body += muscle - move

# Mix the two faces on one skull, faded out down the neck.
head = young[:, 1] > 0.76
head[BODY:] = False
a, b = other[head], young[head]
ca, cb = a.mean(0), b.mean(0)
u, s, vt = np.linalg.svd((a - ca).T @ (b - cb))
turn = u @ vt
grow = s.sum() / ((a - ca) ** 2).sum()
aligned = (other - ca) @ turn * grow + cb
mask = smooth(0.69, 0.77, young[:, 1])[:, None] * (np.abs(young[:, :1]) < 0.2)
body += mask * 0.55 * (aligned - young)

# Relax the fingers, tip first so each joint carries the ones beyond it.
for side, sign in (('L', 1), ('R', -1)):
    mids = [joint(body, f'finger{f}-1.{side}____head') for f in (2, 5)]
    wrist = joint(body, f'wrist.{side}____head')
    along = unit(joint(body, f'finger3-1.{side}____head') - wrist)
    palm = unit(np.cross(along, mids[1] - mids[0])) * sign
    for f in (2, 3, 4, 5):
        chain = [f'finger{f}-{k}.{side}' for k in (1, 2, 3)]
        pivots = [joint(body, c + '____head') for c in chain]
        for k in (2, 1, 0):
            w = np.zeros(len(body))
            for c in chain[k:]:
                for i, amount in weights[c]:
                    w[i] += amount
            axis = unit(np.cross(palm, along))
            angle = -np.radians([12, 21, 15][k] + 2.5 * (f - 2)) * w
            r = body - pivots[k]
            c, s = np.cos(angle)[:, None], np.sin(angle)[:, None]
            turned = r * c + np.cross(axis, r) * s + axis * (r @ axis)[:, None] * (1 - c)
            body = np.where(w[:, None] > 0, pivots[k] + turned, body)


# --- Meshes --------------------------------------------------------------
class Mesh:
    def __init__(self, pos, uv, w, tri):
        self.pos, self.uv, self.w, self.tri = pos, uv, w, np.asarray(tri, int)

    def pick(self, faces):
        ids, tri = np.unique(self.tri[faces], return_inverse=True)
        return Mesh(self.pos[ids], self.uv[ids], self.w[ids], tri.reshape(-1, 3))

    # Points that meet across a texture seam count as one for shading.
    def welded(self):
        _, first, back = np.unique(
            self.pos.round(6), axis=0, return_index=True, return_inverse=True
        )
        return first, back.reshape(-1)

    def normals(self):
        first, back = self.welded()
        p, t = self.pos[first], back[self.tri]
        n = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
        total = np.zeros_like(p)
        for k in range(3):
            np.add.at(total, t[:, k], n)
        return unit(total)[back]

    def relax(self, times, amount, where=1):
        first, back = self.welded()
        t = back[self.tri]
        e = np.unique(np.sort(np.vstack([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1), axis=0)
        p = self.pos[first]
        where = np.broadcast_to(where, len(self.pos))[first][:, None]
        for _ in range(times):
            for step in (amount, -1.03 * amount):
                total, count = np.zeros_like(p), np.zeros((len(p), 1))
                for i, k in ((0, 1), (1, 0)):
                    np.add.at(total, e[:, i], p[e[:, k]])
                    np.add.at(count, e[:, i], 1)
                p = p + where * step * (total / count - p)
        self.pos = p[back]

    def divide(self):
        t = self.tri
        e = np.sort(np.vstack([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1)
        e, back = np.unique(e, axis=0, return_inverse=True)
        m = back.reshape(3, -1).T + len(self.pos)
        mid = lambda x: np.vstack([x, x[e].mean(1)])
        tri = np.vstack(
            [
                np.c_[t[:, 0], m[:, 0], m[:, 2]],
                np.c_[t[:, 1], m[:, 1], m[:, 0]],
                np.c_[t[:, 2], m[:, 2], m[:, 1]],
                m,
            ]
        )
        return Mesh(mid(self.pos), mid(self.uv), mid(self.w), tri)

    # Keep the side where the field is positive, with a clean straight edge.
    def cut(self, field):
        pos, uv, w = map(list, (self.pos, self.uv, self.w))
        made, tri, rim = {}, [], []

        def cross(a, b):
            key = (min(a, b), max(a, b))
            if key not in made:
                i, k = key
                t = field[i] / (field[i] - field[k])
                made[key] = len(pos)
                for x in (pos, uv, w):
                    x.append(x[i] * (1 - t) + x[k] * t)
            return made[key]

        for t in self.tri:
            inside = field[t] > 0
            if inside.all():
                tri.append(t)
            elif inside.any():
                loop, edge = [], []
                for k in range(3):
                    a, b = t[k], t[(k + 1) % 3]
                    if field[a] > 0:
                        loop.append(a)
                    if (field[a] > 0) != (field[b] > 0):
                        loop.append(cross(a, b))
                        edge.append(loop[-1])
                        if field[a] > 0:
                            leave = loop[-1]
                rim.append((leave, edge[0] if edge[1] == leave else edge[1]))
                for k in range(1, len(loop) - 1):
                    tri.append([loop[0], loop[k], loop[k + 1]])
        m = Mesh(np.array(pos), np.array(uv), np.array(w), tri)
        m.rim = np.array(rim)
        return m


def corners(faces, pos, uv, w):
    pairs = np.array([c for _, f in faces for c in f])
    ids, tri = np.unique(pairs, axis=0, return_inverse=True)
    return Mesh(pos[ids[:, 0]], uv[ids[:, 1]], w[ids[:, 0]], tri.reshape(-1, 3))


def merge(*meshes):
    n = np.cumsum([0] + [len(m.pos) for m in meshes])
    return Mesh(
        np.vstack([m.pos for m in meshes]),
        np.vstack([m.uv for m in meshes]),
        np.vstack([m.w for m in meshes]),
        np.vstack([m.tri + k for m, k in zip(meshes, n)]),
    )


# Wetsuit coverage in metres: positive under the neoprene.
def suit(m):
    p, w = m.pos, m.w
    x = np.abs(p[:, 0])
    upper = np.array(JOINTS['elbow']) - JOINTS['shoulder']
    long = np.linalg.norm(upper)
    along = (np.c_[x, p[:, 1:]] - JOINTS['shoulder']) @ upper / long
    arm = w[:, [6, 7, 8, 12, 13, 14]].sum(1) > 0.5
    leg = p[:, 1] + 0.205 - 0.12 * (p[:, 2] - 0.02)
    collar = 0.672 - 0.5 * (p[:, 2] - 0.01) - p[:, 1]
    return np.where(arm, 0.72 * long - along, np.minimum(leg, collar))


whole = corners([f for f in base_faces if f[0] == 'body'], body, base_uv, skin)
cover = suit(whole)
# Tuck two centimetres of skin under each hem.
flesh = whole.pick((cover[whole.tri] < 0.02).any(1))

shell = whole.pick((cover[whole.tri] > -0.06).any(1)).divide()
torso = shell.w[:, [0, 1, 3, 9]].sum(1)
shell.relax(14, 0.5, torso)
shell.relax(3, 0.4)
shell.pos = shell.pos + shell.normals() * 0.0055
shell = shell.cut(suit(shell))
# Fold each hem back to the skin so the suit has a thickness.
lip = shell.rim
n = shell.normals()
inner = Mesh(shell.pos - 0.0058 * n, shell.uv, shell.w, np.empty((0, 3), int))
k = len(shell.pos)
strip = np.vstack([np.c_[lip[:, 1], lip[:, 0], lip[:, 0] + k], np.c_[lip[:, 1], lip[:, 0] + k, lip[:, 1] + k]])
fold_ = Mesh(np.vstack([shell.pos, inner.pos]), np.vstack([shell.uv] * 2), np.vstack([shell.w] * 2), strip)
hem = fold_.pick(np.arange(len(strip)))
shell.normal, hem.normal = n, hem.normals()


# A MakeHuman accessory, fitted to the finished head.
def fit(folder, name):
    path = assets / folder / name
    _, uv, faces = obj(path / f'{name}.obj')
    scale, pos, reading = np.ones(3), [], False
    for line in open(path / f'{name}.mhclo', encoding='utf8'):
        s = line.split()
        if not s or s[0].startswith('#'):
            continue
        if s[0] in ('x_scale', 'y_scale', 'z_scale'):
            axis = 'xyz'.index(s[0][0])
            span = body[int(s[1]), axis] - body[int(s[2]), axis]
            scale[axis] = abs(span) / float(s[3])
        elif s[0] == 'verts':
            reading = True
        elif reading and s[0].isdigit():
            if len(s) == 1:
                pos.append(body[int(s[0])])
            elif len(s) >= 6:
                w = np.array([float(x) for x in s[3:6]])
                shift = [float(x) for x in s[6:9]] if len(s) >= 9 else [0, 0, 0]
                pos.append(w @ body[[int(x) for x in s[:3]]] + scale * shift)
        elif s[0] in ('weights', 'delete_verts'):
            break
    w = np.zeros((len(pos), 15))
    w[:, 2] = 1
    return corners(faces, np.array(pos), uv, w)


eyes = fit('eyes', 'low-poly')
hair = fit('hair', HAIR)
brows, lashes = fit('eyebrows', BROW), fit('eyelashes', LASH)

# --- Textures ------------------------------------------------------------
SIZE = 1024
picture = lambda p: Image.open(assets / p).convert('RGBA')


def pixels(im, size):
    return np.asarray(im.resize((size, size), Image.LANCZOS)).astype(float) / 255


light = pixels(picture('skins/young_asian_male/young_lightskinned_male_diffuse3.png'), SIZE)[..., :3]
dark = pixels(picture('skins/young_african_male/young_darkskinned_male_diffuse.png'), SIZE)[..., :3]
tan = light**0.7 * dark**0.3
tan = np.clip(tan * [1.1, 1.0, 0.88], 0, 1)


# Only skin that shows is kept. The rest of the sheet is one flat colour.
def painted(m):
    hit = np.zeros((SIZE, SIZE), bool)
    p = m.uv[m.tri] * [SIZE, -SIZE] + [0, SIZE]
    for t in p:
        lo = np.clip(np.floor(t.min(0)).astype(int), 0, SIZE - 1)
        hi = np.clip(np.ceil(t.max(0)).astype(int) + 1, 1, SIZE)
        y, x = np.mgrid[lo[1] : hi[1], lo[0] : hi[0]] + 0.5
        e = [
            (t[(k + 1) % 3, 0] - t[k, 0]) * (y - t[k, 1]) - (t[(k + 1) % 3, 1] - t[k, 1]) * (x - t[k, 0])
            for k in range(3)
        ]
        hit[lo[1] : hi[1], lo[0] : hi[0]] |= (np.min(e, 0) >= -1e-9) | (np.max(e, 0) <= 1e-9)
    return hit


used = painted(flesh)
gap, (iy, ix) = distance_transform_edt(~used, return_indices=True)
flat = tan[used].mean(0)
blend = smooth(6, 14, gap)[..., None]
tan = tan[iy, ix] * (1 - blend) + flat * blend
# The eyes sit on the sheet where the chest used to be.
EYE, ex, ey = 192, 288, 480
assert not used[ey : ey + EYE, ex : ex + EYE].any()
iris = pixels(picture('eyes/materials/brown_eye.png'), EYE)[..., :3]
tan[ey : ey + EYE, ex : ex + EYE] = iris * [0.86, 0.84, 0.82]
eyes.uv = (eyes.uv * [EYE, -EYE] + [ex, ey + EYE]) / SIZE
flesh.uv = flesh.uv * [1, -1] + [0, 1]
face = merge(flesh, eyes)

# Hair, brows and lashes share one see-through sheet.
sheet = np.zeros((512, 768, 4))


def place(im, x, y, size, tint, power=1):
    p = pixels(im, size)
    lum = p[..., :3] @ [0.3, 0.59, 0.11]
    solid = p[..., 3] > 0.5
    lum = np.where(p[..., 3] > 0.02, lum, lum[solid].mean())
    lum = lum / lum[solid].mean()
    sheet[y : y + size, x : x + size, :3] = np.clip(lum[..., None] ** power * tint, 0, 1)
    sheet[y : y + size, x : x + size, 3] = p[..., 3]


def move_uv(m, x, y, size):
    m.uv = (m.uv * [size, -size] + [x, y + size]) / [768, 512]


strands = picture(f'hair/{HAIR}/{HAIR}_diffuse.png')
place(strands, 0, 0, 512, [0.15, 0.108, 0.084], 1.7)
place(picture(f'eyebrows/{BROW}/{BROW}.png'), 512, 0, 256, [0.17, 0.115, 0.085])
place(picture(f'eyelashes/{LASH}/{LASH}.png'), 512, 256, 256, [0.05, 0.04, 0.035])
move_uv(hair, 0, 0, 512)
move_uv(brows, 512, 0, 256)
move_uv(lashes, 512, 256, 256)
crown = merge(hair, brows, lashes)

suit_mesh = merge(shell, hem)
suit_mesh.normal = np.vstack([shell.normal, hem.normal])
# The suit is painted by its shader, so points don't split at texture seams.
key = np.c_[suit_mesh.pos.round(6), suit_mesh.normal.round(2)]
_, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True)
normal = suit_mesh.normal[first]
suit_mesh = Mesh(suit_mesh.pos[first], None, suit_mesh.w[first], back.reshape(-1)[suit_mesh.tri])
suit_mesh.normal = normal
face.normal, crown.normal = face.normals(), crown.normals()
parts = [('Skin', face), ('Suit', suit_mesh), ('Hair', crown)]


# --- Soft shadow in the creases ------------------------------------------
def shade(meshes, views=96, res=420, reach=0.16):
    pts, tone = [], []
    for m in meshes:
        t = m.pos[m.tri]
        size = np.linalg.norm(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]), axis=1)
        n = np.clip(np.ceil(np.sqrt(size) * 700), 2, 14).astype(int)
        for k in np.unique(n):
            i, j = np.meshgrid(np.arange(k), np.arange(k))
            ok = i + j < k
            b = np.c_[i[ok] + 1 / 3, j[ok] + 1 / 3] / k
            b = np.c_[b, 1 - b.sum(1)]
            pts.append(np.einsum('bk,tkd->tbd', b, t[n == k]).reshape(-1, 3))
    pts = np.vstack(pts)
    k = np.arange(views) + 0.5
    y = 1 - 2 * k / views
    r, a = np.sqrt(1 - y * y), k * np.pi * (3 - 5**0.5)
    dirs = np.c_[r * np.cos(a), y, r * np.sin(a)]
    light = [np.zeros((len(m.pos), 2)) for m in meshes]
    for d in dirs:
        u = unit(np.cross(d, [0.3, 0.9, 0.2]))
        v = np.cross(d, u)
        grid = lambda p: ((np.c_[p @ u, p @ v] + 1.15) / 2.3 * res).astype(int) @ [res, 1]
        cell = grid(pts)
        order = np.argsort(pts @ d)
        depth = np.full(res * res, -9.0)
        depth[cell[order]] = (pts @ d)[order]
        for m, l in zip(meshes, light):
            facing = np.maximum(0, m.normal @ d)
            p = m.pos + 0.007 * m.normal
            over = depth[grid(p)] - p @ d
            l[:, 0] += facing * ((over < 0.004) | (over > reach))
            l[:, 1] += facing
    for m, l in zip(meshes, light):
        first, back = m.welded()
        m.ao = np.clip(0.32 + 0.74 * l[:, 0] / np.maximum(1e-9, l[:, 1]), 0, 1)[first][back]


shade([m for _, m in parts])


# --- File ----------------------------------------------------------------
def webp(rgb, **kw):
    b = io.BytesIO()
    im = Image.fromarray((np.clip(rgb, 0, 1) * 255).round().astype('u1'))
    im.save(b, 'WEBP', method=6, **kw)
    return b.getvalue()


blob, views, accessors = bytearray(), [], []


def chunk(raw):
    while len(blob) % 4:
        blob.append(0)
    views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(raw)})
    blob.extend(raw)
    return len(views) - 1


def accessor(x, kind, normalized=False, bounds=False):
    code = {'f4': 5126, 'u1': 5121, 'i1': 5120, 'u2': 5123}[x.dtype.str[1:]]
    a = {'bufferView': chunk(x.tobytes()), 'componentType': code, 'count': len(x), 'type': kind}
    if normalized:
        a['normalized'] = True
    if bounds:
        a.update(min=x.min(0).tolist(), max=x.max(0).tolist())
    accessors.append(a)
    return len(accessors) - 1


primitives = []
for i, (name, m) in enumerate(parts):
    top = np.argsort(-m.w, 1)[:, :4]
    w = np.take_along_axis(m.w, top, 1)
    w = np.where(w < 0.01, 0, w)
    w8 = np.floor(w / w.sum(1, keepdims=True) * 255).astype(int)
    w8[:, 0] += 255 - w8.sum(1)
    n8 = np.c_[(m.normal * 127).round(), np.zeros(len(m.pos))].astype('i1')
    ao = np.repeat((m.ao[:, None] * 255).round(), 3, 1).astype('u1')
    primitives.append(
        {
            'attributes': {
                'POSITION': accessor(m.pos.astype('f4'), 'VEC3', bounds=True),
                'NORMAL': accessor(n8, 'VEC3', True),
                'COLOR_0': accessor(np.c_[ao, np.full(len(ao), 255, 'u1')], 'VEC4', True),
                'JOINTS_0': accessor(np.where(w8 > 0, top, 0).astype('u1'), 'VEC4'),
                'WEIGHTS_0': accessor(w8.astype('u1'), 'VEC4', True),
            },
            'indices': accessor(m.tri.astype('u2').reshape(-1), 'SCALAR'),
            'material': i,
        }
    )
    # Bytes stay on a four-byte step, which WebGL needs.
    views[accessors[primitives[-1]['attributes']['NORMAL']]['bufferView']]['byteStride'] = 4
    if m.uv is not None:
        uv = (np.clip(m.uv, 0, 1) * 65535).round().astype('u2')
        primitives[-1]['attributes']['TEXCOORD_0'] = accessor(uv, 'VEC2', True)
    print(f'{name}: {len(m.pos)} points, {len(m.tri)} triangles, shade {m.ao.min():.2f}-{m.ao.max():.2f}')
inverse = np.tile(np.eye(4, dtype='f4'), (15, 1, 1))
inverse[:, 3, :3] = -rest
inverse = accessor(inverse.reshape(-1, 16), 'MAT4')
images = [chunk(webp(tan, quality=86)), chunk(webp(sheet, quality=84, alpha_quality=90))]
picture_ = lambda i: {'extensions': {'EXT_texture_webp': {'source': i}}}
gltf = {
    'asset': {'version': '2.0', 'generator': 'GeoSwell / MakeHuman CC0'},
    'extensionsUsed': ['EXT_texture_webp', 'KHR_mesh_quantization'],
    'extensionsRequired': ['EXT_texture_webp', 'KHR_mesh_quantization'],
    'scene': 0,
    'scenes': [{'nodes': [0, 1]}],
    'nodes': [
        {'mesh': 0, 'skin': 0, 'name': 'Rider'},
        {'name': 'Rig', 'children': list(range(2, 17))},
        *({'name': n, 'translation': p.tolist()} for n, p in zip(names, rest)),
    ],
    'skins': [{'joints': list(range(2, 17)), 'inverseBindMatrices': inverse}],
    'meshes': [{'name': 'Rider', 'primitives': primitives}],
    'materials': [
        {'name': 'Skin', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0}},
        {'name': 'Suit', 'pbrMetallicRoughness': {'metallicFactor': 0}},
        {
            'name': 'Hair',
            'alphaMode': 'MASK',
            'doubleSided': True,
            'pbrMetallicRoughness': {'baseColorTexture': {'index': 1}, 'metallicFactor': 0},
        },
    ],
    'textures': [picture_(0), picture_(1)],
    'images': [{'bufferView': v, 'mimeType': 'image/webp'} for v in images],
    'accessors': accessors,
    'bufferViews': views,
}
while len(blob) % 4:
    blob.append(0)
gltf['buffers'] = [{'byteLength': len(blob)}]
text = json.dumps(gltf, separators=(',', ':')).encode()
text += b' ' * (-len(text) % 4)
out.write_bytes(
    struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(blob))
    + struct.pack('<I4s', len(text), b'JSON')
    + text
    + struct.pack('<I4s', len(blob), b'BIN\0')
    + blob
)
print(f'{out}: {out.stat().st_size / 1024:.0f} KB')
