// The ray marcher every object shares. Each scene supplies `vec2 scene(vec3 p)`:
// distance in x, material in y (1 chrome, 2 white, 3 black, 4 stone, 5 bone, 6 light).
export const VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;

export const frag = ({ glsl, steps = 80, step = 0.85, eps = 0.0016, shadow = 0 }) => `#version 300 es
precision highp float;precision highp int;
uniform vec2 CEN,ROT;uniform float UNIT,TIME,DARK,K,MELT,WOB,RADB,ALPHA;uniform vec3 SUN;uniform vec4 A;uniform vec4 P[117];uniform int N;
out vec4 o;
#define PI 3.14159265359
#define TAU 6.28318530718
#define DIST 9.
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float h11(float n){return fract(sin(n*127.1)*43758.5453);}
float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float box(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float box2(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
#define Z min(N,0)
vec2 un(vec2 a,vec2 b){return a.x<b.x?a:b;}
vec3 qrot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
${glsl}
float drop(vec3 p){return length(p)-.74-(.035+.10*WOB)*sin(3.*p.x+TIME*1.9)*sin(2.6*p.y+TIME*1.4)*sin(3.3*p.z-TIME*1.1);}
vec2 map(vec3 p){if(MELT>.996)return vec2(drop(p),1.);vec2 s=scene(p);if(MELT<.004)return s;return vec2(mix(s.x,drop(p),MELT),s.y);}
float sb(vec3 d,vec3 n,vec2 s,float e){n=normalize(n);float k=dot(d,n);if(k<=0.)return 0.;vec3 r=normalize(cross(abs(n.y)>.9?vec3(0,0,1):vec3(0,1,0),n)),u=cross(n,r);
 vec2 q=abs(vec2(dot(d,r),dot(d,u))/k)-s;return (1.-smoothstep(-e,e,q.x))*(1.-smoothstep(-e,e,q.y));}
float env(vec3 d){
 float top=sb(d,vec3(0,1,.35),vec2(1.7,.42),.1),L=sb(d,vec3(-1,.25,.5),vec2(.22,1.1),.06),R=sb(d,vec3(1,.1,.25),vec2(.3,.9),.08),S=sb(d,SUN,vec2(.13,1.2),.05);
 float sky=smoothstep(-.03,.05,d.y),back=smoothstep(-.35,-.98,d.z);
 float a=mix(mix(.20,.02,smoothstep(0.,-.8,d.y)),mix(.02,.34,smoothstep(0.,.9,d.y)),sky)+2.6*top+1.5*L+R+1.7*S+.75*back;
 float b=mix(mix(.03,.62,smoothstep(0.,-.9,d.y)),mix(.55,1.15,smoothstep(0.,.55,d.y)),sky)+1.4*top+.8*L+.9*S;
 b*=1.-.9*sb(d,vec3(.55,.5,.6),vec2(.16,1.3),.08);b*=(1.-.88*R)*mix(1.,.10,back);
 return mix(b,a,DARK);}
// Z (above) is always 0, but the compiler can't know that, so it keeps these loops as loops and compiles map() once per loop
vec3 nrm(vec3 p){vec3 n=vec3(0);for(int i=Z;i<4;i++){vec3 e=2.*vec3(((i+3)>>1)&1,(i>>1)&1,i&1)-1.;n+=e*map(p+e*${eps.toFixed(5)}).x;}return normalize(n);}
float occ(vec3 p,vec3 n){float s=0.,w=1.;for(int i=Z;i<3;i++){float h=.06+.085*float(i);s+=w*(h-map(p+n*h).x);w*=.72;}return clamp(1.-3.*s,0.,1.);}
float tone(float x){x=x*(x*2.51+.03)/(x*(x*2.43+.59)+.14);return pow(clamp(x,0.,1.),1./2.2);}
void main(){
 vec2 uv=(gl_FragCoord.xy-CEN)/UNIT;vec3 ro=vec3(0,0,DIST),rd=normalize(vec3(uv,-DIST));
 mat2 rx=rot(ROT.y),ry=rot(ROT.x),ix=rot(-ROT.y),iy=rot(-ROT.x);
 ro.yz*=rx;rd.yz*=rx;ro.xz*=ry;rd.xz*=ry;o=vec4(0);
 float b=dot(ro,rd),h=b*b-dot(ro,ro)+RADB*RADB;if(h<0.)return;h=sqrt(h);
 float t=max(0.,-b-h),end=-b+h,px=1.1/UNIT/DIST,al=1.,m=1.,k=1.;
 vec3 p=ro,n=vec3(0,0,1),r=rd,q=rd,O=ro,D=rd;
 for(int j=Z;j<2;j++){   // j 0: the object itself, j 1: what it reflects of itself
  bool hit=false;float near=1e3,tn=t,mn=1.;vec2 d=vec2(1);
  for(int i=Z;i<${steps};i++){d=map(O+D*t);float e=j==0?px*t:.012;if(d.x<e*.35){hit=true;break;}if(d.x/e<near){near=d.x/e;tn=t;mn=d.y;}t+=j==0?d.x*${step.toFixed(2)}:max(d.x,.012);if(t>end||(j==1&&i>21))break;}
  if(j==0&&!hit){al=1.-near;if(al<=0.)return;t=tn;d.y=mn;}   // soft edge from the closest miss
  if(j==1&&!hit)break;
  vec3 h=O+D*t,g=nrm(h);
  if(j==0){p=h;n=g;m=d.y;r=q=reflect(rd,n);O=p+n*.012;D=r;t=.03;end=3.;}
  else{q=reflect(r,g);k=d.y>2.5&&d.y<3.2?.06:d.y>5.5?1.6:.82;}
 }
 float fr=pow(1.-clamp(dot(-rd,n),0.,1.),5.),oc=occ(p,n);q.xz*=iy;q.yz*=ix;float refl=k*env(q);
 float chrome=m<1.5?1.:smoothstep(.0,.55,MELT);
 float metal=refl*mix(.92,1.,fr)*mix(.5,1.,oc);
 vec3 nw=n;nw.xz*=iy;nw.yz*=ix;vec3 l=normalize(vec3(-.45,.8,.55)+.35*vec3(SUN.x,0,0));float dif=max(dot(nw,l),0.);
 ${shadow ? 'vec3 lo=l;lo.yz*=rx;lo.xz*=ry;float s=1.,ts=.04;for(int i=Z;i<12;i++){float e=map(p+n*.01+lo*ts).x;s=min(s,8.*e/ts);ts+=clamp(e,.04,.25);if(s<.02)break;}dif*=clamp(s,0.,1.);' : ''}
 float alb=m<2.5?.86:m<3.2?.018:m<3.8?.17:m<4.5?mix(.10,.62,DARK):.80,bone=m>4.5&&m<5.5?1.:0.;
 float rim=pow(1.-abs(dot(n,-rd)),3.),amb=(.30+.30*nw.y)*oc+.22*max(nw.z*.4-nw.x*.2,0.)*oc;
 float matte=alb*(1.15*dif+amb*mix(1.,oc*1.3,bone)+DARK*.35*rim*oc)+(1.-bone)*(.045+.75*fr)*refl*oc;
 if(m>5.5){vec3 g=p;matte=abs(n.x)>.7?mix(.16,1.05,smoothstep(.1,1.25,g.y))+.5*fr:mix(1.6,.9,1.-DARK);if(abs(n.x)>.7)matte*=mix(.62,1.,DARK);}
 o=vec4(vec3(tone(mix(matte,metal,chrome)*.9)),1.)*al*ALPHA;
}`;
