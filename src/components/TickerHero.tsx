"use client";
import { useEffect, useRef } from "react";

const TICKERS = ["NVDA", "AAPL", "TSLA", "GOOGL", "META", "MSFT", "AMZN", "PLTR", "HOOD", "AMD", "NFLX", "MU", "MSTR", "CRCL", "SNDK", "SPCX", "AVGO", "INTC"];
const COLORS = ["#3EE8FF", "#F5C15A", "#FF5A2A", "#8B5CFF", "#FF3CAD", "#F4F0E8"];

const VERT = `attribute vec2 a; void main(){ gl_Position = vec4(a,0.0,1.0); }`;
const FRAG = `
precision highp float;
uniform vec2 u_res;
uniform float u_time;
void main(){
  vec2 uv = gl_FragCoord.xy / u_res.xy;
  vec2 p = uv * 2.0 - 1.0;
  p.x *= u_res.x / max(u_res.y, 1.0);
  float t = u_time * 0.14;
  vec3 col = vec3(0.015, 0.015, 0.035);
  vec2 a = p + vec2(sin(t)*0.65, cos(t*0.73)*0.42);
  col += vec3(0.42, 0.10, 0.72) * 0.55 / (1.0 + 7.5*dot(a,a));
  vec2 b = p + vec2(cos(t*0.91)*0.75, sin(t*0.51)*-0.55);
  col += vec3(0.04, 0.52, 0.62) * 0.48 / (1.0 + 8.5*dot(b,b));
  vec2 c = p + vec2(sin(t*1.21+1.7)*0.55, cos(t*0.82)*0.62);
  col += vec3(0.62, 0.28, 0.06) * 0.28 / (1.0 + 10.0*dot(c,c));
  float g = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233))) * 43758.5453);
  col += (g-0.5) * 0.04;
  col *= 1.0 - 0.42*dot(p,p);
  col = pow(max(col, 0.0), vec3(0.92));
  gl_FragColor = vec4(col, 1.0);
}`;

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  return s;
}

type Token = { x: number; y: number; z: number; spin: number; v: number; symbol: string; color: string };

export function TickerHero() {
  const wrap = useRef<HTMLDivElement>(null);
  const glRef = useRef<HTMLCanvasElement>(null);
  const cvRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrapEl = wrap.current;
    const glc = glRef.current;
    const c2 = cvRef.current;
    if (!wrapEl || !glc || !c2) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let w = 0, h = 0, raf = 0, running = true, t0 = performance.now(), elapsed = 0;
    const dpr = () => Math.min(window.devicePixelRatio || 1, 2);

    // WebGL aurora
    const gl = glc.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
    let prog: WebGLProgram | null = null;
    let uRes: WebGLUniformLocation | null = null;
    let uTime: WebGLUniformLocation | null = null;
    if (gl) {
      prog = gl.createProgram()!;
      gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, "a");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      uRes = gl.getUniformLocation(prog, "u_res");
      uTime = gl.getUniformLocation(prog, "u_time");
    }

    const ctx = c2.getContext("2d");
    const tokens: Token[] = TICKERS.map((symbol, i) => ({
      x: (Math.sin(i * 2.7) * 1.6),
      y: (Math.cos(i * 1.9) * 0.95),
      z: (i % 7) * 0.35 - 0.4,
      spin: i * 0.4,
      v: 0.12 + (i % 5) * 0.03,
      symbol,
      color: COLORS[i % COLORS.length],
    }));

    const resize = () => {
      const r = wrapEl.getBoundingClientRect();
      w = Math.max(1, Math.floor(r.width));
      h = Math.max(1, Math.floor(r.height));
      const p = dpr();
      for (const c of [glc, c2]) {
        c.width = Math.floor(w * p);
        c.height = Math.floor(h * p);
        c.style.width = `${w}px`;
        c.style.height = `${h}px`;
      }
      if (gl) gl.viewport(0, 0, glc.width, glc.height);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrapEl);

    const draw = (now: number) => {
      if (!running) return;
      const t = (now - t0) / 1000;
      elapsed = t;
      if (gl && prog) {
        gl.useProgram(prog);
        gl.uniform2f(uRes, glc.width, glc.height);
        gl.uniform1f(uTime, reduce ? 0 : t);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      if (ctx) {
        const p = dpr();
        ctx.setTransform(p, 0, 0, p, 0, 0);
        ctx.clearRect(0, 0, w, h);
        const fov = 2.15;
        const ordered = tokens
          .map((tok) => {
            const spin = reduce ? tok.spin : tok.spin + t * tok.v;
            const x = tok.x * Math.cos(spin) - tok.z * Math.sin(spin);
            const z = tok.x * Math.sin(spin) + tok.z * Math.cos(spin);
            const y = tok.y + (reduce ? 0 : Math.sin(t * 0.7 + tok.spin) * 0.08);
            const s = fov / (fov + z + 1.2);
            return { tok, px: w * 0.5 + x * s * w * 0.38, py: h * 0.48 + y * s * h * 0.38, s, z };
          })
          .sort((a, b) => a.z - b.z);
        const copy = document.querySelector("[data-hero-copy]");
        let keep: { x: number; y: number; w: number; h: number } | null = null;
        if (copy) {
          const wr = wrapEl.getBoundingClientRect();
          const cr = copy.getBoundingClientRect();
          const pxPad = 20;
          const pyPad = 16;
          keep = { x: cr.left - wr.left - pxPad, y: cr.top - wr.top - pyPad, w: cr.width + pxPad * 2, h: cr.height + pyPad * 2 };
        }
        for (const o of ordered) {
          let { px, py } = o;
          const tw = 86 * o.s;
          const th = 36 * o.s;
          const hits = (x: number, y: number) =>
            !!keep && x + tw / 2 > keep.x && x - tw / 2 < keep.x + keep.w && y + th / 2 > keep.y && y - th / 2 < keep.y + keep.h;
          if (hits(px, py) && keep) {
            const rightX = keep.x + keep.w + tw / 2 + 10;
            const upY = keep.y - th / 2 - 10;
            const downY = keep.y + keep.h + th / 2 + 10;
            if (rightX < w - tw / 2 - 8 && !hits(rightX, py)) px = rightX;
            else if (upY > th / 2 + 8 && !hits(px, upY)) py = upY;
            else if (downY < h - th / 2 - 8 && !hits(px, downY)) py = downY;
            else continue;
          }
          if (hits(px, py)) continue;
          ctx.save();
          ctx.translate(px, py);
          ctx.globalAlpha = Math.max(0.28, Math.min(0.95, 0.35 + o.s * 0.6));
          ctx.shadowColor = o.tok.color;
          ctx.shadowBlur = 18 * o.s;
          ctx.fillStyle = "rgba(8,8,16,0.72)";
          ctx.strokeStyle = o.tok.color;
          ctx.lineWidth = 1.4 * o.s;
          round(ctx, -tw / 2, -th / 2, tw, th, 10 * o.s);
          ctx.fill();
          ctx.stroke();
          ctx.shadowBlur = 0;
          ctx.fillStyle = o.tok.color;
          ctx.font = `700 ${Math.max(10, 15 * o.s)}px "DM Mono", ui-monospace, monospace`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(o.tok.symbol, 0, 1);
          ctx.restore();
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    const vis = () => {
      running = document.visibilityState !== "hidden";
      if (running) {
        t0 = performance.now() - elapsed * 1000;
        raf = requestAnimationFrame(draw);
      } else cancelAnimationFrame(raf);
    };
    document.addEventListener("visibilitychange", vis);
    return () => {
      running = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener("visibilitychange", vis);
    };
  }, []);

  return (
    <div className="ticker-hero" ref={wrap} aria-hidden>
      <canvas ref={glRef} className="ticker-hero-gl" />
      <canvas ref={cvRef} className="ticker-hero-2d" />
    </div>
  );
}

function round(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
