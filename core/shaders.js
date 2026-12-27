// 着色：玻璃（薄壁＋实心杯脚）、香槟、桌布和酒渍、溅出来的酒珠和玻璃渣
import { H, BOWL, R, bowlR, PROFILE } from './glass.js';
const COMMON = `precision highp float;
uniform sampler2D env; uniform float time,flash;
vec3 envS(vec3 d){ vec2 uv=vec2(atan(d.z,d.x)*.1591549+.5, acos(clamp(d.y,-1.,1.))*.3183099); vec3 c=texture2D(env,uv).rgb; return c*c*5.; }
vec3 tone(vec3 x){ x=max(x,0.); return sqrt(1.-exp(-x*1.25)); }
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
`;
// ---------- 整只的杯子：背面玻璃 → 酒 → 正面玻璃，一次画完一只，由远到近 ----------
export const GLASS_V = `precision highp float;
attribute vec3 position, normal; attribute vec4 kind; attribute vec4 iA,iB,iC,iD;
uniform mat4 viewProj; uniform vec3 eye;
varying vec3 vN,vV,vL; varying vec4 vK; varying float vFill,vSeed,vDim;
float bowl(float y){ return ${(R - 0.07).toFixed(3)}*pow(clamp((y-${BOWL.toFixed(2)})/${(H - BOWL).toFixed(2)},0.,1.),.36); }
void main(){ vec3 p=position,n=normal; vFill=iD.z; vSeed=fract(iD.w); vDim=1.-floor(iD.w)*.095; float show=1.;
 if(kind.x>.5&&kind.x<2.5){ // 酒面随杯子晃：杯身坐标里的一块斜面
  float a=position.x,t=position.y; vec2 d=vec2(cos(a),sin(a)); float top=${(BOWL + 0.15).toFixed(2)}+iD.z*4.1; float y=mix(${(BOWL + 0.12).toFixed(2)},top,kind.x>1.5?1.:t); float r=bowl(y); if(kind.x>1.5) r*=t;
  float lean=clamp(dot(iD.xy,d*r),-1.6,1.6); y+=lean*(kind.x>1.5?1.:t*t); y=min(y,${(H - 0.1).toFixed(2)}); if(kind.x<1.5) r=bowl(y); p=vec3(d.x*r,y,d.y*r);
  n=kind.x>1.5?normalize(vec3(-iD.x,1.,-iD.y)):normalize(vec3(d.x,-.75+.5*t,d.y)); show=step(.03,iD.z); }
 vL=p; vec4 q=vec4(p*show,1.); vec3 w=vec3(dot(iA,q),dot(iB,q),dot(iC,q)); vN=vec3(dot(iA.xyz,n),dot(iB.xyz,n),dot(iC.xyz,n)); vV=eye-w; vK=kind; gl_Position=viewProj*vec4(w,1.); }`;
export const GLASS_F = COMMON + `
varying vec3 vN,vV,vL; varying vec4 vK; varying float vFill,vSeed,vDim; uniform float glow,pink;
void main(){ float k=vK.x; bool front=gl_FrontFacing; if(k<.5&&front) discard; if(k>2.5&&!front) discard; if(k>.5&&k<1.5&&!front) discard;
 vec3 V=normalize(vV),N=normalize(vN); if(dot(N,V)<0.) N=-N; float nv=clamp(dot(N,V),0.,1.); vec3 c; float a;
 if(k<.5||k>2.5){ float solid=vK.y,rim=vK.z; float fr=.045+.955*pow(1.-nv,5.); float wall=1.-exp(-mix(.045,.42,solid)/max(nv,.05));
  vec3 refl=envS(reflect(-V,N))*fr*(front?1.7:.9); vec3 T=normalize(-V-N*mix(.35,1.25,solid)*(.35+.65*nv)); vec3 thru=envS(T)*mix(vec3(.94,1.,.97),vec3(1.,.93,.80),.4);
  float inB=smoothstep(8.9,9.8,vL.y)*step(.03,vFill)*(1.-smoothstep(12.6,13.4,vL.y));
  c=refl*1.25+thru*wall*mix(.70,.95,solid)+vec3(1.,.45,.09)*wall*inB*.55*glow; a=wall*mix(.40,.30,solid)+fr*.25; c+=vec3(1.,.82,.58)*solid*smoothstep(7.8,7.,vL.y)*smoothstep(.7,1.6,vL.y)*(.025+.10*pow(nv,8.));
  float edge=smoothstep(.42,.05,nv); c+=(vec3(.95,.86,.72)*mix(.13,.10,solid)+vec3(.55,.62,.75)*flash)*edge; // 玻璃边上一圈亮线
  c+=vec3(1.,.93,.80)*rim*(.30+.55*pow(max(0.,dot(reflect(-V,N),normalize(vec3(-.45,.75,.5)))),6.)); a=max(a,rim*.35); if(!front) { c*=.62; a*=.62; }
 } else if(k<1.5){ // 杯肚里的酒：像一颗金色的凸透镜，把周围的灯倒过来聚在里面
  float u=clamp((vL.y-9.2)/max(.4,vFill*4.1),0.,1.); vec3 L=normalize(vec3(-V.x*.9-N.x*1.25,-V.y*.4-N.y*1.35+.10,-V.z+N.z*.35)); vec3 e=envS(L);
  float path=.35+2.0*nv; vec3 absb=exp(-mix(vec3(.08,.62,2.5),vec3(.06,1.05,.95),pink)*path*.62); c=e*absb*2.1+mix(vec3(1.,.41,.055),vec3(1.,.27,.21),pink)*(.20+.24*u+.42*pow(1.-nv,2.)-.50*pow(1.-nv,6.))*glow; c*=.62+.38*smoothstep(0.,.35,u+nv*.6); c+=mix(vec3(1.,.55,.13),vec3(1.,.38,.32),pink)*pow(1.-u,2.5)*.42*glow;
  c+=envS(reflect(-V,N))*(.03+.6*pow(1.-nv,5.));
  float th=atan(vL.z,vL.x)*7.; float col=floor(th); float h=hash(vec2(col,vSeed*91.)); float y=vL.y*1.5-time*(.9+h*1.3)-h*7.; float row=floor(y); vec2 f=vec2(fract(th)-.5-.2*(hash(vec2(row,h))-.5),(fract(y)-.5)*.62); float bub=smoothstep(.17,.05,length(f))*step(.42,hash(vec2(row,col+vSeed*17.))); c+=vec3(1.,.72,.34)*bub*.42*glow; a=.90;
 } else { // 酒面
  float r=length(vL.xz)/4.6; float fr=.04+.96*pow(1.-nv,5.); c=mix(mix(vec3(1.,.44,.07),vec3(1.,.58,.16),r*r),vec3(1.,.36+.14*r,.30+.10*r),pink)*(.52+.34*r)*glow; c+=envS(reflect(-V,N))*fr*1.5; float fo=hash(floor(vL.xz*5.5)+floor(vSeed*40.)); c+=vec3(1.,.80,.44)*(smoothstep(.82,.97,r)*.42+step(.90,fo)*.16*step(.35,r)); a=.80; if(!front) a=.62;
 }
 c*=vDim*vDim; a=clamp(a,0.,1.); gl_FragColor=vec4(tone(c)*clamp(a+(k<.5||k>2.5?.34:.10),0.,1.),a); }`;
// ---------- 碎片 ----------
export const SHARD_V = `precision highp float;
attribute vec3 position, normal; attribute vec4 kind; attribute vec4 iA,iB,iC; attribute float iE; uniform mat4 viewProj; uniform vec3 eye; varying vec3 vN,vV; varying vec4 vK; varying float vH;
void main(){ vec4 q=vec4(position,1.); vec3 w=vec3(dot(iA,q),dot(iB,q),dot(iC,q)); vN=vec3(dot(iA.xyz,normal),dot(iB.xyz,normal),dot(iC.xyz,normal)); vV=eye-w; vK=kind; vH=iE; gl_Position=viewProj*vec4(w,1.); }`;
export const SHARD_F = COMMON + `
varying vec3 vN,vV; varying vec4 vK; varying float vH; uniform float fg;
void main(){ vec3 V=normalize(vV),N=normalize(vN); if(dot(N,V)<0.) N=-N; float nv=clamp(dot(N,V),0.,1.),solid=vK.y,edge=smoothstep(.72,1.,vK.z); float fr=.05+.95*pow(1.-nv,5.),wall=1.-exp(-mix(.10,.45,solid)/max(nv,.06));
 vec3 body=envS(normalize(-V-N*mix(.4,1.25,solid)))*vec3(1.,.86,.62)*.62+vec3(.075,.045,.018)+vec3(1.,.88,.70)*(edge*.42+smoothstep(.40,.05,nv)*.14); vec3 rf=envS(reflect(-V,N)); float sh=.50+.50*vH; vec3 sp=rf*fr*1.2*sh+max(rf-1.5,0.)*(.10+1.1*step(.72,vH)); body*=sh; float top=smoothstep(.55,.95,vH); float a=clamp(wall*.60+fr*.30+edge*(.18+.50*top),.05,.88)*(.34+.66*vH*vH+.15*solid); sp*=.35+1.3*top; if(fg>.5){ float dk=max(edge*.9,smoothstep(.42,.05,nv)); body=mix(body*.7+vec3(.20,.17,.125),vec3(.105,.045,.012),dk); a=clamp(.27+.62*dk+.16*solid,0.,.90); sp+=vec3(1.,.97,.92)*(pow(max(0.,dot(reflect(-V,N),normalize(vec3(-.3,.7,.62)))),26.)*2.6); }   // 迎面飞来的：亮背景前的玻璃，边是暗的，面上一道白光
 gl_FragColor=vec4(tone(body)*a+tone(sp)*.72,a); }`;
// ---------- 桌面：白桌布、塔底的影子和金色光斑、洒上去的酒 ----------
export const TABLE_V = `precision highp float; attribute vec3 position, normal; uniform mat4 viewProj; varying vec3 vP,vN; uniform float radius; void main(){ vP=position*vec3(radius,radius/61.,radius); vN=normal; gl_Position=viewProj*vec4(vP,1.); }`;
export const TABLE_F = COMMON + `
uniform sampler2D cloth, wet; uniform vec3 eye; uniform float stand, radius, yaw, half_, pink; uniform vec4 signP; varying vec3 vP,vN;
float box(vec2 p,float b){ vec2 d=abs(p)-b; return length(max(d,0.))+min(max(d.x,d.y),0.); }
vec2 vor(vec2 p){ vec2 n=floor(p),f=fract(p); float a=8.,b=8.; for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){ vec2 g=vec2(float(i),float(j)); vec2 o=vec2(hash(n+g),hash(n+g+7.3)); o=.5+.42*sin(time*.5+6.28*o); float d=length(g+o-f); if(d<a){b=a;a=d;} else if(d<b) b=d; } return vec2(a,b); }
void main(){ vec3 V=normalize(eye-vP); vec3 c;
 if(vN.y>.5){ float g=texture2D(cloth,vP.xz/92.+.5).r; vec2 q=vP.xz; float cs=cos(yaw),sn=sin(yaw); q=vec2(q.x*cs-q.y*sn,q.x*sn+q.y*cs); float d=box(q,half_);
  float lit=.62*exp(-dot(vP.xz,vP.xz)/(1.935*radius*radius))+.30+flash*.10; c=vec3(1.10,.74,.45)*pow(g*1.13,1.9)*lit;
  float sh=(1.-smoothstep(-6.,15.,d)); c*=1.-.62*sh*stand; vec2 v=vor(q*.34+.35*sin(q.yx*.21)); float ca=pow(1.-smoothstep(0.,.62,v.y-v.x),1.6); c+=mix(vec3(1.,.46,.09),vec3(1.,.36,.22),pink)*(ca*.13+.10)*(1.-smoothstep(-4.,24.,d))*smoothstep(-34.,-2.,d)*stand; { vec2 k=(vP.xz-signP.xy-vec2(0.,-2.5))/vec2(signP.z*.56,signP.z*.17); c*=1.-.50*exp(-dot(k,k)*dot(k,k)*.8)*signP.w; }
  vec2 w=texture2D(wet,vP.xz/(radius*2.0984)+.5).rg; float m=smoothstep(.10,.42,w.r); vec3 stain=c*mix(vec3(.74,.45,.15),vec3(.80,.36,.32),pink); c=mix(c,stain,m*.92); float rim=smoothstep(.06,.20,w.r)*(1.-smoothstep(.20,.50,w.r)); c*=1.-rim*.20; float pool=smoothstep(.55,1.1,w.r); vec3 N=normalize(vec3((g-.8)*.6,1.,(g-.8)*.4)); c=mix(c,c*vec3(.88,.70,.42),pool*.7)+envS(reflect(-V,N))*(m*.10+pool*.30);
  c*=1.-smoothstep(radius-3.,radius,length(vP.xz))*.10;
 } else { // 垂下来的桌布：一道一道的褶
  float t=atan(vP.z,vP.x); float dn=clamp(-vP.y/60.,0.,1.); float f=sin(t*34.+1.4*sin(t*7.))*.6+sin(t*57.+2.)*.25; float s=.5+.42*f*(.35+.65*smoothstep(0.,.25,dn)); c=vec3(.92,.58,.34)*mix(.045,.32,s)*(1.-.80*dn)*(.55+.45*smoothstep(-.9,.9,vN.z)); c*=.72+.28*smoothstep(0.,.05,dn); }
 gl_FragColor=vec4(tone(c),1.); }`;
// ---------- 酒珠和玻璃渣：落点提前算好，全部由显卡推着走 ----------
export const DROP_V = `precision highp float;
attribute vec2 position; attribute vec4 iP,iQ,iR; uniform mat4 viewProj; uniform vec3 camX,camY; uniform float sim,radius,px; varying vec2 vU; varying vec4 vS;
void main(){ float t=sim-iP.w,life=iR.x,kind=iR.y,size=iR.z; vS=vec4(kind,iR.w,0.,0.); vU=position; if(t<0.||t>life){ gl_Position=vec4(2.,2.,2.,1.); return; }
 float g=981.; vec3 v=iQ.xyz; vec3 p=iP.xyz+v*t; p.y-=.5*g*t*t; vec3 vel=vec3(v.x,v.y-g*t,v.z); float disc=v.y*v.y+2.*g*max(iP.y-.15,0.); float th=(v.y+sqrt(disc))/g; vec2 land=iP.xz+v.xz*th; bool on=dot(land,land)<radius*radius; float fade=1.;
 if(on&&t>th){ if(kind<.5){ gl_Position=vec4(2.,2.,2.,1.); return; } // 酒珠落到桌布上就没了，变成酒渍
  float u=t-th,vy=(g*th-v.y)*.34,ue=2.*vy/g; vec2 xz=land+v.xz*.35*min(u,ue+.12); p=vec3(xz.x,u<ue?.15+vy*u-.5*g*u*u:.15,xz.y); vel=u<ue?vec3(v.x*.35,vy-g*u,v.z*.35):vec3(0.); fade=1.-smoothstep(life*.55,life,t); }
 vec3 d=vel*.0085; if(kind>.5) d*=0.; float l=length(d); vec3 cx=camX,cy=camY; vec2 s=vec2(size); vec2 sd=vec2(dot(d,camX),dot(d,camY)); float sl=length(sd); vec2 dir=sl>.001?sd/sl:vec2(0.,1.); vec2 o=vec2(position.x*dir.y+position.y*dir.x,-position.x*dir.x+position.y*dir.y)*size; o=mix(o,o*vec2(1.),0.)+dir*position.y*min(sl,size*3.2);
 vS.z=fade; vS.w=t; gl_Position=viewProj*vec4(p+camX*o.x+camY*o.y,1.); }`;
export const DROP_F = COMMON + `
varying vec2 vU; varying vec4 vS; uniform float pink;
void main(){ float r=length(vU); if(r>1.) discard; if(vS.x<.5){ float z=sqrt(1.-r*r); float hi=pow(max(0.,dot(normalize(vec3(vU,z)),normalize(vec3(-.4,.65,.6)))),24.); vec3 c=mix(vec3(1.,.36,.045)*1.0,vec3(1.,.27,.02)*.55,smoothstep(.3,1.,r)); c+=vec3(1.,.50,.13)*smoothstep(.2,-.9,vU.y)*.9+vec3(1.,.95,.85)*hi*2.6; float a=(1.-smoothstep(.45,1.,r))*.62; if(vS.x>.1){ c=mix(vec3(.96,.35,.03),vec3(.36,.10,.01),smoothstep(.30,.9,r))+vec3(1.,.60,.18)*smoothstep(.0,-.9,vU.y)*.45+vec3(1.,.96,.88)*hi*3.; a=(1.-smoothstep(.66,1.,r))*(.78+.2*hi); } if(pink>.5) c=mix(c,vec3(c.r,c.g*.72,c.g*.62+c.b*.5),.9); gl_FragColor=vec4(tone(c)*a,a); }
 else { float tw=pow(.5+.5*sin(vS.y*60.+vS.w*(14.+vS.y*22.)),7.); vec2 q=abs(vU); float a=(exp(-r*r*9.)+.5*exp(-q.x*14.-q.y*3.)+.5*exp(-q.y*14.-q.x*3.))*(1.-smoothstep(.75,1.,r))*vS.z*(.10+1.0*tw); gl_FragColor=vec4(vec3(1.,.94,.82)*a,a*.3); } }`;
// ---------- 杯口上一闪一闪的星光 ----------
export const STAR_V = `precision highp float; attribute vec2 position; attribute vec4 iP; uniform mat4 viewProj; uniform vec3 camX,camY; uniform float time,stand; varying vec2 vU; varying float vA; void main(){ float t=time*.42+iP.w*7.; float k=floor(t),f=fract(t); float on=step(.42,fract(sin(k*12.9+iP.w*78.2)*437.5)); vA=on*sin(f*3.14159)*sin(f*3.14159)*stand; vU=position; float s=(3.2+3.4*fract(iP.w*13.7))*(.55+.45*vA); gl_Position=viewProj*vec4(iP.xyz+(camX*position.x+camY*position.y)*s,1.); gl_Position.z-=.02*gl_Position.w; }`;
export const STAR_F = `precision highp float; varying vec2 vU; varying float vA; void main(){ vec2 u=abs(vU); float c=exp(-dot(vU,vU)*26.)*.9+exp(-u.x*34.)*exp(-u.y*4.6)*.75+exp(-u.y*34.)*exp(-u.x*4.6)*.75; c*=(1.-smoothstep(.7,1.,max(u.x,u.y)))*vA; gl_FragColor=vec4(vec3(1.,.93,.78)*c,0.); }`;
// ---------- 背景、贴片 ----------
export const BG_V = `precision highp float; attribute vec2 position; uniform vec4 fit; varying vec2 vU; void main(){ vU=(position*.5)*fit.xy+.5+fit.zw; gl_Position=vec4(position,.9999,1.); }`;
export const BG_F = `precision highp float; uniform sampler2D map; uniform float dim,time,flash; varying vec2 vU; void main(){ vec3 c=texture2D(map,vU).rgb*(1.+flash*.22); float tw=.94+.06*sin(time*.9+vU.x*9.+vU.y*5.); gl_FragColor=vec4(c*dim*tw,1.); }`;
// 牌子：立在桌上，碰一下跳一下，翻过来变成计价牌。turn 是翻的角度，hop 是跳多高
export const CARD_V = `precision highp float; attribute vec2 position; uniform mat4 viewProj; uniform vec4 signP; uniform vec4 pose; varying vec2 vU; varying float vS; void main(){ vU=vec2(position.x*.5+.5,1.-position.y); float w=signP.z,h=w*.625,c=cos(pose.x),s=sin(pose.x); float x=position.x*.5*w,y=position.y*h; vec2 r=vec2(x*cos(pose.z)-y*sin(pose.z),x*sin(pose.z)+y*cos(pose.z)); vec3 p=vec3(signP.x+r.x*c,.3+r.y+pose.y+abs(sin(pose.z))*w*.5,signP.y-position.y*h*.17+r.x*s); vS=c; gl_Position=viewProj*vec4(p,1.);  gl_Position.z-=.02*gl_Position.w; }`;
export const CARD_F = `precision highp float; uniform sampler2D map; uniform float flash; varying vec2 vU; varying float vS; void main(){ gl_FragColor=vec4(texture2D(map,vU).rgb*(.94-.12*vU.y)*(.45+.55*vS)*(1.+flash*.1),1.); }`;
// ---------- 宾客：离线算好的 8 个人 × 7 个姿势，两个姿势之间化过去 ----------
export const CROWD_V = `precision highp float; attribute vec2 position; attribute vec4 iP,iQ,iR; uniform mat4 viewProj; varying vec2 vU; varying vec4 vQ; varying vec2 vD;
void main(){ float y=mix(-92.,116.,position.y),up=clamp((y+12.)/128.,0.,1.); vec3 p=vec3(iP.x+position.x*46.+iP.w*up*up,y+iP.y*smoothstep(-30.,70.,y)+iR.y*up,iP.z); vU=vec2(position.x*.5*iR.x+.5,(116.-y)/128.); vQ=iQ; vD=vec2(iR.z,iR.w); gl_Position=viewProj*vec4(p,1.); }`;
export const CROWD_F = `precision highp float; uniform sampler2D map,mapA; uniform float flash,stand; varying vec2 vU; varying vec4 vQ; varying vec2 vD;
void main(){ vec2 u=vec2(clamp(vU.x,.012,.988),clamp(vU.y,.006,.975)); vec2 a=vec2((vQ.x+u.x)/8.,(vQ.y+u.y)/7.),b=vec2(a.x,(vQ.z+u.y)/7.); float x=texture2D(mapA,a).r,y=texture2D(mapA,b).r; float al=mix(x,y,vQ.w); if(al<.02) discard; vec3 c=mix(texture2D(map,a).rgb*x,texture2D(map,b).rgb*y,vQ.w);
 float k=vD.x*(.80+.20*stand)*(1.-.75*smoothstep(.86,1.5,vU.y))*(1.+flash*.5); c=c*vec3(.98,.84,.70)*k+al*vec3(.055,.028,.015)*(1.-vD.x*.8); float ft=1.-smoothstep(1.12,1.58,vU.y); gl_FragColor=vec4(c,al)*ft; }`;
// 手机闪光灯
export const FLASH_V = `precision highp float; attribute vec2 position; attribute vec4 iP; uniform mat4 viewProj; varying vec2 vU; varying float vA; void main(){ vU=position; vA=iP.w; vec4 p=viewProj*vec4(iP.xyz,1.); vec4 q=viewProj*vec4(iP.xyz+vec3(position*(16.+22.*iP.w),0.),1.); gl_Position=iP.w<.02?vec4(2.,2.,2.,1.):q; }`;
export const FLASH_F = `precision highp float; varying vec2 vU; varying float vA; void main(){ vec2 u=abs(vU); float r=length(vU); float c=exp(-r*r*70.)*1.6+exp(-r*r*9.)*.34+exp(-u.x*30.)*exp(-u.y*5.)*.55+exp(-u.y*30.)*exp(-u.x*4.)*.75; c*=(1.-smoothstep(.7,1.,r))*vA; gl_FragColor=vec4(vec3(.92,.96,1.)*c,0.); }`;
// ---------- 账单：从牌子上打印出来的一条纸，飞到眼前，啪地盖章 ----------
export const BILL_V = `precision highp float; attribute vec2 position; uniform vec4 box,mo; uniform vec2 scr; uniform float sh,time; varying vec2 vU,vB; varying float vN;
void main(){ float pr=max(mo.x,.001),t=position.y,L=pr*box.w*mo.z,w=box.z*mo.z; vec2 p=vec2(position.x*.5*w*(1.+.10*sh),t*L); float R=box.w*.15*mo.z*mo.w+1.,k=clamp(1.-(1.-t)*L/R,0.,1.); p.y-=k*k*R*.52; vN=k; p.x+=sin(t*2.4+time*1.6)*w*.010*t; if(sh>.5) p.y+=(t-.5)*w*.10;
 float c=cos(mo.y),s=sin(mo.y); vec2 o=vec2(0.,L*.5); p-=o; p=vec2(p.x*c-p.y*s,p.x*s+p.y*c)+o; if(sh>.5) p+=vec2(.035,-.045)*w; vU=vec2(position.x*.5+.5,(1.-t)*pr); vB=vec2(position.x,t*2.-1.); gl_Position=vec4((box.x+p.x)/scr.x*2.-1.,1.-(box.y-p.y)/scr.y*2.,0.,1.); }`;
export const BILL_F = `precision highp float; uniform sampler2D map,ink; uniform vec4 mo; uniform vec4 st; uniform float sh,time,flash; varying vec2 vU,vB; varying float vN;
float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
void main(){ if(sh>.5){ vec2 d=smoothstep(vec2(1.),vec2(.80,.88),abs(vB)); gl_FragColor=vec4(0.,0.,0.,d.x*d.y*.46*st.w); return; }
 float z=abs(fract(vU.x*24.)-.5)*.016; if(vU.y<z||vU.y>mo.x-z) discard; vec3 c=texture2D(map,vU).rgb; c=mix(vec3(1.),c,1.-step(.89,vU.y)*step(vU.y,.965)*(.34+.34*sin(time*4.5)));
 vec3 paper=vec3(.985,.955,.895)*(1.-.025*h2(floor(vU*vec2(256.,384.)))); c*=paper*(1.-.42*vN*vN)*(.93+.07*sin(vU.y*5.+1.)); c*=1.-.10*smoothstep(.35,.5,abs(vU.x-.5));
 vec2 q=(vU-vec2(.795,.800))*vec2(512.,768.); float a=-.20; q=vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a))/(vec2(186.,116.)*st.y)+.5; if(st.x>.01&&q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){ float i=1.-texture2D(ink,q).g; i*=.62+.38*smoothstep(.12,.42,h2(floor(q*vec2(90.,56.)))); c=mix(c,c*vec3(.86,.10,.08),i*st.x*.86); }
 gl_FragColor=vec4(c*(1.+flash*.06),1.); }`;
