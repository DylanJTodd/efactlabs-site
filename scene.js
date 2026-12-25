/* One solid, two readings. Two words are cut into slabs and crossed: from the front you read the first word,
   from the side the second. Plain WebGL2, no library and no model files. */
import { WORDS } from './shapes.js';

const ROWS = 54;
/* a slab's corner in the room. Rows turn a little on their own while the camera walks, and line up again at both ends */
const PLACE = `
uniform mat4 uVP; uniform vec3 uPos,uScale; uniform vec4 uTw; /* twist, wave, time, loosen */ uniform vec4 uWall; /* which wall: 0 none, 1 back, 2 side; distance, lift, shadow growth */
float h1(float n){return fract(sin(n*91.7)*43758.5453);}
vec3 place(vec3 p,float row){
  p*=uScale; float k=row/${ROWS}.-.5, a=uTw.x*k*2.+uTw.y*sin(k*7.+uTw.z*.6)+uTw.w*(h1(row+3.)-.5)*3.; float c=cos(a),s=sin(a); p=vec3(c*p.x-s*p.z,p.y,s*p.x+c*p.z);
  p.y+=uTw.w*(h1(row+9.)-.5)*1.4; p+=uPos;
  if(uWall.x>1.5){ p=vec3(-uWall.y+.012,p.y+uWall.z,p.z); } else if(uWall.x>.5){ p=vec3(p.x,p.y+uWall.z,-uWall.y+.012); }
  return p; }`;
const SLAB_VS = `#version 300 es
precision highp float; layout(location=0) in vec4 aBox; /* x0,x1,z0,z1 */ layout(location=1) in float aRow; ${PLACE}
uniform vec2 uHalf; uniform vec3 uEye; out vec3 vL; out vec2 vU; flat out vec3 vN; flat out float vR; out vec3 vW; out vec3 vWN;
const vec3 F[6]=vec3[6](vec3(0,0,1),vec3(1,0,0),vec3(0,0,-1),vec3(-1,0,0),vec3(0,1,0),vec3(0,-1,0));
void main(){ int f=gl_VertexID/6,c=gl_VertexID%6; vec2 q=vec2(c==1||c==2||c==4?1.:0.,c==2||c==4||c==5?1.:0.); vec3 n=F[f],p;
  vec3 a=vec3(aBox.x,0.,aBox.z),b=vec3(aBox.y,1.,aBox.w);
  if(f==0)p=vec3(q.x,q.y,1); else if(f==2)p=vec3(1.-q.x,q.y,0); else if(f==1)p=vec3(1,q.y,1.-q.x); else if(f==3)p=vec3(0,q.y,q.x); else if(f==4)p=vec3(q.x,1,1.-q.y); else p=vec3(q.x,0,q.y);
  vec3 w=mix(a,b,p); w.y=.5-(aRow+1.-p.y)/${ROWS}.; vL=vec3(w.x/uHalf.x,w.y,w.z/uHalf.y); vU=f<4?q:vec2(.5); vN=n; vR=aRow;
  vec3 g=place(w,aRow); vW=g; vec3 g2=place(w+n*.01,aRow); vWN=normalize(g2-g+1e-6); gl_Position=uVP*vec4(g,1.); }`;
const OPAL = `vec3 opal(float p){return .5+.5*cos(6.2832*(p+vec3(.0,.33,.62)));}`;
const SLAB_FS = `#version 300 es
precision highp float; in vec3 vL; in vec2 vU; flat in vec3 vN; flat in float vR; in vec3 vW; in vec3 vWN; out vec4 o;
uniform vec3 uToldA,uToldB,uTrueA,uTrueB,uTop; uniform vec4 uL; /* time, depth shading, does the side tell the truth, brightness */ uniform vec4 uWall; uniform vec3 uShadow; uniform float uCut; ${OPAL}
void main(){
  float fw=fwidth(vU.y)+1e-5, edge=smoothstep(0.,.20+fw,vU.y)*smoothstep(0.,.05+fw,1.-vU.y);
  if(uWall.x>.5){ o=vec4(uShadow,uL.w*mix(.70,1.,edge)); return; }
  bool side=abs(vN.x)>.5, top=abs(vN.y)>.5; vec3 c; float along=side?-vL.z:vL.x, inn=side?1.-vL.x*sign(vN.x):1.-vL.z*sign(vN.z);
  if(side&&uL.z>.5){ c=mix(uTrueB,uTrueA,clamp(vL.y*1.0+.5,0.,1.)); c=mix(c,c*(.62+.75*opal(along*.33+vL.y*.35+uL.x*.02+.05)),.42); }
  else { c=mix(uToldA,uToldB,clamp(vL.y+.5,0.,1.)); c=mix(c,c*(.55+.95*opal(along*.30+vL.y*.30-uL.x*.02+.52)),.38); }
  if(top){ vec3 c0=c*.8; float g=abs(fract((vW.x+vW.z)*13.)-.5)*2., gw=fwidth((vW.x+vW.z)*13.)*2.; c=mix(uTop,mix(uTop,mix(uToldB,uTrueB,smoothstep(-1.6,1.6,vW.x-vW.z)*uL.z),.62),smoothstep(.40+gw,.40,g)*(1.-smoothstep(.5,1.4,gw))+.22*smoothstep(.5,1.4,gw)); c=mix(c0,c,smoothstep(0.,.4,uL.y)); }
  float line=top?1.:edge; c*=mix(.52,1.,line);
  /* slabs further inside are darker, once there is depth to see */
  if(!top){ c*=mix(1.,mix(1.,.40,clamp(inn*.62,0.,1.)),uL.y); } else c*=mix(1.,.62+.38*smoothstep(-.5,.5,vL.y),uL.y);
  if(uCut>-.5){ float s=1.-smoothstep(0.,2.6,abs(vR-uCut)); c=mix(c,vec3(1.,.97,.86),s*.85); }
  o=vec4(c*uL.w,1.); }`;
const WALL_VS = `#version 300 es
precision highp float; uniform mat4 uVP; uniform vec2 uD; uniform float uSide; out vec2 p; void main(){ vec2 q=vec2(gl_VertexID==1||gl_VertexID==2||gl_VertexID==4?1.:0.,gl_VertexID==2||gl_VertexID==4||gl_VertexID==5?1.:0.); float a=q.x*uD.y,y=(q.y-.5)*uD.y*2.; p=vec2(a,y); vec3 w=uSide>.5?vec3(-uD.x,y,-uD.x+a):vec3(-uD.x+a,y,-uD.x); gl_Position=uVP*vec4(w,1.); }`;
const WALL_FS = `#version 300 es
precision highp float; in vec2 p; out vec4 o; uniform vec3 uA,uB,uGlow; uniform vec4 uG; /* glow centre along, height, size, strength */ uniform vec2 uLn; /* line strength, corner shade */
float h(vec2 a){return fract(sin(dot(a,vec2(41.3,289.1)))*43758.5453);}
void main(){ vec3 c=mix(uA,uB,smoothstep(-2.6,2.6,p.y)); vec2 d=(p-uG.xy)/uG.z; c=mix(c,uGlow,uG.w*exp(-dot(d,d))); float r=p.y*${ROWS}./1.; float w=fwidth(r); float l=smoothstep(.22+w,.22,abs(fract(r)-.5)*2.)*(1.-smoothstep(.3,.75,w)); c*=1.-uLn.x*l; c*=1.-uLn.y*exp(-p.x*.9); c+=(h(gl_FragCoord.xy)-.5)/255.*2.; o=vec4(c,1.); }`;

const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nrm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
const look = (e, c, u) => { const z = nrm(sub(e, c)), x = nrm(crs(u, z)), y = crs(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]); };

export function engine(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) return null;
  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); } return { p, u }; };
  const SL = prog(SLAB_VS, SLAB_FS), WA = prog(WALL_VS, WALL_FS), solids = {}, bare = gl.createVertexArray();
  /* cross two words into one solid: every run of the first word meets every run of the second, row by row */
  const solid = (front, side) => { const key = front + '|' + side; if (solids[key]) return solids[key]; const A = WORDS[front], B = side && WORDS[side], d = []; for (let r = 0; r < ROWS; r++) { const a = A.rows[r], b = B ? B.rows[r] : [-.5, .5]; for (let i = 0; i < a.length; i += 2) for (let j = 0; j < b.length; j += 2) d.push(a[i], a[i + 1], -b[j + 1], -b[j], r); }
    const vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 20, 0); gl.vertexAttribDivisor(0, 1); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 16); gl.vertexAttribDivisor(1, 1); gl.bindVertexArray(null);
    return solids[key] = { vao, n: d.length / 5, half: [A.w / 2, B ? B.w / 2 : .5] }; };
  let W = 1, H = 1, dpr = 1, cam = null;
  return {
    get w() { return W; }, get h() { return H; }, gl,
    size(w, h, d) { dpr = d; W = Math.max(1, Math.round(w * d)); H = Math.max(1, Math.round(h * d)); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; } gl.viewport(0, 0, W, H); },
    /* c: yaw, pitch (degrees), at, half (half the height seen at the target), fov (degrees, near 0 is flat), sh [x, y] */
    camera(c) { const y = c.yaw * Math.PI / 180, p = c.pitch * Math.PI / 180, t = Math.tan(c.fov * Math.PI / 360), d = c.half / t, dir = [Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)], eye = c.at.map((v, i) => v + dir[i] * d), n = Math.max(.15, d - 26), f = d + 70, as = W / H, T = 1 / t;
      const P = new Float32Array([T / as, 0, 0, 0, 0, T, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]), S = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, c.sh[0], c.sh[1], 0, 1]); cam = { eye, vp: mul(S, mul(P, look(eye, c.at, [0, 1, 0]))) }; },
    toPx(v) { const m = cam.vp, o = [0, 1, 3].map(r => m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r]); return [(o[0] / o[2] * .5 + .5) * W / dpr, (.5 - o[1] / o[2] * .5) * H / dpr, o[2]]; },
    /* o: t, wall (distance), lift, shade (0 to 1), depth, col, things: [{ front, side, truth, pos, scale, twist, wave, loose, shadow, told, bright, scan }] */
    draw(o) {
      const K = o.col; gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.depthMask(true); gl.clearColor(...K.backB, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.bindVertexArray(bare); gl.useProgram(WA.p); let u = WA.u; gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.uniform2f(u.uD, o.wall, 60);
      for (const s of [0, 1]) { gl.uniform1f(u.uSide, s); gl.uniform3fv(u.uA, s ? K.sideA : K.backA); gl.uniform3fv(u.uB, s ? K.sideB : K.backB); gl.uniform3fv(u.uGlow, s ? K.sideGlow : K.backGlow); gl.uniform4f(u.uG, o.wall + (s ? .4 : -.2), o.lift * .7 - .3, 3.4, s ? .85 : .75); gl.uniform2f(u.uLn, s ? .20 : .045, s ? .35 : .10); gl.drawArrays(gl.TRIANGLES, 0, 6); }
      gl.useProgram(SL.p); u = SL.u; gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.uniform3fv(u.uTrueA, K.trueA); gl.uniform3fv(u.uTrueB, K.trueB); gl.uniform3fv(u.uTop, K.top);
      const put = (g, m, wall) => { gl.bindVertexArray(m.vao); gl.uniform2f(u.uHalf, m.half[0], m.half[1]); gl.uniform3fv(u.uPos, g.pos); gl.uniform3fv(u.uScale, g.scale); gl.uniform4f(u.uTw, g.twist || 0, g.wave || 0, o.t, g.loose || 0); gl.uniform4f(u.uWall, wall, o.wall, o.lift, 0); gl.uniform1f(u.uCut, g.scan ?? -1); gl.uniform3fv(u.uToldA, g.told ? g.told[0] : K.toldA); gl.uniform3fv(u.uToldB, g.told ? g.told[1] : K.toldB); };
      if (o.shade > .003) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); 
        for (const g of o.things) { if (g.shadow === 0) continue; const m = solid(g.front, g.side); for (const w of [1, 2]) { if (g.shadow === 1 && w === 2) continue; put(g, m, w); gl.uniform3fv(u.uShadow, w === 1 ? K.backInk : g.truth ? K.sideInk : K.sideInk2); gl.uniform4f(u.uL, o.t, 0, 0, o.shade * (g.k ?? 1)); gl.drawArraysInstanced(gl.TRIANGLES, w === 1 ? 0 : 6, 6, m.n); } }
        gl.disable(gl.BLEND); }
      for (const g of o.things) { const m = solid(g.front, g.side); put(g, m, 0); gl.uniform4f(u.uL, o.t, o.depth, g.truth ? 1 : 0, g.bright ?? 1); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, m.n); }
      gl.bindVertexArray(null);
    }
  };
}
export const width = w => WORDS[w].w;
