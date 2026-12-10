/**
 * Renderizador WebGL2 de los loops cinematográficos.
 *
 * Cada capa se dibuja en su propio framebuffer, después se combinan con su
 * modo de fusión, opacidad y máscara, y al final se aplica el acabado. Hay un
 * renderizador compartido (un solo contexto WebGL para toda la app, así las
 * galerías con 30 miniaturas no agotan los contextos del navegador) y se pueden
 * crear renderizadores dedicados para exportar video.
 */

import { BLEND_MODES, LAYER_MASKS, LOOKS, STYLE_PARAMS, type CineConfig, type CineStyle } from "./cine";
import { hexToRgb, type LoopConfig } from "./presets";
import { COMPOSITE, FINISH, VERTEX, styleShader } from "./shaders";

type Canvas = HTMLCanvasElement | OffscreenCanvas;

interface Program {
  prog: WebGLProgram;
  loc: Map<string, WebGLUniformLocation | null>;
}

interface Fbo {
  tex: WebGLTexture;
  fb: WebGLFramebuffer;
}

interface Target {
  w: number;
  h: number;
  layers: Fbo[];
  comp: Fbo;
  used: number;
}

const rgb = (hex: string): [number, number, number] => {
  const [r, g, b] = hexToRgb(hex);
  return [r / 255, g / 255, b / 255];
};

export class CineRenderer {
  readonly canvas: Canvas;
  private gl: WebGL2RenderingContext;
  private vao: WebGLVertexArrayObject;
  private styles = new Map<CineStyle, Program | null>();
  private composite: Program;
  private finish: Program;
  private targets = new Map<string, Target>();
  private tick = 0;
  /** Si es compartido el lienzo solo crece y se dibuja en la esquina; si no, toma el tamaño exacto. */
  private shared: boolean;
  lost = false;

  private constructor(canvas: Canvas, gl: WebGL2RenderingContext, shared: boolean) {
    this.canvas = canvas;
    this.gl = gl;
    this.shared = shared;
    this.vao = gl.createVertexArray()!;
    this.composite = this.link(COMPOSITE, "composite")!;
    this.finish = this.link(FINISH, "finish")!;
    if (!this.composite || !this.finish) throw new Error("GL_PROGRAM");
    canvas.addEventListener("webglcontextlost", ((e: Event) => {
      e.preventDefault();
      this.lost = true;
    }) as EventListener);
  }

  static create(canvas?: Canvas, shared = false): CineRenderer | null {
    try {
      const c = canvas ?? (typeof document !== "undefined" ? document.createElement("canvas") : null);
      if (!c) return null;
      const gl = c.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: "high-performance" }) as WebGL2RenderingContext | null;
      if (!gl) return null;
      return new CineRenderer(c, gl, shared);
    } catch {
      return null;
    }
  }

  private compile(type: number, src: string, name: string): WebGLShader | null {
    const gl = this.gl;
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      console.error(`[loops] shader ${name}:`, gl.getShaderInfoLog(sh));
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  private link(fragment: string, name: string): Program | null {
    const gl = this.gl;
    const vs = this.compile(gl.VERTEX_SHADER, VERTEX, `${name}.vs`);
    const fs = this.compile(gl.FRAGMENT_SHADER, fragment, name);
    if (!vs || !fs) return null;
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS) && !gl.isContextLost()) {
      console.error(`[loops] link ${name}:`, gl.getProgramInfoLog(prog));
      return null;
    }
    return { prog, loc: new Map() };
  }

  private u(p: Program, name: string): WebGLUniformLocation | null {
    if (!p.loc.has(name)) p.loc.set(name, this.gl.getUniformLocation(p.prog, name));
    return p.loc.get(name) ?? null;
  }

  private style(style: CineStyle): Program | null {
    if (!this.styles.has(style)) this.styles.set(style, this.link(styleShader(style), style));
    return this.styles.get(style) ?? null;
  }

  /** Compila de antemano los estilos (evita un salto la primera vez que se muestran). */
  warm(styles: CineStyle[]) {
    for (const s of styles) this.style(s);
  }

  private fbo(w: number, h: number): Fbo {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb };
  }

  private target(w: number, h: number, layers: number): Target {
    const key = `${w}x${h}`;
    let t = this.targets.get(key);
    if (!t) {
      t = { w, h, layers: [], comp: this.fbo(w, h), used: 0 };
      this.targets.set(key, t);
      // Guarda pocos tamaños: libera el que se usó hace más tiempo.
      if (this.targets.size > 6) {
        const oldest = [...this.targets.entries()].filter(([k]) => k !== key).sort((a, b) => a[1].used - b[1].used)[0];
        if (oldest) this.dropTarget(oldest[0]);
      }
    }
    while (t.layers.length < layers) t.layers.push(this.fbo(w, h));
    t.used = ++this.tick;
    return t;
  }

  private dropTarget(key: string) {
    const t = this.targets.get(key);
    if (!t) return;
    for (const f of [...t.layers, t.comp]) {
      this.gl.deleteTexture(f.tex);
      this.gl.deleteFramebuffer(f.fb);
    }
    this.targets.delete(key);
  }

  /**
   * Dibuja un cuadro de `config` (ya normalizado, con `cine`) en w×h. En el modo
   * compartido el resultado queda en la esquina inferior izquierda del lienzo.
   */
  render(config: LoopConfig & { cine: CineConfig }, phase: number, w: number, h: number) {
    const gl = this.gl;
    if (this.lost || gl.isContextLost()) {
      this.lost = true;
      return;
    }
    w = Math.max(1, Math.round(w));
    h = Math.max(1, Math.round(h));
    if (this.shared) {
      if (this.canvas.width < w || this.canvas.height < h) {
        this.canvas.width = Math.min(3840, Math.max(this.canvas.width, w));
        this.canvas.height = Math.min(2160, Math.max(this.canvas.height, h));
      }
    } else if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    const cine = config.cine;
    const layers = cine.layers.filter((l) => l.visible).slice(0, 4);
    const t = this.target(w, h, layers.length);
    const ph = ((phase % 1) + 1) % 1;
    gl.bindVertexArray(this.vao);
    gl.disable(gl.BLEND);
    gl.viewport(0, 0, w, h);

    layers.forEach((layer, i) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.layers[i].fb);
      const p = this.style(layer.style);
      if (!p) {
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        return;
      }
      gl.useProgram(p.prog);
      gl.uniform2f(this.u(p, "uRes"), w, h);
      gl.uniform1f(this.u(p, "uPhase"), ph);
      gl.uniform1f(this.u(p, "uSpeed"), cine.speed);
      gl.uniform3fv(this.u(p, "uC0"), rgb(layer.colors[0]));
      gl.uniform3fv(this.u(p, "uC1"), rgb(layer.colors[1]));
      gl.uniform3fv(this.u(p, "uC2"), rgb(layer.colors[2]));
      gl.uniform1f(this.u(p, "uSeed"), layer.seed);
      const params = new Float32Array(8);
      STYLE_PARAMS[layer.style].forEach((s, k) => (params[k] = layer.params[s.key] ?? s.def));
      gl.uniform1fv(this.u(p, "uP"), params);
      gl.uniform3f(this.u(p, "uCam"), cine.camera.pan, cine.camera.zoom, cine.camera.tilt);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    });

    gl.bindFramebuffer(gl.FRAMEBUFFER, t.comp.fb);
    const c = this.composite;
    gl.useProgram(c.prog);
    for (let i = 0; i < 4; i++) {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, (t.layers[i] ?? t.layers[0] ?? t.comp).tex);
      gl.uniform1i(this.u(c, `uL${i}`), i);
    }
    gl.uniform1i(this.u(c, "uN"), layers.length);
    gl.uniform1iv(this.u(c, "uBlend"), Int32Array.from([0, 1, 2, 3].map((i) => (layers[i] ? BLEND_MODES.indexOf(layers[i].blend) : 0))));
    gl.uniform1fv(this.u(c, "uOp"), Float32Array.from([0, 1, 2, 3].map((i) => layers[i]?.opacity ?? 0)));
    gl.uniform1iv(this.u(c, "uMask"), Int32Array.from([0, 1, 2, 3].map((i) => (layers[i] ? LAYER_MASKS.indexOf(layers[i].mask) : 0))));
    gl.uniform3fv(this.u(c, "uBg"), rgb(config.background));
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const f = this.finish;
    const fin = cine.finish;
    gl.useProgram(f.prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, t.comp.tex);
    gl.uniform1i(this.u(f, "uTex"), 0);
    gl.uniform2f(this.u(f, "uRes"), w, h);
    gl.uniform1f(this.u(f, "uPhase"), ph);
    gl.uniform1f(this.u(f, "uGrain"), fin.grain);
    gl.uniform1f(this.u(f, "uVig"), fin.vignette);
    gl.uniform1f(this.u(f, "uChroma"), fin.chroma);
    gl.uniform1f(this.u(f, "uBlur"), fin.blur);
    gl.uniform1f(this.u(f, "uExpo"), fin.exposure);
    gl.uniform1f(this.u(f, "uContrast"), fin.contrast);
    gl.uniform1f(this.u(f, "uSat"), fin.saturation);
    gl.uniform1f(this.u(f, "uTemp"), fin.temperature);
    gl.uniform1i(this.u(f, "uLook"), Math.max(0, LOOKS.indexOf(fin.look)));
    gl.uniform1f(this.u(f, "uLookAmt"), fin.look === "none" ? 0 : fin.lookAmount);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Copia el último cuadro (w×h) a un canvas 2D, estirándolo a su tamaño. */
  blit(ctx: CanvasRenderingContext2D, w: number, h: number) {
    const src = this.canvas as CanvasImageSource;
    const y = this.shared ? this.canvas.height - h : 0;
    ctx.drawImage(src, 0, y, w, h, 0, 0, ctx.canvas.width, ctx.canvas.height);
  }

  dispose() {
    for (const key of [...this.targets.keys()]) this.dropTarget(key);
    const ext = this.gl.getExtension("WEBGL_lose_context");
    ext?.loseContext();
  }
}

let shared: CineRenderer | null | undefined;

/** Renderizador compartido. Devuelve null si el equipo no tiene WebGL2. */
export function getSharedRenderer(): CineRenderer | null {
  if (typeof window === "undefined") return null;
  if (shared && shared.lost) shared = undefined;
  if (shared === undefined) shared = CineRenderer.create(undefined, true);
  return shared;
}

export function hasWebGL2(): boolean {
  return getSharedRenderer() !== null;
}
