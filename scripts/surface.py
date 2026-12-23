# Procedural, repeatable packed water detail: slope XY, turbulence, aerated foam.
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter
from scipy.spatial import cKDTree
from PIL import Image
np.random.seed(24)
s=1024
y,x=np.mgrid[0:s,0:s]/s
def noise(n,x=x,y=y):
 return map_coordinates(np.random.randn(n,n),[y*n,x*n],mode="grid-wrap",order=3)
def normalize(a):return (a-a.mean())/a.std()
def fbm(n=4):return normalize(sum(noise(n*2**i)*.66**i for i in range(8)))
a=fbm()
b=fbm()
h=noise(16,x+.009*a,y+.008*b)+.57*noise(32)+.27*noise(64)+.117*noise(128)+.046*noise(256)+.018*noise(512)
v,u=np.gradient(h)
def cells(n,warp):
 d=cKDTree(np.random.rand(n*n,2),boxsize=1).query(np.stack([(x+warp*a)%1,(y+warp*b)%1],axis=-1),k=2)[0]
 return np.exp(-n*(d[:,:,1]-d[:,:,0])*9)
foam=normalize(.8*cells(9,.035)+.7*cells(30,.01)+.5*cells(85,.004)+.4*cells(190,.002)+.2*fbm(8))
Image.fromarray(np.clip(np.stack([normalize(u),normalize(v),a,foam],axis=-1)*42+127,1,255).astype('uint8')).save('public/water.png')
