// Draws a built mesh. Shadows and creases are already baked in, so any graphics chip can keep up.
function DollopStage(canvas, C) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) return null;
  const NOISE = `
    float h3(vec3 p){ p=fract(p*.3183099+vec3(.1,.17,.13)); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
    float vn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
      return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
                 mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
  const LIGHT = `
    uniform vec3 uKeyDir, uKey, uSky, uBounce, uEye; uniform int uFinish; uniform float uTime;
    vec3 surround(vec3 r){ // a photographer's tent: sky, floor, one soft window
      vec3 c=mix(uBounce,uSky*1.15,smoothstep(-.25,.6,r.y));
      vec3 u=normalize(cross(uKeyDir,vec3(0,1,.01))), v=cross(u,uKeyDir); float k=dot(r,uKeyDir);
      vec2 q=vec2(dot(r,u),dot(r,v))/max(k,.001); float w=step(0.,k)*smoothstep(.42,.3,abs(q.x))*smoothstep(.5,.38,abs(q.y));
      return c+uKey*w*1.6; }
    vec3 lit(vec3 alb, vec3 N, vec3 P, float ao, float sh, float gloss){
      vec3 V=normalize(uEye-P), R=reflect(-V,N); float nv=clamp(dot(N,V),0.,1.), nl=dot(N,uKeyDir), fr=pow(1.-nv,5.);
      float wrap=uFinish==2?.45:.22, d=clamp((nl+wrap)/(1.+wrap),0.,1.); d*=mix(1.,d,.35); float lightIn=d*sh;
      vec3 aoc=pow(vec3(ao),1.15-alb*.55);
      vec3 c=alb*(mix(uBounce,uSky,N.y*.5+.5)*aoc + uKey*lightIn);
      c+=alb*alb*uKey*.35*smoothstep(0.,.35,lightIn)*(1.-smoothstep(.35,.8,lightIn)); // warm glow where light turns to shade
      vec3 H=normalize(V+uKeyDir); float nh=max(dot(N,H),0.);
      if(gloss>.5||uFinish==1){ c+=surround(R)*(.045+.75*fr)*mix(.35,1.,ao)+uKey*sh*pow(nh,420.)*1.2; }
      else if(uFinish==0){ c+=uKey*sh*pow(nh,14.)*.06+uSky*fr*.16*ao; }
      else if(uFinish==2){ float s=pow(1.-nv,2.2); c+=(alb*.75+.08)*s*(uSky*ao*.8+uKey*lightIn*.6); }
      else { vec3 film=.5+.5*cos(6.283*(nv*.9+vec3(0.,.33,.67))); c=c*.72+surround(R)*mix(alb,film,.35)*(.28+.6*fr)*mix(.4,1.,ao)+uKey*sh*pow(nh,60.)*.35; }
      return c; }
    vec3 finish(vec3 c){ c=mix(c,.8+(1.-exp(-(c-.8)*1.6))*.22,step(.8,c)); c=clamp(c,0.,1.); return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); }`;
  const head = "#version 300 es\nprecision highp float; precision highp int;\n";
  const program = (v, f) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, head + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const at = {}; return { use: () => gl.useProgram(p), u: (n) => (n in at ? at[n] : (at[n] = gl.getUniformLocation(p, n))) };
  };
  const body = program(`
    layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 t; layout(location=3) in vec4 b; layout(location=4) in vec2 s;
    uniform mat4 uCam; uniform vec4 uJoint[8], uAxis[8], uSway; uniform vec3 uFoot,uSquash,uShift; uniform mat3 uTurn; out vec3 P,N; out vec4 T; out vec2 B; flat out int own; out vec3 Q;
    vec3 spin(vec3 v, vec3 k, float a){ return v*cos(a)+cross(k,v)*sin(a)+k*dot(k,v)*(1.-cos(a)); }
    void main(){ T=t; B=b.xy; own=int(b.z*255.+.5); vec3 q=p, m=n; int j=int(s.x*255.+.5); Q=p;
      if(j>0){ vec4 J=uJoint[j-1], A=uAxis[j-1]; float a=A.w*s.y; q=spin(q-J.xyz,A.xyz,a)+J.xyz; m=spin(m,A.xyz,a); }   // arms, ears and tails
      q-=uFoot; float w=uSway.w*q.y; q=spin(q,uSway.xyz,w); m=spin(m,uSway.xyz,w);                                      // jelly: the higher, the further
      P=uTurn*(q*uSquash)+uFoot+uShift; N=uTurn*(m/uSquash); gl_Position=uCam*vec4(P,1); }`, NOISE + LIGHT + `
    in vec3 P,N,Q; in vec4 T; in vec2 B; flat in int own; uniform vec3 uTone[5]; uniform int uPicked; uniform float uGlow; out vec4 o;
    void main(){ vec3 n=normalize(N); vec3 alb=T.x*uTone[0]+T.y*uTone[1]+T.z*uTone[2]+T.w*uTone[3]+max(0.,1.-T.x-T.y-T.z-T.w)*uTone[4];
      if(uFinish==0||uFinish==2){ // thumbed clay, or the nap of felt
        float s=uFinish==0?7.:42., k=uFinish==0?.05:.2; vec2 e=vec2(.02*7./s,0.); float a=vn(Q*s);
        n=normalize(n-k*(vec3(vn(Q*s+e.xyy*s),vn(Q*s+e.yxy*s),vn(Q*s+e.yyx*s))-a)/(e.x*s)*.35);
        alb*=uFinish==0?1.:.86+.28*vn(Q*90.); }
      vec3 c=lit(alb,n,P,B.x,B.y,0.); if(own==uPicked) c+=uGlow*(.12+.5*pow(1.-max(dot(n,normalize(uEye-P)),0.),2.));
      o=vec4(finish(c),1); }`);
  const eye = program(`
    layout(location=0) in vec3 p; uniform mat4 uCam; uniform mat3 uM; uniform vec4 uO; out vec3 P,N,L;
    void main(){ L=p; N=uM*p; P=uO.xyz+uO.w*N; gl_Position=uCam*vec4(P,1); }`, LIGHT + `
    in vec3 P,N,L; uniform vec3 uCol,uInk,uLid; uniform int uLook; uniform float uGlow,uShut,uArc; uniform vec3 uGaze; out vec4 o;
    void main(){ vec3 l=normalize(L); float a=acos(clamp(dot(l,uGaze),-1.,1.)), e=fwidth(a), g=1.; vec3 c=uCol;
      if(uLook>0){ c=mix(uInk,vec3(.86,.85,.82),smoothstep(-e,e,a-.72)); }
      float top=mix(uLook==2?.1:1.05,-1.05,uShut); if(uLook==2||uShut>0.){ float w=fwidth(l.z), k=smoothstep(-w,w,l.z-top); c=mix(c,uLid,k); g=1.-k; }
      if(uShut>.6){ float d=abs(l.z-uArc*(l.x*l.x*1.3-.3)), w=fwidth(d); c=mix(c,uInk,(1.-smoothstep(.1-w,.1+w,d))*(1.-smoothstep(.62,.7,abs(l.x)))*step(0.,l.y)*smoothstep(.6,.9,uShut)); }   // a shut eye is a drawn line
      vec3 n=normalize(N); vec3 r=lit(c,n,P,mix(.55,1.,n.y*.5+.5),1.,g); vec3 V=normalize(uEye-P);
      if(g>.5) r+=vec3(1.)*smoothstep(.955,.965,dot(reflect(-V,n),normalize(uKeyDir+vec3(0,.35,.2))));  // the catchlight that makes it look alive
      o=vec4(finish(r+uGlow*.15),1); }`);
  const ground = program(`
    layout(location=0) in vec3 p; uniform mat4 uCam; uniform vec4 uSpot; out vec3 P; void main(){ P=vec3(uSpot.x+p.x*40.,uSpot.z,uSpot.y+p.z*40.); gl_Position=uCam*vec4(P,1); }`, LIGHT + `
    in vec3 P; uniform vec4 uSpot; uniform vec3 uBg; uniform sampler2D uMap; uniform float uClear; out vec4 o;
    void main(){ vec2 q=(P.xz-uSpot.xy)/uSpot.w; float r=max(abs(q.x),abs(q.y)); vec2 m=texture(uMap,q*.5+.5).rg; m=mix(m,vec2(1),smoothstep(.72,1.,r));
      float s=mix(1.,m.y,.5)*mix(1.,m.x,.75); if(uClear>=0.){ o=vec4(0,0,0,(1.-s)*uClear*.62); return; }   // on someone else's page: only the shadow
      vec3 c=uBg*mix(pow(uBg*.55+.08,vec3(.8))*.62,vec3(1),s); o=vec4(finish(c),1); }`);

  const buf = (target, data) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.DYNAMIC_DRAW); return b; };
  function sphere() { const p = [], t = [], A = 32, B = 48; for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) { const u = Math.PI * i / A, v = 2 * Math.PI * j / B; p.push(Math.sin(u) * Math.cos(v), Math.cos(u), Math.sin(u) * Math.sin(v)); } for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) { const a = i * (B + 1) + j, d = a + B + 1; t.push(a, a + 1, d, a + 1, d + 1, d); } return simple(p, t); }
  function simple(p, t) { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); buf(gl.ARRAY_BUFFER, new Float32Array(p)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); buf(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(t)); gl.bindVertexArray(null); return { vao, n: t.length }; }
  const ball = sphere(), sheet = simple([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], [0, 2, 1, 0, 3, 2]);

  // Hand over a built mesh; get back something draw() accepts.
  function upload(b, old) {
    const m = old || { vao: gl.createVertexArray(), b: [0, 1, 2, 3, 4, 5].map(() => gl.createBuffer()), tex: gl.createTexture() };
    gl.bindVertexArray(m.vao);
    [[b.pos, 3, gl.FLOAT, false], [b.nor, 3, gl.FLOAT, false], [b.tone, 4, gl.UNSIGNED_BYTE, true], [b.bake, 4, gl.UNSIGNED_BYTE, true]].forEach(([d, n, t, norm], i) => { gl.bindBuffer(gl.ARRAY_BUFFER, m.b[i]); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, 0, 0); });
    if (b.skin) { gl.bindBuffer(gl.ARRAY_BUFFER, m.b[5]); gl.bufferData(gl.ARRAY_BUFFER, b.skin, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 2, gl.UNSIGNED_BYTE, true, 0, 0); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.b[4]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, b.tri, gl.DYNAMIC_DRAW); gl.bindVertexArray(null);
    gl.bindTexture(gl.TEXTURE_2D, m.tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, b.floorN, b.floorN, 0, gl.RG, gl.UNSIGNED_BYTE, b.floorMap);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return Object.assign(m, { n: b.tri.length, eyes: b.eyes, spot: [b.floorMid[0], b.floorMid[1], b.floorY, b.floorHalf], box: b.box });
  }

  function drop(m) { gl.deleteVertexArray(m.vao); m.b.forEach((b) => gl.deleteBuffer(b)); gl.deleteTexture(m.tex); }

  const { rgb } = C, blend = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  // Colours of the room, from palette and mood together. That is why no combination can clash.
  function room(model) {
    const p = C.palette(model.palette), m = C.MOODS[model.mood], base = rgb(p.bg), bg = blend(base, rgb(m.tint), m.mix);
    const sky = blend(rgb(m.sky), base, 0.22).map((v) => v * m.amb * 0.62), bounce = blend(bg, rgb(m.sky), 0.15).map((v) => v * m.amb * 0.5);
    return { tones: p.tones.map(rgb), bg, sky, bounce, key: rgb(m.key).map((v) => (v * m.keyI) / 2.1), dir: C.unit(m.dir), finish: C.FINISHES.indexOf(model.finish) };
  }
  const css = (c) => "#" + c.map((v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)).toString(16).padStart(2, "0")).join("");

  // cam: {yaw, pitch, far, at}. box: [x, y, w, h] in pixels. shift: nudges the picture, in half-screens.
  function lens(cam, aspect, shift = [0, 0]) {
    const cp = Math.cos(cam.pitch), eye = C.add(cam.at, [Math.sin(cam.yaw) * cp, Math.sin(cam.pitch), Math.cos(cam.yaw) * cp], cam.far);
    const f = C.unit(C.add(cam.at, eye, -1)), r = C.unit(C.cross(f, [0, 1, 0])), u = C.cross(r, f), k = 1 / Math.tan(0.24), n = 0.05, z = 90;
    const V = [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -C.dot(r, eye), -C.dot(u, eye), C.dot(f, eye), 1];
    const K = aspect < 1 ? k * aspect : k, Q = [K / aspect, 0, 0, 0, 0, K, 0, 0, -shift[0], -shift[1], (z + n) / (n - z), -1, 0, 0, (2 * z * n) / (n - z), 0], M = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let a = 0; a < 4; a++) for (let i = 0; i < 4; i++) M[c * 4 + a] += Q[i * 4 + a] * V[c * 4 + i];
    return { M, eye, ray: (x, y) => C.unit(C.add(C.add(f, r, ((x - shift[0]) * aspect) / K), u, (y - shift[1]) / K)), point: (p) => { const w = M[3] * p[0] + M[7] * p[1] + M[11] * p[2] + M[15]; return [(M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12]) / w, (M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13]) / w]; } };
  }
  const spin = (v, k, a) => { const c = Math.cos(a), s = Math.sin(a), d = C.dot(k, v) * (1 - c), x = C.cross(k, v); return v.map((n, i) => n * c + x[i] * s + k[i] * d); };
  const STILL = { squash: [1, 1, 1], shift: [0, 0, 0], sway: [0, 0, 1, 0], turn: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], shut: 0, arc: 1, gaze: [0, 0, 0], bones: [] };
  // pose: how a mascot is standing right now (see embed.js). shadow: see-through background, with a shadow this strong.
  function draw(mesh, R, L, { view = [0, 0, canvas.width, canvas.height], floor = true, picked = -1, glow = 0, pose = STILL, shadow = -1 } = {}) {
    gl.viewport(...view); gl.scissor(...view); gl.enable(gl.SCISSOR_TEST); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    const s = css(R.bg), b = [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255); floor && shadow < 0 ? gl.clearColor(...b, 1) : gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const common = (p) => { p.use(); gl.uniformMatrix4fv(p.u("uCam"), false, L.M); gl.uniform3fv(p.u("uKeyDir"), R.dir); gl.uniform3fv(p.u("uKey"), R.key); gl.uniform3fv(p.u("uSky"), R.sky); gl.uniform3fv(p.u("uBounce"), R.bounce); gl.uniform3fv(p.u("uEye"), L.eye); gl.uniform1i(p.u("uFinish"), R.finish); };
    if (floor) { common(ground); gl.uniform1f(ground.u("uClear"), shadow); gl.uniform4fv(ground.u("uSpot"), mesh.spot); gl.uniform3fv(ground.u("uBg"), R.bg); gl.bindTexture(gl.TEXTURE_2D, mesh.tex); gl.bindVertexArray(sheet.vao); gl.drawElements(gl.TRIANGLES, sheet.n, gl.UNSIGNED_INT, 0); }
    common(body); const foot = [mesh.spot[0], mesh.spot[2], mesh.spot[1]], place = (p) => { const q = spin(C.add(p, foot, -1), pose.sway, pose.sway[3] * (p[1] - foot[1])); return C.add(C.add(C.out(pose.turn, q.map((v, i) => v * pose.squash[i])), foot), pose.shift); };
    gl.uniform3fv(body.u("uFoot"), foot); gl.uniform3fv(body.u("uSquash"), pose.squash); gl.uniform3fv(body.u("uShift"), pose.shift); gl.uniform4fv(body.u("uSway"), pose.sway); gl.uniformMatrix3fv(body.u("uTurn"), false, pose.turn.flat());
    if (pose.bones.length) { gl.uniform4fv(body.u("uJoint"), pose.bones.flatMap((b) => [...b.at, 0])); gl.uniform4fv(body.u("uAxis"), pose.bones.flatMap((b) => [...b.axis, b.angle])); }
    gl.uniform3fv(body.u("uTone"), R.tones.flat()); gl.uniform1i(body.u("uPicked"), picked); gl.uniform1f(body.u("uGlow"), glow); gl.bindVertexArray(mesh.vao); gl.drawElements(gl.TRIANGLES, mesh.n, gl.UNSIGNED_INT, 0);
    common(eye); gl.bindVertexArray(ball.vao);
    for (const e of mesh.eyes) { const a = pose.sway[3] * (e.o[1] - foot[1]), M = e.M.map((v) => C.out(pose.turn, spin(v, pose.sway, a))), g = C.into(M, C.add(M[1], pose.gaze));
      gl.uniformMatrix3fv(eye.u("uM"), false, M.flat()); gl.uniform4f(eye.u("uO"), ...place(e.o), e.r); gl.uniform3fv(eye.u("uGaze"), C.unit(g)); gl.uniform1f(eye.u("uShut"), pose.shut); gl.uniform1f(eye.u("uArc"), pose.arc); gl.uniform3fv(eye.u("uCol"), R.tones[e.tone]); gl.uniform3fv(eye.u("uInk"), R.tones[4]); gl.uniform3fv(eye.u("uLid"), R.tones[e.lid]); gl.uniform1i(eye.u("uLook"), C.eyeLook(e, R.tones)); gl.uniform1f(eye.u("uGlow"), e.index === picked ? glow : 0); gl.drawElements(gl.TRIANGLES, ball.n, gl.UNSIGNED_INT, 0); }
    gl.bindVertexArray(null);
  }
  // The distance and centre that frame a model comfortably.
  function framing(box) { const s = [0, 1, 2].map((i) => box[1][i] - box[0][i]), r = 0.5 * Math.hypot(...s); return { at: [0, 1, 2].map((i) => (box[0][i] + box[1][i]) / 2), far: (r * 0.98) / Math.sin(0.24), r }; }
  return { gl, canvas, upload, drop, draw, room, lens, css, framing };
}
