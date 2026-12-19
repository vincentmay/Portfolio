/**
 * Prototype C: the same skeleton drawn as one soft silhouette. Every part is a tapered capsule in a
 * signed distance field; parts in one depth layer melt together (smooth minimum) and share a single
 * outline, and layers are stacked far to near, so a near leg over the body keeps its own line. The head
 * is a real ellipsoid hit by the view ray, so eyes, nose and markings sit on its surface at every angle.
 * Raw WebGL2, one full-screen triangle, no library.
 */
import { add, cross, dot, mul, norm, sub, type Skel, type V } from "./skel";

const { sin, cos, PI, atan2, abs, sign, max, min, sqrt } = Math;
const TILT = 0.14;
const X: V = [1, 0, 0],
  U: V = [0, cos(TILT), -sin(TILT)],
  VIEW: V = [0, sin(TILT), cos(TILT)];
const to2 = (p: V): [number, number] => [dot(p, X), dot(p, U)];
const depth = (p: V) => dot(p, VIEW);

const MAXP = 64,
  MAXL = 8,
  MAXS = 24;

export type Coat = {
  ink: string;
  base: string;
  white: string;
  warm: string;
  iris: string;
  ear: string;
  nose: string;
  stripe: string;
  belly: string;
  /** Patches on the body: position in her frame (x forwards, y up, z left), radius, colour 1 white 2 warm. */
  spots: [number, number, number, number, number][];
  /** 0 calico (Manuka), 1 tabby (Marla). */
  face: number;
  whisker: string;
};

export const MANUKA: Coat = {
  ink: "#1d1916",
  base: "#2c2724",
  white: "#f3eee4",
  warm: "#d58a47",
  iris: "#b9c46a",
  ear: "#e6a59c",
  nose: "#3b302c",
  stripe: "#2c2724",
  belly: "#f3eee4",
  whisker: "#e8e2d6",
  spots: [
    [-13, 9, 11, 7.5, 2],
    [-20, 4, 12, 5, 2],
    [6, 10, 12, 6, 2],
    [-8, 12, -11, 7, 2],
    [11, 6, -12, 5, 2],
    [-24, 9, 0, 6, 2],
    // white chest and belly
    [24, -2, 0, 9.5, 1],
    [15, -9, 0, 7, 1],
  ],
  face: 0,
};

export const MARLA: Coat = {
  ink: "#211d1a",
  base: "#8c8277",
  white: "#f1ece2",
  warm: "#a8927b",
  iris: "#c7d38e",
  ear: "#d9a299",
  nose: "#c38b80",
  stripe: "#3f3933",
  belly: "#cfc4b4",
  whisker: "#f4f0e8",
  spots: [
    // white bib
    [25, -2, 0, 8, 1],
  ],
  face: 1,
};

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const FRAG = `#version 300 es
precision highp float;
out vec4 o;
uniform vec4 uA[${MAXP}];   // a.xy, ra, colour
uniform vec4 uB[${MAXP}];   // b.xy, rb, fade-at-a (0..1 of the segment without outline)
uniform ivec3 uL[${MAXL}];  // start, end, kind (0 parts, 1 head)
uniform float uK[${MAXL}];
uniform int uNL;
uniform vec4 uS[${MAXS}];   // spot centre xy, radius, colour
uniform float uSL[${MAXS}]; // layer of the spot
uniform int uNS;
uniform vec3 uView;         // scale (px per unit), origin x px, origin y px (from bottom)
uniform float uLine;        // outline width in px
uniform mat3 uHR;           // world -> head local (rows)
uniform vec3 uHC;           // head centre (world)
uniform vec3 uHRad;         // head radii
uniform mat2 uHE;           // inverse of the projected head ellipse
uniform vec3 uMC;           // muzzle centre (world)
uniform mat2 uME;           // inverse of the projected muzzle ellipse
uniform vec4 uEars[4];      // two ears: base1.xy, base2.xy / tip.xy, inner(0..1), -
uniform vec3 uCol[9];       // ink, base, white, warm, iris, ear, nose, stripe, belly
uniform vec4 uWh[6];        // whiskers: a.xy, b.xy
uniform int uNW;
uniform vec2 uFace;         // face style, mouth open
uniform vec3 uX, uU, uV;    // screen basis in the world
uniform float uTime;
uniform vec4 uBox;          // x0, x1, z front, z back
uniform float uBoxH;        // 0: no box
uniform vec4 uShadow;       // x, y, radius x, strength
uniform int uStyle;         // 0 ink bean, 1 pencil, 2 flat shapes, 3 soft cel
uniform vec4 uToy;          // Fischy: x, y, angle, shown

const vec3 MUZ_C = vec3(.6, -.4, 0.), MUZ_R = vec3(.46, .36, .52);
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }

// tapered capsule (Inigo Quilez, uneven capsule between two points)
float capsule(vec2 p, vec2 a, vec2 b, float ra, float rb, out float h){
  vec2 pa = p - a, ba = b - a;
  float l = max(length(ba), 1e-4);
  vec2 n = ba / l;
  float t = dot(pa, n);
  h = clamp(t / l, 0., 1.);
  // exact for ra==rb, good enough for gentle tapers
  float r = mix(ra, rb, h);
  return length(pa - ba * h) - r;
}
vec2 smin(float a, float b, float k){
  float h = max(k - abs(a - b), 0.) / max(k, 1e-4);
  float m = h * h * 0.25 * k;
  return a < b ? vec2(a - m, h * 0.5) : vec2(b - m, 1. - h * 0.5);
}
float tri(vec2 p, vec2 p0, vec2 p1, vec2 p2){
  vec2 e0 = p1-p0, e1 = p2-p1, e2 = p0-p2, v0 = p-p0, v1 = p-p1, v2 = p-p2;
  vec2 pq0 = v0 - e0*clamp(dot(v0,e0)/dot(e0,e0), 0., 1.);
  vec2 pq1 = v1 - e1*clamp(dot(v1,e1)/dot(e1,e1), 0., 1.);
  vec2 pq2 = v2 - e2*clamp(dot(v2,e2)/dot(e2,e2), 0., 1.);
  float s = sign(e0.x*e2.y - e0.y*e2.x);
  vec2 d = min(min(vec2(dot(pq0,pq0), s*(v0.x*e0.y-v0.y*e0.x)), vec2(dot(pq1,pq1), s*(v1.x*e1.y-v1.y*e1.x))), vec2(dot(pq2,pq2), s*(v2.x*e2.y-v2.y*e2.x)));
  return -sqrt(d.x)*sign(d.y);
}
vec3 colour(float c){
  return c < .5 ? uCol[1] : c < 1.5 ? uCol[2] : c < 2.5 ? uCol[3] : c > 6.5 ? uCol[8] : uCol[1];
}
// codes: 0 base, 1 white, 2 warm, 7 belly; 3 calico tail, 4 tabby trunk, 5 tabby leg, 6 tabby tail;
// the fraction carries the part's index along its chain
vec3 partColour(float c, float h, vec2 p, vec2 a, vec2 b, float r){
  float kind = floor(c + .001), u = fract(c) * 100. + h;
  // tail segments are halved: two per bone
  if (kind == 3. || kind == 6.) u *= .5;
  vec2 m = mix(a, b, h);
  float v = (p.y - m.y) / max(r, 1.);
  if (kind == 3.){
    // Manuka's tail: dark, with orange near the root
    float n = sin(u * 1.3 + 1.1) + sin(u * .6 + 3.) * .8 - u * .22;
    return n > .5 ? uCol[3] : uCol[1];
  }
  if (kind == 4. || kind == 10.){
    // mackerel tabby: a dark line down the spine, thin stripes running down the sides, pale belly
    if (kind == 10.) u = fract(c) * 100. + h;
    float cut = (kind == 4. ? -.55 : -.15);
    if (v < cut) return uCol[8];
    float s = fract(u * 4.2 + .22 * sin(v * 2.6 + u * 2.));
    return s < .26 && v > cut + .18 ? uCol[7] : uCol[1];
  }
  if (kind == 8. || kind == 9.){
    // a white belly under a dark back, the line wandering a little
    float cut = (kind == 8. ? -.7 : -.45) + .08 * sin(u * 2.3 + p.x * .15);
    return v < cut ? uCol[2] : uCol[1];
  }
  if (kind == 5.){
    // tabby leg: bands, pale paws below
    vec2 ax = normalize(b - a);
    float w = dot(p - m, vec2(ax.y, -ax.x)) / max(r, 1.);
    return fract(h * 2.2 + .45 + fract(c) * 37.) < .2 && abs(w + .25) < .62 ? uCol[7] : uCol[1];
  }
  if (kind == 6.){
    // tabby tail: rings, dark tip
    if (u > 11.5) return uCol[7];
    return fract(u * .62) < .32 ? uCol[7] : uCol[1];
  }
  return colour(c);
}
// one layer: distance, colour and how much outline survives at this point
void layer(int L, vec2 p, out float d, out vec3 col, out float line){
  ivec3 r = uL[L];
  d = 1e5; col = uCol[1]; line = 1.;
  float k = uK[L], best = 1e5, aa = 1. / uView.x;
  for (int i = r.x; i < r.y; i++){
    float h;
    float di = capsule(p, uA[i].xy, uB[i].xy, uA[i].z, uB[i].z, h);
    float fa = uB[i].w;
    float li = fa > 0. ? smoothstep(fa * .6, fa, h) : 1.;
    vec2 m = smin(d, di, k);
    line = mix(line, li, m.y);
    d = m.x;
    // colour: the nearest part wins, with a one-pixel seam
    vec3 ci = partColour(uA[i].w, h, p, uA[i].xy, uB[i].xy, mix(uA[i].z, uB[i].z, h));
    col = mix(col, ci, smoothstep(aa, -aa, di - best));
    best = min(best, di);
  }
  if (r.z == 1){
    // head: the projected ellipsoid, ears melted on
    vec2 q = p - (uX.xy * 0. + vec2(dot(uHC, uX), dot(uHC, uU)));
    float g = sqrt(max(dot(q, uHE * q), 1e-6));
    vec2 grad = uHE * q;
    float dh = (g - 1.) * g / max(length(grad), 1e-4);
    vec2 m = smin(d, dh, k);
    d = m.x;
    // the muzzle, melted onto the front of the head
    vec2 qm = p - vec2(dot(uMC, uX), dot(uMC, uU));
    float gm = sqrt(max(dot(qm, uME * qm), 1e-6));
    float dm = (gm - 1.) * gm / max(length(uME * qm), 1e-4);
    d = smin(d, dm, 3.).x;
    for (int e = 0; e < 2; e++){
      vec4 A = uEars[e*2], B = uEars[e*2+1];
      float de = tri(p, A.xy, A.zw, B.xy) - 1.6;
      vec2 me = smin(d, de, 2.5);
      d = me.x;
    }
  }
}

void main(){
  vec2 px = gl_FragCoord.xy;
  vec2 p = (px - uView.yz) / uView.x;
  float aa = 1. / uView.x;           // one pixel in world units
  float lw = uLine * aa;
  vec3 paper = vec3(0.945, 0.933, 0.902);
  vec3 c = paper;
  float sT = sin(${TILT}), cT = cos(${TILT});
  // the floor in front of the wall, a little darker
  c = mix(c, vec3(0.882, 0.862, 0.815), smoothstep(aa, -aa, p.y + 1.5));
  // a ledge: front face and top
  float boxF = 1e5;
  if (uBoxH > 0.){
    float yb = -uBox.z * sT, yf = uBoxH * cT - uBox.z * sT, yt = uBoxH * cT - uBox.w * sT;
    vec2 cf = vec2((uBox.x + uBox.y) * .5, (yb + yf) * .5), hf = vec2((uBox.y - uBox.x) * .5, (yf - yb) * .5);
    vec2 ct = vec2(cf.x, (yf + yt) * .5), ht = vec2(hf.x, (yt - yf) * .5);
    vec2 qf = abs(p - cf) - hf, qt = abs(p - ct) - ht;
    float df = length(max(qf, 0.)) + min(max(qf.x, qf.y), 0.), dt = length(max(qt, 0.)) + min(max(qt.x, qt.y), 0.);
    float lw0 = uLine * aa * .8;
    c = mix(c, vec3(0.88, 0.85, 0.79), smoothstep(aa, -aa, dt));
    c = mix(c, uCol[0], smoothstep(lw0 + aa, lw0 - aa, abs(dt)));
    boxF = df;
  }
  // a soft contact shadow
  if (uShadow.w > 0.){
    vec2 q = (p - uShadow.xy) / vec2(uShadow.z, uShadow.z * .22);
    c = mix(c, vec3(0.70, 0.66, 0.60), uShadow.w * (1. - smoothstep(.55, 1., length(q))));
  }
  float grain = noise(px * .7) * .6 + noise(px * .09) * .4;
  // Fischy, Marla's toy: a blue fish with a green belly and a gold bow
  if (uToy.w > 0.){
    vec2 q = p - uToy.xy;
    float ca = cos(uToy.z), sa = sin(uToy.z);
    q = vec2(ca * q.x + sa * q.y, -sa * q.x + ca * q.y);
    float hb;
    float fb = capsule(q, vec2(-7., 0.), vec2(7., 0.), 5.2, 3.6, hb);
    float ft = tri(q, vec2(-9., 0.), vec2(-16., 5.5), vec2(-16., -5.5)) - .8;
    float f = min(fb, ft);
    vec3 fc = q.y < -1. && fb < 0. ? vec3(.36, .66, .38) : vec3(.25, .45, .74);
    float bow = length(q - vec2(2., 4.6)) - 2.;
    if (bow < 0.) fc = vec3(.86, .7, .24);
    float eye = length(q - vec2(5., 1.2)) - .9;
    if (eye < 0.) fc = uCol[0];
    c = mix(c, fc, smoothstep(aa, -aa, f));
    c = mix(c, uCol[0], smoothstep(lw * .8 + aa, lw * .8 - aa, abs(f)));
  }
  for (int L = 0; L < ${MAXL}; L++){
    if (L >= uNL) break;
    float d; vec3 col; float line;
    layer(L, p, d, col, line);
    // smooth blends shrink the distance gradient: correct it so the line keeps its width at joints
    float gl = length(vec2(dFdx(d), dFdy(d))) / aa;
    d /= clamp(gl, .35, 1.);
    float wh = 0.;
    if (uL[L].z == 1) for (int w = 0; w < 6; w++){
      if (w >= uNW) break;
      vec2 a = uWh[w].xy, b = uWh[w].zw, pa = p - a, ba = b - a;
      float t = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.);
      float dw = length(pa - ba * t) - aa * mix(.75, .25, t);
      wh = max(wh, smoothstep(aa, -aa * .2, dw) * (1. - t * .6));
    }
    vec2 gd = vec2(dFdx(d), dFdy(d));
    if (d > lw * (uStyle == 1 ? 1.5 : 1.) + (uStyle == 1 ? 1. : 0.) + aa){
      c = mix(c, uCol[0] * .4 + vec3(.35), wh * .8);
      continue;
    }
    // coat patches on this layer
    for (int s = 0; s < ${MAXS}; s++){
      if (s >= uNS) break;
      if (int(uSL[s]) != L) continue;
      float n = noise(p * .35 + uS[s].xy * .1) - .5;
      float ds = length(p - uS[s].xy) - uS[s].z - n * 1.8;
      float w = 1. - smoothstep(-aa, aa, ds);
      col = mix(col, colour(uS[s].w), w);
    }
    if (uL[L].z == 1){
      // the face, on the ellipsoid surface
      vec3 P0 = uX * p.x + uU * p.y + uV * 500.;
      vec3 l0 = uHR * (P0 - uHC), ld = uHR * -uV;
      vec3 q0 = l0 / uHRad, qd = ld / uHRad;
      float A = dot(qd, qd), B = dot(q0, qd), C = dot(q0, q0) - 1.;
      float disc = B*B - A*C;
      float tH = disc > 0. ? (-B - sqrt(disc)) / A : 1e9;
      vec3 mr = uHRad * MUZ_R, m0 = (l0 - uHRad * MUZ_C) / mr, md = ld / mr;
      float Am = dot(md, md), Bm = dot(m0, md), Cm = dot(m0, m0) - 1., dM = Bm*Bm - Am*Cm;
      float tM = dM > 0. ? (-Bm - sqrt(dM)) / Am : 1e9;
      if (tM < tH - .5){
        // the muzzle: pale, with the nose on its top front and the mouth under it
        vec3 sm = normalize(m0 + md * tM);
        vec3 mc = uFace.x < .5 ? uCol[2] : uCol[8];
        if (uFace.x > .5 && sm.y < -.35) mc = uCol[2];
        col = mc;
        vec3 nc = normalize(vec3(.8, .55, 0.));
        float dn = length((sm - nc) * vec3(1., 1.5, .8)) - (uFace.x < .5 ? .3 : .24);
        float fn = max(fwidth(dn), 1e-4);
        col = mix(col, uCol[6], 1. - smoothstep(-fn, fn, dn));
        // a short line down from the nose, then the two curves of the mouth
        float ph = max(abs(sm.z) - .012, 0.) + max(abs(sm.y - .1) - .2, 0.) * 3. + max(.3 - sm.x, 0.);
        for (int e = 0; e < 2; e++){
          float side = e == 0 ? 1. : -1.;
          vec3 mc2 = normalize(vec3(.9, -.05, .2 * side));
          float dmo = abs(length((sm - mc2) * vec3(1., 1.2, 1.)) - .2);
          dmo = max(dmo, sm.y - -.05);
          ph = min(ph, dmo);
        }
        float fp = max(fwidth(ph), 1e-4);
        col = mix(col, uCol[0], 1. - smoothstep(.6, 1.3, ph / fp));
      } else if (disc > 0.){
        vec3 s = (q0 + qd * ((-B - sqrt(disc)) / A));
        s = normalize(s);
        // x forwards, y up, z her left
        vec3 face = uCol[1];
        if (uFace.x < .5){
          // Manuka: orange round her right eye, black on the left, a thin white blaze, white muzzle
          face = s.z < -.04 && s.x > .05 - s.y * .2 ? uCol[3] : uCol[1];
          float blaze = abs(s.z + .02) - (.05 + max(0., .15 - s.y) * .55);
          if (s.x > .45 && blaze < 0. && s.y < .35) face = uCol[2];
          float muzzle = length((s - normalize(vec3(.92, -.34, 0.))) * vec3(1., 1.35, .75)) - .38;
          if (muzzle < 0.) face = uCol[2];
          // her black nose smudge
          float smudge = length((s - normalize(vec3(1., -.1, .05))) * vec3(1., 1.3, 1.)) - .16;
          if (smudge < 0.) face = uCol[1];
        } else {
          // Marla: tabby, an M on the forehead, a stripe from each eye, pale muzzle and chin
          if (s.y > .38 && s.x > .05){
            float m = abs(fract(s.z * 4.2 + .5) - .5);
            if (m < .1 + (s.y - .38) * .15 && abs(s.z) < .5) face = uCol[7];
          }
          for (int e = 0; e < 2; e++){
            float side = e == 0 ? 1. : -1.;
            float ch = abs(s.y - (.0 - (s.z * side - .62) * .55)) - .045;
            if (ch < 0. && s.z * side > .66 && s.x > -.35) face = uCol[7];
          }
          float muzzle = length((s - normalize(vec3(.92, -.36, 0.))) * vec3(1., 1.35, .75)) - .36;
          if (muzzle < 0.) face = uCol[8];
          float chin = length((s - normalize(vec3(.75, -.68, 0.))) * vec3(1., 1., .9)) - .3;
          if (chin < 0.) face = uCol[2];
        }
        col = face;
        // eyes
        for (int e = 0; e < 2; e++){
          float side = e == 0 ? 1. : -1.;
          vec3 ec = normalize(vec3(.78, .1, .5 * side));
          float de = length((s - ec) * vec3(1., .9, 1.)) - .31;
          float fw = max(fwidth(de), 1e-4);
          vec3 look = normalize(vec3(.9, .1, .26 * side));
          float dp = length((s - normalize(ec + vec3(.06, -.01, -.03 * side))) * vec3(1., .72, 1.)) - .2;
          float dg = length(s - normalize(ec + vec3(.03, .1, .07 * side))) - .07;
          vec3 eye = uCol[4];
          eye = mix(eye, uCol[0], 1. - smoothstep(-fw, fw, dp));
          eye = mix(eye, vec3(1.), 1. - smoothstep(-fw, fw, dg));
          // the lid comes down from the top; a closed eye is a soft curve
          vec3 hx = normalize(cross(vec3(0., 1., 0.), ec));
          float ex = dot(s - ec, hx);
          // the lid's edge follows the round top of the eye, so a half-closed eye looks content, not cross
          float lid = (s.y - ec.y) - mix(-.34, .36, uFace.y) + ex * ex * .5;
          float fl = max(fwidth(lid), 1e-4);
          float open = smoothstep(fl, -fl, lid);
          float inEye = 1. - smoothstep(-fw, fw, de);
          col = mix(col, eye, inEye * open);
          col = mix(col, uCol[0], (1. - smoothstep(uLine * .75 - 1., uLine * .75, abs(de) / fw)) * step(lid, 0.));
          col = mix(col, uCol[0], inEye * (1. - smoothstep(uLine * .6 - 1., uLine * .6, abs(lid) / fl)) * step(.04, 1. - uFace.y + .04));
        }
      } else {
        // the ears: coat outside, pink inside when they face you
        for (int e = 0; e < 2; e++){
          vec4 A = uEars[e*2], B = uEars[e*2+1];
          vec2 cen = (A.xy + A.zw + B.xy) / 3.;
          float di = tri(p, mix(A.xy, cen, .45), mix(A.zw, cen, .45), mix(B.xy, cen, .3));
          if (B.z > 0. && di < 0.) col = mix(col, uCol[5], B.z);
        }
      }
    }
    // soft shading: a little darker towards the lower edge
    vec3 ink = uCol[0];
    float lwx = lw;
    if (uStyle == 1){
      // pencil: the line wanders and changes weight, redrawn eight times a second; fills are lighter
      vec2 bo = floor(uTime * 8.) * vec2(3.17, 7.31);
      d += (noise(p * .4 + bo) - .5) * 1.8 + (noise(p * 2.3 + bo) - .5) * .35;
      lwx = lw * (.45 + 1.1 * noise(p * .11 + bo.yx));
      ink = vec3(.2, .18, .17);
      col = mix(col, paper, .07);
    } else if (uStyle == 2){
      // flat shapes: the coat as cut paper, no lines inside or out; white parts are brighter than the
      // paper and keep a soft grey edge, so a white paw never melts into the page
      float lum = dot(col, vec3(.3, .59, .11));
      if (lum > .8) col = vec3(1., .995, .985);
      ink = lum > .8 ? vec3(.78, .75, .71) : col;
      lwx = lw * .7;
    } else if (uStyle == 3){
      // soft cel: no black line; a shadow band on the side away from the light, the edge a darker coat
      float gl2 = length(gd);
      vec2 g = gl2 > 0. ? gd / gl2 : vec2(0.);
      float band = smoothstep(-6.5, -2.5, d) * smoothstep(.0, .5, dot(g, normalize(vec2(.25, -1.))));
      col *= 1. - .17 * band;
      ink = col * .55;
      lwx = lw * .8;
    }
    float fill = 1. - smoothstep(-aa, aa, d);
    float edge = 1. - smoothstep(lwx - aa, lwx + aa, abs(d));
    c = mix(c, col, fill);
    c = mix(c, ink, edge * line);
    c = mix(c, d < 0. ? uCol[2] * .97 : uCol[0] * .4 + vec3(.35), wh * .85);
  }
  // the ledge's front face is nearer than she is
  if (boxF < 1e4){
    float lw0 = uLine * aa * .8;
    c = mix(c, vec3(0.80, 0.76, 0.69), smoothstep(aa, -aa, boxF));
    c = mix(c, uCol[0], smoothstep(lw0 + aa, lw0 - aa, abs(boxF)));
  }
  c *= .985 + .03 * grain;
  o = vec4(c, 1.);
}`;

type Prim = { a: [number, number]; ra: number; b: [number, number]; rb: number; col: number; fade: number };
type Layer = { z: number; k: number; head?: boolean; prims: Prim[] };

/** A drawn head cheats towards you: in profile it still shows a little of its face. */
function cheat(yaw: number) {
  const y = atan2(cos(yaw), sin(yaw)),
    a = abs(y),
    c = sign(y) * (a < PI / 2 ? a * (1.05 / (PI / 2)) : 1.05 + (a - PI / 2) * ((PI - 1.05) / (PI / 2)));
  return atan2(cos(c), sin(c));
}

export class DrawSDF {
  private gl: WebGL2RenderingContext;
  private loc = new Map<string, WebGLUniformLocation | null>();
  /** World units from the bottom to the top of the canvas. */
  zoom = 230;
  /** Where the ground line sits, from the bottom (0..1). */
  floor = 0.2;
  /** World x at the centre of the canvas. */
  panX = 0;
  /** 0 ink bean, 1 pencil, 2 flat shapes, 3 soft cel. */
  style = 0;
  constructor(
    readonly canvas: HTMLCanvasElement,
    readonly coat: Coat = MANUKA,
  ) {
    const gl = canvas.getContext("webgl2", { antialias: false })!;
    this.gl = gl;
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? "link");
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    for (const n of ["uA", "uB", "uL", "uK", "uNL", "uS", "uSL", "uNS", "uView", "uLine", "uHR", "uHC", "uHRad", "uHE", "uMC", "uME", "uEars", "uCol", "uFace", "uX", "uU", "uV", "uTime", "uBox", "uBoxH", "uShadow", "uWh", "uNW", "uToy", "uStyle"])
      this.loc.set(n, gl.getUniformLocation(prog, n));
    const c = coat;
    gl.uniform3fv(this.loc.get("uCol")!, [c.ink, c.base, c.white, c.warm, c.iris, c.ear, c.nose, c.stripe, c.belly].flatMap(hex));
    gl.uniform3fv(this.loc.get("uX")!, X);
    gl.uniform3fv(this.loc.get("uU")!, U);
    gl.uniform3fv(this.loc.get("uV")!, VIEW);
  }

  setCoat(coat: Coat) {
    (this as { coat: Coat }).coat = coat;
    const c = coat;
    this.gl.uniform3fv(this.loc.get("uCol")!, [c.ink, c.base, c.white, c.warm, c.iris, c.ear, c.nose, c.stripe, c.belly].flatMap(hex));
  }

  render(
    s: Skel,
    time: number,
    extra: { box?: { x0: number; x1: number; z0: number; z1: number; h: number }; shadow?: [number, number, number, number]; toy?: [number, number, number] } = {},
  ) {
    const { gl, canvas } = this,
      r = canvas.getBoundingClientRect(),
      dpr = devicePixelRatio;
    if (canvas.width !== Math.round(r.width * dpr)) {
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    const scale = canvas.height / this.zoom,
      u = (n: string) => this.loc.get(n)!;
    gl.uniform3f(u("uView"), scale, canvas.width / 2 - this.panX * scale, canvas.height * this.floor);
    gl.uniform1f(u("uLine"), 2.4 * dpr);
    gl.uniform1f(u("uTime"), time);
    gl.uniform1i(u("uStyle"), this.style);
    const b = extra.box;
    gl.uniform4f(u("uBox"), b?.x0 ?? 0, b?.x1 ?? 0, b?.z1 ?? 0, b?.z0 ?? 0);
    gl.uniform1f(u("uBoxH"), b?.h ?? 0);
    gl.uniform4fv(u("uShadow"), extra.shadow ?? [0, 0, 0, 0]);
    gl.uniform4fv(u("uToy"), extra.toy ? [...extra.toy, 1] : [0, 0, 0, 0]);

    const layers = this.layers(s);
    const A: number[] = [],
      B: number[] = [],
      L: number[] = [],
      K: number[] = [];
    for (const l of layers) {
      const start = A.length / 4;
      for (const p of l.prims) {
        A.push(p.a[0], p.a[1], p.ra, p.col);
        B.push(p.b[0], p.b[1], p.rb, p.fade);
      }
      L.push(start, A.length / 4, l.head ? 1 : 0);
      K.push(l.k);
    }
    while (A.length < MAXP * 4) A.push(0);
    while (B.length < MAXP * 4) B.push(0);
    while (L.length < MAXL * 3) L.push(0);
    while (K.length < MAXL) K.push(0);
    gl.uniform4fv(u("uA"), A.slice(0, MAXP * 4));
    gl.uniform4fv(u("uB"), B.slice(0, MAXP * 4));
    gl.uniform3iv(u("uL"), L);
    gl.uniform1fv(u("uK"), K);
    gl.uniform1i(u("uNL"), layers.length);

    // coat patches: on her body, seen only from the side they are on
    const S: number[] = [],
      SL: number[] = [],
      body = layers.findIndex((l) => l.k > 6);
    for (const [x, y, z, rad, col] of this.coat.spots) {
      const w = add(add(add(s.pelvis, mul(sub(s.chest, s.pelvis), 0.5)), mul(s.fwd, x)), add(mul(s.up, y), mul(s.left, z)));
      const n = z === 0 ? norm(add(mul(s.fwd, max(0, x) / 12), mul(s.up, y / 6))) : norm(add(mul(s.left, z), mul(s.up, y * 0.6)));
      const f = dot(n, VIEW);
      if (f < (z === 0 ? 0.35 : 0.1)) continue;
      S.push(...to2(w), rad * min(1, 0.4 + f), col === 1 ? 1 : 2);
      SL.push(body);
    }
    while (S.length < MAXS * 4) S.push(0);
    while (SL.length < MAXS) SL.push(-1);
    gl.uniform4fv(u("uS"), S.slice(0, MAXS * 4));
    gl.uniform1fv(u("uSL"), SL.slice(0, MAXS));
    gl.uniform1i(u("uNS"), min(MAXS, this.coat.spots.length));

    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Splits her into depth layers, far to near. */
  private layers(s: Skel): Layer[] {
    const cap = (a: V, b: V, ra: number, rb: number, col = 0, fade = 0): Prim => ({
      a: to2(a),
      b: to2(b),
      ra,
      rb,
      col,
      fade,
    });
    const [rp, rw, rc, rn] = s.trunk,
      tabby = this.coat.face === 1,
      trunk = (i: number) => (tabby ? 4 : 8) + i / 100;
    const body: Prim[] = [
      cap(s.pelvis, s.waist, rp * 1.12, rw * 1.1, trunk(0)),
      cap(s.waist, s.chest, rw * 1.1, rc * 1.1, trunk(1)),
      // the belly hangs under the spine: a bean, not a sausage
      cap(add(s.pelvis, mul(s.up, -2)), add(s.waist, mul(s.up, -2.5)), rp * 0.95, rw * 0.95, tabby ? 10 : 9),
      cap(add(s.waist, mul(s.up, -2.5)), add(s.chest, mul(s.up, -3.5)), rw * 0.95, rc * 0.95, tabby ? 10.01 : 9.01),
      cap(s.chest, s.neck, rc, rn * 1.1, trunk(2)),
    ];
    for (const l of s.legs) if (l.fore) body.push(cap(l.top, l.root, 7.5, 6, 0));
    const layers: Layer[] = [];
    const bodyZ = depth(s.waist);

    // legs: far side behind the body, near side in front
    for (const l of s.legs) {
      const R = l.fore ? [7, 4.5, 3.6, 3.1, 3.5] : [10.5, 6.6, 4, 3.1, 3.5];
      if ((l.tuck ?? 0) > 0.6) {
        // a loaf: the forelegs are folded away under her chest, only the paws peek out
        body.push(cap(l.low, add(l.toe, [0, R[4] * 0.6, 0]), R[4] * 0.9, R[4] * 0.9, tabby ? 7 : 1));
        continue;
      }
      const near = depth(l.root) > bodyZ;
      const toe = add(l.toe, [0, R[4] * 0.85, 0]);
      const leg = (i: number) => (tabby ? 5 + i / 100 : 0),
        // a foreleg grows out of the body below the shoulder blade, which melts into the chest
        prims = [
          ...(l.fore ? [] : [cap(l.top, l.root, R[0], R[1], 0, near ? 1 : 0)]),
          cap(l.root, l.mid, R[1], R[2], leg(1), l.fore && near ? 0.5 : 0),
          cap(l.mid, l.low, R[2], R[3], leg(2)),
          cap(l.low, add(toe, mul(l.paw, 1.5)), R[3] + 0.3, R[4], tabby ? 7 : 1),
        ];
      // a foreleg reaching up in front of her face is nearer than the head
      const reaching = l.fore && near && dot(sub(l.toe, s.head), s.fwd) > 13;
      layers.push({ z: depth(l.root) + (near ? (reaching ? 40 : 0) : -50), k: 3, prims });
    }
    // tail: the part near the body melts into it, the rest stacks by depth
    const tailBody: Prim[] = [],
      tailFront: Prim[] = [],
      tailBack: Prim[] = [];
    // a Catmull-Rom pass halves the segments, so the chain bends as a curve, not a string of beads
    const T: V[] = [],
      TR: number[] = [];
    for (let i = 0; i < s.tail.length - 1; i++) {
      const p0 = s.tail[max(0, i - 1)],
        p1 = s.tail[i],
        p2 = s.tail[i + 1],
        p3 = s.tail[min(s.tail.length - 1, i + 2)];
      T.push(p1, add(mul(add(p1, p2), 0.5625), mul(add(p0, p3), -0.0625)));
      TR.push(s.tailR[i], (s.tailR[i] + s.tailR[i + 1]) / 2);
    }
    T.push(s.tail[s.tail.length - 1]);
    TR.push(s.tailR[s.tailR.length - 1]);
    for (let i = 0; i < T.length - 1; i++) {
      const a = T[i],
        b = T[i + 1],
        j = i / 2,
        dz = (depth(a) + depth(b)) / 2 - bodyZ,
        tip = j > s.tail.length - 4,
        p = cap(a, b, TR[i], TR[i + 1], tabby ? 6 + i / 100 : tip ? 0 : 3 + i / 100);
      if (j < 3) tailBody.push(p);
      else if (dz > 8) tailFront.push(p);
      else if (dz < -8) tailBack.push(p);
      else tailBody.push(p);
    }
    body.push(...tailBody);
    layers.push({ z: bodyZ, k: 7, prims: body });
    if (tailBack.length) layers.push({ z: bodyZ - 30, k: 3, prims: tailBack });
    if (tailFront.length) layers.push({ z: bodyZ + 30, k: 3, prims: tailFront });

    // head
    const yaw = cheat(s.look.yaw),
      pitch = s.look.pitch,
      fwd: V = [cos(yaw) * cos(pitch), sin(pitch), sin(yaw) * cos(pitch)],
      left = norm(cross(fwd, [0, 1, 0])),
      up = cross(left, fwd),
      rad: V = [15, 14, 16.5];
    this.head(s.head, fwd, up, left, rad, s.face);
    const headZ = depth(s.head) + (dot(fwd, VIEW) > -0.3 ? 20 : -20);
    layers.push({ z: headZ, k: 4, head: true, prims: [] });
    layers.sort((a, b) => a.z - b.z);
    return layers.slice(0, MAXL);
  }

  /** Head ellipsoid, its outline ellipse and the ears, for the shader. */
  private head(c: V, fwd: V, up: V, left: V, rad: V, face: Skel["face"]) {
    const { gl } = this,
      u = (n: string) => this.loc.get(n)!;
    // world -> local: rows are the local axes
    gl.uniformMatrix3fv(u("uHR"), false, [fwd[0], up[0], left[0], fwd[1], up[1], left[1], fwd[2], up[2], left[2]]);
    gl.uniform3fv(u("uHC"), c);
    gl.uniform3fv(u("uHRad"), rad);
    // projected ellipse: M = P (R S^2 R^T) P^T, the shader wants M^-1
    const ellipse = (r: V) => {
      const axes = [fwd, up, left],
        Q = [0, 0, 0, 0, 0, 0, 0, 0, 0];
      for (let k = 0; k < 3; k++)
        for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) Q[i * 3 + j] += axes[k][i] * axes[k][j] * r[k] * r[k];
      const mv = (v: V): V => [Q[0] * v[0] + Q[1] * v[1] + Q[2] * v[2], Q[3] * v[0] + Q[4] * v[1] + Q[5] * v[2], Q[6] * v[0] + Q[7] * v[1] + Q[8] * v[2]];
      const m00 = dot(X, mv(X)),
        m01 = dot(X, mv(U)),
        m11 = dot(U, mv(U)),
        det = m00 * m11 - m01 * m01;
      return [m11 / det, -m01 / det, -m01 / det, m00 / det];
    };
    gl.uniformMatrix2fv(u("uHE"), false, ellipse(rad));
    const MC: V = [0.6, -0.4, 0],
      MR: V = [0.46, 0.36, 0.52];
    gl.uniform3fv(u("uMC"), add(c, add(mul(fwd, MC[0] * rad[0]), mul(up, MC[1] * rad[1]))));
    gl.uniformMatrix2fv(u("uME"), false, ellipse([MR[0] * rad[0], MR[1] * rad[1], MR[2] * rad[2]]));
    // ears: two triangles standing on the top of the head
    const E: number[] = [];
    for (const side of [1, -1]) {
      const on = (x: number, y: number, z: number): V => add(c, add(add(mul(fwd, x * rad[0]), mul(up, y * rad[1])), mul(left, z * side * rad[2])));
      // ears: forward and up when alert, back and out when flattened
      const e = side > 0 ? face.earL : face.earR,
        b1 = on(0.25, 0.72, 0.25),
        b2 = on(-0.25, 0.62, 0.8),
        tip = on(-0.05 + e * 0.22 - max(0, -e) * 0.35, 1.45 + min(0, e) * 0.5 + max(0, e) * 0.06, 0.72 + max(0, -e) * 0.45),
        n = norm(cross(sub(b2, b1), sub(tip, b1))),
        f = dot(n, VIEW) * side;
      E.push(...to2(b1), ...to2(b2), ...to2(tip), max(0, min(1, f * 2.5)) * max(0, min(1, (dot(fwd, VIEW) + 0.1) / 0.4)), 0);
    }
    gl.uniform4fv(u("uEars"), E);
    gl.uniform2f(u("uFace"), this.coat.face, face.open);
    // whiskers: from the sides of the muzzle, fanning out; the far side's hide behind the head
    const W: number[] = [];
    for (const side of [1, -1]) {
      const on = (x: number, y: number, z: number): V => add(c, add(add(mul(fwd, x * rad[0]), mul(up, y * rad[1])), mul(left, z * side * rad[2])));
      const rootN = norm(add(add(mul(fwd, 0.9), mul(up, -0.3)), mul(left, side * 0.35)));
      if (dot(rootN, VIEW) < -0.15) continue;
      for (let j = 0; j < 3; j++) {
        const a = on(0.82, -0.36 - j * 0.07, 0.34),
          dir = norm(add(add(mul(fwd, 0.35), mul(up, 0.12 - j * 0.2)), mul(left, side))),
          b = add(a, mul(dir, 20 - j * 2));
        W.push(...to2(a), ...to2(b));
      }
    }
    const nw = W.length / 4;
    while (W.length < 24) W.push(0);
    gl.uniform4fv(u("uWh"), W);
    gl.uniform1i(u("uNW"), nw);
  }
}
