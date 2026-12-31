"""Original mono machinery effects. Rebuild with Python, numpy and scipy."""
import numpy as np, scipy.signal as sig, scipy.io.wavfile as wav
import os
os.makedirs('bank',exist_ok=True)
rng=np.random.default_rng(311)
sr=24000
def time(d): return np.arange(round(sr*d))/sr
def noise(t,l,h):
 x=sig.sosfilt(sig.butter(3,[l,h],btype='bandpass',fs=sr,output='sos'),rng.normal(size=len(t)))
 return x/(x.std()+1e-9)
def tone(t,f):return np.sin(2*np.pi*np.cumsum(np.broadcast_to(f,t.shape))/sr)
def save(name,x,loop=True):
 if loop:
  n=int(sr*.19);w=np.linspace(0,1,n)
  x[-n:]=x[-n:]*(1-w)+x[:n]*w;x=x[n:]
 else:
  x[:75]*=np.linspace(0,1,75);x[-800:]*=np.linspace(1,0,800)
 x-=x.mean()
 wav.write('bank/'+name+'.wav',sr,(np.tanh(x/(x.std()+1e-8)*.35)*29000).astype('<i2'))
def combustion(t,rpm,load):
 phase=np.cumsum(np.broadcast_to(rpm,t.shape)*(1+.009*noise(t,1,6)))/(20*sr)
 impulse=np.zeros_like(t)
 ix=np.where(np.diff(np.floor(phase))>0)[0]
 impulse[ix]=rng.uniform(.78,1.1,len(ix))*np.resize([1,.71,.89,.95,.78,.86],len(ix))
 q=time(.083)
 response=sum(a*np.exp(-d*q)*np.sin(6.283*f*q) for f,a,d in [(67,1,53),(116,.92,62),(172,.6,86),(304,.48,130),(693,.31*load,280),(1680,.22*load,570)])
 x=sig.fftconvolve(impulse,response)[:len(t)]
 x+=noise(t,140,2800)*np.exp(-19*(phase%1))*.39*load+.095*noise(t,60,450)+.1*np.sin(phase*2*np.pi/3)
 return np.tanh(x*1.32)
t=time(4.19)
for name,r,l in [('idle',770,.73),('pull',1480,1.75),('brake',1220,.46)]:save(name,combustion(t,r,l))
save('fan',noise(t,77,730)+.3*noise(t,3200,6600))
save('turbo',tone(t,1610+noise(t,2,14)*8)+noise(t,1390,1970)*.68)
save('pump',.46*noise(t,180,2500)+tone(t,428+noise(t,1,9)*4)+.56*tone(t,864)+.24*tone(t,2160))
save('wind',(.78+.22*noise(t,.6,2.4))*(noise(t,100,370)+.27*noise(t,1600,4600)))
save('roll',noise(t,48,196)+.22*noise(t,700,3200))
save('scrape',noise(t,150,840)*(.85+.35*noise(t,5,31))+.44*noise(t,1260,6600)+.23*tone(t,442+28*noise(t,2,15)))
def scatter(count,wet):
 x=np.zeros_like(t)
 for j in range(count):
  q=time(rng.uniform(.018,.135));i=rng.integers(0,len(x)-len(q));f=rng.uniform(130,480) if wet else rng.uniform(590,3800)
  x[i:i+len(q)]+=rng.random()**2*(tone(q,f*(1+q*(12 if wet else -1)))+.69*noise(q,f*.5,f*2))*np.exp(-q*(36 if wet else 130))
 return x
save('gravel',scatter(600,False)+.07*noise(t,70,530))
save('pour',scatter(1900,False)+.16*noise(t,165,1290))
save('mud',scatter(157,True)+(.28+.09*noise(t,3,9))*noise(t,55,420))
save('splash',scatter(440,True)+.49*noise(t,450,5200))
t=time(1.22)
save('start',combustion(t,np.clip(170+1250*(t-.35),180,860),1.36)+.7*tone(t,390+70*t)*np.exp(-3*t),False)
save('stop',combustion(t,820*np.maximum(0,1-t)**1.7,1.1)*np.clip(1.15-t,0,1),False)
save('horn',np.tanh(2.3*tone(t,198)+1.7*tone(t,249))+.11*noise(t,315,1350),False)
save('bird',sum(tone(t,2400+480*np.sin(t*26)+i*250)*np.exp(-((t-c)*20)**2) for i,c in enumerate([.22,.43,.51,.82])),False)
t=time(.7)
for name,scale in [('clank',1),('shift',.48),('knock',1.86)]:
 save(name,sum(np.exp(-d*t)*tone(t,f*scale)*a for f,a,d in [(91,1,25),(238,.72,16),(568,.65,11),(1257,.4,7),(2831,.25,19)])+noise(t,130,5400)*np.exp(-79*t),False)
save('release',noise(t,720,4800)*np.exp(-7*t)+tone(t,440-270*t)*np.exp(-9*t),False)
save('creak',np.tanh(2*tone(t,173+noise(t,4,17)*15))*np.sin(41*t)**4*np.exp(-4*t)+.19*noise(t,200,700),False)
save('beep',np.tanh(1.52*tone(t,1024))*(t<.33),False)
