// Strip time machine: WebGL viewer. x = east, y = north, z = up, metres; origin is Flamingo Rd at Las Vegas Blvd.
{
let S = null; const $ = i => document.getElementById(i), T3 = window.THREE;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const fail = t => { $('msg').hidden = false; $('msg').textContent = t; };

// ---------- shared GLSL ----------
const HEAD = `precision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DShadow;
uniform float uYear,uT,uN,uE,uLate;uniform vec3 uSun,uSunC,uSky,uCam;uniform mat4 uSM;uniform highp sampler2DShadow uSh;uniform float uShOn;
uniform sampler2D uLM,uLI,uGI,uMat;uniform vec4 uBnd;
#define sat(x) clamp(x,0.,1.)
float h2(int x,int y){uint n=uint(x)*374761393u+uint(y)*668265263u;n=(n^(n>>13))*1274126177u;return float((n^(n>>16))&0xffffffu)/16777216.;}
float noise(vec2 p){ivec2 i=ivec2(floor(p));vec2 f=p-floor(p);f=f*f*(3.-2.*f);return mix(mix(h2(i.x,i.y),h2(i.x+1,i.y),f.x),mix(h2(i.x,i.y+1),h2(i.x+1,i.y+1),f.x),f.y);}
float fbm(vec2 p,int o){float s=0.,a=.5;for(int i=0;i<o;i++){s+=a*noise(p);p=p*2.03+vec2(17.1,-9.7);a*=.5;}return s;}
float ip(float x,float d){float k=floor(x);return k*d+min(x-k,d);}
float puls(float x,float p,float d,float w){x/=p;w=max(w/p,.02);return sat((ip(x+w*.5,d)-ip(x-w*.5,d))/w);}
vec3 sky(vec3 d,bool cl){
 float h=max(d.z,0.),wd=smoothstep(.02,.4,uE),wn=1.-smoothstep(-.24,-.02,uE),wt=max(1.-wd-wn,0.),k=exp(-h*4.2),k2=exp(-h*11.),sd=dot(d,uSun);
 vec3 sh=normalize(vec3(uSun.xy,1e-4)),dh=normalize(vec3(d.xy,1e-4));float az=clamp(.5+.5*dot(sh,dh),0.,1.);
 vec3 day=mix(vec3(.10,.25,.62),vec3(.56,.70,.88),k);
 vec3 tw=mix(vec3(.10,.15,.36),mix(vec3(.38,.33,.43),vec3(1.12,.55,.24),az*az*az),k)+vec3(.9,.35,.08)*(k2*pow(az,6.)*.9);
 float city=smoothstep(1935.,2005.,uYear);
 vec3 ng=mix(vec3(.004,.008,.026),mix(vec3(.008,.011,.026),vec3(.020,.017,.038),city),k)+vec3(.040,.024,.018)*k2*city;
 vec3 c=day*wd+tw*wt+ng*wn;float sp=max(sd,0.);
 c+=uSunC*((cl?pow(sp,1400.)*10.+pow(sp,60.)*.10:0.)+pow(sp,8.)*.05)*(1.-wn);
 if(cl&&d.z>.015){float q=1./(d.z+.09);vec2 s=vec2(d.x*q*1.1+uT*.004,d.y*q*.42);float n=fbm(s*1.3+vec2(0.,3.7),5),m=smoothstep(.50,.74,n)*smoothstep(.02,.12,d.z)*.75;
  c=mix(c,vec3(1.,.97,.94)*wd+mix(vec3(.55,.32,.40),vec3(1.7,.72,.34),az*az)*wt+vec3(.013,.011,.020)*wn,m);}
 return c;}
// lamplight and shade on the ground: a picture of today's lamps, switched on as each block was built, plus the glow of resorts that are gone
vec3 lmap(vec2 p,out float occ){vec2 q=vec2(p.x-uBnd.x,uBnd.w-p.y)/(uBnd.zw-uBnd.xy),m=min(q,1.-q);float ins=smoothstep(0.,.02,min(m.x*.5,m.y));vec3 g=texture(uGI,q).rgb,s=texture(uLI,q).rgb;
 float yr=1931.+g.r*127.5,dev=smoothstep(yr-.5,yr+2.5,uYear)*ins;occ=g.b*dev;vec2 e=smoothstep(vec2(0.),vec2(400.),p-vec2(-3500.,-5000.))*smoothstep(vec2(0.),vec2(400.),vec2(4500.,5000.)-p);vec3 t=texture(uLM,(p-vec2(-3500.,-5000.))/vec2(8000.,10000.)).rgb;
 return s*s*4.2*dev*mix(.30,1.,smoothstep(1955.,1998.,uYear))+t*t*2.1*e.x*e.y;}
float shade(vec3 p){if(uShOn<.5)return 1.;vec4 q=uSM*vec4(p,1.);vec3 s=q.xyz*.5+.5;if(any(lessThan(s.xy,vec2(.01)))||any(greaterThan(s.xy,vec2(.99)))||s.z>1.)return 1.;float r=0.;vec2 o=vec2(.7/float(textureSize(uSh,0).x));
 r+=texture(uSh,s+vec3(-o.x,-o.y*.4,0.));r+=texture(uSh,s+vec3(o.x*.4,-o.y,0.));r+=texture(uSh,s+vec3(o.x,o.y*.4,0.));r+=texture(uSh,s+vec3(-o.x*.4,o.y,0.));return r*.25;}
vec3 haze(vec3 c,vec3 p){vec3 v=p-uCam;float ds=length(v);vec3 d=v/ds;float f=1.-exp(-max(ds-150.,0.)/mix(70000.,60000.,uN));return mix(c,sky(normalize(vec3(d.xy,.02)),false)*.95,f);}
vec3 finish(vec3 al,vec3 em,float spec,vec3 tint,vec3 n,vec3 p){
 vec3 v=normalize(p-uCam);float nl=max(dot(n,uSun),0.),occ;vec3 lm=lmap(p.xy,occ);vec3 L=vec3(0.);
 if(nl>0.&&uE>-.03)L+=uSunC*nl*shade(p+n*.6);
 float ao=n.z>.7?mix(1.-occ*.55,1.,smoothstep(0.,30.,p.z)):mix(.62,1.,smoothstep(0.,16.,p.z));
 L+=uSky*ao*(n.z*.28+.78)+(uSunC*max(uSun.z,0.)*.13+uSky*.10)*vec3(1.,.88,.74)*(.6-.5*n.z);
 L+=lm*uN*(.85*exp(-max(p.z,0.)/16.)+.16*exp(-max(p.z,0.)/90.));
 vec3 c=al*L+em;
 if(spec>.02){vec3 r=reflect(v,n);float fr=spec+(1.-spec)*pow(1.-max(-dot(v,n),0.),5.)*.8;vec3 rc=r.z>0.?sky(normalize(r),true):mix(sky(normalize(vec3(r.xy,.03)),false),vec3(.30,.23,.17)*(uSunC*max(uSun.z,0.)+uSky)*.8+lm*uN*.10,smoothstep(0.,-.12,r.z));rc=min(rc,vec3(3.));c=c*(1.-fr*.8)+rc*tint*fr;}
 return haze(c,p);}
`;
const HV = HEAD.slice(0, HEAD.indexOf('uniform highp sampler2DShadow')) .replace('precision highp sampler2DShadow;', '') + 'uniform float uShOn;uniform sampler2D uMat,uAt,uLP;\n#define sat(x) clamp(x,0.,1.)\n';
const MATF = `
struct Mt{float ty;vec3 c1,c2;float fh,bw,du,dv,lit;vec3 acc;float ai,sp;};
Mt gm(int i){vec4 a=texelFetch(uMat,ivec2(0,i),0),b=texelFetch(uMat,ivec2(1,i),0),c=texelFetch(uMat,ivec2(2,i),0),d=texelFetch(uMat,ivec2(3,i),0),e=texelFetch(uMat,ivec2(4,i),0);return Mt(a.x,a.yzw,b.xyz,b.w,c.x,c.y,c.z,c.w,d.xyz,d.w,e.x);}
float mr(float x,float a,float b,float c,float d){return mix(c,d,sat((x-a)/(b-a)));}
vec3 pal(int i,int k){ // video walls
 vec3 P[24]=vec3[](vec3(1.,.10,.35),vec3(.10,.25,1.),vec3(1.,.75,.20),vec3(.05,.55,1.),vec3(.9,.95,1.),vec3(.30,.05,.8),vec3(1.,.45,.05),vec3(.8,.03,.10),vec3(1.,.9,.6),vec3(.9,.65,.25),vec3(.35,.12,.03),vec3(1.,.92,.75),vec3(.10,.9,.65),vec3(.02,.10,.45),vec3(.9,1.,.4),vec3(.8,.10,.9),vec3(.05,.05,.35),vec3(.4,.9,1.),vec3(1.,.95,.9),vec3(.85,.05,.08),vec3(.08,.08,.12),vec3(.15,.35,1.),vec3(1.,.35,.6),vec3(.95,.95,1.));return P[(i%8)*3+k];}
// mi material, uv surface coordinates in metres, rd road width and lanes*4+kind, seed per building part, H its full height, hc how much is built so far
vec3 surf(int mi,vec2 uv,vec2 rd,float seed,float H,float hc,vec3 p,vec3 n,vec3 rc){
 Mt m=gm(mi);int ty=int(m.ty+.5),ob=int(seed*997.);vec3 al=m.c1,em=vec3(0.),tint=vec3(1.);float spec=m.sp>0.?m.sp:ty==3?.55:ty==0?.13:0.,ds=length(p-uCam),w=max(ds*fwidthPix(),.02),built=hc<H-.5?.12:1.,lk=uN*built,uu=uv.x,zz=uv.y;
 if((ty==0||ty==3)&&n.z>.7){al=(rc.x>=0.?rc:vec3(.30,.285,.26))*(.75+.4*noise(p.xy*.05+float(ob)));if(w<4.&&rc.x<0.){ivec2 i=ivec2(floor(p.xy/7.));float q=h2(i.x+ob*13,i.y);if(q>.86)al*=.55+.5*h2(i.y,i.x);}spec=0.;}
 else if(ty==0||ty==3){
  float bw=m.bw<20.?m.bw:1.9,du=m.bw<20.?m.du:.94,wu=max(fwidth(uu),.01),wv=max(fwidth(zz),.01),x=uu-bw*(.5-du*.5),y=zz-m.fh*(.52-m.dv*.5),mu=du>.985?1.:puls(x,bw,du,wu),mv=puls(y,m.fh,m.dv,wv),win=mu*mv*sat((H-1.4-zz)/wv+.5),fade=smoothstep(m.fh*.35,m.fh*1.2,max(wu*.6,wv)),near=1.-smoothstep(160.,520.,ds);
  int cu=int(floor(uu/(bw>3.?bw:bw*2.))),cv=int(floor(zz/m.fh));float r1=h2(cu+ob*31+mi*7,cv+ob*17),r2=h2(cv+ob*5,cu+3),r3=h2(cu*3+1,cv+ob),lit=m.lit*.55*uLate,lt=r1<lit?.30+1.5*r2*r2:.02,L=mix(lt,(lit*.80+.02)*(.75+.5*h2(cu/3+ob,cv/2)),fade);
  float fx=fract(x/bw)/max(du,.05),fz=fract(y/m.fh)/max(m.dv,.05);L*=mix(1.,step(fx,.30+.75*h2(cu+7,cv+ob)),near*step(du,.985));
  vec3 warm=mix(vec3(1.,.60,.27),vec3(1.,.86,.66),r3),wall=m.c1*mix(vec3(1.),vec3(.80,.79,.77)+.32*fbm(p.xy*.05+p.z*.06,3),.9),gl=ty==3?m.c2*(.8+.5*r2):r2>.62?m.c2*.5+.15:m.c2;
  gl*=ty==3?1.:mix(1.,mr((1.-fz)*m.dv*m.fh,0.,.55,.3,1.),near);
  if(near>0.&&win>.4){float fr=max(puls(x+.05,bw*du*.5+1e-3,.10/(bw*du*.5),wu)*step(2.4,bw),ty==3?0.:puls(y-m.fh*m.dv*.30,m.fh,.06/m.fh,wv));gl=mix(gl,m.c1*.5+.04,fr*near);L*=1.-fr*near*.8;}
  al=mix(wall,gl,win);spec=mix(spec*.12,spec,win);tint=ty==3?mix(vec3(1.),min(gl*3.2,vec3(1.25)),.72):vec3(1.);
  if(ty==3&&near>0.&&win>.5)n=normalize(n+(vec3(r1,r2,r3)-.5)*.035*near);
  em=warm*(win*L*lk*.95);float up=exp(-max(zz,0.)/20.)*1.1+.07+exp(min((zz-H)/10.,.3))*.45;em+=m.acc*wall*(m.ai*up*lk*1.15*(1.-win*(ty==3?.62:.93)));
  if(hc<H-.5){float k=hc-zz;if(k<16.){float fl=puls(zz,m.fh,.16,wv),co=puls(uu,9.,.13,wu),a=1.-smoothstep(12.,16.,k);al=mix(al,mix(vec3(.055,.05,.047),vec3(.52,.49,.45),max(fl,co)),a);spec*=1.-a;em=em*(1.-a)+vec3(1.,.8,.5)*(a*(1.-max(fl,co))*uN*.45*step(.55,h2(cu,cv)));}}
 }
 else if(ty==1){float g=.86+.24*fbm(p.xy*.045+p.z*.05,3);al*=g;if(m.ai>0.){float up=m.ai<.9?exp(-max(p.z,0.)/24.)+.16+exp(min((p.z-H)/13.,.2))*.62:1.;em=m.acc*max(al,vec3(.05))*(m.ai*lk*1.05*up);}}
 else if(ty==2){em=m.c1*(m.ai*lk*1.7+.05);al=m.c1*.5+.22;}
 else if(ty==5){bool pool=m.fh>.5;float a=.06*(1.-smoothstep(300.,1500.,ds));n=normalize(vec3(a*(noise(p.xy*.5+vec2(0.,uT*1.4))-.5)*2.,a*(noise(p.xy*.5+vec2(50.,-uT*1.4))-.5)*2.,1.));al=pool?vec3(.03,.30,.38):vec3(.02,.06,.07);em=(pool?vec3(.02,.36,.42):vec3(.004,.016,.026))*lk;spec=pool?.12:.25;}
 else if(ty==6){n=normalize(p-vec3(962.,714.,33.));float T=uT*.22;vec3 q=n*1.5+vec3(T*.35,0.,T*.2);float n1=fbm(q.xy*1.7+q.z*1.3,3)*1.14,n2=fbm(vec2(n1*4.+q.x*1.7,q.z*1.7+T+q.y),4)*1.07,s=sin(n2*21.+T*2.);
  vec3 k=mix(vec3(.05,0.,.16),vec3(.75,.02,.42),mr(s,-1.,.4,0.,1.));k=mix(k,vec3(1.,.30,.03),mr(s,.3,1.,0.,1.));k=mix(k,vec3(0.,.20,.85),mr(n1,.52,.64,0.,1.));em=k*(max(lk,.16*built)*1.25);al=vec3(.03);spec=.10;}
 else if(ty==8){al=vec3(.095,.155,.043)*mix(.6,1.3,fbm(p.xy*.06,4)*1.05);al*=mix(1.,puls(p.x+p.y*.4,9.,.5,w)*.16+.92,1.-smoothstep(1.,4.,w));}
 else if(ty==14){float s=puls(uu,m.bw*2.,.5,max(fwidth(uu),.01));al=mix(m.c2,m.c1,s);em=al*lk*.45;}
 else if(ty==20){float g=mix(.6,1.2,fbm(p.xy*.035,4)*1.05)*(.80+.38*h2(int(floor(p.x/23.)),int(floor(p.y/17.))));float se=max(puls(p.x,5.75,.03,w),puls(p.y,17.,.012,w));al*=.74*g*(1.-.22*se);em=al*.03*lk;}
 else if(ty==21){float W=rd.x,ln=floor(rd.y*.25+.01),one=rd.y-ln*4.,hw=W*.5,lw=(W-1.6)/max(ln,1.),q=(uu+hw-.8)/lw,dl=abs(fract(q+.5)-.5)*lw,au=abs(uu),aw=max(w,.12);
  float ln1=sat((.09-dl)/aw+.5)*min(1.,.18/aw)*puls(zz,12.,.27,w)*step(au,hw-1.3),ed=sat((.10-abs(au-hw+.86))/aw+.5)*min(1.,.18/aw),li=max(ln1,ed)*step(one,1.5),ye=sat((.08-abs(au-.2))/aw+.5)*min(1.,.16/aw)*step(one,.5);
  float g=mix(.045,.095,sat(fbm(p.xy*.08,4)*1.05*2.5-.75))+(noise(vec2(uu*1.2,zz*.024))-.5)*.03;g=mix(g,g*.86,exp(-pow((dl-lw*.25)*2.2,2.))*step(w,1.5));al=vec3(g,g,g*1.02);al=mix(al,vec3(.60,.60,.57),li*.75);al=mix(al,vec3(.55,.36,.06),ye*.75);}
 else if(ty==22){float g=mix(.05,.11,sat(fbm(p.xy*.06,4)*2.6-.8));al=vec3(g);float s=puls(uu,2.75,.045,w)*puls(zz,17.2,.62,w);al=mix(al,vec3(.55,.55,.53),s*.7);}
 else if(ty==24){al*=.80*mix(.75,1.1,sat(fbm(p.xy*.15,4)*2.4-.65));if(w<.5)al*=1.-.18*max(puls(p.x,1.8,.03,w),puls(p.y,1.8,.03,w))*(1.-smoothstep(.15,.5,w));}
 else if(ty==25){spec=.22;}
 else if(ty==26){al*=mix(.7,1.2,fbm(p.xy*.9,3)*1.1);}
 else if(ty==31){int k=int(m.c2.x+.5);float t=uT*.35,u=p.x+p.y,v=p.z,a1=noise(vec2(u*.10+m.c2.x*7.,v*.13+t))*.65+noise(vec2(u*.21-t,v*.27+3.))*.35,a2=noise(vec2(u*.16+m.c2.x*13.,v*.12+t*.6+t))*.7+noise(vec2(u*.33,v*.25-t))*.3;
  vec3 c=mix(pal(k,0),pal(k,1),mr(a1,.40,.58,0.,1.));c=mix(c,pal(k,2),mr(a2,.62,.68,0.,1.));al=vec3(.03);spec=.08;em=c*mix(.32,1.35,uN)*built;}
 return finish(al,em,spec,tint,n,p);}
`;
const FACE = `vec3 fn(vec3 r){vec3 n=cross(dFdx(r),dFdy(r));float l=dot(n,n);n=l>0.?n*inversesqrt(l):vec3(0.,0.,1.);return dot(n,r)>0.?-n:n;}
uniform float uPix;float fwidthPix(){return uPix;}
`;
const VS = 'uniform mat4 viewMatrix,projectionMatrix;\n';
const OUT = 'layout(location=0) out vec4 o;\n';

// ---------- start ----------
const raw = async b => { const s = atob(b), n = s.length, a = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = s.charCodeAt(i); return new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); };
const unz = async (b, C) => new C(await raw(b));
// numbers are packed as differences, one byte plane at a time
const cols = (buf, n, c) => { const B = new Uint8Array(buf), out = []; for (let k = 0; k < c; k++) { const o = k * 4 * n, A = new Int32Array(n); let s = 0; for (let i = 0; i < n; i++) { const z = B[o + i] | B[o + n + i] << 8 | B[o + 2 * n + i] << 16 | B[o + 3 * n + i] << 24; s += (z >>> 1) ^ -(z & 1); A[i] = s; } out.push(A); } return out; };
const indices = (buf, nt, nv) => { const B = new Uint8Array(buf), n = nt * 3, A = nv < 65536 ? new Uint16Array(n) : new Uint32Array(n); let hw = 0; for (let i = 0; i < n; i++) { const d = B[i] | B[n + i] << 8 | B[2 * n + i] << 16 | B[3 * n + i] << 24; A[i] = hw - d; if (!d) hw++; } return A; };
const bitmap = async u => { const s = atob(u.slice(u.indexOf(',') + 1)), a = new Uint8Array(s.length); for (let i = 0; i < a.length; i++) a[i] = s.charCodeAt(i); return createImageBitmap(new Blob([a], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); };
const breathe = () => new Promise(r => setTimeout(r, 0));
// model files: read with a progress count; when the page is opened straight from a folder, fall back to a script tag
const load = async (file, key, bytes, note) => {
  if (window[key]) return window[key];
  try { const r = await fetch(file); if (!r.ok || !r.body) throw 0; const rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; if (note) note(Math.min(n, bytes), bytes); } const t = await new Blob(parts).text(); return JSON.parse(t.slice(t.indexOf('=') + 1, t.lastIndexOf(';'))); }
  catch (e) { await new Promise((ok, no) => { const s = document.createElement('script'); s.src = file; s.onload = ok; s.onerror = no; document.head.append(s); }); return window[key]; }
};
const SIZE = { data: 10875146, detail: 1620477 }; // bytes, filled in when the files are packed
async function main() {
  if (!T3) return fail('The 3D library did not load. Check your connection and reload the page.');
  const cv = $('c'); let R;
  try { R = new T3.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' }); } catch (e) { return fail('This browser could not start WebGL, which the 3D view needs. Try a current version of Chrome, Edge, Safari or Firefox.'); }
  if (!R.capabilities.isWebGL2) return fail('This view needs WebGL 2. Try a current version of Chrome, Edge, Safari or Firefox.');
  const mb = n => (n / 1e6).toFixed(1); try { S = await load('strip-data.js', 'STRIP', SIZE.data, (a, b) => { $('msg').textContent = `Loading the Strip: ${mb(a)} of ${mb(b)} MB`; }); } catch (e) { S = null; }
  if (!S) return fail('The model did not load. Check your connection and reload the page.');
  $('msg').textContent = 'Building the Strip…'; await breathe();
  R.autoClear = false; R.outputColorSpace = T3.LinearSRGBColorSpace; R.toneMapping = T3.NoToneMapping;
  const gl = R.getContext(); gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');
  const small = Math.min(innerWidth, innerHeight) < 560 || matchMedia('(pointer:coarse)').matches;

  // state tables. uAt: start, building time, height, end | seed, moment it fell; uMat: one row per material
  const nO = S.obj.length, O = S.obj, objD = new Float32Array(nO * 8);
  const FT = (d, w, h) => { const t = new T3.DataTexture(d, w, h, T3.RGBAFormat, T3.FloatType); t.needsUpdate = true; return t; };
  const nM = S.mat.length, mD = new Float32Array(nM * 20), mT = FT(mD, 5, nM); S.mat.forEach((m, i) => mD.set(m, i * 20));
  const nA = S.nat, aRow = await unz(S.at, Float32Array), aH = Math.ceil(nA / 256), atD = new Float32Array(256 * aH * 8), atT = FT(atD, 512, aH); for (let i = 0; i < nA; i++) for (let k = 0; k < 5; k++) atD[i * 8 + k] = aRow[i * 5 + k];
  const lane = await unz(S.lane, Float32Array), nL = lane.length / 3, lH = Math.ceil(nL / 512), lpD = new Float32Array(512 * lH * 4), lpT = FT(lpD, 512, lH); for (let i = 0; i < nL; i++) for (let k = 0; k < 3; k++) lpD[i * 4 + k] = lane[i * 3 + k];
  const LW = 400, LH = 500, lD = new Uint8Array(LW * LH * 4), lT = new T3.DataTexture(lD, LW, LH); lT.magFilter = lT.minFilter = T3.LinearFilter;
  const pic = async u => { const t = new T3.Texture(await bitmap(u)); t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = T3.LinearFilter; t.needsUpdate = true; return t; };
  const [liT, giT] = await Promise.all([pic(S.light), pic(S.info)]);
  const depthRT = n => { const t = new T3.WebGLRenderTarget(n, n, { depthBuffer: true }); t.depthTexture = new T3.DepthTexture(n, n, T3.UnsignedIntType); t.depthTexture.compareFunction = T3.LessEqualCompare; t.depthTexture.magFilter = t.depthTexture.minFilter = T3.LinearFilter; return t; };
  const shRT = depthRT(small ? 1024 : 3072), NR = small ? 220 : 420;
  const U = { uYear: { value: 2026 }, uT: { value: 0 }, uN: { value: 0 }, uE: { value: 0 }, uLate: { value: 1 }, uSun: { value: new T3.Vector3(0, 0, 1) }, uSunC: { value: new T3.Vector3() }, uSky: { value: new T3.Vector3() }, uCam: { value: new T3.Vector3() }, uSM: { value: new T3.Matrix4() }, uSh: { value: shRT.depthTexture }, uShOn: { value: 1 }, uLM: { value: lT }, uLI: { value: liT }, uGI: { value: giT }, uBnd: { value: new T3.Vector4(...S.bnd) }, uAt: { value: atT }, uLP: { value: lpT }, uMat: { value: mT }, uPix: { value: .001 }, uNr: { value: NR }, uDpr: { value: 1 } };
  const NOB = { blending: T3.NoBlending }, ALPHA = { blending: T3.CustomBlending, blendSrc: T3.OneFactor, blendDst: T3.OneMinusSrcAlphaFactor }, ADD = { blending: T3.CustomBlending, blendSrc: T3.OneFactor, blendDst: T3.OneFactor };
  const mat = (v, f, x = {}) => new T3.RawShaderMaterial({ glslVersion: T3.GLSL3, uniforms: U, vertexShader: HV + VS + v, fragmentShader: HEAD + OUT + f, side: T3.DoubleSide, transparent: true, ...NOB, ...x });
  const scene = new T3.Scene(), cam = new T3.PerspectiveCamera(60, 1, 1, 95000); cam.up.set(0, 0, 1);
  const add = (g, m, order) => { const q = new T3.Mesh(g, m); q.frustumCulled = false; q.renderOrder = order; scene.add(q); return q; };
  const F = (a, n) => new T3.BufferAttribute(a, n);
  const HIDE = 'gl_Position=vec4(2.,2.,2.,1.);return;', PV = 'gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);';

  // sky
  const skyG = new T3.BufferGeometry(); skyG.setAttribute('position', F(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  U.uIV = { value: new T3.Matrix4() };
  add(skyG, mat('in vec3 position;uniform mat4 uIV;out vec3 r;void main(){vec4 q=uIV*vec4(position.xy,1.,1.);r=q.xyz/q.w-uCam;gl_Position=vec4(position.xy,1.,1.);}',
    `in vec3 r;void main(){vec3 d=normalize(r),c=sky(d,true);float wn=1.-smoothstep(-.24,-.02,uE);if(wn>.2&&d.z>.05){vec2 q=vec2(atan(d.y,d.x),asin(d.z))*260.;ivec2 i=ivec2(floor(q));float h=h2(i.x,i.y);if(h>.994){vec2 f=fract(q)-.5;c+=vec3(.9,.92,1.)*((h-.994)*170.*exp(-dot(f,f)*26.)*.5*wn*mix(1.6,.6,smoothstep(1935.,2000.,uYear))*smoothstep(.05,.25,d.z));}}o=vec4(c,1.);}`, { depthTest: false, depthWrite: false }), 0);

  // ground: open desert, then suburbs outside the mapped area and paving or lawn inside it
  const GP = 60000, grG = new T3.PlaneGeometry(2 * GP, 2 * GP, 24, 24), bl = S.bl;
  add(grG, mat('in vec3 position;out vec3 p;void main(){p=position;' + PV + '}', `in vec3 p;uniform float uPix;
float by(vec2 q){return 1941.+length((q-vec2(2800.,6200.))*vec2(1.,.9))*.0052+fbm(q*.0011+vec2(5.,9.),3)*26.-13.;}
void main(){vec2 q=p.xy;float ds=length(p-uCam),w=clamp(max(length(dFdx(q)),length(dFdy(q)))*.8,.02,400.),n=fbm(q*.004,4),n2=ds<2500.?fbm(q*.06,3):.44;
 vec3 al=mix(vec3(.43,.305,.19),vec3(.30,.22,.15),n*1.3)*(.78+.4*n2);al=mix(al,vec3(.50,.39,.27),smoothstep(.52,.62,fbm(q*vec2(.0016,.005)+vec2(31.,-4.),4))*.5);vec3 em=vec3(0.);
 vec2 e=abs(q-(uBnd.xy+uBnd.zw)*.5)-(uBnd.zw-uBnd.xy)*.5;float in_=1.-smoothstep(-90.,-10.,max(e.x,e.y)+40.*(n-.5)),urb=0.;vec3 gi=vec3(0.);
 if(in_>0.){gi=texture(uGI,vec2(q.x-uBnd.x,uBnd.w-q.y)/(uBnd.zw-uBnd.xy)).rgb;urb=smoothstep(-.4,.8,uYear-1931.-gi.r*127.5-9.*smoothstep(.44,.60,fbm(q*.0075+3.,3)));}
 if(w<3.&&urb<.99){float g=9.5;ivec2 i=ivec2(floor(q/g));if(h2(i.x,i.y)>.45){vec2 a=(q/g-floor(q/g)-.25-.5*vec2(h2(i.x+7,i.y),h2(i.x,i.y+9)))*g;float d=dot(a,a),r=.7+1.1*h2(i.x+3,i.y+5);al=mix(al,vec3(.13,.145,.075)*(.7+.6*noise(q*2.)),(1.-smoothstep(r*r*.4,r*r,d))*(1.-smoothstep(1.4,3.,w)));}if(ds<300.)al*=.85+.3*noise(q*1.7);}else al*=.94;
 vec3 desert=al;float U_=smoothstep(0.,5.,uYear-by(q))*(1.-in_);
 if(U_>0.){float st=max(puls(q.x+4.,170.,.055,w),puls(q.y+4.,86.,.10,w));vec3 c=mix(vec3(.36,.33,.29),vec3(.20,.22,.15),.35+.5*noise(q*.013))*(.8+.4*(ds<3000.?noise(q*.11):.5));if(noise(q*.0022+vec2(40.,0.))>.62)c=mix(c,vec3(.27),.7);c=mix(c,vec3(.115,.113,.112),st);al=mix(al,c,U_*.93);
  if(uN>0.){vec2 a=mod(q+4.+vec2(85.,43.)+vec2(170.,86.)*400.,vec2(170.,86.))-vec2(85.,43.)-vec2(4.7,4.3);float s=max(9.,w*.8),pool=exp(-dot(a,a)/(2.*s*s))*81./(s*s);ivec2 i=ivec2(floor((q+4.)/vec2(170.,86.)));vec3 lc=h2(i.x+3,i.y)>.7?vec3(.95,.9,.8):vec3(1.,.6,.26),av=vec3(.017,.0105,.006)*(.3+1.1*noise(q*.0021+7.))*(1.-smoothstep(9000.,17000.,length(q)));
   em+=(mix(lc*(pool*.26*(.5+h2(i.x,i.y))),av,smoothstep(30.,90.,w))+av*.25)*U_*uN;}}
 if(in_>0.){vec3 pv=mix(vec3(.18,.17,.155),vec3(.27,.245,.21),smoothstep(.32,.62,fbm(q*.03,5)))*(.74+.55*n2),lw=mix(vec3(.055,.10,.026),vec3(.13,.19,.055),smoothstep(.28,.66,fbm(q*.05,4)))*(.85+.3*n2);al=mix(al,mix(desert,mix(pv,lw,smoothstep(.3,.7,gi.g)),urb),in_);}
 o=vec4(finish(al,em,0.,vec3(1.),vec3(0.,0.,1.),p),1.);}`), 1);

  // buildings. Every vertex points at a material and at a row of dates; a part rises before its opening year and sinks when it is demolished in passing
  const DYN = `in vec3 aP;in float aU;in vec2 aO;vec4 a0,a1;float hc;bool dyn(out vec3 p,out float z){int k=int(aO.y+.5);ivec2 c=ivec2((k&255)*2,k>>8);a0=texelFetch(uAt,c,0);a1=texelFetch(uAt,c+ivec2(1,0),0);p=aP;z=p.z;float g=sat((uYear-a0.x+a0.y)/a0.y),s=0.;if(g<=0.)return false;
 if(uYear>=a0.w){float q=(uT-a1.y)/2.2;if(a1.y<=0.||q>=1.||q<0.)return false;s=max(a0.z,45.)*1.05*q*q;}hc=a0.z;if(g<1.){hc=a0.z*g;p.z=min(p.z,hc);z=p.z;}p.z-=s;return true;}`;
  const bV = DYN + 'out vec3 p,r;out vec2 uv;flat out int mi;flat out vec3 q;void main(){float z;if(!dyn(p,z)){' + HIDE + '}mi=int(aO.x+.5);uv=vec2(aU,z);q=vec3(a1.x,a0.z,hc);r=p-uCam;' + PV + '}';
  const tileM = mat(bV, FACE + MATF + 'in vec3 p,r;in vec2 uv;flat in int mi;flat in vec3 q;void main(){o=vec4(surf(mi,uv,vec2(0.),q.x,q.y,q.z,p,fn(r),vec3(-1.)),1.);}');
  const tile = async m => { const [v, x] = await Promise.all([raw(m.v), raw(m.i)]), C = cols(v, m.n, 6), P = new Float32Array(m.n * 4), A = new Uint16Array(m.n * 2); for (let i = 0; i < m.n; i++) { P[i * 4] = C[0][i] * .01; P[i * 4 + 1] = C[1][i] * .01; P[i * 4 + 2] = C[2][i] * .01; P[i * 4 + 3] = C[5][i] * .05; A[i * 2] = C[3][i]; A[i * 2 + 1] = C[4][i]; }
    const g = new T3.BufferGeometry(), b = new T3.InterleavedBuffer(P, 4); g.setAttribute('aP', new T3.InterleavedBufferAttribute(b, 3, 0)); g.setAttribute('aU', new T3.InterleavedBufferAttribute(b, 1, 3)); g.setAttribute('aO', F(A, 2)); g.setIndex(F(indices(x, m.t, m.n), 1)); const lo = new T3.Vector3(m.b[0], m.b[1], m.b[2]), hi = new T3.Vector3(m.b[3], m.b[4], m.b[5]); g.boundingBox = new T3.Box3(lo, hi); g.boundingSphere = g.boundingBox.getBoundingSphere(new T3.Sphere()); const q = new T3.Mesh(g, tileM); q.renderOrder = 10; scene.add(q); return q; };
  const tiles = [], fine = []; { let k = 0; for (const m of S.base) { tiles.push(await tile(m)); if (++k % 24 === 0) { $('msg').textContent = `Building the Strip: ${Math.round(k / S.base.length * 90)}%`; await breathe(); } } S.base = null; }
  // roads, car parks, plazas, lawns and pools lie flat and are painted in order; raised roads are drawn with the buildings
  { const fV = DYN + 'in vec4 aV;out vec3 p,r;out vec2 uv;flat out vec2 rd;flat out int mi;flat out vec3 q;void main(){float z;if(!dyn(p,z)){' + HIDE + '}mi=int(aO.x+.5);uv=vec2(aU,aV.x);rd=aV.yz;q=vec3(a1.x,a0.z,hc);r=p-uCam;' + PV + '}', fF = n => FACE + MATF + `in vec3 p,r;in vec2 uv;flat in vec2 rd;flat in int mi;flat in vec3 q;void main(){o=vec4(surf(mi,uv,rd,q.x,q.y,q.z,p,${n},vec3(-1.)),1.);}`;
    const flat = async m => { const C = cols(await raw(m.v), m.n, 9), P = new Float32Array(m.n * 8), A = new Uint16Array(m.n * 2); for (let i = 0; i < m.n; i++) { const k = i * 8, t = S.mat[C[3][i]][0], a = t === 21 || t === 22 ? .02 : .05; P[k] = C[0][i] * .01; P[k + 1] = C[1][i] * .01; P[k + 2] = C[2][i] * .01; P[k + 3] = C[5][i] * a; P[k + 4] = C[6][i] * (t === 21 ? .25 : .02); P[k + 5] = C[7][i] * .05; P[k + 6] = C[8][i]; A[i * 2] = C[3][i]; A[i * 2 + 1] = C[4][i]; }
      const g = new T3.BufferGeometry(), b = new T3.InterleavedBuffer(P, 8); g.setAttribute('aP', new T3.InterleavedBufferAttribute(b, 3, 0)); g.setAttribute('aU', new T3.InterleavedBufferAttribute(b, 1, 3)); g.setAttribute('aV', new T3.InterleavedBufferAttribute(b, 4, 4)); g.setAttribute('aO', F(A, 2)); g.setIndex(F(indices(await raw(m.i), m.t, m.n), 1)); return g; };
    add(await flat(S.flat), mat(fV, fF('vec3(0.,0.,1.)'), { depthTest: false, depthWrite: false }), 2); add(await flat(S.ramp), mat(fV, fF('fn(r)')), 10); S.flat = S.ramp = null; }

  // mountains
  { const h = await unz(S.mount.h, Int16Array), { nr, na, r } = S.mount, V = new Float32Array(nr * na * 3), ix = []; for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const a = j / (na - 1) * 2 * Math.PI, k = (i * na + j) * 3; V[k] = r[i] * Math.cos(a); V[k + 1] = r[i] * Math.sin(a); V[k + 2] = h[i * na + j]; if (i && j) { const q = i * na + j; ix.push(q - na - 1, q - na, q, q - na - 1, q, q - 1); } }
    const g = new T3.BufferGeometry(); g.setAttribute('position', F(V, 3)); g.setIndex(ix); g.computeVertexNormals();
    add(g, mat('in vec3 position,normal;out vec3 p,n;void main(){p=position;n=normal;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', `in vec3 p,n;void main(){if(p.z<1.)discard;vec3 m=normalize(n);if(m.z<0.)m=-m;float a=fbm(p.xy*.0009,4),b=fbm(p.xy*.004+p.z*.002,3);m=normalize(m+vec3(b-.44,fbm(p.yx*.004,3)-.44,0.)*.7);vec3 al=mix(vec3(.36,.27,.21),vec3(.25,.20,.18),a*1.5)*(.7+.35*m.z+.25*b);o=vec4(finish(al,vec3(0.),0.,vec3(1.),m,p),1.);}`), 5); }

  // houses and warehouses
  const inst = [];
  const house = async (key, geo, base, n0) => { const a = await unz(S[key], Float32Array), n = a.length / 8, g = new T3.InstancedBufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index); const b = new T3.InstancedInterleavedBuffer(a, 8); g.setAttribute('iA', new T3.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('iB', new T3.InterleavedBufferAttribute(b, 4, 4)); g.instanceCount = n;
    const yr = new Float32Array(n); for (let i = 0; i < n; i++) yr[i] = a[i * 8 + 6]; inst.push({ g, yr, n });
    const v = `in vec3 position;in float aU,aR;in vec4 iA,iB;uniform float uP;out vec3 p,r;out float u,z;flat out ivec2 om;flat out float rf,H;void main(){float g=sat((uYear-iB.z)/.5);vec3 q=position*vec3(iA.zw,iB.x);if(aR>.5)q.z=iB.x+aR*0.+position.z*1.8-1.8*0.;q.z*=g;float c=cos(iB.y),s=sin(iB.y);p=vec3(iA.xy+vec2(q.x*c-q.y*s,q.x*s+q.y*c),q.z);u=aU*(abs(position.x)>.49&&aU>1.5?iA.w:iA.z);z=q.z;H=iB.x;rf=aR;om=ivec2(int(iB.w+.5)+${base},gl_InstanceID%977);r=p-uCam;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
    add(g, mat(v, FACE + MATF + `in vec3 p,r;in float u,z;flat in ivec2 om;flat in float rf,H;void main(){vec3 n=fn(r);vec3 rc=vec3(-1.);if(rf>.5){int k=om.y%4;rc=k==0?vec3(.34,.22,.16):k==1?vec3(.40,.34,.28):k==2?vec3(.26,.22,.20):vec3(.46,.42,.38);o=vec4(finish(rc*(.8+.3*noise(p.xy*.6)),vec3(0.),0.,vec3(1.),n,p),1.);return;}o=vec4(surf(om.x,vec2(u,z),vec2(0.),float(om.y)*.001,H,H,p,n,rc),1.);}`), n0); };
  const boxG = gab => { const P = [], Uv = [], Rf = []; const q = (a, b, c, d, u, rf = 0) => { P.push(...a, ...b, ...c, ...a, ...c, ...d); Uv.push(0, u, u, 0, u, 0); for (let i = 0; i < 6; i++) Rf.push(rf); }, h = .5; q([-h, -h, 0], [h, -h, 0], [h, -h, 1], [-h, -h, 1], 1); q([h, -h, 0], [h, h, 0], [h, h, 1], [h, -h, 1], 1); q([h, h, 0], [-h, h, 0], [-h, h, 1], [h, h, 1], 1); q([-h, h, 0], [-h, -h, 0], [-h, -h, 1], [-h, h, 1], 1);
    if (!gab) q([-h, -h, 1], [h, -h, 1], [h, h, 1], [-h, h, 1], 1); else { const e = .55; q([-e, -e, 0], [e, -e, 0], [e, 0, 1], [-e, 0, 1], 1, 1); q([e, e, 0], [-e, e, 0], [-e, 0, 1], [e, 0, 1], 1, 1); for (const s of [-1, 1]) { P.push(s * h, -h, 0, s * h, h, 0, s * h, 0, 1); Uv.push(0, 0, 0); Rf.push(1, 1, 1); } }
    const g = new T3.BufferGeometry(); g.setAttribute('position', F(new Float32Array(P), 3)); g.setAttribute('aU', F(new Float32Array(Uv), 1)); g.setAttribute('aR', F(new Float32Array(Rf), 1)); return g; };
  await house('house', boxG(true), S.hm[0], 11); await house('ware', boxG(false), S.hm[1], 11);

  // things drawn only when the camera is near: [x, y, ..., opens, goes] lists, picked again as you move
  const nearSets = []; let nearAll = true;
  const nearSet = (A, s, iy, R_, geo, m, cap, order) => { const D = new Float32Array(cap * s), b = new T3.InstancedInterleavedBuffer(D, s); b.setUsage(T3.DynamicDrawUsage); const g = new T3.InstancedBufferGeometry(); for (const k in geo) g.setAttribute(k, F(new Float32Array(geo[k][0]), geo[k][1])); for (let i = 0; i < s; i += 4) g.setAttribute('i' + 'ABC'[i / 4], new T3.InterleavedBufferAttribute(b, Math.min(4, s - i), i)); g.instanceCount = 0; add(g, m, order); nearSets.push({ A, s, iy, R: R_, D, b, g, cap, at: new T3.Vector3(1e9, 0, 0) }); };
  const near = () => { for (const t of fine) t.visible = t.geometry.boundingBox.distanceToPoint(pos) < (small ? 330 : 780); if (small) for (const t of tiles) t.visible = t.geometry.boundingBox.distanceToPoint(pos) < 3600;
    const y = yf(); for (const q of nearSets) { if (!nearAll && q.at.distanceToSquared(pos) < q.R * q.R * .008) continue; q.at.copy(pos); const { A, s, iy, D } = q, r2 = (q.R * 1.1) ** 2, z2 = pos.z * pos.z; let n = 0; if (z2 < r2) for (let i = 0; i < A.length; i += s) { if (y < A[i + iy] || y > A[i + iy + 1]) continue; const dx = A[i] - pos.x, dy = A[i + 1] - pos.y; if (dx * dx + dy * dy + z2 > r2) continue; for (let k = 0; k < s; k++) D[n * s + k] = A[i + k]; if (++n >= q.cap) break; } q.g.instanceCount = n; if (n) { q.b.clearUpdateRanges?.(); q.b.needsUpdate = true; } } nearAll = false; };

  // trees and palms: light shapes far off, full ones close by
  { const a = await unz(S.tree, Float32Array), tr = [[], [], []]; for (let i = 0; i < a.length; i += 6) { const k = a[i + 5]; tr[k].push(a[i], a[i + 1], a[i + 2], (i * .618) % 6.283, a[i + 3], a[i + 4]); }
    const oct = [], c4 = k => [.38 * Math.cos(k * Math.PI / 3), .38 * Math.sin(k * Math.PI / 3), .62 + (k % 2) * .08]; for (let k = 0; k < 6; k++) oct.push(...c4(k), ...c4(k + 1), 0, 0, 1, ...c4(k + 1), ...c4(k), 0, 0, .18);
    const pm = []; for (let k = 0; k < 3; k++) { const p = j => [.018 * Math.cos(j * 2.094), .018 * Math.sin(j * 2.094)]; const [x, y] = p(k), [X, Y] = p(k + 1); pm.push(x, y, 0, X, Y, 0, X, Y, .9, x, y, 0, X, Y, .9, x, y, .9); } for (let k = 0; k < 8; k++) { const t = k * .785, b = t + .42; pm.push(0, 0, .93, .24 * Math.cos(t), .24 * Math.sin(t), .95, .27 * Math.cos(b), .27 * Math.sin(b), .80); }
    const cy = []; for (let k = 0; k < 5; k++) { const p = (j, r, z) => [r * Math.cos(j * 1.2566), r * Math.sin(j * 1.2566), z]; cy.push(...p(k, .05, 0), ...p(k + 1, .05, 0), ...p(k + 1, .14, .3), ...p(k, .05, 0), ...p(k + 1, .14, .3), ...p(k, .14, .3), ...p(k, .14, .3), ...p(k + 1, .14, .3), 0, 0, 1); }
    // close palm: trunk and 18 folded fronds; aL = along, across, is-frond
    const PP = [], PL = [], tri = (...v) => v.forEach(([x, y, z, a, b, c]) => { PP.push(x, y, z); PL.push(a, b, c); }), quad = (a, b, c, d) => tri(a, b, c, a, c, d);
    for (let k = 0; k < 6; k++) for (let h = 0; h < 2; h++) { const p = (j, z) => { const r = .026 - .009 * z; return [r * Math.cos(j * 1.0472), r * Math.sin(j * 1.0472), z * .86, z, 0, 0]; }; quad(p(k, h / 2), p(k + 1, h / 2), p(k + 1, h / 2 + .5), p(k, h / 2 + .5)); }
    for (let k = 0; k < 18; k++) { const t = k * 2.39996, up = 1 - k / 17, el = -.35 + up * 1.35, L = .24 + .05 * ((k * 7) % 5) / 5, c = Math.cos(t), s = Math.sin(t); let r = 0, z = .86, e = el; const P = [[0, .86]]; for (let i = 0; i < 4; i++) { r += Math.cos(e) * L / 4; z += Math.sin(e) * L / 4; e -= .42; P.push([r, z]); } const w = [.010, .042, .046, .034, .006]; for (let i = 0; i < 4; i++) for (const d of [-1, 1]) { const q = (j, o) => { const [R_, Z] = P[j], W = w[j] * o; return [c * R_ - s * W, s * R_ + c * W, Z - Math.abs(o) * w[j] * .45, j / 4, o, 1]; }; quad(q(i, 0), q(i + 1, 0), q(i + 1, d), q(i, d)); } }
    // close leafy tree: trunk and lumps of foliage
    const LP_ = [], LL = [], ico = new T3.IcosahedronGeometry(1, 1).attributes.position.array, blob = (x, y, z, r, h) => { for (let i = 0; i < ico.length; i += 3) { const a = ico[i], b = ico[i + 1], c = ico[i + 2], j = 1 + .22 * Math.sin(a * 5 + x * 40) * Math.cos(b * 6 + z * 30) + .12 * Math.sin(c * 9); LP_.push(x + a * r * j, y + b * r * j, z + c * h * j); LL.push(a, b, c + 3); } };
    for (let k = 0; k < 5; k++) { const p = (j, z) => [.03 * (1 - z * .5) * Math.cos(j * 1.2566), .03 * (1 - z * .5) * Math.sin(j * 1.2566), z]; for (const v of [p(k, 0), p(k + 1, 0), p(k + 1, .5), p(k, 0), p(k + 1, .5), p(k, .5)]) { LP_.push(...v); LL.push(v[0] * 30, v[1] * 30, 0); } } blob(0, 0, .70, .27, .25); blob(.20, .06, .58, .20, .17); blob(-.15, .15, .60, .20, .18); blob(-.04, -.20, .56, .21, .17);
    const col = ['vec3(.062,.10,.032)', 'h<.86?vec3(.24,.19,.14):vec3(.075,.12,.04)', 'vec3(.035,.062,.022)'], place = 'float c=cos(iA.w),s=sin(iA.w),g=mix(.35,1.,sat((uYear-iB.x)/6.));vec3 q=position*iA.z*g;p=vec3(iA.xy+vec2(q.x*c-q.y*s,q.x*s+q.y*c),q.z);r=p-uCam;';
    [oct, pm, cy].forEach((P, k) => { const d = new Float32Array(tr[k]); if (!d.length) return; const g = new T3.InstancedBufferGeometry(); g.setAttribute('position', F(new Float32Array(P), 3)); const b = new T3.InstancedInterleavedBuffer(d, 6); g.setAttribute('iA', new T3.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('iB', new T3.InterleavedBufferAttribute(b, 2, 4)); g.instanceCount = d.length / 6;
      const v = c => 'in vec3 position;in vec4 iA;in vec2 iB;uniform float uNr;out vec3 p,r;out float h;void main(){if(uYear<iB.x||uYear>iB.y' + c + '){' + HIDE + '}' + place + 'h=position.z;' + PV + '}';
      add(g, mat(v(k < 2 ? '||distance(vec3(iA.xy,0.),uCam)<uNr' : ''), FACE + `in vec3 p,r;in float h;void main(){vec3 n=fn(r);vec3 al=${col[k].includes('?') ? '(' + col[k] + ')' : col[k]}*(.6+.8*noise(p.xy*1.3+p.z));n=normalize(n+vec3(0.,0.,.4));o=vec4(finish(al,vec3(0.),0.,vec3(1.),n,p),1.);}`), 12); shadowGeo.push([g, v('')]); });
    const nv = 'in vec3 position,aL;in vec4 iA;in vec2 iB;uniform float uNr;out vec3 p,r,l,n0;void main(){if(distance(vec3(iA.xy,0.),uCam)>=uNr){' + HIDE + '}' + place + 'l=aL;n0=vec3(aL.x*c-aL.y*s,aL.x*s+aL.y*c,aL.z);' + PV + '}';
    nearSet(new Float32Array(tr[1]), 6, 4, NR, { position: [PP, 3], aL: [PL, 3] }, mat(nv, FACE + `in vec3 p,r,l,n0;void main(){vec3 n=fn(r),al;if(l.z>.5){float ds=length(r);if(ds<230.&&abs(l.y)>.14&&fract(l.x*13.-abs(l.y)*.7)>.66)discard;n=normalize(n+vec3(0.,0.,.5));al=mix(vec3(.05,.085,.026),vec3(.12,.165,.06),l.x)*(.8+.4*abs(l.y));}else al=mix(vec3(.21,.165,.12),vec3(.30,.235,.16),step(.5,fract(l.x*26.)))*(l.x>.9?.6:1.);o=vec4(finish(al,uN*al*exp(-p.z/5.)*vec3(.7,.5,.3),0.,vec3(1.),n,p),1.);}`), small ? 260 : 1500, 12);
    nearSet(new Float32Array(tr[0]), 6, 4, NR, { position: [LP_, 3], aL: [LL, 3] }, mat(nv, FACE + `in vec3 p,r,l,n0;void main(){vec3 n,al;if(l.z>1.5){float q=noise(p.xy*2.6+p.z*1.7)*.6+noise(p.yx*6.+p.z*5.)*.4;if(length(r)<230.&&q<.27)discard;n=normalize(normalize(vec3(n0.xy,n0.z-3.))+(vec3(noise(p.xy*4.),noise(p.yz*4.),noise(p.zx*4.))-.5)*1.1);al=mix(vec3(.03,.055,.016),vec3(.10,.155,.048),q);}else{n=normalize(vec3(n0.xy,.01));al=vec3(.16,.12,.085);}o=vec4(finish(al,uN*al*exp(-p.z/5.)*vec3(.7,.5,.3),0.,vec3(1.),n,p),1.);}`), small ? 200 : 1300, 12); }

  // cars: a body, a cabin, lights; k tells the shader which part it is painting
  const CAR = (() => { const P = [], K_ = [], f = (a, b, c, d, k) => { P.push(...a, ...b, ...c, ...a, ...c, ...d); for (let i = 0; i < 6; i++) K_.push(k); }; const bx = (l0, l1, w, z0, L0, L1, w1, z1, k) => { f([l0, -w, z0], [l1, -w, z0], [L1, -w1, z1], [L0, -w1, z1], k); f([l1, w, z0], [l0, w, z0], [L0, w1, z1], [L1, w1, z1], k); f([l1, -w, z0], [l1, w, z0], [L1, w1, z1], [L1, -w1, z1], k); f([l0, w, z0], [l0, -w, z0], [L0, -w1, z1], [L0, w1, z1], k); }; const top = (l0, l1, w, z, k) => f([l0, -w, z], [l1, -w, z], [l1, w, z], [l0, w, z], k);
    bx(-2.32, 2.32, .93, .22, -2.3, 2.26, .92, .72, 0); bx(-2.3, 2.26, .92, .72, -2.18, 1.95, .82, .97, 0); top(-2.18, 1.95, .82, .97, 0); bx(-1.85, 1.05, .80, .97, -1.15, .35, .64, 1.45, 3); top(-1.15, .35, .64, 1.46, 0); for (const y of [-.62, .62]) { f([2.33, y - .22, .55], [2.33, y + .22, .55], [2.31, y + .22, .72], [2.31, y - .22, .72], 1); f([-2.34, y + .24, .60], [-2.34, y - .24, .60], [-2.33, y - .24, .78], [-2.33, y + .24, .78], 2); } for (const x of [-1.42, 1.42]) for (const y of [-.94, .94]) f([x - .34, y, .02], [x + .34, y, .02], [x + .34, y, .64], [x - .34, y, .64], 5); const n = P.length / 9; f([2.7, -.93, .12], [11.3, -2, .12], [11.3, 2, .12], [2.7, .93, .12], 4); return { P, K_, n }; })();
  const paint = `vec3 cc(float c){return c<.22?vec3(.62,.62,.61):c<.38?vec3(.03,.03,.034):c<.52?vec3(.40,.41,.43):c<.62?vec3(.10,.105,.115):c<.72?vec3(.32,.03,.025):c<.82?vec3(.04,.09,.24):c<.90?vec3(.48,.43,.34):vec3(.78,.78,.76);}`;
  const carF = lit => FACE + paint + `in vec3 p,r;flat in float k,c;void main(){vec3 al=cc(c),em=vec3(0.);float sp=.14;if(k>4.5){al=vec3(.018);sp=0.;}else if(k>2.5){al=vec3(.02,.023,.028);sp=.35;}else if(k>1.5){al=vec3(.25,.02,.02);em=vec3(1.,.06,.03)*${lit ? '3.6' : '0.'}*max(uN,.02);}else if(k>.5){al=vec3(.7);em=vec3(1.,.93,.80)*${lit ? '5.5' : '0.'}*max(uN,.02);}o=vec4(finish(al,em,sp,vec3(1.),fn(r),p),1.);}`;
  // traffic runs along the mapped lanes, moved on the graphics card
  const traffic = {}; { const D = await unz(S.car, Float32Array), n = D.length / 8, g = new T3.InstancedBufferGeometry(); g.setAttribute('position', F(new Float32Array(CAR.P.slice(0, CAR.n * 9)), 3)); g.setAttribute('aK', F(new Float32Array(CAR.K_.slice(0, CAR.n * 3)), 1)); const b = new T3.InstancedInterleavedBuffer(D, 8); g.setAttribute('iA', new T3.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('iB', new T3.InterleavedBufferAttribute(b, 4, 4)); traffic.g = g; traffic.n = n; traffic.rank = new Float32Array(n); for (let i = 0; i < n; i++) traffic.rank[i] = D[i * 8 + 5];
    const tv = `in vec3 position;in float aK;in vec4 iA,iB;out vec3 p,r;flat out float k,c;void main(){if(uYear<iB.z||uYear>iB.w||(aK>3.5&&aK<4.5&&uN<.05)){${HIDE}}
 float L=iA.z,n=iA.y-1.,s=mod(iA.w+iB.x*uT,L)/L*n,f=min(floor(s),n-1.);int i=int(iA.x+f+.5);vec3 a=texelFetch(uLP,ivec2(i&511,i>>9),0).xyz,b=texelFetch(uLP,ivec2((i+1)&511,(i+1)>>9),0).xyz,d=normalize(b-a),c0=mix(a,b,s-f);vec2 rt=normalize(vec2(d.y,-d.x));
 float sc=clamp(distance(c0,uCam)/900.,1.,5.);vec3 q=position*vec3(sc,sc,min(sc,2.));p=c0+d*q.x+vec3(rt*q.y,q.z-.2);k=aK;c=fract(iA.w*7.31+iB.y*19.7);r=p-uCam;${PV}}`;
    add(g, mat(tv, carF(true)), 13); const bg = new T3.InstancedBufferGeometry(); bg.setAttribute('position', F(new Float32Array(CAR.P.slice(CAR.n * 9)), 3)); bg.setAttribute('aK', F(new Float32Array(CAR.K_.slice(CAR.n * 3)), 1)); for (const k of ['iA', 'iB']) bg.setAttribute(k, g.getAttribute(k)); traffic.b = bg;
    add(bg, mat(tv.replace('out vec3 p,r;', 'out vec3 p,r;out float e;').replace('k=aK;', 'k=aK;e=(position.x-2.7)/8.6;'), 'in float e;void main(){o=vec4(vec3(1.,.88,.66)*uN*.20*(1.-e)*(1.-e),1.);}', { ...ADD, depthWrite: false }), 14); }

  // lights across the valley and, close to the Strip, lamp heads
  const dots = (D, order) => { const g = new T3.BufferGeometry(); g.setAttribute('aP', F(D, 4)); const m = mat(`in vec4 aP;uniform float uDpr;out vec3 c;void main(){vec3 p=aP.xyz;float ds=distance(p,uCam);if(uN<.03||uYear<aP.w){${HIDE}}float s=1500./ds*uDpr,h=fract(aP.x*.137+aP.y*.311);gl_PointSize=clamp(s,1.2,5.*uDpr);c=mix(vec3(1.,.58,.25),vec3(1.,.88,.70),h*h)*uN*(.35+.9*fract(h*37.))*min(1.,s*s*2.+.10)*(1.-smoothstep(9000.,15000.,ds)*.6);${PV}}`, 'in vec3 c;void main(){vec2 q=gl_PointCoord-.5;o=vec4(c*exp(-dot(q,q)*9.),1.);}', { ...ADD, depthWrite: false }), q = new T3.Points(g, m); q.frustumCulled = false; q.renderOrder = order; scene.add(q); };
  { const a = await unz(S.far, Float32Array), n = Math.floor(a.length / 3 * (small ? .4 : 1)), D = new Float32Array(n * 4); for (let i = 0; i < n; i++) D.set([a[i * 3], a[i * 3 + 1], 6, a[i * 3 + 2]], i * 4); dots(D, 14); }

  // tower cranes stand over a site until it opens
  { const P = [], beam = (a, b, r) => { const d = new T3.Vector3(...b).sub(new T3.Vector3(...a)).normalize(), u = new T3.Vector3(Math.abs(d.z) > .8 ? 1 : 0, 0, Math.abs(d.z) > .8 ? 0 : 1).cross(d).normalize().multiplyScalar(r), v = d.clone().cross(u); const c = (q, i) => { const s = [[1, 1], [-1, 1], [-1, -1], [1, -1]][i % 4]; return [q[0] + u.x * s[0] + v.x * s[1], q[1] + u.y * s[0] + v.y * s[1], q[2] + u.z * s[0] + v.z * s[1]]; }; for (let i = 0; i < 4; i++) P.push(...c(a, i), ...c(a, i + 1), ...c(b, i + 1), ...c(a, i), ...c(b, i + 1), ...c(b, i)); };
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) beam([x, y, -230], [x, y, 24], .12); for (let z = -57; z < 24; z += 3) { const s = (z / 3) % 2 ? 1 : -1; beam([-1, -s, z], [1, s, z + 3], .07); beam([-s, 1, z], [s, -1, z + 3], .07); } for (const y of [-.7, .7]) beam([-14, y, 24], [52, y, 24], .12); beam([-14, 0, 25.4], [52, 0, 25.4], .12); for (let x = -14; x < 52; x += 3) { beam([x, -.7, 24], [x + 1.5, 0, 25.4], .06); beam([x + 1.5, 0, 25.4], [x + 3, .7, 24], .06); } beam([0, 0, 24], [0, 0, 33], .3); beam([0, 0, 33], [40, 0, 25.4], .07); beam([0, 0, 33], [-13, 0, 25.4], .07); beam([-14, 0, 22.4], [-10, 0, 22.4], 1.2); beam([30, 0, 24], [30, 0, 6], .05);
    const a = await unz(S.crane, Float32Array), g = new T3.InstancedBufferGeometry(); g.setAttribute('position', F(new Float32Array(P), 3)); const b = new T3.InstancedInterleavedBuffer(a, 5); g.setAttribute('iA', new T3.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('iR', new T3.InterleavedBufferAttribute(b, 1, 4)); g.instanceCount = a.length / 5;
    add(g, mat(`in vec3 position;in vec4 iA;in float iR;out vec3 p,r;void main(){float gd=min(3.2,.35+iA.z/75.),g=(uYear-iA.w+gd)/gd;if(g<=0.||g>1.05){${HIDE}}float t=iR+uT*.10,c=cos(t),s=sin(t);vec3 q=position;q.z+=iA.z*min(g,1.);q.z=max(q.z,0.);p=vec3(iA.xy+vec2(q.x*c-q.y*s,q.x*s+q.y*c),q.z);r=p-uCam;${PV}}`, FACE + 'in vec3 p,r;void main(){vec3 al=vec3(.62,.34,.03);o=vec4(finish(al,al*uN*.12,0.,vec3(1.),fn(r),p),1.);}'), 12); }

  // fountains: Bellagio's lake show, Caesars and others
  { const a = await unz(S.jet, Float32Array), g = new T3.InstancedBufferGeometry(); g.setAttribute('position', F(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); const b = new T3.InstancedInterleavedBuffer(a, 7); g.setAttribute('iA', new T3.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('iB', new T3.InterleavedBufferAttribute(b, 3, 4)); g.instanceCount = a.length / 7;
    add(g, mat(`in vec3 position;in vec4 iA;in vec3 iB;out vec3 p;out vec2 q;flat out float h;void main(){float t=uT,f=iA.w,k;if(iB.x<.5)k=(sin(t*2.1+f)+1.)*.275+.28+(sin(t*.8+f*.13)+1.)*.10;else if(iB.x<1.5)k=.78+.22*sin(t*1.7+f*.33);else if(iB.x<2.5)k=pow(max(sin(t*1.35+f),.02),.6);else k=.93+.07*sin(t*5.+f);h=iA.z*k;if(uYear<iB.y||uYear>iB.z||h<.6){${HIDE}}q=position.xy;vec2 d=normalize(uCam.xy-iA.xy);float w=(.75+.045*h)*mix(.55,1.6,smoothstep(0.,.85,q.y));p=vec3(iA.xy+vec2(-d.y,d.x)*q.x*w,.3+q.y*h);${PV}}`,
      'in vec3 p;in vec2 q;flat in float h;void main(){float n=noise(vec2(q.x*3.+h,p.z*.45-uT*9.))*.6+noise(vec2(q.x*7.,p.z*1.1-uT*14.))*.4,a=(1.-q.x*q.x)*smoothstep(1.,.80,q.y+.18*n)*mix(.80,.45,q.y)*smoothstep(.15,.6,n+.25*(1.-q.y));if(a<.01)discard;vec3 c=vec3(.85,.88,.92)*(uSky*.95+uSunC*.30*max(uE,0.))+vec3(1.,.90,.74)*uN*(.16+.62*exp(-p.z/12.))*1.5;o=vec4(haze(c,p)*a,a);}', { ...ALPHA, depthWrite: false }), 19); }

  // the small parts (signs' frames, balconies, rails, merlons), parked cars and street lamps come after the first picture
  let detailIn = false; const detail = async () => { const D = await load('strip-detail.js', 'STRIPD', SIZE.detail); for (let i = 0; i < D.det.length; i++) { const t = await tile(D.det[i]); t.visible = false; fine.push(t); if (i % 6 === 5) await breathe(); }
    const pk = await unz(D.park, Float32Array), n = pk.length / 5, P = new Float32Array(n * 6); for (let i = 0; i < n; i++) P.set([pk[i * 5], pk[i * 5 + 1], pk[i * 5 + 2], (i * .618) % 1, pk[i * 5 + 3], pk[i * 5 + 4]], i * 6);
    nearSet(P, 6, 4, small ? 330 : 900, { position: [CAR.P.slice(0, CAR.n * 9), 3], aK: [CAR.K_.slice(0, CAR.n * 3), 1] }, mat(`in vec3 position;in float aK;in vec4 iA;in vec2 iB;out vec3 p,r;flat out float k,c;void main(){float C=cos(iA.z),s=sin(iA.z);p=vec3(iA.xy+vec2(position.x*C-position.y*s,position.x*s+position.y*C),position.z+.05);k=aK;c=iA.w;r=p-uCam;${PV}}`, carF(false)), small ? 900 : 7000, 13);
    const la = await unz(D.lamp, Float32Array), m = la.length / 4, Q = new Float32Array(m * 6), H_ = new Float32Array(m * 4); for (let i = 0; i < m; i++) { const [x, y, a, t] = la.subarray(i * 4, i * 4 + 4); Q.set([x, y, a, 0, t, 2100], i * 6); H_.set([x + 2.1 * Math.cos(a), y + 2.1 * Math.sin(a), 9, t], i * 4); }
    const LQ = [], LK = [], box = (a, b, c, d, e, f, k) => { const v = i => [i & 1 ? b : a, i & 2 ? d : c, i & 4 ? f : e]; for (const q of [[0, 1, 5, 4], [1, 3, 7, 5], [3, 2, 6, 7], [2, 0, 4, 6], [0, 2, 3, 1]]) for (const j of [0, 1, 2, 0, 2, 3]) { LQ.push(...v(q[j])); LK.push(k); } }; box(-.09, .09, -.09, .09, 0, 9.2, 0); box(-.06, 2.2, -.06, .06, 9.1, 9.25, 0); box(1.7, 2.6, -.22, .22, 9, 9.14, 1);
    nearSet(Q, 6, 4, small ? 260 : 620, { position: [LQ, 3], aK: [LK, 1] }, mat(`in vec3 position;in float aK;in vec4 iA;in vec2 iB;out vec3 p,r;flat out float k;void main(){float C=cos(iA.z),s=sin(iA.z);p=vec3(iA.xy+vec2(position.x*C-position.y*s,position.x*s+position.y*C),position.z);k=aK;r=p-uCam;${PV}}`, FACE + 'in vec3 p,r;flat in float k;void main(){o=vec4(finish(vec3(.30,.31,.32),k>.5?vec3(1.,.72,.42)*5.*uN:vec3(0.),0.,vec3(1.),fn(r),p),1.);}'), small ? 260 : 1500, 13);
    dots(H_, 14); nearAll = true; detailIn = true; };

  // soft puffs of implosion dust; Luxor beam
  const NP = 260, pD = new Float32Array(NP * 8), pB = new T3.InstancedInterleavedBuffer(pD, 8); pB.setUsage(T3.DynamicDrawUsage);
  { const g = new T3.InstancedBufferGeometry(); g.setAttribute('position', F(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setAttribute('iA', new T3.InterleavedBufferAttribute(pB, 4, 0)); g.setAttribute('iB', new T3.InterleavedBufferAttribute(pB, 4, 4)); g.instanceCount = NP;
    add(g, mat('in vec3 position;in vec4 iA,iB;out vec2 q;out vec3 p;flat out vec4 b;void main(){if(iB.x<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}q=position.xy;b=iB;vec4 v=viewMatrix*vec4(iA.xyz,1.);v.xy+=q*iA.w*vec2(1.,iB.y);p=iA.xyz;gl_Position=projectionMatrix*v;}',
      'in vec2 q;in vec3 p;flat in vec4 b;void main(){float d=dot(q,q);if(d>1.)discard;float n=fbm(q*1.9+b.w*vec2(7.,3.)+vec2(0.,-uT*(b.z<.5?.25:1.6)),4),a=1.-exp(-b.x*exp(-d*2.4)*(.2+1.8*n)*(1.-smoothstep(.7,1.,d)));vec3 c=b.z<.5?vec3(.60,.51,.42)*(uSky+uSunC*.32*max(uE+.12,0.))+vec3(.05,.035,.03)*uN:vec3(.75,.80,.88)*(uSky*.9+uSunC*.25*max(uE,0.))+vec3(.62,.6,.55)*uN;o=vec4(haze(c*(.75+.5*n),p)*a,a);}', { ...ALPHA, depthWrite: false }), 20);
    const bm = new T3.BufferGeometry(); bm.setAttribute('position', F(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
    add(bm, mat('in vec3 position;out vec2 q;void main(){q=position.xy;if(uYear<1993.8||uN<.05){gl_Position=vec4(2.,2.,2.,1.);return;}vec2 c=vec2(-270.,-2144.5),d=normalize(uCam.xy-c);float z=107.+q.y*4200.;gl_Position=projectionMatrix*viewMatrix*vec4(c+vec2(-d.y,d.x)*q.x*(5.+(z-107.)*.022),z,1.);}', 'in vec2 q;void main(){o=vec4(vec3(.80,.86,1.)*uN*.5*exp(-q.x*q.x*4.5)*exp(-q.y*2.8)*(1.-q.y),1.);}', { ...ADD, depthWrite: false }), 21); }

  // shadow pass
  const shScene = new T3.Scene(), shCam = new T3.OrthographicCamera(-1, 1, 1, -1, 1, 9000), shMat = v => new T3.RawShaderMaterial({ glslVersion: T3.GLSL3, uniforms: U, vertexShader: HV + VS + v, fragmentShader: 'precision highp float;out vec4 o;void main(){o=vec4(1.);}', side: T3.DoubleSide });
  const shAdd = (g, v) => { const m = new T3.Mesh(g, shMat(v)); m.frustumCulled = false; shScene.add(m); };
  const shTile = shMat(DYN + 'void main(){vec3 p;float z;gl_Position=dyn(p,z)?projectionMatrix*viewMatrix*vec4(p,1.):vec4(2.,2.,2.,1.);}'); for (const t of tiles) shScene.add(new T3.Mesh(t.geometry, shTile));
  for (const [g, v] of shadowGeo) shAdd(g, v);

  // ---------- picture: bloom, exposure, film look ----------
  let W = 0, Hh = 0, rt, b1, b2, c1, c2; const HF = { type: T3.HalfFloatType, depthBuffer: false };
  const fsV = 'in vec3 position;out vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fq = new T3.Scene(), fc = new T3.Camera(), fm = new T3.Mesh(skyG, null); fm.frustumCulled = false; fq.add(fm);
  const pass = (f, u) => new T3.RawShaderMaterial({ glslVersion: T3.GLSL3, uniforms: u, vertexShader: fsV, fragmentShader: 'precision highp float;in vec2 v;out vec4 o;' + f, depthTest: false, depthWrite: false });
  const pDown = pass('uniform sampler2D a;uniform vec2 e;uniform float th;void main(){vec3 c=vec3(0.);for(int i=-1;i<2;i+=2)for(int j=-1;j<2;j+=2)c+=min(texture(a,v+e*vec2(i,j)).rgb,vec3(6.));o=vec4(max(c*.25-th,0.),1.);}', { a: { value: null }, e: { value: new T3.Vector2() }, th: { value: .75 } });
  const pBlur = pass('uniform sampler2D a;uniform vec2 e;void main(){vec3 c=texture(a,v).rgb*.16;float w[6]=float[](.15,.12,.08,.045,.02,.005);for(int i=0;i<6;i++){vec2 q=e*(float(i)+1.);c+=(texture(a,v+q).rgb+texture(a,v-q).rgb)*w[i];}o=vec4(c,1.);}', { a: { value: null }, e: { value: new T3.Vector2() } });
  const pOut = pass(`uniform sampler2D a,b,c;uniform float ex,sep,ko,t;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}void main(){vec3 x=texture(a,v).rgb+texture(b,v).rgb*.55+texture(c,v).rgb*.24;x*=ex;x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);x=pow(clamp(x,0.,1.),vec3(1./2.2));x+=(x*x*(3.-2.*x)-x)*.5;float g=dot(x,vec3(.25,.62,.13));x=clamp(mix(vec3(g),x,1.16),0.,1.);
 float L=dot(x,vec3(.25,.62,.13));x=mix(x,L*vec3(1.06,.97,.80),sep*.88);x=mix(x,clamp(mix(vec3(L),x,1.18)*vec3(1.05,1.,.92)+vec3(.012,.004,.012),0.,1.),ko*.35);vec2 q=v-.5;x*=1.-.24*pow(dot(q,q)*2.,1.2);x+=(h(v*913.+t)-.5)*(.014+.06*sep);o=vec4(x,1.);}`, { a: { value: null }, b: { value: null }, c: { value: null }, ex: { value: 1 }, sep: { value: 0 }, ko: { value: 0 }, t: { value: 0 } });
  const go = (m, to) => { fm.material = m; R.setRenderTarget(to); R.render(fq, fc); };
  let sharp = false, scale = 1;
  const size = () => { const b = $('view').getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, sharp ? 2 : small ? 1.25 : 1.25) * scale; const w = Math.max(2, Math.round(b.width * dpr)), h = Math.max(2, Math.round(b.height * dpr)); if (w === W && h === Hh) return; W = w; Hh = h; R.setSize(w, h, false);
    for (const x of [rt, b1, b2, c1, c2]) x && x.dispose(); rt = new T3.WebGLRenderTarget(w, h, { type: T3.HalfFloatType, samples: 4 }); const q = [w >> 2 || 1, h >> 2 || 1], z = [w >> 4 || 1, h >> 4 || 1]; b1 = new T3.WebGLRenderTarget(...q, HF); b2 = new T3.WebGLRenderTarget(...q, HF); c1 = new T3.WebGLRenderTarget(...z, HF); c2 = new T3.WebGLRenderTarget(...z, HF); cam.aspect = w / h; cam.fov = w / h < 1 ? 74 : 56; };

  // ---------- time ----------
  const st = { y: 2026, d: 357, m: 1008, cam: [40, -820, 150, 353, -10], ol: 1, of: 1, os: 1, oh: 0 }; // cam: x, y, z, yaw (deg from north, clockwise), pitch
  const leap = y => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0, days = y => leap(y) ? 366 : 365, dateOf = (y, d) => { const q = new Date(2000, 0, 1); q.setFullYear(y, 0, d); return q; };
  { const n = new Date(), y = n.getFullYear(); st.d = Math.round((new Date(y, n.getMonth(), n.getDate()) - new Date(y, 0, 1)) / 864e5) + 1; }
  const yf = () => Math.min(st.y + (Math.min(st.d, days(st.y)) - 1 + st.m / 1440) / days(st.y), 2026.9999);
  // Sun over Las Vegas: standard almanac approximation, Pacific time, with today's daylight-saving rule from 1967 on
  const nth = (y, mo, n) => { const q = new Date(y, mo, 1).getDay(); return new Date(y, mo, 1 + (7 - q) % 7 + 7 * (n - 1)); };
  const dst = (y, d) => { if (y < 1967) return false; const q = dateOf(y, d), a = y >= 2007 ? nth(y, 2, 2) : y >= 1987 ? nth(y, 3, 1) : new Date(y, 3, 30 - new Date(y, 3, 30).getDay()), b = y >= 2007 ? nth(y, 10, 1) : new Date(y, 9, 31 - new Date(y, 9, 31).getDay()); return q >= a && q < b; };
  const sunAt = (y, d, m) => { const g = 2 * Math.PI / days(y) * (d - 1 + (m / 60 - 12) / 24), eq = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g) - .014615 * Math.cos(2 * g) - .040849 * Math.sin(2 * g)), dc = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g) - .002697 * Math.cos(3 * g) + .00148 * Math.sin(3 * g);
    const tz = dst(y, d) ? -7 : -8, ts = m + eq + 4 * -115.17 - 60 * tz, ha = (ts / 4 - 180) * Math.PI / 180, la = 36.115 * Math.PI / 180; const e = Math.sin(la) * Math.sin(dc) + Math.cos(la) * Math.cos(dc) * Math.cos(ha), x = -Math.cos(dc) * Math.sin(ha), n = Math.cos(la) * Math.sin(dc) - Math.sin(la) * Math.cos(dc) * Math.cos(ha); return [x, n, e]; };
  const cross = (y, d, a, b) => { for (let i = 0; i < 24; i++) { const c = (a + b) / 2; (sunAt(y, d, a)[2] + .01454) * (sunAt(y, d, c)[2] + .01454) <= 0 ? b = c : a = c; } return Math.round(a); };
  const clock = m => { m = Math.round(m) % 1440; const h = Math.floor(m / 60); return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
  const mixA = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
  let lamp = 0, hold = 0; // hold: keep the sun on one date while the years run
  const light = () => { const s = sunAt(st.y, hold || st.d, st.m), e = s[2], deg = Math.asin(clamp(e, -1, 1)) * 57.2958; U.uSun.value.set(...s).normalize(); U.uE.value = e; lamp = 1 - ss(-6, 3.5, deg); U.uN.value = lamp; const h = st.m / 60; U.uLate.value = h >= 1 && h < 12 ? 1 - .55 * ss(1, 3.5, h) : 1;
    const lo = ss(-.035, .05, e), wd = ss(.02, .4, e), wn = 1 - ss(-.24, -.02, e), wt = Math.max(1 - wd - wn, 0); U.uSunC.value.set(...mixA([2.6, .85, .22], [2.9, 2.62, 2.25], ss(0, .45, e))).multiplyScalar(lo); U.uSky.value.set(.40 * wd + .28 * wt + .016 * wn, .52 * wd + .285 * wt + .017 * wn, .74 * wd + .36 * wt + .032 * wn);
    const X = [-14, -6, 0, 6, 25, 55], Y = [1.25, 1.25, 1.12, .82, .53, .45]; let k = 0; while (k < 4 && deg > X[k + 1]) k++; pOut.uniforms.ex.value = Y[k] + (Y[k + 1] - Y[k]) * clamp((deg - X[k]) / (X[k + 1] - X[k])); };

  // years: the graphics card works out every part's growth from its own dates; here only names, dust and demolitions you pass while time runs forward
  const fall = new Map(); let lastY = null, lmDirty = true, lmAt = 0;
  const FALL = 2.2, dust = [];
  const build = now => { const y = yf(); if (lastY !== null && y > lastY && y - lastY < 12) { let ch = false; for (let i = 0; i < nA; i++) { const e = atD[i * 8 + 3]; if (e > lastY && e <= y) { atD[i * 8 + 5] = Math.max(now, .001); ch = true; } } if (ch) atT.needsUpdate = true; S.dust.forEach((o, i) => { if (o[3] > lastY && o[3] <= y) dust.push({ i, x: o[0], y: o[1], h: o[2], r: o[4], t: now }); }); O.forEach((o, i) => { if (o[1] > lastY && o[1] <= y && o[1] < 2090) fall.set(i, now); }); }
    else if (lastY !== null && y !== lastY) { for (let i = 0; i < nA; i++) atD[i * 8 + 5] = 0; atT.needsUpdate = true; fall.clear(); dust.length = 0; }
    if (y !== lastY) lmDirty = true; lastY = y; U.uYear.value = y;
    for (let i = 0; i < nO; i++) { const o = O[i], k = i * 8, H = o[3], gd = o[0] < 1901 ? .01 : Math.min(3.2, .35 + H / 75), f = fall.get(i); if (f !== undefined && now - f > FALL) fall.delete(i); objD[k] = H * clamp((y - o[0] + gd) / gd); objD[k + 2] = o[2] <= o[0] ? ss(o[0] - .25, o[0], y) : ss(o[2] - .3, o[2], y); objD[k + 3] = y > o[0] - gd && y < o[1] ? 1 : 0; }
    for (const h of inst) { let a = 0, b = h.n; while (a < b) { const c = (a + b) >> 1; h.yr[c] <= y ? a = c + 1 : b = c; } h.g.instanceCount = Math.max(1, a); }
    const dn = (small ? .35 : .75) * (y < 1957 ? .07 : .07 + .93 * ss(1950, 2004, y)) * (1 - .55 * lamp * (1 - U.uLate.value) * 2); { let a = 0, b = traffic.n; while (a < b) { const c = (a + b) >> 1; traffic.rank[c] <= dn ? a = c + 1 : b = c; } traffic.g.instanceCount = traffic.b.instanceCount = Math.max(1, a); }
    nearAll = true; };
  const lights = () => { const A = new Float32Array(LW * LH * 4), C = 20; O.forEach((o, i) => { const k = i * 8; if (!objD[k + 3]) return; const rad = o[11], L = objD[k + 2] * (o[1] < 2090 ? 1 : .8 * (1 - ss(1968, 1992, yf()))), hs = Math.min(1, objD[k] / 60); if (rad <= 0) return; const R_ = Math.ceil(rad * 2.4 / C), ci = Math.round((o[6] + 3500) / C), cj = Math.round((o[7] + 5000) / C), r2 = rad * rad, q2 = r2 * .55; for (let y = Math.max(0, cj - R_); y <= Math.min(LH - 1, cj + R_); y++) for (let x = Math.max(0, ci - R_); x <= Math.min(LW - 1, ci + R_); x++) { const dx = (x - ci) * C, dy = (y - cj) * C, d = dx * dx + dy * dy, g = Math.exp(-d / r2) * L, p = (y * LW + x) * 4; A[p] += o[8] * g; A[p + 1] += o[9] * g; A[p + 2] += o[10] * g; A[p + 3] += Math.exp(-d / q2) * hs; } });
    for (let i = 0; i < A.length; i += 4) { for (let k = 0; k < 3; k++) lD[i + k] = 255 * Math.sqrt(Math.min(1, A[i + k] / 3)); lD[i + 3] = 255 * Math.min(1, A[i + 3]); } lT.needsUpdate = true; };
  const puffs = now => { let n = 0; const put = (x, y, z, r, a, sq, kind, sd) => { if (n < NP) pD.set([x, y, z, r, a, sq, kind, sd], n++ * 8); }, y = yf();
    for (let i = dust.length - 1; i >= 0; i--) { const D = dust[i], a = (now - D.t) / 1.6; if (a > 4.5) { dust.splice(i, 1); continue; } const w = clamp(D.r * .55, 30, 70), A = ss(.15, .7, a) * (1 - ss(1.6, 4.5, a)); let s = D.i * 97 + 13; const r = () => (s = (s * 16807 + 7) % 2147483647) / 2147483647; for (let k = 0; k < 18; k++) { const t = r() * 6.283, q = Math.sqrt(r()) * w * (.5 + .9 * Math.sqrt(a)), z = r(); put(D.x + Math.cos(t) * q, D.y + Math.sin(t) * q, Math.max(D.h, 22) * (.12 + .5 * z) * (.5 + .4 * a), w * (.45 + .32 * a), A * 1.3, .8, 0, k + D.i); } }
    for (let i = n; i < NP; i++) pD[i * 8 + 4] = 0; pB.needsUpdate = true; };

  // ---------- flying ----------
  const pos = new T3.Vector3(), vel = new T3.Vector3(); let yaw, pitch, roll = 0, cruise = 60, tour = null, fly = null;
  const setCam = c => { pos.set(c[0], c[1], c[2]); yaw = c[3] * Math.PI / 180; pitch = c[4] * Math.PI / 180; }; setCam(st.cam);
  const keys = new Set(), K = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', KeyE: 'u', Space: 'u', KeyQ: 'd', ShiftLeft: 's', ShiftRight: 's' };
  const say = (t, ms = 3200) => { const e = $('toast'); e.textContent = t; e.style.opacity = 1; clearTimeout(say.t); say.t = setTimeout(() => e.style.opacity = 0, ms); };
  const press = (id, on) => $(id).setAttribute('aria-pressed', on);
  const take = () => { fly = null; if (tour) { tour = null; hold = 0; ui(); press('tour', false); $('tour').textContent = 'Take the tour'; say('You have the controls'); } };
  addEventListener('keydown', e => { if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName) && !(e.target.type === 'range' && /^Key/.test(e.code))) return; if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'Escape') { $('places').hidden = $('help').hidden = true; return; } const k = K[e.code]; if (!k || (e.code === 'Space' && e.target.tagName === 'BUTTON')) return; e.preventDefault(); keys.add(e.code); if (k !== 's') take(); });
  addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
  let drag = null; cv.addEventListener('pointerdown', e => { cv.focus({ preventScroll: true }); drag = [e.clientX, e.clientY, e.pointerId]; cv.setPointerCapture(e.pointerId); if (e.pointerType === 'touch') document.body.classList.add('touch'); });
  cv.addEventListener('pointermove', e => { if (!drag || drag[2] !== e.pointerId) return; const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; if (tour || fly) { if (Math.hypot(dx, dy) < 6) return; take(); } const s = .0042; yaw -= dx * s; pitch = clamp(pitch + dy * s, -1.45, 1.2); drag[0] = e.clientX; drag[1] = e.clientY; });
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => drag = null);
  cv.addEventListener('wheel', e => { e.preventDefault(); cruise = clamp(cruise * Math.exp(-e.deltaY * .0012), 5, 600); say(`Cruising speed ${Math.round(cruise * 2.237)} mph`, 1200); }, { passive: false });
  const stick = id => { const e = $(id), b = e.querySelector('b'), v = { x: 0, y: 0 }; let p = null; const mv = q => { const r = e.getBoundingClientRect(), R_ = r.width / 2; let x = (q.clientX - r.left - R_) / R_, y = (q.clientY - r.top - R_) / R_; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } v.x = x; v.y = y; b.style.transform = `translate(${x * R_ * .6}px,${y * R_ * .6}px)`; }; e.addEventListener('pointerdown', q => { p = q.pointerId; e.setPointerCapture(p); take(); mv(q); }); e.addEventListener('pointermove', q => { if (q.pointerId === p) mv(q); }); const up = () => { p = null; v.x = v.y = 0; b.style.transform = ''; }; e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up); return v; };
  const sL = stick('sl'), sR = stick('sr'); if (matchMedia('(pointer:coarse)').matches) document.body.classList.add('touch');
  // the one-minute film's flight, every half second: time, x, y, z, heading, pitch, year, minute of the day
  const TK = S.tour, spl = x => { let i = Math.min(TK.length - 2, Math.floor(x * 2)); while (i > 0 && x < TK[i][0]) i--; const p1 = TK[i], p2 = TK[i + 1], p0 = TK[i - 1] || p1, p3 = TK[i + 2] || p2, h = p2[0] - p1[0], t = clamp((x - p1[0]) / h), t2 = t * t, t3 = t2 * t; return [1, 2, 3, 4, 5, 6, 7].map(k => { if (k > 5) return p1[k] + (p2[k] - p1[k]) * t; const m1 = (p2[k] - p0[k]) / Math.max(p2[0] - p0[0], .01) * h, m2 = (p3[k] - p1[k]) / Math.max(p3[0] - p1[0], .01) * h; return (2 * t3 - 3 * t2 + 1) * p1[k] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[k] + (t3 - t2) * m2; }); };
  const look = (x, y, z) => { const dx = x - pos.x, dy = y - pos.y; return [Math.atan2(dx, dy), Math.atan2(z - pos.z, Math.hypot(dx, dy))]; };
  const turn = (a, b) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
  const flyTo = p => { take(); const o = O[p.o], y = yf(); let msg = p.n; if (y < o[0] || y >= o[1]) { const yy = Math.min(2026, y < o[0] ? Math.ceil(o[0] + .02) : Math.max(1931, Math.floor(o[1] - .01))); lastY = null; st.y = yy; if (yf() < o[0] || yf() >= o[1]) st.d = clamp(Math.round((Math.min(o[1], 2027) - yy) * 365) - 3, 1, 365); if (yf() < o[0]) st.d = 365; msg += `, in ${yy}`; ui(); }
    const D = clamp(p.z * 2.4 + 170, 210, 620), S0 = Math.sign(p.x - blx(p.y)) || 1, a = S0 > 0 ? -.75 : .75; const to = [p.x + Math.sin(a) * D, p.y - Math.cos(a) * D * .9, clamp(p.z * .75 + 45, 55, 240)]; fly = { t: 0, a: pos.clone(), b: new T3.Vector3(...to), y0: yaw, p0: pitch, l: [p.x, p.y, p.z * .5], T: reduce ? .01 : clamp(pos.distanceTo(new T3.Vector3(...to)) / 700, 1.6, 4.5) }; say(msg); };
  const blx = y => { const t = clamp((y + 3400) / 6800 * 63, 0, 62.99), i = Math.floor(t); return bl[i] + (bl[i + 1] - bl[i]) * (t - i); }, reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const move = dt => { if (tour) { hold = 66; tour.t += dt; const s = Math.min(tour.t, 60), q = spl(s); pos.set(q[0], q[1], q[2]); const dy = turn(yaw, q[3]); roll += (clamp(dy / Math.max(dt, .004) * .10, -.10, .10) - roll) * Math.min(1, dt * 2.5); yaw = q[3]; pitch = q[4]; const y = q[5]; st.y = Math.min(2026, Math.floor(y)); st.d = clamp(Math.floor((y - st.y) * days(st.y)) + 1, 1, 365); st.m = Math.round(q[6]); ui(); if (tour.t >= 61.5) { take(); say('End of the tour. Fly on from here.'); } return; }
    if (fly) { fly.t += dt / fly.T; const k = ss(0, 1, fly.t); const hgt = Math.sin(Math.PI * k) * Math.min(160, fly.a.distanceTo(fly.b) * .08); pos.lerpVectors(fly.a, fly.b, k); pos.z += hgt; const [a, b] = look(...fly.l); yaw = fly.y0 + turn(fly.y0, a) * ss(0, .8, fly.t); pitch = fly.p0 + (b - fly.p0) * ss(0, .8, fly.t); roll *= .9; if (fly.t >= 1) fly = null; return; }
    let f = 0, r = 0, u = 0, ty = 0, tp = 0, boost = 1; for (const c of keys) { const k = K[c]; f += k === 'f' ? 1 : k === 'b' ? -1 : 0; r += k === 'r' ? 1 : k === 'l' ? -1 : 0; u += k === 'u' ? 1 : k === 'd' ? -1 : 0; if (k === 's') boost = 5; } f -= sL.y; r += sL.x; ty += sR.x; u -= sR.y;
    const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(g => g && g.mapping === 'standard') : null; if (gp) { const z = v => Math.abs(v) < .12 ? 0 : v, [a, b, c, d] = gp.axes.map(z), up = (gp.buttons[7]?.value || 0) - (gp.buttons[6]?.value || 0); if (a || b || c || d || Math.abs(up) > .05) { if (tour) take(); r += a; f -= b; ty += c; tp -= d; u += up; if (gp.buttons[0]?.pressed) boost = 5; } }
    yaw += ty * dt * 1.3; pitch = clamp(pitch + tp * dt * 1.0, -1.45, 1.2); const v = cruise * boost, sy = Math.sin(yaw), cy = Math.cos(yaw); const want = new T3.Vector3((sy * f + cy * r) * v, (cy * f - sy * r) * v, u * v * .6); vel.lerp(want, 1 - Math.exp(-dt * 3.2)); pos.addScaledVector(vel, dt); pos.z = clamp(pos.z, 2.2, 3500); pos.x = clamp(pos.x, -8500, 8500); pos.y = clamp(pos.y, -8500, 8500); const lean = clamp(r + ty * .8, -1, 1) * .10; roll += (lean - roll) * Math.min(1, dt * 3); };

  // ---------- names ----------
  const tags = $('tags'), TG = S.place.map(p => { const b = document.createElement('button'); b.append(p.n); const nm = b.firstChild, i = document.createElement('i'); b.append(i); b.tabIndex = -1; b.hidden = true; b.onclick = () => flyTo(p); tags.append(b); return { p, b, i, nm, w: 0, on: false }; });
  const v3 = new T3.Vector3(), label = () => { const w = $('view').clientWidth, h = $('view').clientHeight, y = yf(), put = []; const L = []; for (const t of TG) { const name = (t.p.r || []).reduce((a, r) => y >= r[0] ? r[1] : a, t.p.n); if (t.nm.data !== name) { t.nm.data = name; t.w = 0; } const o = O[t.p.o], gd = Math.min(3.2, .35 + o[3] / 75); let ok = st.ol && y > o[0] - gd * .6 && y < o[1]; if (ok) { const hz = Math.min(t.p.z, Math.max(3, objD[t.p.o * 8])); v3.set(t.p.x, t.p.y, hz); const D = v3.distanceTo(pos); if (D > (small ? 2600 : 4200)) ok = false; else { v3.project(cam); if (v3.z > 1 || Math.abs(v3.x) > 1 || Math.abs(v3.y) > .98) ok = false; else L.push([D - o[3] * 6, t, (v3.x + 1) / 2 * w, (1 - v3.y) / 2 * h, o]); } } if (!ok && t.on) { t.b.hidden = true; t.on = false; } }
    L.sort((a, b) => a[0] - b[0]); let n = 0; for (const [, t, x, yy, o] of L) { if (!t.w) { t.b.hidden = false; t.w = t.b.offsetWidth || t.p.n.length * 8 + 14; } const X = Math.min(x - 9, w - t.w - 4), Y = yy - 42, bad = n >= (w < 640 ? 7 : 16) || Y < 54 || put.some(q => X < q[0] + q[2] + 6 && q[0] < X + t.w + 6 && Math.abs(Y - q[1]) < 28); if (bad) { if (t.on || !t.b.hidden) { t.b.hidden = true; t.on = false; } continue; } put.push([X, Y, t.w]); n++; const s = y < o[0] ? 'rising' : ''; if (t.i.textContent !== s) { t.i.textContent = s; t.w = 0; } if (!t.on) { t.b.hidden = false; t.on = true; } t.b.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px)`; } };

  // ---------- panel ----------
  const fill = (e, f) => e.style.setProperty('--f', f * 100 + '%'), MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const news = {}; for (const p of S.place) { const o = O[p.o]; (news[Math.min(2026, Math.floor(o[0]))] ||= []).push(`${p.n} ${o[0] > 2026.9 ? 'rising' : 'opens'}`); if (o[1] < 2090) (news[Math.floor(o[1])] ||= []).push(`${p.n} comes down`); } Object.assign(news, { 1960: ['El Rancho Vegas burns'], 1942: ['Hotel Last Frontier opens'], 1966: ['Caesars Palace and Aladdin open'], 1993: ['Luxor, Treasure Island and MGM Grand open; Dunes comes down'] });
  const sunTxt = (() => { let k, v; return () => { const q = st.y + '-' + st.d; if (q !== k) { k = q; const a = cross(st.y, st.d, 180, 720), b = cross(st.y, st.d, 780, 1320); v = `sunrise ${clock(a)}, sunset ${clock(b)}`; } return v; }; })();
  const ui = () => { const q = dateOf(st.y, Math.min(st.d, days(st.y))); $('yr').textContent = st.y; $('y').value = st.y; $('d').value = Math.min(st.d, 365); $('t').value = st.m; const n = news[st.y]; $('yo').textContent = n ? n.length > 2 ? n.slice(0, 2).join('; ') + ` and ${n.length - 2} more` : n.join('; ') : ''; $('do').textContent = `${MON[q.getMonth()]} ${q.getDate()}`; $('to').textContent = clock(st.m); $('to').title = sunTxt(); fill($('y'), (st.y - 1931) / 95); fill($('d'), (Math.min(st.d, 365) - 1) / 364); fill($('t'), st.m / 1439); $('y').setAttribute('aria-valuetext', String(st.y)); $('d').setAttribute('aria-valuetext', $('do').textContent); $('t').setAttribute('aria-valuetext', clock(st.m)); light(); dirty = true; };
  let dirty = true, py = false, pd = false, acc = 0;
  const stop = () => { py = pd = false; hold = 0; press('py', false); press('pd', false); $('py').textContent = 'Play the years'; $('pd').textContent = 'Play the day'; };
  const user = () => { if (tour) take(); };
  $('y').oninput = e => { user(); if (py) stop(); st.y = +e.target.value; ui(); }; $('d').oninput = e => { user(); st.d = +e.target.value; ui(); }; $('t').oninput = e => { user(); if (pd) stop(); st.m = +e.target.value; ui(); };
  $('py').onclick = () => { const on = !py; stop(); user(); py = on; press('py', on); if (on) { $('py').textContent = 'Pause'; hold = st.d; if (yf() > 2026.5) { lastY = null; st.y = 1931; st.d = 1; ui(); } acc = 0; } };
  $('pd').onclick = () => { const on = !pd; stop(); user(); pd = on; press('pd', on); if (on) $('pd').textContent = 'Pause'; };
  $('tour').onclick = () => { if (tour) return take(); stop(); fly = null; vel.set(0, 0, 0); lastY = null; tour = { t: 0 }; press('tour', true); $('tour').textContent = 'Fly it yourself'; say('Drag or press a key to take the controls', 4500); };
  const sheet = (a, b) => { $(b).hidden = true; $(a).hidden = !$(a).hidden; if (!$(a).hidden) $(a).querySelector('button').focus(); };
  $('pl').onclick = () => sheet('places', 'help'); $('hp').onclick = () => sheet('help', 'places'); $('px').onclick = () => { $('places').hidden = true; $('pl').focus(); }; $('hx').onclick = () => { $('help').hidden = true; $('hp').focus(); };
  $('mn').onclick = () => { const on = document.body.classList.toggle('min'); press('mn', on); $('mn').textContent = on ? 'Show sliders' : 'Hide sliders'; };
  const span = o => { const a = Math.floor(o[0]), b = Math.floor(o[1]); return o[1] > 2090 ? `${a}` : `${a} to ${b}`; };
  S.place.map((p, i) => [O[p.o][0], p]).sort((a, b) => a[0] - b[0]).forEach(([, p]) => { const b = document.createElement('button'), e = document.createElement('em'), s = document.createElement('small'); e.textContent = span(O[p.o]); s.textContent = p.d; b.append(e, p.n, s); b.dataset.k = (p.n + ' ' + p.d).toLowerCase(); b.dataset.n = p.n.toLowerCase(); b.onclick = () => { flyTo(p); if (innerWidth < 800) $('places').hidden = true; }; $('list').append(b); });
  $('find').oninput = e => { const q = e.target.value.trim().toLowerCase(); const L = [...$('list').children], nm = L.some(b => b.dataset.n.includes(q)); for (const b of L) b.hidden = !(nm ? b.dataset.n : b.dataset.k).includes(q); };
  $('marks').innerHTML = [1931, 1940, 1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020].map(y => `<span style="left:${(y - 1931) / 95 * 100}%">${y}</span>`).join('');
  const opts = () => { $('ol').checked = !!st.ol; $('of').checked = !!st.of; $('os').checked = !!st.os; $('oh').checked = !!st.oh; sharp = !!st.oh; scale = 1; W = 0; }; for (const k of ['ol', 'of', 'os', 'oh']) $(k).onchange = e => { st[k] = e.target.checked ? 1 : 0; opts(); };

  // ---------- frame ----------
  const shadow = () => { const on = st.os && U.uE.value > .015; U.uShOn.value = on ? 1 : 0; if (!on) return; const alt = clamp(pos.z, 20, 900), S_ = clamp(alt * 6.5, 420, 2600), f = S_ * .72; let x = pos.x + Math.sin(yaw) * f, y = pos.y + Math.cos(yaw) * f; const s = U.uSun.value, L = 4200; shCam.up.set(0, 0, 1); shCam.position.set(s.x, s.y, s.z); shCam.lookAt(0, 0, 0); shCam.updateMatrixWorld(); const q = new T3.Vector3(x, y, 0).applyMatrix4(shCam.matrixWorldInverse.copy(shCam.matrixWorld).invert()), tx = 2 * S_ / shRT.width; q.x = Math.round(q.x / tx) * tx; q.y = Math.round(q.y / tx) * tx; q.applyMatrix4(shCam.matrixWorld); shCam.position.set(q.x + s.x * L, q.y + s.y * L, q.z + s.z * L); shCam.left = shCam.bottom = -S_; shCam.right = shCam.top = S_; shCam.near = 10; shCam.far = L * 2.4; shCam.updateProjectionMatrix(); shCam.updateMatrixWorld(); shCam.matrixWorldInverse.copy(shCam.matrixWorld).invert(); U.uSh.value = null; R.setRenderTarget(shRT); R.clear(); R.render(shScene, shCam); U.uSh.value = shRT.depthTexture; const b = .0006 + 1.6 * tx / (L * 2.4) * .5; U.uSM.value.multiplyMatrices(shCam.projectionMatrix, shCam.matrixWorldInverse); U.uSM.value.premultiply(new T3.Matrix4().makeTranslation(0, 0, -2 * b)); };
  const dir = new T3.Vector3(), hud = $('hud'); let hudAt = 0;
  const draw = now => { size(); U.uT.value = now; dir.set(Math.sin(yaw) * Math.cos(pitch), Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch)); cam.position.copy(pos); cam.up.set(0, 0, 1); cam.lookAt(v3.copy(pos).add(dir)); cam.rotateZ(-roll); cam.near = clamp(pos.z * .12, .6, 22); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); U.uCam.value.copy(pos); U.uIV.value.copy(cam.projectionMatrixInverse).premultiply(cam.matrixWorld); U.uDpr.value = Hh / Math.max(1, $('view').clientHeight); U.uPix.value = 2 * Math.tan(cam.fov * Math.PI / 360) / Hh;
    if (dirty || fall.size) { build(now); dirty = false; } if (lmDirty && now - lmAt > .12) { lights(); lmDirty = false; lmAt = now; } puffs(now); near(); shadow();
    R.setRenderTarget(rt); R.clear(); R.render(scene, cam); const d = pDown.uniforms, b = pBlur.uniforms; d.a.value = rt.texture; d.e.value.set(1 / W, 1 / Hh); d.th.value = .75; go(pDown, b1); b.a.value = b1.texture; b.e.value.set(4 / W, 0); go(pBlur, b2); b.a.value = b2.texture; b.e.value.set(0, 4 / Hh); go(pBlur, b1); d.a.value = b1.texture; d.e.value.set(4 / W, 4 / Hh); d.th.value = 0; go(pDown, c1); b.a.value = c1.texture; b.e.value.set(16 / W, 0); go(pBlur, c2); b.a.value = c2.texture; b.e.value.set(0, 16 / Hh); go(pBlur, c1);
    const o = pOut.uniforms, y = yf(); o.a.value = rt.texture; o.b.value = b1.texture; o.c.value = c1.texture; o.sep.value = st.of ? 1 - ss(1934, 1948, y) : 0; o.ko.value = st.of ? ss(1941, 1949, y) * (1 - ss(1976, 1996, y)) : 0; o.t.value = now % 7; go(pOut, null); label();
    if (now - hudAt > .2) { hudAt = now; const c = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(((yaw * 57.2958 % 360 + 360) % 360) / 45) % 8]; hud.textContent = `${Math.round(pos.z * 3.281).toLocaleString('en-US')} ft up, facing ${c}`; } };
  let last = 0, ema = 16, slow = 0; const step = dt => { move(dt); if (py) { acc += dt * 365 * 2.4; const n = Math.floor(acc); if (n) { acc -= n; st.d += n; while (st.d > days(st.y)) { st.d -= days(st.y); st.y++; } if (st.y > 2026) { st.y = 2026; st.d = 365; stop(); } ui(); } } if (pd) { st.m += dt * 48; if (st.m >= 1440) { st.m -= 1440; st.d = st.d % 365 + 1; } const m = st.m; st.m = Math.floor(m); ui(); st.m = m; } };
  const frame = ms => { requestAnimationFrame(frame); if (document.hidden) return; const now = ms / 1000, raw = now - last, dt = Math.min(raw, .1); last = now; if (raw < .5) { ema += (raw * 1000 - ema) * .05; if (!sharp && ema > 42 && ++slow > 60 && scale > .55) { scale *= .82; slow = 0; ema = 30; } } step(dt); draw(now); };
  const snap = () => ({ ...st, m: Math.floor(st.m), cam: [pos.x, pos.y, pos.z, yaw * 57.2958, pitch * 57.2958] });
  R.setRenderTarget(shRT); R.clear(); R.setRenderTarget(null);
  const boot = d => { if (d && d.cam) { Object.assign(st, d); setCam(st.cam); } opts(); ui(); window.claude?.hot?.snapshot?.(snap); $('msg').hidden = true; if (!window.__test) setTimeout(() => detail().catch(e => console.warn(e)), 300); if (window.__test) { window.__strip = { st, ui, setCam, draw, step, size, flyTo, detail, ready: () => detailIn, tour: s => { tour = { t: s }; move(0); tour = null; hold = 0; }, collapse: () => { }, set: o => { Object.assign(st, o); lastY = null; ui(); }, pos, R, go: () => $('tour').click() }; return; } say(document.body.classList.contains('touch') ? 'Use the two sticks to fly' : 'Press W A S D to fly, drag to look', 6000); requestAnimationFrame(m => { last = m / 1000; frame(m); }); };
  window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {});
}
const shadowGeo = [];
main().catch(e => { console.error(e); fail('Something went wrong while building the 3D view. Reload the page to try again.'); });
}
