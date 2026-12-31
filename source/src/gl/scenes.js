// One signed distance field per object.
export const scenes = {
  // Every letter, and π: up to 38 curved tubes of metal. Each is c + h*u + m*(1-u*u)/2 for u from -1 to 1.
  // Tubes that continue one another take the nearest (a smooth bend), all others flow together.
  strokes: { steps: 72, step: 0.92, eps: 0.0014, glsl: `
vec2 scene(vec3 p){float s=0.,c=0.,far=9.,lim=.2+6.*K;for(int i=Z;i<N;i++){vec4 C=P[3*i],M=P[3*i+2];vec3 f=p-C.xyz;
 float b=length(f)-M.w;if(b>lim){far=min(far,b);continue;}   // too far away to matter
 vec4 H=P[3*i+1];vec3 h=H.xyz,m=M.xyz;
 float u=clamp(dot(f,h)/max(dot(h,h),1e-6),-1.,1.);
 if(dot(m,m)>1e-6)for(int j=Z;j<3;j++){vec3 g=h*u+m*(1.-u*u)*.5-f,e=h-m*u;float q=dot(e,e);u=clamp(u-dot(g,e)/max(q-dot(g,m),.3*q+1e-6),-1.,1.);}
 float x=exp(-min(length(h*u+m*(1.-u*u)*.5-f)-C.w,2.5)/K);if(H.w>1.5){s+=c;c=x;}else c=mix(max(c,x),c+x,H.w);}
 return vec2(min(far,-K*log(max(s+c,1e-30))),1.);}` },

  // A rough stone, polished above the ring. A.x is the height of the ring, P the 30 cut faces.
  honelm: { steps: 90, step: 0.7, glsl: `
vec2 scene(vec3 p){p.xy*=rot(.46);float hh=A.x;vec3 q=p;q.xz*=rot(A.y);float s=length(p)-1.,f=-9.;if(s>.5)return vec2(s-.2,1.);
 for(int i=Z;i<30;i++)f=max(f,dot(q,P[i].xyz)-P[i].w);
 float m=smoothstep(hh+.015,hh-.05,p.y);vec2 r=vec2(mix(s,max(f,s-.03),m),m>.5?4.:1.);float R=sqrt(max(1.-hh*hh,0.)),w=min(1.-smoothstep(.98,1.08,hh),smoothstep(-.85,-.62,hh));
 return un(r,vec2(length(vec2(length(p.xz)-R-.13,p.y-hh))-.026*w+.05*(1.-w),1.));}` },

  // K promotes the pawn to a queen. A.x turns it, A.y lifts it.
  lumenquill: { steps: 90, step: 0.75, glsl: `
float tor(vec2 q,float R,float y,float r,float s){return length(vec2(q.x-R,(q.y-y)*s))-r;}
float cone(vec2 q,float y0,float y1,float r0,float r1){float t=clamp((q.y-y0)/(y1-y0),0.,1.);float r=mix(r0,r1,1.-(1.-t)*(1.-t));return max(q.x-r,max(y0-q.y,q.y-y1))*.8;}
vec2 scene(vec3 p){p.y-=A.y;p.xz*=rot(A.x);vec2 q=vec2(length(p.xz),p.y);
 float b=box2(q-vec2(0,-1.22),vec2(.62,.09),.06);b=smin(b,tor(q,.44,-1.06,.09,1.),.06);
 float pw=smin(cone(q,-1.05,.05,.42,.15),tor(q,.17,.06,.075,1.4),.05);pw=smin(pw,length(q-vec2(0,.40))-.345,.05);
 float w=TAU/8.,a=mod(atan(p.z,p.x)+w*.5,w)-w*.5;vec3 c=vec3(q.x*cos(a),q.y,q.x*sin(a));
 float body=smin(cone(q,-1.05,.58,.46,.17),tor(q,.19,.52,.07,1.5),.05);body=smin(body,tor(q,.17,.66,.05,1.5),.04);
 float cup=max(q.x-mix(.17,.42,smoothstep(.62,1.16,q.y)),max(.62-q.y,q.y-1.16))*.75;cup=max(cup,-(length(c-vec3(.44,1.20,0))-.115));cup=max(cup,-(length(q-vec2(0,1.36))-.31));
 return vec2(min(b,mix(pw,min(smin(body,cup,.04),length(q-vec2(0,1.15))-.125),K)),1.);}` },

  // A solid block with five thin strips of light that slide out of it. K opens it.
  billet: { steps: 90, step: 0.8, glsl: `
vec2 scene(vec3 p){p.y+=.34;float id=clamp(floor(p.x/.27+.5),-2.,2.);vec3 q=vec3(p.x-id*.27,p.yz);float b=box(p,vec3(.78),.07);
 b=max(b,-box(q-vec3(0,.42,0),vec3(.045,.72,.62),.02));
 float up=K*(.62+.26*sin(id*1.35+TIME*1.6));vec2 r=vec2(b,1.);for(int j=Z-1;j<2;j++){float k=clamp(id+float(j),-2.,2.);float u=K*(.62+.26*sin(k*1.35+TIME*1.6));r=un(r,vec2(box(p-vec3(k*.27,.16+u,0),vec3(.02,.50,.56),.012),6.));}
 return r;}` },

  // The Mandelbulb. K is the power.
  'glsl-stress': { steps: 84, step: 0.72, eps: 0.0022, shadow: 1, glsl: `
vec2 scene(vec3 p){p*=.92;vec3 z=p;float dr=1.,r=0.;for(int i=Z;i<5;i++){r=length(z);if(r>2.)break;float th=acos(clamp(z.y/r,-1.,1.))*K,ph=atan(z.z,z.x)*K,zr=pow(r,K);dr=pow(r,K-1.)*K*dr+1.;z=zr*vec3(sin(th)*cos(ph),cos(th),sin(th)*sin(ph))+p;}
 return vec2(.5*log(max(r,1e-4))*r/dr/.92,5.);}` },

  // A printed sheet. Cells rise near A.xy with strength A.z, and in a ring of radius A.w.
  'paper-drive': { steps: 80, step: 0.82, glsl: `
const vec2 G=vec2(17.,13.);const float C=.182;
float bit(vec2 c){vec2 a=c;if(c.x>10.)a.x=16.-c.x;if(a.x<6.&&a.y<6.&&(c.x<6.||c.x>10.)){float r=max(abs(a.x-2.),abs(a.y-2.));return r<.5||(r>1.5&&r<2.5)?1.:0.;}return step(.5,h21(c+3.3));}
vec2 cell(vec3 p,vec2 c){if(any(lessThan(c,vec2(0)))||any(greaterThanEqual(c,G)))return vec2(1e3,2.);float b=bit(c);vec2 x=(c-(G-1.)*.5)*C;
 float dm=length(x-A.xy),dr=abs(length(x)-A.w);float w=clamp(A.z*exp(-dm*dm*4.5)+.95*exp(-dr*dr*22.)*step(.001,A.w),0.,1.);w=w*w*(3.-2.*w)*b;
 float y=w*(.40+.55*h21(c+9.));vec3 q=p-vec3(x.x,y,x.y);q.xy*=rot(w*PI*.5*(h21(c+5.)>.5?1.:-1.));float s=mix(.5,.40,w)*C;return vec2(box(q,vec3(s,mix(.035,s,w),s),.012),b>.5?3.:2.);}
vec2 scene(vec3 p){p.y+=.28;float bb=box(p-vec3(0,.5,0),vec3(G.x*C*.5+.1,.62,G.y*C*.5+.1),0.);if(bb>.1)return vec2(bb+.02,2.);
 vec2 g=floor(p.xz/C+G*.5),r=vec2(1e3,2.);for(int i=Z;i<9;i++)r=un(r,cell(p,g+vec2(i%3,i/3)-1.));
 r=un(r,vec2(box(p+vec3(0,.05,0),vec3(G.x*C*.5+.10,.018,G.y*C*.5+.10),.01),2.));r.x=min(r.x,C*.9);return r;}` },

  // A camera lens with a five-blade iris. K is the opening.
  gigapixelcam: { steps: 88, step: 0.78, glsl: `
vec2 scene(vec3 p){float l=length(p.xy);vec2 r=vec2(box2(vec2(l-1.17,p.z),vec2(.085,.30),.05),1.);r=un(r,vec2(box2(vec2(l-1.03,p.z+.02),vec2(.055,.20),.02),3.));
 float g=atan(p.y,p.x)*36./TAU+A.x*3.,kn=box2(vec2(l-1.255,p.z+.04),vec2(.02,.12),.01);kn=max(kn,(abs(fract(g)-.5)-.28)*.12);r=un(r,vec2(kn,3.));
 r=un(r,vec2(length(p-vec3(0,0,-1.05))-1.02,3.));float d=1e3;
 for(int i=Z;i<5;i++){float a=float(i)*TAU/5.+K*1.5+.2;vec2 n=vec2(cos(a),sin(a)),t=vec2(-n.y,n.x),q=vec2(dot(p.xy,n),dot(p.xy,t));float z=p.z-.10-.085*q.y-.02*q.x;
  d=min(d,max(max(abs(z)*.97-.007,length(q-vec2(K+1.6,-.25))-1.6),l-1.));}
 return un(r,vec2(d,1.));}` },

  // Nine files, each a position and a rotation.
  siftai: { steps: 72, step: 0.9, glsl: `
vec2 scene(vec3 p){vec2 r=vec2(1e3,1.);for(int i=Z;i<9;i++){vec3 q=p-P[2*i].xyz;float l=length(q);if(l>.95){r=un(r,vec2(l-.72,1.));continue;}q=qrot(vec4(-P[2*i+1].xyz,P[2*i+1].w),q);
 float d=box(q,vec3(.37,.49,.035),.03);d=max(d,(q.x+q.y-.66)*.7071);for(int j=Z;j<3;j++){float g=box(vec3(q.x+(j==2?.09:0.),q.y-.06+.15*float(j),abs(q.z)-.035),vec3(j==2?.14:.23,.026,.014),.01);d=max(d,-g);}
 r=un(r,vec2(d,i%3==2?3.5:float(i%3)+1.));}return r;}` },
};
