import numpy as np,random
from PIL import Image,ImageDraw,ImageFilter
random.seed(45);np.random.seed(4)
n=1024
x,y=np.indices((n,n))
def byte(a):return np.uint8(np.clip(a,0,255))
def noise(d):
 return np.asarray(Image.fromarray(np.random.randn(d,d).astype('f')).resize((n,n),Image.Resampling.BICUBIC))
def save(name,*a):
 im=Image.fromarray(byte(np.stack(np.broadcast_arrays(*a),axis=-1)))
 im.save('assets/'+name+'.webp',quality=91,method=4)
def normal(name,h,k):
 dx,dy=np.gradient(h*k);l=127/np.sqrt(1+dx*dx+dy*dy)
 save(name+'Normal',128-dy*l,128+dx*l,128+l)
coarse=noise(9);fine=noise(512);speck=noise(n);grain=noise(98)
edge=np.minimum.reduce((x,y,n-1-x,n-1-y))
dirt=np.clip((coarse*.17+grain*.09+fine*.048+.75*(x/n)**4+.14),0,.92)
def scratches(count):
 im=Image.new('L',(n,n));draw=ImageDraw.Draw(im)
 for i in range(count):
  u,v=random.randrange(n),random.randrange(n)
  draw.line((u,v,u+random.randrange(3,110),v+random.randrange(-4,6)),random.randrange(40,255),random.choice([1,1,2]))
 return np.array(im)/255.
sc=scratches(1250)
wear=np.clip((edge<np.maximum(0,3+grain*3+speck))+sc*.84+np.maximum(0,grain+fine*.66-2.25),0,1)
shade=1-.37*dirt+.02*fine+.02*speck
save('paint',*[(c*(1-wear)+g*wear)*shade for c,g in zip([255,176,22],[106,96,84])])
save('masks',255*dirt,255*wear,255*sc)
save('orm',254-55*dirt-63*wear,85+139*dirt+24*wear,27+203*wear)
normal('paint',.09*speck+.14*fine-3*wear,.46)
brushed=noise(1024)*4+np.random.randn(n,1)*10+sc*63-33*dirt+13*coarse
save('steel',169+brushed,171+brushed,174+brushed)
normal('steel',.008*brushed,.55)
save('rubber',*[v+fine*3+speck*4+dirt*k for v,k in [(34,72),(35,44),(34,25)]])
for name,count in [('earth',4200),('ballast',17000)]:
 im=Image.new('L',(n,n),85);draw=ImageDraw.Draw(im)
 for i in range(count):
  u,v=random.randrange(n),random.randrange(n);r=random.uniform(3,10 if count>5000 else 6)
  pts=[(u+np.cos(a)*r*random.uniform(.62,1.38),v+np.sin(a)*r*.85) for a in np.arange(0,6.25,1.07)]
  draw.polygon([(a+2,b+2) for a,b in pts],random.randrange(26,67));draw.polygon(pts,random.randrange(91,212));draw.line(pts[3:6],219)
 field=np.array(im.filter(ImageFilter.GaussianBlur(.63))).astype(float)
 albedo=164+(field-85)*.59+coarse*11+grain*14+fine*12+speck*9+noise(32)*12
 save(name,albedo+4,albedo+1,albedo-3)
 normal(name,field*.028+fine*.2+grain+speck*.08,.9)
save("earthORM",220+grain*17,202+grain*19+fine*14,0)
