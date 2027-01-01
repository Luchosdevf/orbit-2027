"""Generate a backlit planetary limb with a foreshortened cloud layer."""
from pathlib import Path
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter
from PIL import Image

out=Path(__file__).resolve().parents[1]/'assets'
rng=np.random.default_rng(2027)
width, height=2880,1120
row,col=np.indices((height,width),dtype=np.float32)
x=col-width/2
r=4070
edge=420+r-np.sqrt(r*r-x*x)
d=row-edge
u=np.sqrt(np.maximum(0,d)*2*r)
v=x*(1+u/3400)

def field(f, a, b):
    grid=rng.standard_normal((512,512),dtype=np.float32)
    return map_coordinates(grid,[a/f,b/f],mode="grid-wrap",order=1)

def fractal(base,a,b,layers,gain):
    value=0
    for k in range(layers):
        value+=field(base*2.04**-k,a,b)*gain**k
        a,b=.8*a+.6*b,.8*b-.6*a
    return value

U=u+fractal(320,u,v,7,.5)*89
V=v+fractal(320,u,v,7,.5)*89
cloud=fractal(196,U,V,9,.69)
ridge=fractal(52,U,V,7,.7)
sea=fractal(350,u,v,9,.61)
mask=np.clip((cloud+sea*.32+.5)*.64,0,1)
relief=cloud+.45*ridge
light=np.clip(.35+np.gradient(relief,axis=0)*1.7,0,1)
texture=.12+.11*sea+(.24+.58*light+.17*ridge)*mask+.08*ridge
texture=np.clip(texture,0,1.6)
texture=gaussian_filter(texture,(.28,.72))
def bell(t):return np.exp(-t**2)
def fade(n):return np.exp(-np.abs(d)/n)

center=bell(x/760)
sky=(.072*fade(132)+.22*fade(44)+.46*fade(10)+.8*fade(2.35))*(.22+.94*center)
sky+=.28*bell(x/360)*fade(96)+.32*bell(x/128)*fade(50)
sky+=.35*bell(x/490)*bell((row-420)/2.8)+.18*bell(x/284)*bell((row-420)/13)
sky+=.36*bell(x/47)*bell((row-420)/38)
sky*=1+fractal(160,row,col,5,.57)*.037
surface=(.013+.35*fade(26)+.088*fade(100)+.85*fade(2))*(.36+.9*center)
surface+=texture*(.032+.37*fade(140))*(.48+.84*center)
surface+=bell(x/275)*(.46*fade(46)+.28*fade(8))+.45*bell(x/103)*fade(22)
brightness=np.where(d<0,sky,surface)
brightness*=np.clip(row/204,0,1)*np.clip((height-row)/350,0,1)
brightness+=rng.normal(size=x.shape)*np.minimum(brightness*.13,.006)
rgb=brightness[...,None]*[.955,.976,1.024]
Image.fromarray(np.uint8(np.clip(rgb,0,1)*255)).save(out/'horizon.webp',quality=92,method=6)
