"use client";

/**
 * Suspended particulate matter in near-darkness. Particles are almost invisible
 * at rest; the pointer acts as a shaft of light and particles near it (and along
 * its recent trail) catch the light, then fade as it passes.
 *
 * Performance contract:
 *  - one WebGL context for the whole site; motion is computed in the vertex shader
 *  - device pixel ratio capped at 1.5; particle count scales with viewport area
 *  - render loop suspended when the tab is hidden; 30 fps when not on the hero
 *  - prefers-reduced-motion: a single static frame, no loop
 *  - no WebGL: the canvas is never shown and the CSS fallback in globals.css remains
 */
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const TRAIL = 10;

const VS = `
attribute vec4 a;
uniform float t;
uniform vec2 res;
uniform vec3 trail[${TRAIL}];
uniform float base;
uniform float gain;
uniform float dpr;
uniform vec2 src;      // hearth smoke source, CSS px
uniform float smoke;   // 0 = ambient field, 1 = this share of particles rises from the hearth
uniform float plumeH;  // how far the plume rises, CSS px
varying float vL;
varying float vZ;
varying float vWarm;
void main() {
  float z = a.z;
  vec2 p = a.xy;
  float ph = a.w * 6.2831;
  p.x += t * 0.0035 * (0.35 + z) + sin(t * 0.045 * (0.6 + z) + ph) * 0.018;
  p.y += -t * 0.0050 * (0.30 + z) + cos(t * 0.06 + ph * 1.7) * 0.012;
  p = fract(p);
  vec2 pxA = p * res;
  // smoke: about 55% of particles, each on its own looping life from the fire upward
  float isS = step(fract(a.w * 7.31 + a.x * 3.17), 0.4);
  float m = smoke * isS;
  float life = fract(t * (0.035 + 0.03 * z) + a.y);
  float rise = life * plumeH;
  float spread = 5.0 + pow(life, 1.4) * plumeH * 0.6;
  // eddies, plus a slow lean that changes side over ~half a minute: smoke, not a fountain
  float sway = sin(t * 0.5 + ph + life * 6.0) * (5.0 + life * 60.0)
             + sin(t * 0.13 + life * 2.0) * life * life * 160.0 - life * life * 70.0;
  float rx = (fract(a.x * 13.7 + a.w) + fract(a.y * 7.9 + a.z) - 1.0); // triangular: denser core
  vec2 pxS = src + vec2(rx * 2.0 * spread + sway, -rise);
  float env = smoothstep(0.0, 0.05, life) * (1.0 - smoothstep(0.45, 1.0, life));
  vec2 px = mix(pxA, pxS, m);
  float L = 0.0;
  for (int i = 0; i < ${TRAIL}; i++) {
    vec2 d = px - trail[i].xy;
    float r = 150.0 + 60.0 * z;
    L += trail[i].z * exp(-dot(d, d) / (r * r));
  }
  L = min(L, 1.0);
  // particles twinkle very slightly so the field reads as air, not a texture
  float tw = 0.75 + 0.25 * sin(t * (0.5 + z) + ph * 3.0);
  // smoke is visible on its own near the fire and thins as it rises; the pointer still lights it
  float sm = mix(1.0, env, m);
  vL = (base * tw + L * gain) * sm + m * env * (0.035 + 0.13 * (1.0 - life) * (1.0 - life));
  vZ = z;
  vWarm = m * env * (1.0 - smoothstep(0.0, 0.35, life));
  vec2 q = px / res;
  gl_Position = vec4(q.x * 2.0 - 1.0, 1.0 - q.y * 2.0, 0.0, 1.0);
  gl_PointSize = (0.9 + z * 2.1) * dpr * (1.0 + L * 0.7) * mix(1.0, 0.8 + life * 1.5, m);
}`;

const FS = `
precision mediump float;
varying float vL;
varying float vZ;
varying float vWarm;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float m = smoothstep(0.5, 0.05, d);
  vec3 smoke = vec3(0.78, 0.72, 0.66);
  vec3 lit = vec3(1.0, 0.80, 0.55);
  float k = clamp((vL - 0.08) * 1.6 + vWarm * 0.8, 0.0, 1.0);
  vec3 col = mix(smoke, lit, k);
  float alpha = clamp(vL, 0.0, 0.85) * m;
  gl_FragColor = vec4(col * alpha, alpha);
}`;

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
  return s;
}

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export default function ParticleField() {
  const hostRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const heroRef = useRef(pathname === "/");
  useEffect(() => { heroRef.current = pathname === "/"; }, [pathname]);

  useEffect(() => {
    const glowEl = glowRef.current!;
    // A fresh canvas per mount: a context lost in a previous mount can never be reused.
    const canvas = document.createElement("canvas");
    canvas.className = "absolute inset-0 h-full w-full opacity-0 transition-opacity duration-1000";
    const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
    if (!gl) return; // CSS fallback remains
    hostRef.current!.appendChild(canvas);
    let prog: WebGLProgram;
    try {
      prog = gl.createProgram()!;
      gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VS));
      gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        canvas.remove();
        return;
      }
    } catch {
      canvas.remove();
      return;
    }
    document.documentElement.classList.add("gl-ok");
    canvas.style.opacity = "1";
    gl.useProgram(prog);

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const area = window.innerWidth * window.innerHeight;
    const N = Math.round(Math.min(coarse ? 2600 : 6500, Math.max(1400, area / 190)));
    const rnd = mulberry32(20241228);
    const data = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      data[i * 4] = rnd();
      data[i * 4 + 1] = rnd();
      data[i * 4 + 2] = Math.pow(rnd(), 1.8); // most particles small and far
      data[i * 4 + 3] = rnd();
    }
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "a");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const U = {
      t: gl.getUniformLocation(prog, "t"), res: gl.getUniformLocation(prog, "res"),
      trail: gl.getUniformLocation(prog, "trail"), base: gl.getUniformLocation(prog, "base"),
      gain: gl.getUniformLocation(prog, "gain"), dpr: gl.getUniformLocation(prog, "dpr"),
      src: gl.getUniformLocation(prog, "src"), smoke: gl.getUniformLocation(prog, "smoke"), plumeH: gl.getUniformLocation(prog, "plumeH"),
    };
    // the hearth in the home hero, if present and on screen, is where the smoke comes from
    let srcEl: Element | null = null;
    const hearth = () => {
      if (!srcEl || !srcEl.isConnected) srcEl = document.querySelector("[data-smoke-src]");
      if (!srcEl) return null;
      const r = srcEl.getBoundingClientRect();
      if (r.width === 0 && r.height === 0 && r.top === 0) return null; // display:none (phones)
      if (r.top < -50 || r.top > H + 50) return null;
      return { x: r.left + r.width / 2, y: r.top };
    };
    let W = 0, H = 0;
    const resize = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();

    // pointer trail: ring buffer of (x, y, strength); strength decays over ~1 s
    const trail = new Float32Array(TRAIL * 3);
    let head = 0, lastPush = 0, lastMove = -1e9;
    const push = (x: number, y: number, s = 1) => {
      head = (head + 1) % TRAIL;
      trail[head * 3] = x * dpr / dpr; // CSS px (shader works in CSS px)
      trail[head * 3 + 1] = y;
      trail[head * 3 + 2] = s;
    };
    let px = -1e4, py = -1e4;
    const onMove = (e: PointerEvent) => {
      px = e.clientX;
      py = e.clientY;
      lastMove = performance.now();
      const now = lastMove;
      if (now - lastPush > 45) {
        push(px, py);
        lastPush = now;
      } else {
        trail[head * 3] = px;
        trail[head * 3 + 1] = py;
        trail[head * 3 + 2] = 1;
      }
    };
    window.addEventListener("pointermove", onMove, { passive: true });

    let intensity = heroRef.current && window.scrollY < H * 0.8 ? 1 : 0;
    const target = () => (heroRef.current && window.scrollY < H * 0.85 ? 1 : 0);

    const draw = (tSec: number) => {
      const k = intensity;
      gl.uniform1f(U.t, tSec);
      gl.uniform2f(U.res, W, H);
      gl.uniform3fv(U.trail, trail);
      gl.uniform1f(U.base, 0.05 + 0.05 * k);
      gl.uniform1f(U.gain, 0.3 + 0.62 * k);
      gl.uniform1f(U.dpr, dpr);
      const hs = hearth();
      gl.uniform2f(U.src, hs?.x ?? 0, hs?.y ?? 0);
      gl.uniform1f(U.smoke, hs ? k : 0);
      gl.uniform1f(U.plumeH, hs ? Math.max(200, hs.y * 0.92) : 0);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const count = Math.round(N * (0.45 + 0.55 * k));
      gl.drawArrays(gl.POINTS, 0, count);
      const s = trail[head * 3 + 2];
      glowEl.style.opacity = String(Math.min(1, s) * (0.25 + 0.75 * k));
      glowEl.style.transform = `translate3d(${trail[head * 3] - 300}px, ${trail[head * 3 + 1] - 300}px, 0)`;
    };

    if (reduced) {
      // a single, static lit frame — no animation
      push(W * 0.68, H * 0.42, 0.9);
      draw(12);
      const onResize = () => { resize(); draw(12); };
      window.addEventListener("resize", onResize);
      let pending = 0;
      const onScroll = () => { if (!pending) pending = requestAnimationFrame(() => { pending = 0; intensity = target(); draw(12); }); };
      window.addEventListener("scroll", onScroll, { passive: true });
      const late = window.setTimeout(() => draw(12), 800); // hearth mounts after the field
      return () => {
        window.clearTimeout(late);
        window.removeEventListener("scroll", onScroll);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("resize", onResize);
        gl.getExtension("WEBGL_lose_context")?.loseContext();
        canvas.remove();
      };
    }

    let raf = 0, last = performance.now(), acc = 0, running = true;
    const t0 = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      intensity += (target() - intensity) * Math.min(1, dt * 2.5);
      // wandering light when nobody is pointing (touch devices, idle desktop) on the hero
      if (now - lastMove > 3500 && intensity > 0.5) {
        const tt = now / 1000;
        const wx = W * (0.5 + 0.32 * Math.sin(tt * 0.23) + 0.08 * Math.sin(tt * 0.71));
        const wy = H * (0.45 + 0.22 * Math.sin(tt * 0.31 + 1.3));
        if (now - lastPush > 70) {
          push(wx, wy, 0.75);
          lastPush = now;
        }
      }
      const decay = Math.exp(-dt / 0.55);
      for (let i = 0; i < TRAIL; i++) if (i !== head || now - lastMove > 120) trail[i * 3 + 2] *= decay;
      // capped at 30 fps everywhere: enough for smoke and drift, half the GPU work of 60
      acc += dt;
      if (acc < 1 / 31) return;
      acc = 0;
      draw((now - t0) / 1000);
    };
    const start = () => {
      if (!running) {
        running = true;
        last = performance.now();
        raf = requestAnimationFrame(loop);
      }
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };
    raf = requestAnimationFrame(loop);
    const onVis = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("resize", resize);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      canvas.remove();
    };
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div
        ref={glowRef}
        className="absolute left-0 top-0 h-[600px] w-[600px] rounded-full opacity-0 will-change-transform"
        style={{ background: "radial-gradient(circle, rgba(255,170,90,0.085) 0%, rgba(255,170,90,0.03) 35%, transparent 65%)" }}
      />
      <div ref={hostRef} className="absolute inset-0" />
    </div>
  );
}
