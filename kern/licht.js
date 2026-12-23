/* =====================================================================
   LICHT – Nachbearbeitung des Weltraumbilds auf der Grafikkarte (WebGL):
   Lichtschein um helle Stellen, Druckwellen, die den Raum verbiegen, Gravitationslinse
   am schwarzen Loch, Farbsäume bei Treffern, kühles Bild in der Zeitlupe.
   Ohne WebGL oder auf langsamen Geräten passiert einfach nichts: Das Bild bleibt, wie es ist.
   Licht.anwenden(ctx, { wellen: [{x,y,r,k}], linse: {x,y,r}|null, saum: 0–1, zeit: 0–1 })
   Alle Koordinaten in Pixeln der Zeichenfläche.
   ===================================================================== */
const Licht = (() => {
  const SPEICHER = 'tueren.licht', MAXW = 6;
  let an = true, gl = null, cv = null, P = null, T = null, kaputt = false, bw = 0, bh = 0;
  let mess = 0, messN = 0, zuletzt = 0, warm = 0;
  try { an = localStorage.getItem(SPEICHER) !== 'aus'; } catch (e) {}

  const VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  // Helle Stellen herausfiltern
  const FS_HELL = 'precision mediump float;varying vec2 v;uniform sampler2D t;void main(){vec3 c=texture2D(t,v).rgb;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.45,.95,l),1.);}';
  // Weichzeichner in eine Richtung
  const FS_WEICH = 'precision mediump float;varying vec2 v;uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,v).rgb*.227;' +
    'c+=(texture2D(t,v+d*1.385).rgb+texture2D(t,v-d*1.385).rgb)*.316;c+=(texture2D(t,v+d*3.231).rgb+texture2D(t,v-d*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}';
  const FS_ENDE = `precision highp float;varying vec2 v;uniform sampler2D t,g,g2;uniform vec2 s;uniform vec4 w[${MAXW}];uniform vec3 l;uniform float saum,zeit,uhr;
    void main(){
      vec2 p=vec2(v.x,1.-v.y)*s,q=p;float glanz=0.;
      for(int i=0;i<${MAXW};i++){vec4 o=w[i];if(o.w<=0.)continue;vec2 d=p-o.xy;float e=length(d)+.01,b=o.z*.16+14.,x=(e-o.z)/b;float k=exp(-x*x*4.)*o.w;q-=d/e*k*b*.55;glanz+=k*.10;}
      float dunkel=1.;
      if(l.z>0.){vec2 d=p-l.xy;float e=length(d)+.01,r=l.z;q-=d/e*(r*r*1.5/e)*smoothstep(r*7.,r*1.2,e)*step(r,e);float ring=exp(-pow((e-r*1.12)/(r*.07),2.));glanz+=ring*.55;dunkel=smoothstep(r*.92,r*1.04,e);}
      vec2 u=clamp(q/s,0.,1.);u.y=1.-u.y;
      vec2 m=(v-.5);float sa=(saum*.010+zeit*.0035)*dot(m,m)*4.+saum*.0015;
      vec3 c=vec3(texture2D(t,u+m*sa).r,texture2D(t,u).g,texture2D(t,u-m*sa).b);
      c+=texture2D(g,u).rgb*.42+texture2D(g2,u).rgb*.55;c+=glanz*vec3(1.,.93,.82);c*=dunkel;
      float gr=dot(c,vec3(.3,.59,.11));c=mix(c,vec3(gr)*vec3(.62,.86,1.25),zeit*.55);
      c=mix(vec3(gr),c,1.08);c=c/(1.+max(vec3(0.),c-.82)*.55);
      float n=fract(sin(dot(gl_FragCoord.xy+uhr,vec2(12.9898,78.233)))*43758.5453);c+=(n-.5)*.018;
      gl_FragColor=vec4(c,1.);}`;

  function programm(fs) {
    const p = gl.createProgram();
    for (const [typ, q] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(typ); gl.shaderSource(s, q); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'Shader');
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'Programm');
    const ort = {}; return { p, u: n => n in ort ? ort[n] : (ort[n] = gl.getUniformLocation(p, n)) };
  }
  function textur() {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, w] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, w);
    return t;
  }
  function ziel() { const t = textur(), f = gl.createFramebuffer(); return { t, f, w: 0, h: 0 }; }
  function init() {
    cv = document.createElement('canvas');
    gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('kein WebGL');
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); kaputt = true; });
    P = { hell: programm(FS_HELL), weich: programm(FS_WEICH), ende: programm(FS_ENDE) };
    T = { bild: textur(), a: ziel(), b: ziel(), c: ziel(), d: ziel() };
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  }
  function groesse(w, h) {
    if (bw === w && bh === h) return; bw = w; bh = h; cv.width = w; cv.height = h;
    for (const [z, n] of [[T.a, 4], [T.b, 4], [T.c, 12], [T.d, 12]]) {
      z.w = Math.max(1, Math.round(w / n)); z.h = Math.max(1, Math.round(h / n));
      gl.bindTexture(gl.TEXTURE_2D, z.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, z.w, z.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, z.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, z.t, 0);
    }
  }
  function pass(pr, quelle, z, setz) {
    gl.useProgram(pr.p); gl.bindFramebuffer(gl.FRAMEBUFFER, z ? z.f : null); gl.viewport(0, 0, z ? z.w : bw, z ? z.h : bh);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, quelle); gl.uniform1i(pr.u('t'), 0); if (setz) setz(pr);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const weich = (von, nach, dx, dy) => pass(P.weich, von.t, nach, p => gl.uniform2f(p.u('d'), dx / von.w, dy / von.h));

  // Zu langsam? Dann bleibt der Effekt aus, damit das Spiel flüssig läuft.
  function messen() {
    const n = performance.now(), d = n - zuletzt; zuletzt = n;
    if (warm++ < 60 || d > 250) return; mess += d; messN++;
    if (messN >= 150) { const m = mess / messN; mess = messN = 0; if (m > 26 && !api.zwang) setzen(false); }
  }
  function setzen(x) { an = x; warm = mess = messN = 0; try { localStorage.setItem(SPEICHER, x ? 'an' : 'aus'); } catch (e) {} }

  const api = {
    zwang: false, // nur für Testprogramme: nie automatisch abschalten
    get an() { return an && !kaputt; },
    setzen,
    anwenden(c, o) {
      if (!an || kaputt) return false;
      try {
        if (!gl) init();
        const q = c.canvas; messen(); groesse(q.width, q.height);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.bild);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, q); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        pass(P.hell, T.bild, T.a); weich(T.a, T.b, 1, 0); weich(T.b, T.a, 0, 1);
        weich(T.a, T.c, 1, 0); weich(T.c, T.d, 0, 1); weich(T.d, T.c, 2, 0); weich(T.c, T.d, 0, 2);
        pass(P.ende, T.bild, null, p => {
          gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.a.t); gl.uniform1i(p.u('g'), 1);
          gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, T.d.t); gl.uniform1i(p.u('g2'), 2);
          const w = new Float32Array(MAXW * 4); (o.wellen || []).slice(-MAXW).forEach((x, i) => w.set([x.x, x.y, x.r, x.k], i * 4));
          gl.uniform4fv(p.u('w'), w); gl.uniform2f(p.u('s'), bw, bh);
          const l = o.linse; gl.uniform3f(p.u('l'), l ? l.x : 0, l ? l.y : 0, l ? l.r : 0);
          gl.uniform1f(p.u('saum'), o.saum || 0); gl.uniform1f(p.u('zeit'), o.zeit || 0); gl.uniform1f(p.u('uhr'), performance.now() % 977);
        });
        c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'copy'; c.drawImage(cv, 0, 0); c.restore();
        return true;
      } catch (e) { kaputt = true; api.fehler = String(e && e.message || e); return false; }
    }
  };
  return api;
})();
