'use strict';
// GLSL shared by the sky dome and the lake: the lake reflects the same sky function,
// so the planet, rings, clouds and aurora all appear in the water.
// These shaders work directly in display (sRGB) colour.
const GLSL_SKY = `
uniform vec3 uSun,uZen,uHor,uGlow,uFogC,uCloudL,uCloudD;
uniform float uTime,uNight,uCloud,uAurora,uFlash,uBow,uHaze;
float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float hs3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<OCT;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.;a*=.5;}return s;}
const vec3 PL=vec3(.3336,.4170,-.8455);      // big ringed planet
const vec3 MO=vec3(-.5236,.6283,-.5760);     // small moon
const vec3 LT=vec3(-.7894,.4298,.4386);      // light that shapes them
const vec3 AX=vec3(.2962,.8464,.4425);       // ring axis

vec3 sky(vec3 d){
  d.y=max(d.y,.0); d=normalize(d);
  float h=d.y;
  vec3 base=mix(uHor,uZen,pow(smoothstep(0.,.75,h),.62));
  float sd=max(dot(d,uSun),0.);
  float low=1.-smoothstep(0.,.5,h);
  base=mix(base,uGlow,clamp(pow(sd,5.)*.55*(.3+.7*low),0.,1.));
  vec3 col=base;
  // stars and the galaxy band
  if(uNight>.02){
    float bnd=dot(d,normalize(vec3(.75,.45,.42)));
    float mw=exp(-bnd*bnd*16.);
    float dust=fbm(d.xz*4.+d.y*3.);
    col+=uNight*mw*(vec3(.20,.34,.40)*dust+vec3(.36,.18,.16)*dust*dust*1.4);
    for(int k=0;k<2;k++){
      vec3 q=d*(k==0?95.:190.),c=floor(q);float r=hs3(c+float(k)*17.);
      float on=step(k==0?.985:.975-.03*mw,r);
      float g=length(fract(q)-.5);
      float tw=.65+.35*sin(uTime*(1.+4.*fract(r*91.))+r*600.);
      col+=on*uNight*tw*smoothstep(.42,.0,g)*mix(vec3(.75,.92,1.),vec3(1.,.82,.7),fract(r*331.));
    }
  }
  // sun
  float up=smoothstep(-.12,.02,uSun.y);
  col+=up*(smoothstep(.99935,.9996,sd)*vec3(1.,.9,.7)+pow(sd,350.)*.45*uGlow+pow(sd,40.)*.13*uGlow);
  // moon
  float show=mix(.55,1.,uNight);
  {float R=.052,b=dot(d,MO),D=b*b-1.+R*R;
   if(D>0.&&b>0.){vec3 n=(d*(b-sqrt(D))-MO)/R;float l=smoothstep(-.05,.8,dot(n,LT));
    float cr=.72+.4*fbm(n.xy*3.+n.z);col=mix(col,mix(base,vec3(.93,.95,.9)*cr,l*show),smoothstep(0.,.0006,D));}}
  // ringed planet
  {float R=.235,b=dot(d,PL),D=b*b-1.+R*R,t=9.;
   if(D>0.&&b>0.){t=b-sqrt(D);vec3 n=(d*t-PL)/R;float la=dot(n,AX);
    float w=ns(vec2(la*5.,dot(n,vec3(2.,0.,1.))*1.2+uTime*.01));
    float bd=ns(vec2(la*13.+w*1.5,3.)),b2=ns(vec2(la*31.+w*2.5,9.));
    vec3 pc=mix(vec3(.96,.62,.47),vec3(1.,.89,.74),bd);
    pc=mix(pc,vec3(.36,.66,.66),smoothstep(.52,.95,b2)*.55);
    pc=mix(pc,vec3(.45,.72,.74),smoothstep(.55,1.,abs(la))*.6);
    float l=smoothstep(-.18,.85,dot(n,LT));
    float rim=pow(1.-max(dot(n,-d),0.),3.);
    pc+=rim*vec3(.35,.6,.6)*l;
    col=mix(col,mix(base,pc,l*show),smoothstep(0.,.0025,D));}
   float a=dot(d,AX),tr=dot(PL,AX)/a;
   if(tr>0.){vec3 q=d*tr-PL;float rr=length(q)/R;
    float al=smoothstep(1.32,1.38,rr)*(1.-smoothstep(2.2,2.32,rr));
    if(al>0.&&!(tr>t)){
     al*=.25+.75*ns(vec2(rr*16.,2.));al*=1.-.85*smoothstep(.03,.0,abs(rr-1.86));
     float s=dot(q,LT);float sh=s<0.?smoothstep(R*.93,R*1.04,length(q-LT*s)):1.;
     col=mix(col,mix(vec3(1.,.84,.7),vec3(.72,.9,.88),smoothstep(1.4,2.2,rr))*mix(.25,1.,sh),al*show*.85);}}}
  // orbital ring built by people: a thin lit line from horizon to horizon
  {float o=dot(d,vec3(.2504,.6009,.7591));
   float ln=smoothstep(.0042,.0022,abs(o));float s=atan(d.y,dot(d,vec3(-.9497,0.,.3133)));
   col=mix(col,mix(vec3(.93,.97,.95),vec3(.5,.7,.72),uNight),ln*.55);
   col+=ln*step(.9,fract(s*46.))*uNight*vec3(1.,.75,.5);}
  // aurora curtains
  if(uAurora>.01){
    vec3 au=vec3(0.);
    for(int i=0;i<AUR;i++){float f=float(i)/float(AUR);
      vec2 p=d.xz/(h+.16)*(1.+f*.75);
      float v=ns(vec2(p.x*1.1+ns(p*.8+uTime*.03)*2.2,p.y*.55+uTime*.02));
      float c=pow(max(1.-abs(v-.5)*7.,0.),2.);
      c*=.55+.45*ns(vec2(p.x*11.,p.y*7.+uTime*.5));
      au+=c*mix(vec3(.12,1.,.62),vec3(1.,.32,.55),f*f)*(1.-f);}
    col+=au*uAurora*(5./float(AUR))*smoothstep(.02,.28,h)*(.15+.85*uNight)*.62;
  }
  // rainbow opposite the sun
  if(uBow>.01){float an=degrees(acos(clamp(dot(d,-uSun),-1.,1.)));float x=(an-39.5)/4.;
    float m=smoothstep(0.,.25,x)*smoothstep(1.,.75,x);
    col+=m*uBow*.26*clamp(vec3(1.5-abs(x-1.)*4.,1.3-abs(x-.5)*4.,1.4-abs(x-.1)*4.)+.1,0.,1.);}
  // clouds
  vec2 cu=d.xz/(h+.14);
  cu=cu*.95+uTime*vec2(.012,.005);
  float f=fbm(cu),th=mix(.74,.12,uCloud);
  float c=smoothstep(th,th+.27,f)*smoothstep(.0,.13,h);
  if(c>.001){float f2=fbm(cu+uSun.xz*.16+.04);
    float li=clamp((f-f2)*3.2+.55-.3*uCloud*c,0.,1.);
    vec3 cc=mix(uCloudD,uCloudL,li)+uGlow*pow(sd,6.)*.22*(1.-uCloud)*up;
    cc+=uFlash*.55*vec3(.8,.95,1.)*(.4+f);
    col=mix(col,cc,c*mix(.86,.98,uCloud));}
  col+=uFlash*.1;
  col=mix(uFogC,col,smoothstep(0.,uHaze,h+.004));
  return clamp(col,0.,1.);
}`;

const SKY_VERT = `varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`;
const SKY_FRAG = GLSL_SKY + `varying vec3 vD;void main(){vec3 c=sky(normalize(vD));
  c+=(hs(gl_FragCoord.xy)-.5)/255.*1.5;gl_FragColor=vec4(c,1.);}`;

const WATER_VERT = `varying vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
const WATER_FRAG = GLSL_SKY + `
uniform sampler2D uH;uniform float uSize,uGrid,uRain,uWind,uFogD,uLight;varying vec3 vW;
vec2 drop(vec2 p,float k){vec2 i=floor(p),f=fract(p)-.5;float r=hs(i+k);float t=fract(uTime*(.9+r*.5)+r*7.);
  vec2 o=f-(vec2(hs(i+3.+k),hs(i+9.+k))-.5)*.5;float l=length(o)+1e-4;
  return o/l*sin((l-t*.45)*60.)*smoothstep(.05,.0,abs(l-t*.45))*(1.-t)*step(r,.75);}
void main(){
  vec3 V=vW-cameraPosition;float dist=length(V);V/=dist;
  float dep=-texture2D(uH,((vW.xz/uSize+.5)*uGrid+.5)/(uGrid+1.)).r;
  if(dep<-.35)discard;
  float am=(.5+uWind*.5)/(1.+dist*.018);
  vec2 p=vW.xz,n=vec2(0.);
  n+=vec2(.8,.3)*cos(dot(p,vec2(.8,.3))*1.1+uTime*1.1)*.035;
  n+=vec2(-.4,.9)*cos(dot(p,vec2(-.4,.9))*1.9+uTime*1.5)*.03;
  vec2 q=p*1.7+uTime*vec2(.35,.22),r=p*.55-uTime*vec2(.12,.2);
  float a0=ns(q);n+=vec2(ns(q+vec2(.12,0.))-a0,ns(q+vec2(0.,.12))-a0)*.75;
  float b0=ns(r);n+=vec2(ns(r+vec2(.12,0.))-b0,ns(r+vec2(0.,.12))-b0)*.9;
  n*=am;
  if(uRain>.01)n+=(drop(p*1.4,0.)+drop(p*2.3+5.,20.))*uRain*.22*smoothstep(45.,5.,dist);
  vec3 N=normalize(vec3(-n.x,1.,-n.y));
  vec3 R=reflect(V,N);R.y=abs(R.y);
  float fr=.04+.96*pow(1.-max(dot(-V,N),0.),4.);
  vec3 rf=sky(R);
  vec3 deep=mix(vec3(.02,.13,.17),vec3(.04,.36,.42),uLight),sha=mix(vec3(.05,.25,.27),vec3(.25,.72,.68),uLight);
  float k=1.-exp(-max(dep,0.)*.55);
  vec3 c=mix(sha,deep,k);
  // night plankton
  float pk=pow(ns(p*2.6+uTime*.12),5.)*pow(ns(p*.35-uTime*.05),2.)*uNight;
  c+=pk*vec3(.1,1.1,.95)*smoothstep(6.,0.,dep);
  c=mix(c,rf,clamp(fr*1.1+.08,0.,1.));
  c+=pow(max(dot(R,uSun),0.),260.)*uGlow*smoothstep(-.05,.05,uSun.y)*(1.-uCloud)*.9;
  float ed=dep+sin(uTime*.8+p.x*.35+p.y*.2)*.07;
  float fo=smoothstep(.34,.0,ed)*(.45+.55*ns(p*3.5+uTime*.3));
  c=mix(c,mix(vec3(.4,.55,.6),vec3(.95,1.,.98),uLight),fo*.65);
  float al=max(clamp(.35+k*1.3,0.,1.),fr)*smoothstep(-.12,.12,ed);
  float fg=exp(-pow(dist*uFogD,2.));
  gl_FragColor=vec4(mix(uFogC,c,fg),al);
}`;
