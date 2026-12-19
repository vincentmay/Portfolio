// @ts-nocheck -- prototype only; this project has no types for three
/**
 * Prototype B: Manuka as a skinned mesh made in Blender on the same rest skeleton, posed every frame
 * from the shared skeleton and drawn with toon shading and an outline.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OutlineEffect } from "three/examples/jsm/effects/OutlineEffect.js";
import type { Skel, V } from "./skel";

const TILT = 0.14;

/** Which two joints each bone runs between. */
function joints(s: Skel, name: string): [V, V] | undefined {
  const legs: Record<string, Skel["legs"][number]> = {};
  for (const l of s.legs) legs[(l.side > 0 ? "l" : "r") + (l.fore ? "f" : "h")] = l;
  const toe = (l: Skel["legs"][number]): V => [l.toe[0], l.toe[1] + 3, l.toe[2]];
  if (name === "pelvis") return [s.pelvis, s.waist];
  if (name === "waist") return [s.waist, s.chest];
  if (name === "chest") return [s.chest, s.neck];
  if (name === "neck") return [s.neck, s.head];
  // three.js drops the dots from node names: "tail.3" arrives as "tail3"
  const t = /^tail\.?(\d+)$/.exec(name);
  if (t) return [s.tail[+t[1]], s.tail[+t[1] + 1]];
  const m = /^(lf|rf|lh|rh)\.?(top|upper|lower|paw)$/.exec(name);
  if (!m) return;
  const [, leg, part] = m;
  const l = legs[leg];
  if (!l) return;
  return part === "top"
    ? [l.top, l.root]
    : part === "upper"
      ? [l.root, l.mid]
      : part === "lower"
        ? [l.mid, l.low]
        : part === "paw"
          ? [l.low, toe(l)]
          : undefined;
}

/** A drawn head cheats towards you: in profile it still shows a little of its face. Same rule as A. */
function cheat(yaw: number) {
  const y = Math.atan2(Math.cos(yaw), Math.sin(yaw)),
    a = Math.abs(y),
    c = Math.sign(y) * (a < Math.PI / 2 ? a * (1.05 / (Math.PI / 2)) : 1.05 + (a - Math.PI / 2) * ((Math.PI - 1.05) / (Math.PI / 2)));
  return Math.atan2(Math.cos(c), Math.sin(c));
}
const v3 = (a: V) => new THREE.Vector3(a[0], a[1], a[2]);

export class Draw3D {
  private renderer: THREE.WebGLRenderer;
  private effect: { render(s: THREE.Scene, c: THREE.Camera): void };
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 4000);
  private bones: THREE.Bone[] = [];
  private rest = new Map<THREE.Bone, { q: THREE.Quaternion; dir: THREE.Vector3 }>();

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setClearColor("#f1eee6");
    this.effect = new OutlineEffect(this.renderer, {
      defaultThickness: 0.0045,
      defaultColor: new THREE.Color("#26211d").toArray(),
      defaultAlpha: 1,
    });
    const tones = new Uint8Array([90, 170, 255]),
      gradient = new THREE.DataTexture(tones, 3, 1, THREE.RedFormat);
    gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
    gradient.needsUpdate = true;
    this.scene.add(new THREE.AmbientLight("#ffffff", 1.6));
    const sun = new THREE.DirectionalLight("#ffffff", 1.6);
    sun.position.set(-0.6, 1, 0.9);
    this.scene.add(sun);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(4000, 260).rotateX(-Math.PI / 2).translate(0, -0.5, 70),
      new THREE.MeshBasicMaterial({ color: "#d9d3c4" }),
    );
    ground.userData.outlineParameters = { visible: false };
    this.scene.add(ground);

    new GLTFLoader().load(new URL("./assets/cat.glb", import.meta.url).href, (gltf: { scene: THREE.Object3D }) => {
      gltf.scene.traverse((o: THREE.Object3D) => {
        if ((o as THREE.Bone).isBone) this.bones.push(o as THREE.Bone);
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          const old = m.material as THREE.MeshStandardMaterial;
          m.material = new THREE.MeshToonMaterial({
            color: m.geometry.attributes.color ? "#ffffff" : old.color,
            vertexColors: !!m.geometry.attributes.color,
            gradientMap: gradient,
          });
          m.frustumCulled = false;
          // eyes and nose are drawn on: no outline of their own
          if (/iris|pupil|glint|nose/.test(m.name)) m.material.userData.outlineParameters = { thickness: 0.002 };
          if (/whisker|mouth/.test(m.name)) m.material.userData.outlineParameters = { visible: false };
        }
      });
      this.scene.add(gltf.scene);
      this.scene.updateMatrixWorld(true);
      const restSkel = (window as unknown as { rest: Skel }).rest;
      for (const b of this.bones) {
        const q = b.getWorldQuaternion(new THREE.Quaternion()),
          j = joints(restSkel, b.name);
        this.rest.set(b, { q, dir: j ? v3(j[1]).sub(v3(j[0])).normalize() : new THREE.Vector3(1, 0, 0) });
      }
      // parents before children
      const depth = (b: THREE.Object3D): number => (b.parent && (b.parent as THREE.Bone).isBone ? 1 + depth(b.parent) : 0);
      this.bones.sort((a, b) => depth(a) - depth(b));
    });
  }

  render(s: Skel, _time: number) {
    const c = this.canvas,
      r = c.getBoundingClientRect(),
      w = Math.round(r.width),
      h = Math.round(r.height);
    if (c.width !== Math.round(w * devicePixelRatio)) {
      this.renderer.setPixelRatio(devicePixelRatio);
      this.renderer.setSize(w, h, false);
    }
    const scale = h / 230,
      cam = this.camera;
    cam.left = -w / 2 / scale;
    cam.right = w / 2 / scale;
    cam.top = (0.8 * h) / scale;
    cam.bottom = (-0.2 * h) / scale;
    cam.position.set(0, 1500 * Math.sin(TILT), 1500 * Math.cos(TILT));
    cam.lookAt(0, 0, 0);
    cam.updateProjectionMatrix();
    if (this.rest.size) this.pose(s);
    this.effect.render(this.scene, cam);
  }

  private pose(s: Skel) {
    const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -s.heading),
      look = new THREE.Quaternion()
        .setFromAxisAngle(new THREE.Vector3(0, 1, 0), -cheat(s.look.yaw))
        .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), s.look.pitch)),
      world = new Map<THREE.Object3D, THREE.Matrix4>(),
      inv = new THREE.Matrix4(),
      one = new THREE.Vector3(1, 1, 1);
    for (const b of this.bones) {
      const rest = this.rest.get(b)!;
      let q: THREE.Quaternion, at: THREE.Vector3;
      if (b.name === "head") {
        q = look.clone().multiply(rest.q);
        at = v3(s.head);
      } else {
        const j = joints(s, b.name);
        if (!j) continue;
        const dir = v3(j[1]).sub(v3(j[0])).normalize(),
          from = rest.dir.clone().applyQuaternion(turn);
        q = new THREE.Quaternion().setFromUnitVectors(from, dir).multiply(turn).multiply(rest.q);
        at = v3(j[0]);
      }
      const m = new THREE.Matrix4().compose(at, q, one),
        parent = b.parent!,
        pw = world.get(parent) ?? parent.matrixWorld;
      inv.copy(pw).invert();
      const local = inv.multiply(m);
      local.decompose(b.position, b.quaternion, b.scale);
      world.set(b, m);
    }
  }
}
