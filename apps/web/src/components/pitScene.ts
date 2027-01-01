/**
 * The hero painting in motion: WebGL drawing straight from the painting
 * (`public/hero/`, made by `pnpm hero-scene`). Clouds, rain, lightning, the
 * broken wall drifting, the creatures breathing, glowing cracks, sparks and
 * loose stones. Nothing is repainted; the still picture stays underneath.
 */
type Options = {
  /** Fewer sparks, for phones. */
  small: boolean;
  /** Which part shows in a narrow window: 0 = left edge, 0.5 = middle. */
  anchor: number;
  onReady: () => void;
  /** Can't run here, or too slow: show the still picture. */
  onFail: () => void;
};
type Program = {
  p: WebGLProgram;
  u: (name: string) => WebGLUniformLocation | null;
};

const COMMON = `precision highp float;uniform vec2 uRes;uniform float uT,uFlow,uE,uLife,uMist,uGlow,uParts,uRain,uAnchor,uStorm,uFly;
const vec2 IMG=vec2(1600.,925.);
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
// the painting covers the canvas, a little zoomed in so moving edges stay outside
float cover(){return max(uRes.x/IMG.x,uRes.y/IMG.y)*1.055;}
vec2 pan(){return vec2((uAnchor-.5)*max(0.,IMG.x/1.03-uRes.x/cover()),0.);}
`;
const VQ = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const FQ =
  COMMON +
  `uniform sampler2D uArt,uMask,uCrack,uFloat,uPlate,uNoise;uniform float uFlash;
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture2D(uNoise,(i+f+.5)/256.).r;}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<3;i++){s+=a*ns(p);p=p*2.03+17.;a*=.5;}return s+.03;}
float g(vec2 x,vec2 c,vec2 r){vec2 d=(x-c)/r;return exp(-dot(d,d));}
vec2 move(vec2 x){
  float d=texture2D(uMask,x/IMG).r;
  vec2 o=vec2(0.);
  vec2 q=x-o;float cm=smoothstep(.3,.56,d),L=uLife*(.75+.5*uE);
  float up=cm*(1.-smoothstep(500.,620.,q.y))*(1.-smoothstep(400.,470.,q.x));
  float hgt=clamp((620.-q.y)/620.,0.,1.);
  o+=L*up*vec2(sin(uT*.62)*9.*hgt*hgt,sin(uT*1.15)*5.*hgt);
  o+=L*cm*g(q,vec2(560.,690.),vec2(95.,70.))*vec2(sin(uT*.8)*3.,sin(uT*1.05)*8.);
  o.x+=L*(g(q,vec2(812.,568.),vec2(38.,46.))*sin(uT*1.7)+g(q,vec2(918.,568.),vec2(38.,46.))*sin(uT*1.5+1.2))*9.;
  o.y+=L*cm*g(q,vec2(950.,670.),vec2(170.,80.))*sin(uT*1.9)*3.;
  o+=L*cm*smoothstep(1330.,1480.,q.x)*vec2(sin(uT*.55+2.)*5.,sin(uT*.9+1.)*4.);
  o+=L*cm*g(q,vec2(1425.,640.),vec2(70.,60.))*vec2(0.,sin(uT*1.3)*6.);
  return x-o;
}
float rain(vec2 p,float w,float len,float sp,float sd){
  p.x+=p.y*.16;float cx=floor(p.x/w),r1=h1(cx+sd),y=p.y/len-uT*sp*(.85+.3*r1)+r1*57.;float cy=mod(floor(y),512.),r2=h2(vec2(cx+sd,cy));
  float fx=(fract(p.x/w)-.2-.6*r2)*w,fy=fract(y);return step(.52,h2(vec2(cy+sd,cx)))*exp(-fx*fx*1.1)*smoothstep(0.,.75,fy)*(1.-smoothstep(.93,1.,fy));}
void main(){
  vec2 f=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y),x=(f-uRes*.5)/cover()+IMG*.5+pan();
  vec2 q=move(x),u=q/IMG;vec3 m=texture2D(uMask,u).rgb;
  vec3 col=mix(texture2D(uArt,u).rgb,texture2D(uPlate,u).rgb,texture2D(uFloat,u).b);
  // clouds drift: two copies, fading over each other, kept inside the sky
  float skyA=smoothstep(.6,1.,m.b);
  float sky=skyA*(1.-smoothstep(0.,.45,texture2D(uCrack,u).b));
  if(sky>0.){vec3 acc=vec3(0.);float ww=0.;for(int i=0;i<2;i++){float ph=fract(uFlow*.035+float(i)*.5);vec2 s=u-vec2(ph-.5,(ph-.5)*-.12)*.07*uMist+(vec2(ns(u*6.+ph),ns(u*6.+9.))-.5)*.012*uMist;
    float ok=smoothstep(.7,1.,texture2D(uMask,s).b)*(1.-smoothstep(.02,.08,texture2D(uMask,s).r)),w=(1.-abs(ph*2.-1.))*ok+.0001;acc+=mix(col,texture2D(uPlate,s).rgb,ok)*w;ww+=w;}
    col=mix(col,acc/ww,sky);
  }
  if(skyA>0.){col+=skyA*vec3(.30,.22,.62)*(uGlow*uE*.10*smoothstep(.45,.8,fbm(u*vec2(3.,5.)+uFlow*.05)));}
  // the weather: heavy, moving clouds, and now and then lightning behind them
  float skyW=smoothstep(.12,.62,m.b)*(1.-smoothstep(.35,.9,m.g));
  vec2 cp=x*vec2(.0021,.0046);float c1=fbm(cp+vec2(-uFlow*.045,0.)+fbm(cp*2.1+uFlow*.03)*.9),c2=fbm(cp*2.3+vec2(-uFlow*.09,uFlow*.012)+7.);
  float heavy=smoothstep(.28,.72,c1*.7+c2*.3);
  vec3 stormy=col*mix(vec3(.62,.60,.72),vec3(.20,.20,.31),heavy);
  stormy+=vec3(.62,.60,1.)*uFlash*(.10+.55*(1.-heavy))*exp(-abs(x.x-1080.)/620.);
  col=mix(col,mix(col*vec3(.74,.72,.82)*(1.+uFlash*.22),stormy,skyW),uStorm);
  // the torn-off pieces of the wall float on their own
  for(int i=0;i<4;i++){float k=float(i);vec2 ce=i==0?vec2(690.,245.):i==1?vec2(472.,205.):i==2?vec2(496.,254.):vec2(541.,238.);
    vec2 ha=i==0?vec2(185.,105.):(i==1?vec2(25.,21.):i==2?vec2(26.,21.):vec2(19.,14.));float big=i==0?1.:0.;
    float sp=mix(.55+.13*k,.42,big),am=mix(25.,21.,big)*uFly;
    vec2 off=vec2(sin(uT*sp*.8+k*2.)*am*.8,sin(uT*sp+k*1.9)*am-mix(16.,17.,big)*uFly);
    float an=uFly*sin(uT*sp*.7+k*3.)*mix(.55,.035,big),zm=1.+uFly*sin(uT*sp*.6+k*1.3)*mix(.16,.035,big);
    vec2 l=(x-ce-off)/zm;l=mat2(cos(an),-sin(an),sin(an),cos(an))*l;
    if(abs(l.x)<ha.x&&abs(l.y)<ha.y){vec2 lu=(l+ce)/IMG;vec2 fm=texture2D(uFloat,lu).rg;float al=mix(fm.g,fm.r,big)*(1.-m.g);
      vec3 pc=texture2D(uArt,lu).rgb;pc*=mix(vec3(1.),vec3(.74,.72,.82)*(1.+uFlash*.3),uStorm);
      float under=mix(fm.g,fm.r,big)-mix(texture2D(uFloat,lu+vec2(0.,6.)/IMG).g,texture2D(uFloat,lu+vec2(0.,6.)/IMG).r,big);
      pc+=vec3(.30,.22,.75)*max(under,0.)*uGlow*uFly*(.10+uE*.28);col=mix(col,pc,al);}}
  vec3 violet=vec3(.55,.42,1.),mint=vec3(.35,1.,.72);
  // energy in the cracks, running outwards from the middle of the pit
  vec2 ck=texture2D(uCrack,u).rg;float run=smoothstep(.3,.75,fbm(q*.006+vec2(0.,uFlow*.35))),beat=.7+.3*sin(uT*2.1);
  vec3 cc=mix(violet,vec3(.78,.40,1.),smoothstep(.4,.7,ns(q*.004+uFlow*.08)));
  float pw=uGlow*(.15+uE*.95)*(.25+run)*beat;
  col+=cc*(ck.r*ck.r*1.1+ck.g*.30)*pw;col+=vec3(.9,.85,1.)*pow(ck.r,4.)*pw*.5;
  // light from below on everything that faces the pit
  float e=2.5;float dy=texture2D(uMask,(q+vec2(0.,7.))/IMG).g-texture2D(uMask,(q-vec2(0.,7.))/IMG).g;
  col+=col*violet*max(-dy,0.)*m.g*uGlow*(uE*1.2)*smoothstep(150.,700.,q.y);
  col+=col*violet*uGlow*(uE*.45)*smoothstep(480.,820.,q.y)*(1.-skyA)*(.6+.4*run);
  // eyes and maw
  float E1=g(q,vec2(281.,297.),vec2(12.))+g(q,vec2(321.,296.),vec2(12.,17.))+g(q,vec2(270.,322.),vec2(10.,8.))+g(q,vec2(347.,311.),vec2(12.,9.))+g(q,vec2(355.,330.),vec2(9.));
  float halo=g(q,vec2(312.,308.),vec2(95.,62.)),pe=uGlow*(.35+.65*uE)*(.75+.25*sin(uT*2.7));
  col+=vec3(.75,.62,1.)*E1*pe*.55+violet*halo*pe*.34;
  col+=violet*(g(q,vec2(1555.,484.),vec2(40.,18.)))*uGlow*uE*.38*(.7+.3*sin(uT*2.2+1.));
  col+=mint*(g(q,vec2(818.,572.),vec2(26.))+g(q,vec2(916.,572.),vec2(26.))+.6*g(q,vec2(945.,671.),vec2(34.))+.6*g(q,vec2(795.,668.),vec2(30.)))*uGlow*uE*.36*(.65+.35*sin(uT*3.1));
  // mist: one bank behind the creatures, one in front along the ground
  vec2 mp=x*vec2(.0035,.0075);float a=fbm(mp+vec2(-uFlow*.07,uFlow*.03)+fbm(mp*1.7-uFlow*.04)*1.2),b=fbm(mp*1.3+vec2(uFlow*.10,uFlow*.05)+4.);
  float back=smoothstep(430.,640.,x.y)*(1.-smoothstep(700.,860.,x.y))*smoothstep(.34,.78,a)*(1.-m.g*.95);
  float front=smoothstep(770.,925.,x.y)*smoothstep(.36,.8,b);
  vec3 mc=mix(vec3(.36,.25,.50),vec3(.52,.44,.85),uE*.5);
  mc*=mix(1.,.74,uStorm);col=mix(col,mc,uMist*(back*.62+front*.5));
  // rain: two sheets behind the creatures, one in front, and drops on the stones
  float far=rain(x,9.,95.,5.6,3.)*.55+rain(x,15.,150.,5.0,31.)*.8,fr=rain(x*.62,24.,190.,4.2,77.);
  vec3 rc=mix(vec3(.62,.66,.92),vec3(.74,.60,1.),smoothstep(420.,820.,x.y)*uE)*(1.+uFlash*1.6);
  col+=rc*(far*(1.-m.g)*.17+fr*.13)*uRain;
  if(x.y>705.){vec2 gp=q/vec2(46.,21.),id=floor(gp);float ph=uT*1.5+h2(id)*9.,n=floor(ph),t=fract(ph);
    vec2 o=vec2(h2(id+n),h2(id+n+3.3))*.5+.25,dd=(fract(gp)-o)*vec2(46.,52.);float rd=length(dd),ring=exp(-pow((rd-t*15.)/1.7,2.))*(1.-t)*(1.-t);
    col+=rc*ring*step(.45,h2(id+n*1.7))*smoothstep(705.,790.,x.y)*(1.-m.g*.5)*.34*uRain;}
  vec2 v=(f/uRes-.5);col*=1.-dot(v,v)*.42;
  col+=(h2(f+fract(uT))-.5)/255.;gl_FragColor=vec4(col,1.);
}`;
const VP =
  COMMON +
  `attribute vec4 s;varying vec4 vC;varying float vZ,vK;varying vec2 vX;
void main(){
  float bok=step(.965,s.w),life=mix(4.5,11.,s.y)*(1.+bok),t=uFlow/life+s.z*7.,k=fract(t),n=floor(t)+s.x*991.;
  float z=h1(n+.3);z=mix(z,.95,bok);
  float x0=mix(-60.,1660.,h1(n)),y0=mix(640.,970.,z)+h1(n+5.)*30.,rise=mix(260.,900.,pow(h1(n+2.),2.4));
  vec2 x=vec2(x0,y0-rise*pow(k,1.15));
  float w=h1(n+7.)*6.28;x.x+=(sin(k*7.+w)*26.+sin(k*17.+w*2.)*7.+k*70.*(h1(n+9.)-.35))*(.5+z);
  vX=x;vZ=z;vK=bok;
  float on=step(h1(s.x*77.),uE*.42+.05),fl=.65+.35*sin(uT*mix(4.,11.,s.y)+w);
  float a=smoothstep(0.,.1,k)*(1.-smoothstep(.5,1.,k))*fl*on*uParts;
  vec3 c=mix(vec3(.56,.47,1.),vec3(.95,.55,.95),step(.68,h1(n+3.)));c=mix(c,vec3(.42,1.,.78),step(.45,h1(n+4.))*smoothstep(700.,1000.,x0));
  c=mix(c,vec3(1.,.95,1.),.08);
  vC=vec4(c,a*mix(.95,.10,bok));
  float sc=cover();gl_PointSize=mix(mix(7.,54.,pow(s.y*.45+z*.55,3.2)),mix(50.,120.,s.y),bok)*sc;
  vec2 f=(x-IMG*.5-pan())*sc+uRes*.5;gl_Position=vec4(f.x/uRes.x*2.-1.,1.-f.y/uRes.y*2.,0.,1.);
}`;
const FP =
  COMMON +
  `varying vec4 vC;varying float vZ,vK;varying vec2 vX;uniform sampler2D uMask;
void main(){vec2 p=gl_PointCoord-.5;float r=length(p*vec2(mix(1.45,1.,vK),1.))*2.;
  vec3 m=texture2D(uMask,vX/IMG).rgb;float hid=smoothstep(.4,.6,m.g)*(1.-smoothstep(m.r-.06,m.r+.03,vZ));
  float s=mix(exp(-r*r*34.)+exp(-r*r*6.)*.42,(1.-smoothstep(.72,1.,r))*(.7+.3*r),vK)*(1.-smoothstep(.85,1.,r));
  gl_FragColor=vec4(vC.rgb*vC.a*s*(1.-hid),0.);}`;
// loose stones, lifted by the pit
const VR =
  COMMON +
  `attribute vec4 s;varying float vA,vS,vZ;varying vec2 vX;
void main(){float z=mix(.3,1.,s.y),lift=smoothstep(.2,1.,uE)*(.55+.45*sin(uT*mix(.35,.8,s.w)+s.z*6.28));
  vec2 x=vec2(mix(40.,1560.,s.x),mix(700.,930.,z)-lift*mix(60.,330.,s.z));x.x+=sin(uT*.4+s.w*9.)*14.;
  vX=x;vZ=z;vS=s.w;vA=uT*mix(-.5,.5,s.z)+s.w*9.;float sc=cover();gl_PointSize=mix(12.,46.,z*z*s.w+.1)*sc*smoothstep(.02,.18,lift)*uParts;
  vec2 f=(x-IMG*.5-pan())*sc+uRes*.5;gl_Position=vec4(f.x/uRes.x*2.-1.,1.-f.y/uRes.y*2.,0.,1.);}`;
const FR =
  COMMON +
  `varying float vA,vS,vZ;varying vec2 vX;uniform sampler2D uMask;
void main(){vec2 p=(gl_PointCoord-.5)*2.;float c=cos(vA),s=sin(vA);p=mat2(c,-s,s,c)*p;p.y*=1.35;float d=-1.;float side=0.;
  for(int i=0;i<6;i++){float a=float(i)*1.047+h1(vS*50.+float(i))*.7;float e=dot(p,vec2(cos(a),sin(a)))-mix(.42,.8,h1(vS*90.+float(i)));if(e>d){d=e;side=a;}}
  float al=1.-smoothstep(-.05,.02,d);vec3 m=texture2D(uMask,vX/IMG).rgb;al*=1.-smoothstep(.4,.6,m.g)*(1.-smoothstep(m.r-.06,m.r+.03,vZ));
  float w=side-vA,below=max(sin(w),0.),top=max(-sin(w),0.);
  vec3 col=vec3(.20,.13,.14)*(.65+top*.9)+vec3(.50,.38,.95)*below*uGlow*(.35+0.);col*=mix(.75,1.,smoothstep(-.3,-.05,d));
  gl_FragColor=vec4(col*al*(1.-m.g),al*(1.-m.g));}`;

/** `src`: art, mask, crack, float, plate. Null when WebGL isn't there. */
export function startHeroScene(
  cv: HTMLCanvasElement,
  src: string[],
  o: Options,
) {
  const context = cv.getContext("webgl", {
    alpha: false,
    antialias: false,
    powerPreference: "low-power",
  });
  if (!context) return null;
  const gl: WebGLRenderingContext = context;
  const prog = (v: string, f: string): Program => {
    const p = gl.createProgram();
    for (const [t, s] of [
      [gl.VERTEX_SHADER, v],
      [gl.FRAGMENT_SHADER, f],
    ] as const) {
      const o = gl.createShader(t);
      if (!o) throw Error("no shader");
      gl.shaderSource(o, s);
      gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS))
        throw Error(gl.getShaderInfoLog(o) ?? "shader");
      gl.attachShader(p, o);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(p) ?? "program");
    const L = new Map<string, WebGLUniformLocation | null>();
    return {
      p,
      u: (n) => {
        if (!L.has(n)) L.set(n, gl.getUniformLocation(p, n));
        return L.get(n) ?? null;
      },
    };
  };
  const A = prog(VQ, FQ),
    B = prog(VP, FP),
    R = prog(VR, FR);
  const buf = (a: number[]) => {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STATIC_DRAW);
    return b;
  };
  let sd = 7;
  const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const quad = buf([-1, -1, 3, -1, -1, 3]),
    N = o.small ? 800 : 1500,
    M = 26,
    seeds = buf(Array.from({ length: N * 4 }, rnd)),
    stones = buf(Array.from({ length: M * 4 }, rnd));
  const tex = (src: string, unit: number) =>
    new Promise<void>((ok, no) => {
      const i = new Image();
      i.onload = () => {
        const t = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, i);
        for (const [k, v] of [
          [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
          [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
          [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
          [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        ] as const)
          gl.texParameteri(gl.TEXTURE_2D, k, v);
        ok();
      };
      i.onerror = no;
      i.src = src;
    });

  const ENERGY = 0.65;
  let T = 3,
    flow = 40,
    flashAt = 5,
    nextFlash = 14,
    anchor = o.anchor,
    seen = true,
    dead = false,
    raf = 0,
    last = 0;
  // one soft double flash every 9 to 16 seconds, never a strobe
  const flashV = () => {
    const a = T - flashAt;
    return a < 0 || a > 1.6
      ? 0
      : Math.exp(-((a - 0.12) ** 2) / 0.004) * 0.55 +
          (a > 0.34 ? Math.exp(-(a - 0.34) * 3.4) : 0) *
            Math.min(1, Math.max(0, a - 0.3) / 0.05);
  };
  function draw() {
    const uni = (P: Program) => {
      gl.useProgram(P.p);
      const f = (n: string, v: number) => gl.uniform1f(P.u(n), v);
      gl.uniform2f(P.u("uRes"), cv.width, cv.height);
      f("uT", T);
      f("uFlow", flow);
      f("uE", ENERGY);
      for (const n of [
        "uLife",
        "uMist",
        "uGlow",
        "uParts",
        "uStorm",
        "uRain",
        "uFly",
      ])
        f(n, 1);
      f("uAnchor", anchor);
      f("uFlash", flashV());
      gl.uniform1i(P.u("uFloat"), 3);
      gl.uniform1i(P.u("uPlate"), 4);
      gl.uniform1i(P.u("uNoise"), 5);
      gl.uniform1i(P.u("uArt"), 0);
      gl.uniform1i(P.u("uMask"), 1);
      gl.uniform1i(P.u("uCrack"), 2);
    };
    const go = (
      P: Program,
      b: WebGLBuffer | null,
      name: string,
      n: number,
      mode: number,
      c: number,
    ) => {
      uni(P);
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      const l = gl.getAttribLocation(P.p, name);
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, n, gl.FLOAT, false, 0, 0);
      gl.drawArrays(mode, 0, c);
    };
    gl.viewport(0, 0, cv.width, cv.height);
    gl.disable(gl.BLEND);
    go(A, quad, "p", 2, gl.TRIANGLES, 3);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    go(R, stones, "s", 4, gl.POINTS, M);
    gl.blendFunc(gl.ONE, gl.ONE);
    go(B, seeds, "s", 4, gl.POINTS, N);
  }
  function step(dt: number) {
    T += dt;
    flow += dt * (0.55 + ENERGY * 0.9);
    if (T > flashAt + 2 && T > nextFlash) {
      flashAt = T;
      nextFlash = T + 9 + rnd() * 7;
    }
  }

  const stop = () => {
    dead = true;
    cancelAnimationFrame(raf);
    ro.disconnect();
    io.disconnect();
    cv.removeEventListener("webglcontextlost", fail);
  };
  const fail = () => {
    if (dead) return;
    stop();
    o.onFail();
  };
  cv.addEventListener("webglcontextlost", fail);
  const size = () => {
    const r = cv.getBoundingClientRect(),
      q = Math.min(devicePixelRatio || 1, 1.3) * scale;
    const w = Math.round(r.width * q),
      h = Math.round(r.height * q);
    if (!w || !h) return;
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
    draw();
  };
  let scale = 1,
    slow = 0,
    count = 0;
  const watch = (ms: number) => {
    if (ms > 200) return;
    slow += ms;
    if (++count < 45) return;
    const avg = slow / count;
    slow = count = 0;
    if (avg > 21) {
      if (scale > 0.55) {
        scale *= 0.8;
        size();
      } else if (avg > 45) {
        fail();
      }
    }
  };
  const ro = new ResizeObserver(() => ready && size()),
    io = new IntersectionObserver(([e]) => {
      seen = e?.isIntersecting ?? true;
    });
  let ready = false;
  const loop = (n: number) => {
    if (dead) return;
    raf = requestAnimationFrame(loop);
    if (!seen || document.hidden) {
      last = 0;
      return;
    }
    const ms = last ? n - last : 16;
    if (last && ms < 12) return;
    last = n;
    watch(ms);
    step(Math.min(0.05, ms / 1000));
    draw();
  };
  {
    const n = new Uint8Array(256 * 256);
    let v = 11;
    for (let i = 0; i < n.length; i++) {
      v = (v * 16807) % 2147483647;
      n[i] = (v >> 8) & 255;
    }
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.LUMINANCE,
      256,
      256,
      0,
      gl.LUMINANCE,
      gl.UNSIGNED_BYTE,
      n,
    );
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
  }
  Promise.all(src.map((u, i) => tex(u, i)))
    .then(() => {
      if (dead) return;
      ready = true;
      size();
      ro.observe(cv);
      io.observe(cv);
      o.onReady();
      raf = requestAnimationFrame(loop);
    })
    .catch(fail);
  return {
    setAnchor: (a: number) => {
      anchor = a;
    },
    stop,
  };
}
