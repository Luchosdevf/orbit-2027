"""Bake the glass surface as the strokes grow from drops (IntroGlass.forming)."""
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
import numpy as np
import crystal

def smooth(x, a=0, b=1):
    k = np.clip((x-a)/(b-a), 0, 1)
    return k*k*(3-2*k)

def frame(n):
    crystal.S = 3
    i, k = divmod(n,48)
    u = smooth(k/47)
    grow = smooth(u,.04,.94)
    stroke = np.array([crystal.two,crystal.zero,crystal.two,crystal.seven][i])
    radius = 43.2+(18.8-43.2)*grow
    if i == 1:
        # Open the counter from inside a solid oval.
        hole = smooth(u,.18,.96)
        outer = 43.2+(61.8-43.2)*grow
        radius = (outer-24.2*hole)/2
        scale = [(outer-radius)/43,(outer+18*grow-radius)/61]
        if not k:
            radius,scale = 43.2,0
    else:
        scale = grow
    path = (stroke-[62,80])*scale+[62,80]
    return crystal.render(None,path,radius,i)

def preview(sheet):
    small = Image.new("RGBA",(68*12,86*4))
    for i in range(4):
        for k in range(12):
            n = round(k*47/11)
            x,y = n%12*204,(i*4+n//12)*258
            tile = sheet.crop((x,y,x+204,y+258))
            small.paste(tile.resize((68,86),Image.Resampling.LANCZOS),(k*68,i*86))
    small.save(crystal.out/"preview.webp",quality=72)

if __name__ == "__main__":
    sheet = Image.new("RGBA",(204*12,258*16))
    with ProcessPoolExecutor(5) as pool:
        for n,im in enumerate(pool.map(frame,range(192))):
            sheet.paste(im,(204*(n%12),258*(n//12)))
    sheet.save(crystal.out/"formation.webp",quality=86,method=4)
    preview(sheet)
