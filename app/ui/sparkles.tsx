"use client";

import { memo, useEffect, useRef, type ComponentPropsWithoutRef } from "react";

export type SparklesFade = "none" | "radial" | "top" | "bottom" | "left" | "right";

export interface SparklesProps extends ComponentPropsWithoutRef<"div"> {
  angle?: number;
  colors?: string[];
  density?: number;
  fade?: SparklesFade;
  fallback?: string;
  flare?: number;
  glow?: number;
  grain?: number;
  intensity?: number;
  interactive?: boolean;
  opacity?: number;
  paused?: boolean;
  quality?: number;
  size?: number;
  speed?: number;
  spin?: number;
  time?: number;
  twinkle?: number;
  variety?: number;
}

const DEFAULT_COLORS = ["#680016", "#DE3730", "#E3D5BB", "#ffc891"];

const FADE_MAP: Record<SparklesFade, number> = {
  none: 0,
  radial: 1,
  top: 2,
  bottom: 3,
  left: 4,
  right: 5,
};

const VERTEX_SHADER = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;

out vec4 fragColor;

uniform vec2 u_resolution;
uniform float u_dpr;
uniform float u_time;
uniform vec2 u_pointer;
uniform float u_pointerActive;
uniform vec3 u_colors[8];
uniform int u_colorCount;
uniform float u_density;
uniform float u_size;
uniform float u_flare;
uniform float u_glow;
uniform float u_intensity;
uniform float u_twinkle;
uniform float u_variety;
uniform float u_angle;
uniform float u_spin;
uniform float u_grain;
uniform float u_opacity;
uniform int u_fade;

vec3 hash33(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

mat2 rot2d(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}

float glintEnvelope(float t) {
  if (t <= 0.0 || t >= 1.0) return 0.0;
  float rise = smoothstep(0.0, 0.28, t);
  float fall = 1.0 - smoothstep(0.28, 1.0, t);
  return rise * fall * fall;
}

float fadeMask(vec2 uv, int mode) {
  if (mode == 1) {
    float d = length((uv - 0.5) * 2.0);
    return smoothstep(1.15, 0.25, d);
  }
  if (mode == 2) return smoothstep(0.0, 0.55, 1.0 - uv.y);
  if (mode == 3) return smoothstep(0.0, 0.55, uv.y);
  if (mode == 4) return smoothstep(0.0, 0.55, uv.x);
  if (mode == 5) return smoothstep(0.0, 0.55, 1.0 - uv.x);
  return 1.0;
}

void main() {
  vec2 cssRes = u_resolution / max(u_dpr, 0.001);
  vec2 fragCss = vec2(gl_FragCoord.x, u_resolution.y - gl_FragCoord.y) / max(u_dpr, 0.001);
  vec2 uv = fragCss / max(cssRes, vec2(1.0));

  vec3 accum = vec3(0.0);
  float accumAlpha = 0.0;

  float baseSpacing = max(u_size * 4.2, 68.0) / sqrt(max(u_density, 0.25));

  for (int layer = 0; layer < 3; layer++) {
    float lf = float(layer);
    float layerScale = (layer == 0) ? 1.0 : (layer == 1 ? 0.58 : 0.34);
    float cellSize = baseSpacing * layerScale;

    vec2 gridPos = fragCss / cellSize;
    vec2 cellId = floor(gridPos);

    for (int dy = -1; dy <= 1; dy++) {
      for (int dx = -1; dx <= 1; dx++) {
        vec2 cid = cellId + vec2(float(dx), float(dy));
        vec3 baseRand = hash33(vec3(cid, lf * 19.37 + 1.0));

        float period = (4.0 + 5.0 * baseRand.x) / max(u_twinkle, 0.1);
        float phase = baseRand.y * period;
        float tTotal = u_time + phase;
        float cycle = floor(tTotal / period);
        float localTime = fract(tTotal / period);

        float activeFraction = 0.48 + 0.16 * baseRand.z;
        float life = localTime / activeFraction;

        vec3 cycleRand = hash33(vec3(cid, cycle * 7.13 + lf * 41.7));
        vec2 glintCenter = (cid + 0.18 + 0.64 * cycleRand.xy) * cellSize;

        float ptrDist = length(glintCenter - u_pointer);
        float ptrBoost = u_pointerActive * smoothstep(220.0, 0.0, ptrDist);

        float env = glintEnvelope(life);
        env = max(env, ptrBoost * 0.65 * (0.5 + 0.5 * sin(u_time * 3.0 + baseRand.y * 6.2831)));
        if (env <= 0.002) continue;

        float sizeRand = pow(cycleRand.z, mix(0.25, 2.4, clamp(u_variety, 0.0, 1.0)));
        float radius = u_size * layerScale * mix(0.32, 1.0, sizeRand);

        vec2 d = fragCss - glintCenter;
        float maxReach = radius * (1.6 + u_flare * 1.4);
        if (abs(d.x) > maxReach || abs(d.y) > maxReach) continue;

        float spinDir = (baseRand.z > 0.5) ? 1.0 : -1.0;
        float theta = u_angle + spinDir * u_spin * 0.45 * (life - 0.5);
        vec2 p = rot2d(theta) * d;
        vec2 ap = abs(p);
        float dist = length(p);

        float star = pow(max(0.0, 1.0 - (pow(ap.x, 0.58) + pow(ap.y, 0.58)) / pow(max(radius, 1.0), 0.58)), 2.2);

        float rayLen = radius * (0.65 + u_flare * 1.35);
        float rayThick = max(0.55, radius * 0.045);
        float rayH = exp(-ap.y / rayThick) * exp(-ap.x / max(rayLen, 1.0));
        float rayV = exp(-ap.x / rayThick) * exp(-ap.y / max(rayLen, 1.0));
        float rays = (rayH + rayV) * (0.25 + 0.55 * u_flare);

        float halo = exp(-dist * dist / max(radius * radius * 0.55, 1.0)) * 0.35 * u_glow;
        float core = exp(-dist * dist / max(radius * radius * 0.035, 0.5));

        int colorIdx = int(floor(hash12(cid + cycle * 3.17) * float(u_colorCount))) % u_colorCount;
        vec3 baseColor = u_colors[colorIdx];

        float brightness = env * u_intensity * (0.65 + 0.35 * layerScale) * (1.0 + ptrBoost * 0.5);
        vec3 glintRgb = baseColor * (star * 1.35 + rays + halo) + vec3(1.0) * (core * 0.95 + star * 0.35);

        accum += glintRgb * brightness;
        accumAlpha = max(accumAlpha, clamp((star + rays * 0.7 + halo + core) * brightness, 0.0, 1.0));
      }
    }
  }

  if (u_grain > 0.001) {
    float g = (hash12(gl_FragCoord.xy + fract(u_time) * 100.0) - 0.5) * 0.14 * u_grain;
    accum = max(vec3(0.0), accum + g);
  }

  float mask = fadeMask(uv, u_fade) * clamp(u_opacity, 0.0, 1.0);
  vec3 finalRgb = (1.0 - exp(-accum * 1.15)) * mask;
  float finalA = clamp(accumAlpha * mask, 0.0, 1.0);

  fragColor = vec4(finalRgb, finalA);
}
`;

function resolveCssColors(colors: string[], el: HTMLElement): Float32Array {
  const out = new Float32Array(8 * 3);
  const probe = document.createElement("canvas");
  probe.width = 1;
  probe.height = 1;
  const ctx = probe.getContext("2d", { willReadFrequently: true });
  const list = colors.slice(0, 8);
  const style = getComputedStyle(el);

  list.forEach((raw, i) => {
    let value = raw.trim();
    const varMatch = /^var\(\s*(--[^,\s)]+)/.exec(value);
    if (varMatch) {
      const resolved = style.getPropertyValue(varMatch[1]).trim();
      if (resolved) value = resolved;
    }
    if (ctx) {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = "#ffffff";
      ctx.fillStyle = value;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
      out[i * 3] = r / 255;
      out[i * 3 + 1] = g / 255;
      out[i * 3 + 2] = b / 255;
    }
  });
  return out;
}

function compileShader(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export const Sparkles = memo(function Sparkles({
  angle = 0,
  children,
  className = "",
  colors = DEFAULT_COLORS,
  density = 1,
  fade = "none",
  fallback,
  flare = 1,
  glow = 1,
  grain = 0,
  intensity = 1,
  interactive = true,
  opacity = 1,
  paused = false,
  quality = 0.6,
  size = 18,
  speed = 1,
  spin = 1,
  style,
  time,
  twinkle = 1,
  variety = 0.6,
  ...rest
}: SparklesProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const propsRef = useRef({
    angle,
    colors,
    density,
    fade,
    flare,
    glow,
    grain,
    intensity,
    interactive,
    opacity,
    paused,
    quality,
    size,
    speed,
    spin,
    time,
    twinkle,
    variety,
  });

  useEffect(() => {
    propsRef.current = {
      angle,
      colors,
      density,
      fade,
      flare,
      glow,
      grain,
      intensity,
      interactive,
      opacity,
      paused,
      quality,
      size,
      speed,
      spin,
      time,
      twinkle,
      variety,
    };
  }, [
    angle,
    colors,
    density,
    fade,
    flare,
    glow,
    grain,
    intensity,
    interactive,
    opacity,
    paused,
    quality,
    size,
    speed,
    spin,
    time,
    twinkle,
    variety,
  ]);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;

    const gl = canvas.getContext("webgl2", {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      powerPreference: "low-power",
    });
    if (!gl) return;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return;
    }

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.useProgram(program);

    const loc = {
      resolution: gl.getUniformLocation(program, "u_resolution"),
      dpr: gl.getUniformLocation(program, "u_dpr"),
      time: gl.getUniformLocation(program, "u_time"),
      pointer: gl.getUniformLocation(program, "u_pointer"),
      pointerActive: gl.getUniformLocation(program, "u_pointerActive"),
      colors: gl.getUniformLocation(program, "u_colors"),
      colorCount: gl.getUniformLocation(program, "u_colorCount"),
      density: gl.getUniformLocation(program, "u_density"),
      size: gl.getUniformLocation(program, "u_size"),
      flare: gl.getUniformLocation(program, "u_flare"),
      glow: gl.getUniformLocation(program, "u_glow"),
      intensity: gl.getUniformLocation(program, "u_intensity"),
      twinkle: gl.getUniformLocation(program, "u_twinkle"),
      variety: gl.getUniformLocation(program, "u_variety"),
      angle: gl.getUniformLocation(program, "u_angle"),
      spin: gl.getUniformLocation(program, "u_spin"),
      grain: gl.getUniformLocation(program, "u_grain"),
      opacity: gl.getUniformLocation(program, "u_opacity"),
      fade: gl.getUniformLocation(program, "u_fade"),
    };

    const MIN_FRAME_MS = 1000 / 30;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let colorData = resolveCssColors(propsRef.current.colors, root);
    let lastColorsRef = propsRef.current.colors;
    let lastColorKey = lastColorsRef.join("|");

    let dpr = 1;
    let visible = true;
    let tabVisible = !document.hidden;
    let elapsed = 12.4;
    let lastTs = performance.now();
    let lastDrawTs = 0;
    let rafId = 0;
    let rootRect = root.getBoundingClientRect();

    const pointer = { x: -1e4, y: -1e4, active: 0, targetActive: 0 };

    const updateRect = () => {
      rootRect = root.getBoundingClientRect();
    };

    const resize = () => {
      updateRect();
      const q = Math.min(1, Math.max(0.25, propsRef.current.quality));
      dpr = Math.min(window.devicePixelRatio || 1, 2) * q;
      const w = Math.max(1, Math.round(rootRect.width * dpr));
      const h = Math.max(1, Math.round(rootRect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
    };

    const renderFrame = (now: number) => {
      lastDrawTs = now;
      const p = propsRef.current;
      const dt = Math.min(Math.max(0, (now - lastTs) / 1000), 0.1);
      lastTs = now;

      if (p.colors !== lastColorsRef) {
        lastColorsRef = p.colors;
        const colorKey = p.colors.join("|");
        if (colorKey !== lastColorKey) {
          colorData = resolveCssColors(p.colors, root);
          lastColorKey = colorKey;
        }
      }

      if (!reducedMotion && !p.paused && p.time === undefined) {
        elapsed += dt * p.speed;
      }

      pointer.active += (pointer.targetActive - pointer.active) * Math.min(1, dt * 6);

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      gl.uniform2f(loc.resolution, canvas.width, canvas.height);
      gl.uniform1f(loc.dpr, dpr);
      gl.uniform1f(loc.time, p.time ?? elapsed);
      gl.uniform2f(loc.pointer, pointer.x, pointer.y);
      gl.uniform1f(loc.pointerActive, reducedMotion || !p.interactive ? 0 : pointer.active);
      gl.uniform3fv(loc.colors, colorData);
      gl.uniform1i(loc.colorCount, Math.max(1, Math.min(8, p.colors.length)));
      gl.uniform1f(loc.density, p.density);
      gl.uniform1f(loc.size, p.size);
      gl.uniform1f(loc.flare, p.flare);
      gl.uniform1f(loc.glow, p.glow);
      gl.uniform1f(loc.intensity, p.intensity);
      gl.uniform1f(loc.twinkle, p.twinkle);
      gl.uniform1f(loc.variety, p.variety);
      gl.uniform1f(loc.angle, (p.angle * Math.PI) / 180);
      gl.uniform1f(loc.spin, p.spin);
      gl.uniform1f(loc.grain, p.grain);
      gl.uniform1f(loc.opacity, p.opacity);
      gl.uniform1i(loc.fade, FADE_MAP[p.fade]);

      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const loop = (now: number) => {
      if (now - lastDrawTs >= MIN_FRAME_MS) {
        renderFrame(now);
      }
      if (!reducedMotion && visible && tabVisible && propsRef.current.time === undefined) {
        rafId = requestAnimationFrame(loop);
      } else {
        rafId = 0;
      }
    };

    const start = () => {
      if (rafId || reducedMotion || !visible || !tabVisible) return;
      lastTs = performance.now();
      rafId = requestAnimationFrame(loop);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch" || !propsRef.current.interactive || reducedMotion) return;
      pointer.x = e.clientX - rootRect.left;
      pointer.y = e.clientY - rootRect.top;
      pointer.targetActive =
        pointer.x >= 0 && pointer.x <= rootRect.width && pointer.y >= 0 && pointer.y <= rootRect.height ? 1 : 0;
    };

    const onPointerLeave = () => {
      pointer.targetActive = 0;
    };

    const onVisibilityChange = () => {
      tabVisible = !document.hidden;
      if (tabVisible) start();
      else if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const ro = new ResizeObserver(() => {
      resize();
      renderFrame(performance.now());
    });
    ro.observe(root);

    const io = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      if (visible) start();
      else if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    });
    io.observe(root);

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener("scroll", updateRect, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);

    resize();
    renderFrame(performance.now());
    if (!reducedMotion && propsRef.current.time === undefined) start();

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("scroll", updateRect);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
    };
  }, []);

  const hasPosition = /\b(fixed|absolute|sticky)\b/.test(className);

  return (
    <div
      ref={rootRef}
      data-slot="sparkles"
      className={`${hasPosition ? "" : "relative "}overflow-hidden ${className}`}
      style={fallback ? { background: fallback, ...style } : style}
      {...rest}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      />
      {children ? <div className="relative z-10">{children}</div> : null}
    </div>
  );
});
