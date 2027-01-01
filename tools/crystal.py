"""Render the custom inflated numerals and the satellite offline (numpy, scipy, Pillow)."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates

out = Path(__file__).resolve().parents[1] / "assets"
S = 5
def curve(start, *segments):
    result = []
    for p, q, end in segments:
        t = np.linspace(0, 1, 180)[:, None]
        result.extend((1-t)**3*start + 3*(1-t)**2*t*p + 3*(1-t)*t*t*q + t**3*end)
        start = end
    return result

two = curve((22, 49), ((27, 10), (96, 7), (99, 47)),
            ((103, 87), (35, 99), (20, 140)), ((40, 140), (82, 140), (103, 140)))
zero = curve((62, 19), ((29, 19), (19, 48), (19, 80)),
             ((19, 112), (29, 141), (62, 141)), ((95, 141), (105, 112), (105, 80)),
             ((105, 48), (95, 19), (62, 19)))
seven = curve((18, 20), ((46, 20), (78, 20), (102, 20)),
              ((78, 57), (50, 96), (42, 140)))

def render(name, path, radius, index):
    width,height = 136,172
    mask = Image.new("L",(width*S,height*S))
    draw = ImageDraw.Draw(mask)
    for px,py in path:
        x,y = (px+6)*S,(py+6)*S
        r = radius*S
        draw.ellipse((round(x-r),round(y-r),round(x+r),round(y+r)),255)
    # Blend surface curvature across the joints rather than mitring strokes.
    d = gaussian_filter(np.asarray(mask,dtype=np.float32)/255, S*2.4)
    inside = d > .465
    depth = (distance_transform_edt(inside)-distance_transform_edt(~inside))/S
    h = gaussian_filter(depth, .86*S)
    t = np.clip(h/radius,0,1)
    z = np.sqrt(1-(1-t)**2)
    z = gaussian_filter(z,S*1.6)
    y,x = np.mgrid[0:height*S,0:width*S]/S
    z += (.006*np.cos(x/15+y/19)+.009*np.sin(y/21-x/31+index*.8))*z
    ny,nx = np.gradient(-z*radius*S)
    norm = np.sqrt(1+nx**2+ny**2)
    rx,ry,rz = 2*nx/norm**2,2*ny/norm**2,2/norm**2-1
    # Curved studio light banks reflected by the metal, with a dark equator.
    u = rx+.28*rz+(x+index*128)/375
    v = -ry-.11*rx+.17*np.sin(3.1*u+.3*rz)+.095*np.sin(y/27+index)+.24*(.5-y/160)
    def band(a,c,s): return np.exp(-((a-c)/s)**2)
    def smooth(a): return .5+.5*np.tanh(a)
    stripe = .085+.08*band(ry,.1,.6)
    stripe += smooth((v-.14)*13)*(.29+.34*band(v,.34,.37)+.25*band(v,.92,.16))
    stripe += .45*band(v,.25,.095)+.37*band(v,.18,.02)
    stripe += .38*band(v,-.57,.21)+.36*band(v,-.73,.07)+.32*band(v,-.8,.021)
    stripe *= 1-.58*band(u,.64,.27)*band(v,.78,.38)
    stripe += .48*band(rx,-.91,.105)*band(ry,.02,.68)+.61*band(rx,.89,.075)*band(ry,-.02,.7)
    stripe += .7*band(v,.67,.03)*band(u,.8,.58)+.68*band(v,-.22,.016)*band(rx,.2,.69)
    stripe += .52*band(rz,-.36,.11)+.17*band(rz,-.25,.06)
    stripe += .76*band(h,.53,.38)
    stripe *= 1-.26*band(h,1.7,.42)
    stripe += .06*band(h,4.7,1.6)
    stripe += 1.25*band(rx,-.45,.25)*band(ry,-.63,.12)*band(rz,.59,.14)
    stripe += 1.05*band(rx,.57,.22)*band(ry,.64,.1)*band(rz,.5,.18)
    # Dispersion only along highlights.
    rows,cols = np.indices(z.shape)
    colors = [map_coordinates(stripe,[rows+ry*k,cols+rx*k],order=1) for k in [1.45,0,-1.6]]
    rgb = np.stack(colors,-1)*[.985,1,1.03]+[.0,.002,.008]
    alpha = np.clip((d-.465)*20+.5,0,1)
    pixels = np.dstack((rgb,alpha))
    im=Image.fromarray(np.uint8(np.clip(pixels,0,1)*255))
    if name is None:
        return im.resize((204,258),Image.Resampling.LANCZOS)
    im=im.resize((width*3,height*3),Image.Resampling.LANCZOS)
    if name=="orb":im=im.crop((42,96,366,420))
    im.save(out/f"{name}.webp",quality=96,method=6)

if __name__ == "__main__":
    for i,(name,stroke) in enumerate([("two",two),("zero",zero),("second",two),("seven",seven)]):
        render(name,stroke,18.8,i)
    render("orb",[(62,80)],50,1)
