/**
 * Where her body is drawn. It is solid, so a leg in front of her is in front of her, from every
 * side, without anybody having to say so. Her pencil line is the inside of a slightly larger cat,
 * seen past the edge of the real one: it is there where a limb stands clear of her and runs out by
 * itself where the limb grows into her. One small WebGL canvas for all cats, copied onto theirs.
 */
import { type Clay, STRIDE, type V3 } from "./solid";

const VERTEX = `#version 300 es
in vec3 p,n;in vec2 t;in vec3 e;
uniform vec4 V;uniform vec4 A;uniform vec4 B;uniform vec4 W;
out vec2 u;out vec3 g;
vec3 see(vec3 v){float x=v.x*V.x-v.z*V.y,d=v.x*V.y+v.z*V.x;return vec3(x,v.y*V.z+d*V.w,d*V.z-v.y*V.w);}
void main(){
float k=W.y+e.z*2.4;
vec3 q=see(p),m=see(n);
vec2 s=t*vec2(71.,83.);
q.xy+=.24*vec2(sin(s.x+s.y*.6+k*7.),cos(s.y+s.x*.7+k*5.));
float w=W.x*e.x*(1.+.3*sin(s.x*.55+k*3.)*cos(s.y*.5+k));
if(W.x>0.)q.xy+=m.xy*w+W.zw;
q.z+=W.x>0.?m.z*w:0.;
vec2 o=vec2(A.x*q.x+A.z*q.y+B.x,A.y*q.x+A.w*q.y+B.y);
gl_Position=vec4(o.x/B.z*2.-1.,1.-o.y/B.w*2.,-q.z/400.,1.);
u=t;g=vec3(e.y,s.x*2.3+s.y*2.9+k*9.,0.);}`,
  FRAGMENT = `#version 300 es
precision highp float;
in vec2 u;in vec3 g;uniform sampler2D T;uniform vec4 C;uniform vec4 S;out vec4 o;
void main(){vec3 c=texture(T,u).rgb*g.x;
if(C.a==0.){o=vec4(c,1.);return;}
float d=S.a*(1.-smoothstep(.2,.34,dot(c,vec3(.3,.59,.11))));
float a=C.a*(C.a<.9?smoothstep(.1,.75,sin(g.y*.36)):.9+.1*sin(g.y));
o=vec4(mix(C.rgb,S.rgb,d)*a,a);}`;

export type RGB = [number, number, number];

/** #rrggbb as three numbers from 0 to 1. */
export const rgb = (hex: string): RGB =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as RGB;

export type Shot = {
  clay: Clay;
  /** Which corners of it: all of it, or some of its parts. */
  from: number;
  to: number;
  coat: HTMLCanvasElement;
  /** Her heading, and how far above her you are. */
  phi: number;
  above?: number;
  /** Which of a few drawings of the same thing this is. */
  take: number;
  lead: RGB;
  /** The line inside her, where lead on dark fur would not show. */
  seam: RGB;
  /** A paper-coloured edge all round, and nothing else. */
  halo?: RGB;
  /** What is already on the paper: only what is nearer than these is drawn. Corners of the same clay. */
  behind?: [from: number, to: number];
};

class Stage {
  private readonly canvas = document.createElement("canvas");
  private gl?: WebGL2RenderingContext | null;
  private at: Record<string, WebGLUniformLocation | null> = {};
  private coats = new Map<HTMLCanvasElement, WebGLTexture>();

  private open() {
    if (this.gl !== undefined) return this.gl;
    const { canvas } = this,
      gl = (this.gl = canvas.getContext("webgl2", {
        alpha: true,
        antialias: true,
        stencil: true,
        depth: true,
        premultipliedAlpha: true,
      }));
    if (!gl) return gl;
    this.ready(gl);
    canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
    canvas.addEventListener("webglcontextrestored", () => {
      this.coats.clear();
      this.ready(gl);
    });
    return gl;
  }

  private ready(gl: WebGL2RenderingContext) {
    const program = gl.createProgram()!;
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, source);
      gl.compileShader(s);
      gl.attachShader(program, s);
    }
    ["p", "n", "t", "e"].forEach((name, i) => gl.bindAttribLocation(program, i, name));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost())
      throw new Error(gl.getProgramInfoLog(program) ?? "no program");
    gl.useProgram(program);
    for (const name of ["V", "A", "B", "W", "C", "S"])
      this.at[name] = gl.getUniformLocation(program, name);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    [3, 3, 2, 3].reduce((o, size, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, STRIDE * 4, o * 4);
      return o + size;
    }, 0);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.CULL_FACE);
    gl.enable(gl.SCISSOR_TEST);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  private texture(gl: WebGL2RenderingContext, coat: HTMLCanvasElement) {
    let t = this.coats.get(coat);
    if (t) return gl.bindTexture(gl.TEXTURE_2D, t);
    this.coats.set(coat, (t = gl.createTexture()!));
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, coat);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  }

  /** Draws it onto `ctx`, wherever that is turned and moved to at the moment. */
  draw(ctx: CanvasRenderingContext2D, shot: Shot) {
    const gl = this.open();
    if (!gl || gl.isContextLost() || shot.to <= shot.from) return;
    const { clay, phi, above = 0, take, halo, behind } = shot,
      { data, index } = clay,
      m = ctx.getTransform(),
      [c, s, ca, sa] = [Math.cos(phi), Math.sin(phi), Math.cos(above), Math.sin(above)],
      scale = Math.hypot(m.a, m.b);
    let x0 = 1e9,
      y0 = 1e9,
      x1 = -1e9,
      y1 = -1e9;
    for (let i = shot.from; i < shot.to; i++) {
      const o = index[i] * STRIDE,
        x = data[o] * c - data[o + 2] * s,
        y = data[o + 1] * ca + (data[o] * s + data[o + 2] * c) * sa,
        X = m.a * x + m.c * y + m.e,
        Y = m.b * x + m.d * y + m.f;
      if (X < x0) x0 = X;
      if (X > x1) x1 = X;
      if (Y < y0) y0 = Y;
      if (Y > y1) y1 = Y;
    }
    const edge = (halo ? 7 : 4) * scale + 1;
    x0 = Math.max(0, Math.floor(x0 - edge));
    y0 = Math.max(0, Math.floor(y0 - edge));
    const w = Math.min(ctx.canvas.width, Math.ceil(x1 + edge)) - x0,
      h = Math.min(ctx.canvas.height, Math.ceil(y1 + edge)) - y0;
    if (w < 1 || h < 1) return;
    const { canvas, at } = this;
    if (canvas.width < w || canvas.height < h) {
      canvas.width = Math.max(canvas.width, w);
      canvas.height = Math.max(canvas.height, h);
    }
    const bottom = canvas.height - h;
    gl.viewport(0, bottom, w, h);
    gl.scissor(0, bottom, w, h);
    gl.clearStencil(behind ? 0 : FREE);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, clay.n), gl.STREAM_DRAW);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index.subarray(0, clay.corners), gl.STREAM_DRAW);
    this.texture(gl, shot.coat);
    gl.uniform4f(at.V, c, s, ca, sa);
    gl.uniform4f(at.A, m.a, m.b, m.c, m.d);
    gl.uniform4f(at.B, m.e - x0, m.f - y0, w, h);
    const go = (from: number, to: number) =>
        gl.drawElements(gl.TRIANGLES, to - from, gl.UNSIGNED_SHORT, from * 2),
      line = (width: number, take: number, dx: number, dy: number, ink: RGB, alpha: number, seam: number) => {
        gl.uniform4f(at.W, width, take, dx, dy);
        gl.uniform4f(at.C, ...ink, alpha);
        gl.uniform4f(at.S, ...shot.seam, seam);
        go(shot.from, shot.to);
      };
    if (halo) {
      gl.disable(gl.STENCIL_TEST);
      gl.disable(gl.BLEND);
      gl.cullFace(FRONT(gl));
      line(4.8, take, 0, 0, halo, 1, 0);
    } else {
      gl.enable(gl.STENCIL_TEST);
      gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
      gl.disable(gl.BLEND);
      if (behind) {
        gl.stencilFunc(gl.ALWAYS, FREE, 3);
        gl.colorMask(false, false, false, false);
        gl.uniform4f(at.W, 0, take, 0, 0);
        gl.cullFace(BACK(gl));
        go(...behind);
        gl.colorMask(true, true, true, true);
      }
      // her fur first. wherever it is, a line is a line inside her
      gl.stencilFunc(gl.EQUAL, FREE | FUR, FREE);
      gl.cullFace(BACK(gl));
      gl.uniform4f(at.W, 0, take, 0, 0);
      gl.uniform4f(at.C, 0, 0, 0, 0);
      go(shot.from, shot.to);
      gl.enable(gl.BLEND);
      gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
      gl.cullFace(FRONT(gl));
      gl.depthMask(false);
      gl.stencilFunc(gl.EQUAL, FREE, 3);
      line(1.55, take, 0, 0, shot.lead, 1, 0);
      line(1.95, take + 1.7, 0.25, -0.3, shot.lead, 0.8, 0); // and once more here and there, not quite on top of it
      gl.stencilFunc(gl.EQUAL, FREE | FUR, 3);
      line(1.35, take, 0, 0, shot.lead, 0.95, 1);
      gl.depthMask(true);
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(canvas, 0, 0, w, h, x0, y0, w, h);
    ctx.restore();
  }
}

/** What the stencil knows about a place: whether she may be drawn there, and whether there is fur. */
const FREE = 2,
  FUR = 1;

/** With y pointing down, what winds one way in space winds the other way on the paper. */
const FRONT = (gl: WebGL2RenderingContext) => gl.BACK,
  BACK = (gl: WebGL2RenderingContext) => gl.FRONT;

let shared: Stage | undefined;
export const stage = () => (shared ??= new Stage());

/** From a place in space to the paper, and how near you it is. */
export const seen = ([x, y, z]: V3, phi: number, above = 0): V3 => {
  const c = Math.cos(phi),
    s = Math.sin(phi),
    d = x * s + z * c;
  return [
    x * c - z * s,
    y * Math.cos(above) + d * Math.sin(above),
    d * Math.cos(above) - y * Math.sin(above),
  ];
};
