export const VERTEX = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;

export const FRAGMENT = `
precision highp float;
uniform vec2 uRes, uBolt;
uniform float uT, uTravel, uGround, uCloud, uRain, uSnow, uFog, uHaze, uNight, uPhase, uWind, uFlash;
uniform vec3 uZenith, uHorizon, uLit, uShade, uGlow, uAir, uSun, uMoon;

float h1(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);
}
float fbm(vec2 p){
  float a=.5,s=0.;
  for(int i=0;i<5;i++){s+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}
  return s;
}
float cloudAt(vec2 p){
  float n=fbm(p+.45*fbm(p*1.6+uTravel*.2));
  float edge=mix(.92,.22,uCloud);
  return smoothstep(edge,edge+.32,n);
}

void main(){
  vec2 uv=gl_FragCoord.xy/uRes;
  float asp=uRes.x/uRes.y, px=1./uRes.y;
  vec2 p=vec2(uv.x*asp,uv.y);
  float y=(uv.y-uGround)/(1.-uGround);
  float up=max(y,0.);

  vec3 col=mix(uZenith,uHorizon,pow(1.-clamp(up,0.,1.),2.3));

  // stars
  vec2 sg=p*46.;vec2 si=floor(sg);float sr=h2(si);
  if(sr>.86&&uNight>.01){
    vec2 so=vec2(h2(si+3.7),h2(si+9.1))*.7+.15;
    float size=mix(.03,.085,pow(h2(si+5.5),4.));
    float tw=.7+.3*sin(uT*(1.+3.*sr)+sr*60.);
    col+=vec3(.85,.9,1.)*smoothstep(size,0.,distance(fract(sg),so))*tw*uNight*smoothstep(.02,.35,y)*(1.-uHaze*.75);
  }

  // moon with its real phase
  vec2 mp=vec2(uMoon.x*asp,uMoon.y);float mr=.034;
  vec2 mn=(p-mp)/mr;float ml=length(mn);
  col+=vec3(.55,.65,.9)*uMoon.z*.16*exp(-max(ml-1.,0.)*.35);
  if(ml<1.1){
    float a=uPhase*6.2832;vec3 n=vec3(mn,sqrt(max(0.,1.-ml*ml)));
    float lit=smoothstep(-.04,.16,dot(n,vec3(sin(a),0.,-cos(a))));
    float sea=.78+.3*fbm(mn*2.2+4.);
    col=mix(col,vec3(.96,.95,.9)*sea,lit*smoothstep(1.03,.97,ml)*uMoon.z);
  }

  // sun
  vec2 sp=vec2(uSun.x*asp,uSun.y);float sd=distance(p,sp);
  col+=uGlow*uSun.z*(.42*exp(-sd*6.)+.2*exp(-sd*1.9));
  col=mix(col,mix(uGlow,vec3(1.,.97,.9),.7),smoothstep(.04,.036,sd)*uSun.z);

  // clouds on a flat layer overhead, lit from the sun's side
  float persp=1./(up+.34);
  vec2 cp=vec2((uv.x-.5)*asp*1.5*persp+uTravel,1.7*persp);
  float d=cloudAt(cp);
  vec2 toward=normalize(sp-p+vec2(.0001,.12));
  float d2=cloudAt(cp+vec2(toward.x,-toward.y)*.2);
  vec3 cc=mix(uShade,uLit,clamp(.58+(d-d2)*.9-.28*d,0.,1.));
  cc+=uGlow*uSun.z*.35*exp(-sd*3.)*(1.-.6*d);
  cc+=vec3(.7,.75,1.)*uFlash*(.25+.5*d2);
  col=mix(col,cc,d*.94*smoothstep(-.03,.16,y));

  // lightning
  if(uFlash>.01){
    float bx=uBolt.x*asp+(fbm(vec2(uv.y*7.,uBolt.y))-.5)*.5;
    col+=vec3(.85,.88,1.)*uFlash*(exp(-abs(p.x-bx)*420.)+.25*exp(-abs(p.x-bx)*40.))*step(uGround,uv.y);
  }

  col=mix(col,uAir,uHaze*.8*exp(-up*2.1));

  // city, three rows deep; far rows dissolve into the air
  for(int i=0;i<3;i++){
    float k=float(i);
    float x=p.x*mix(24.,9.5,k*.5)+k*17.3+5.;
    float id=floor(x),f=fract(x);
    float r=h1(id+k*71.),r2=h1(id*1.7+k*13.);
    float base=uGround+mix(.055,.0,k*.5);
    float top=base+.018+r*r*mix(.13,.105,k*.5);
    float wide=mix(.3,.5,r2);
    float dx=abs(f-.5);
    if(r>.8&&dx<.035)top+=.03*r2;
    if(r2>.7)top+=.014*step(dx,wide*.55);
    float roof=mix(base+.012,top,step(dx,wide));
    float mask=smoothstep(roof+px,roof-px,uv.y);
    if(mask>0.){
      vec3 body=mix(uShade*.34,uHorizon*.2,.35)*mix(1.1,.75,k*.5);
      float fade=clamp(mix(.6,.1,k*.5)+uHaze*mix(.5,.22,k*.5)+uFog*.45+uRain*.12,0.,.95);
      body=mix(body,mix(uHorizon,uAir,max(uHaze,uFog))*.82,fade);
      vec2 w=vec2(f*mix(7.,11.,k*.5),(uv.y-uGround)*mix(130.,82.,k*.5));
      vec2 wf=fract(w);
      float on=step(.62,h2(floor(w)+id*7.+k*31.))*step(.25,wf.x)*step(wf.x,.75)*step(.3,wf.y)*step(wf.y,.78);
      body+=vec3(1.,.74,.38)*on*uNight*(1.-fade*.8)*.62*step(uv.y,roof-.006)*step(dx,wide-.04);
      col=mix(col,body,mask);
    }
  }

  if(uFog>.01){
    float f=fbm(vec2(p.x*1.6-uTravel*1.5,p.y*3.4+uT*.015));
    col=mix(col,uAir,uFog*clamp(.35+.75*f-.28*up,0.,.92));
  }

  if(uRain>.01){
    float s=0.;
    for(int i=0;i<3;i++){
      float k=float(i);
      vec2 q=vec2(p.x+p.y*(.05+uWind*.32),p.y)*vec2(mix(34.,92.,k*.5),mix(1.9,4.2,k*.5));
      float c=floor(q.x);q.y+=h1(c+k*37.)*19.+uT*mix(5.2,7.,h1(c*1.3+k));
      vec2 f=fract(q);
      float on=step(1.-uRain*.6,h2(vec2(c,floor(q.y))+k*11.));
      s+=on*smoothstep(.13,0.,abs(f.x-.5))*smoothstep(0.,.12,f.y)*smoothstep(.62,.12,f.y)*mix(.34,.16,k*.5);
    }
    col+=mix(vec3(.45,.52,.64),vec3(.8,.87,.95),1.-uNight)*s;
  }

  if(uSnow>.01){
    float s=0.;
    for(int i=0;i<4;i++){
      float k=float(i),z=mix(7.,26.,k/3.);
      vec2 q=p*z;q.y+=uT*mix(1.1,2.1,k/3.);q.x+=uT*uWind*2.4+sin(uT*.6+floor(q.y)*1.7)*.25;
      vec2 c=floor(q),f=fract(q);
      vec2 o=vec2(h2(c+k*5.),h2(c+k*9.+2.))*.6+.2;
      s+=step(1.-uSnow*.75,h2(c+k*17.))*smoothstep(mix(.1,.15,k/3.),.02,distance(f,o))*mix(.85,.5,k/3.);
    }
    col=mix(col,vec3(.93,.95,1.)*mix(1.,.7,uNight),clamp(s,0.,.9));
  }

  col+=(h2(gl_FragCoord.xy+fract(uT)*61.)-.5)/160.;
  gl_FragColor=vec4(col,1.);
}`;
