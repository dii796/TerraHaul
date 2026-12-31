// Cross sections in the bucket's pin frame, measured in metres.
export const floor=z=>z<.18?-.24-.82*Math.sqrt(Math.max(0,1-((z-.18)/.82)**2)):-1.06+.085*(z-.18)
export const rim=z=>-.11-.84*Math.max(0,(z+.39)/1.17)
export function top(z,u,f,tilt){
 const v=(z+.59)/1.32,h=floor(z)+.045,k=(1-u*u)*Math.sin(Math.PI*v)
 return h+f*Math.max(0,(rim(z)-h)*(.95+.05*Math.sin(31*z+9*u)+.056*Math.sin(63*u-41*z))+.39*k*f+.13*k*tilt*(.5-v))
}
