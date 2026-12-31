# Seamless ground PBR maps built from stacked 3D-like fragments (run after surfaces.py).
import numpy as np
from PIL import Image
rng=np.random.default_rng(11); n=1024

def value(cells):
    a=rng.random((cells,cells)); a=np.pad(a,2,mode='wrap').astype('f')
    im=Image.fromarray(a).resize(((cells+4)*n//cells,)*2,Image.Resampling.BICUBIC)
    o=2*n//cells; return np.array(im)[o:o+n,o:o+n]

def stamp(h,tone,count,rmin,rmax,facets,lift):
    for _ in range(count):
        r=rmin+(rmax-rmin)*rng.random()**2.5; R=int(r*1.5)+2
        cx,cy=rng.integers(0,n,2)
        y,x=np.mgrid[-R:R+1,-R:R+1].astype('f')
        a=rng.random()*6.28; u=x*np.cos(a)+y*np.sin(a); v=(y*np.cos(a)-x*np.sin(a))*(1+rng.random()*.6)
        if facets:  # broken stone: irregular polygon with tilted flat faces
            d=np.full(u.shape,-9.0); 
            for k in range(facets):
                t=k*6.283/facets+rng.uniform(-.35,.35)
                d=np.maximum(d,(u*np.cos(t)+v*np.sin(t))/(r*rng.uniform(.7,1.15)))
            top=np.minimum((1-d)*2.6,.8+(u*rng.uniform(-.25,.25)+v*rng.uniform(-.25,.25))/r)
        else:  # crumbly soil clod
            d=np.hypot(u,v)/r; top=np.sqrt(np.clip(1-d*d,0,1))
        m=d<1
        ix=(np.arange(-R,R+1)+cx)%n; iy=(np.arange(-R,R+1)+cy)%n; w=np.ix_(iy,ix)
        z=top*r*lift+rng.random()*r*.25
        hw=h[w]; hit=m&(z>hw); hw[hit]=z[hit]; h[w]=hw
        tw=tone[w]; tw[hit]=rng.uniform(-1,1); tone[w]=tw

def save(name,rgb):
    Image.fromarray(np.uint8(np.clip(rgb,0,255))).save('assets/'+name+'.webp',quality=86,method=4)

def bake(name,orm,passes,base,spread,rough):
    h=value(16)*5+value(128)*1.5; tone=np.zeros((n,n))
    for p in passes: stamp(h,tone,*p)
    h+=value(256)*.9+value(512)*.6
    blur=sum(np.roll(h,(i*5,j*5),(0,1)) for i in range(-2,3) for j in range(-2,3))/25
    ao=np.clip(1+(h-blur)*.09,.42,1)
    a=base+tone*spread+(value(8)-.5)*30+(value(512)-.5)*34
    a=a*(.35+.65*ao)
    save(name,np.stack([a*1.02,a,a*.97],-1))
    dy,dx=np.gradient(h); dx*=.85; dy*=.85; l=127/np.sqrt(1+dx*dx+dy*dy)
    save(name+'Normal',np.stack([128-dx*l,128+dy*l,128+l],-1))
    if orm: save(orm,np.stack([ao*255,rough+(value(64)-.5)*40-tone*14,ao*0],-1))

# count, min/max radius (px; 1 px is about 3 mm), facets, height
bake('earth','earthORM',[(2600,5,13,0,.8),(420,12,34,6,.55),(60,30,52,5,.4),(900,3,8,5,.9)],176,26,232)
bake('ballast',None,[(2600,6,12,6,.9),(1700,8,22,5,.8),(2200,3,7,4,1)],180,62,215)
