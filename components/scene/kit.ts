import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/** Brand colours, shared by the page and the 3D scene. */
export const C = {
  cobalt: '#3d57e4',
  peri: '#8e9fff',
  sky: '#dfe6ff',
  yolk: '#ffcb3d',
  ink: '#131a3a',
  paper: '#ffffff',
};
const DISPLAY = '"Dela Gothic One", "Arial Black", sans-serif';
const BODY = '"Be Vietnam Pro", "Segoe UI", sans-serif';

/** Small seeded generator, so the nest is the same nest on every visit. */
export function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export async function loadCardFonts(sample = '') {
  await Promise.all([
    document.fonts.load('80px ' + DISPLAY, 'Aa' + sample),
    document.fonts.load('600 50px ' + BODY, 'Aa' + sample),
  ]).catch(() => {});
}

/** The four-point star from the WordNest mark. It always means "right answer". */
export function starShape(r: number) {
  const s = new THREE.Shape();
  const k = r * 0.2;
  s.moveTo(0, r);
  s.quadraticCurveTo(k * 0.55, k * 0.95, r, 0);
  s.quadraticCurveTo(k * 0.95, -k * 0.55, 0, -r);
  s.quadraticCurveTo(-k * 0.55, -k * 0.95, -r, 0);
  s.quadraticCurveTo(-k * 0.95, k * 0.55, 0, r);
  return s;
}
export function starGeometry(r: number, depth: number) {
  const g = new THREE.ExtrudeGeometry(starShape(r), {
    depth,
    bevelEnabled: true,
    bevelSize: depth * 0.35,
    bevelThickness: depth * 0.35,
    bevelSegments: 2,
    curveSegments: 8,
  });
  g.center();
  return g;
}

function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

const TW = 512;
const TH = 640;
function wrap(
  ctx: CanvasRenderingContext2D,
  text: string,
  font: (size: number) => string,
  max: number,
  min: number,
  width: number,
  lines: number,
) {
  for (let size = max; ; size -= 4) {
    ctx.font = font(size);
    const out: string[] = [];
    let line = '';
    for (const word of text.split(/\s+/)) {
      const next = line ? line + ' ' + word : word;
      if (line && ctx.measureText(next).width > width) {
        out.push(line);
        line = word;
      } else line = next;
    }
    out.push(line);
    const fits =
      out.length <= lines &&
      out.every((l) => ctx.measureText(l).width <= width);
    if (fits || size <= min) return { size, out: out.slice(0, lines) };
  }
}
function drawStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
) {
  const k = r * 0.2;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + k * 0.55, y - k * 0.95, x + r, y);
  ctx.quadraticCurveTo(x + k * 0.95, y + k * 0.55, x, y + r);
  ctx.quadraticCurveTo(x - k * 0.55, y + k * 0.95, x - r, y);
  ctx.quadraticCurveTo(x - k * 0.95, y - k * 0.55, x, y - r);
  ctx.fillStyle = color;
  ctx.fill();
}
function drawFace(
  canvas: HTMLCanvasElement,
  text: string,
  side: 'word' | 'meaning',
) {
  const ctx = canvas.getContext('2d')!;
  const word = side === 'word';
  ctx.fillStyle = word ? C.paper : C.yolk;
  ctx.fillRect(0, 0, TW, TH);
  drawStar(ctx, TW / 2, 128, 62, word ? C.cobalt : C.ink);
  ctx.fillStyle = word ? C.cobalt : C.ink;
  ctx.beginPath();
  ctx.roundRect(TW / 2 - 90, TH - 108, 180, 20, 10);
  ctx.fill();
  const { size, out } = word
    ? wrap(ctx, text, (s) => `${s}px ${DISPLAY}`, 96, 34, TW - 72, 3)
    : wrap(ctx, text, (s) => `600 ${s}px ${BODY}`, 58, 30, TW - 88, 6);
  ctx.fillStyle = C.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const lh = size * (word ? 1.08 : 1.24);
  const top = TH / 2 + 26 - ((out.length - 1) * lh) / 2;
  out.forEach((l, i) => ctx.fillText(l, TW / 2, top + i * lh));
}

export const CARD_W = 1;
export const CARD_H = 1.25;
const DEPTH = 0.045;
let shared: { body: THREE.BufferGeometry; face: THREE.BufferGeometry } | null =
  null;
function cardGeometry() {
  if (shared) return shared;
  const shape = roundedRect(CARD_W, CARD_H, 0.12);
  const body = new THREE.ExtrudeGeometry(shape, {
    depth: DEPTH,
    bevelEnabled: false,
    curveSegments: 8,
  });
  body.translate(0, 0, -DEPTH / 2);
  const face = new THREE.ShapeGeometry(shape, 8);
  const pos = face.attributes.position;
  const uv = face.attributes.uv;
  for (let i = 0; i < pos.count; i++)
    uv.setXY(i, pos.getX(i) / CARD_W + 0.5, pos.getY(i) / CARD_H + 0.5);
  shared = { body, face };
  return shared;
}

export type Pair = { word: string; meaning: string };
export class Card {
  readonly root = new THREE.Group();
  readonly turn = new THREE.Group();
  readonly body: THREE.Mesh;
  private canvases = [
    document.createElement('canvas'),
    document.createElement('canvas'),
  ];
  private textures: THREE.CanvasTexture[];
  private materials: THREE.Material[] = [];
  private text = '';
  flipped = false;
  angle = 0;
  lift = 0;
  constructor(index: number, anisotropy: number) {
    const { body, face } = cardGeometry();
    const edge = new THREE.MeshStandardMaterial({
      color: C.peri,
      roughness: 0.7,
    });
    this.materials.push(edge);
    this.body = new THREE.Mesh(body, edge);
    this.body.castShadow = true;
    this.body.userData.card = index;
    this.turn.add(this.body);
    this.textures = this.canvases.map((canvas, i) => {
      canvas.width = TW;
      canvas.height = TH;
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = anisotropy;
      // A little of its own light keeps white paper white in the shade.
      const material = new THREE.MeshStandardMaterial({
        map,
        roughness: 0.75,
        emissive: '#ffffff',
        emissiveMap: map,
        emissiveIntensity: 0.2,
      });
      this.materials.push(material);
      const mesh = new THREE.Mesh(face, material);
      mesh.position.z = (i ? -1 : 1) * (DEPTH / 2 + 0.002);
      if (i) mesh.rotation.y = Math.PI;
      mesh.receiveShadow = true;
      this.turn.add(mesh);
      return map;
    });
    this.root.add(this.turn);
  }
  setText({ word, meaning }: Pair, force = false) {
    const key = word + '\n' + meaning;
    if (key === this.text && !force) return;
    this.text = key;
    drawFace(this.canvases[0], word, 'word');
    drawFace(this.canvases[1], meaning, 'meaning');
    for (const map of this.textures) map.needsUpdate = true;
  }
  step(dt: number, instant: boolean) {
    const target = this.flipped ? Math.PI : 0;
    this.angle = instant
      ? target
      : THREE.MathUtils.damp(this.angle, target, 9, dt);
    this.turn.rotation.y = this.angle;
    // Come forward while turning, so the edge clears the cards behind.
    this.turn.position.z = Math.sin(this.angle) * 0.55;
    return Math.abs(this.angle - target) > 0.002;
  }
  dispose() {
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
  }
}

/** A nest woven from strips of paper that carry printed words. The strips are
 * laid down in build order, so showing the first n strips shows a nest that has
 * been built n strips far. */
const SEGMENTS = 22;
export class Nest {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  readonly total: number;
  constructor(total = 340, words: string[] = []) {
    this.total = total;
    const rand = seeded(20261);
    const n = total * (SEGMENTS + 1) * 2;
    const position = new Float32Array(n * 3);
    const color = new Float32Array(n * 3);
    const uv = new Float32Array(n * 2);
    const index: number[] = [];
    const palette = [
      [C.paper, 0.5],
      [C.peri, 0.72],
      [C.yolk, 0.84],
      ['#c9d3ff', 1],
    ] as const;
    const floor = Math.round(total * 0.13);
    const tint = new THREE.Color();
    let v = 0;
    for (let i = 0; i < total; i++) {
      const onFloor = i < floor;
      const h = onFloor ? 0 : Math.pow((i - floor) / (total - floor), 0.85);
      const pick = rand();
      const [hex] = palette.find(([, limit]) => pick <= limit) ?? palette[0];
      tint.set(hex).multiplyScalar(0.9 + rand() * 0.1);
      const row = Math.floor(rand() * 8);
      const width = 0.1 + rand() * 0.085;
      const start = rand() * Math.PI * 2;
      const length = 0.9 + rand() * 1.5;
      const radius = 1.12 + 0.95 * Math.pow(h, 0.62) + (rand() - 0.5) * 0.3;
      const height = -0.72 + 0.92 * h + (rand() - 0.5) * 0.12;
      const f1 = 1.5 + rand() * 2.5;
      const p1 = rand() * 6.28;
      const tilt = (rand() - 0.5) * 1.1 + 0.35;
      const stray = rand() < 0.16 ? 0.2 + rand() * 0.42 : 0;
      const chord = (rand() - 0.5) * 1.7;
      for (let j = 0; j <= SEGMENTS; j++) {
        const s = j / SEGMENTS;
        let x: number, y: number, z: number, wx: number, wy: number, wz: number;
        if (onFloor) {
          const half = Math.sqrt(Math.max(0.2, 1.25 - chord * chord));
          const along = (s - 0.5) * 2 * half;
          x = Math.cos(start) * chord - Math.sin(start) * along;
          z = Math.sin(start) * chord + Math.cos(start) * along;
          y =
            -0.82 +
            0.1 * (x * x + z * z) +
            Math.sin(s * 9 + p1) * 0.025 +
            i * 0.0006;
          wx = Math.cos(start);
          wz = Math.sin(start);
          wy = 0;
        } else {
          const a = start + s * length;
          const end = Math.max(0, (s - 0.72) / 0.28);
          const r = radius + Math.sin(a * f1 + p1) * 0.09 + stray * end * end;
          x = Math.cos(a) * r;
          z = Math.sin(a) * r;
          y =
            height +
            Math.sin(a * f1 * 1.3 + p1) * 0.075 +
            stray * 0.45 * end * end;
          const t = tilt + Math.sin(a * f1) * 0.3;
          wx = Math.cos(a) * Math.sin(t);
          wz = Math.sin(a) * Math.sin(t);
          wy = Math.cos(t);
        }
        for (const side of [-1, 1]) {
          position.set(
            [
              x + (wx * width * side) / 2,
              y + (wy * width * side) / 2,
              z + (wz * width * side) / 2,
            ],
            v * 3,
          );
          color.set([tint.r, tint.g, tint.b], v * 3);
          uv.set(
            [
              (s * length * radius) / 3.2 + i * 0.137,
              (row + (side + 1) / 2) / 8,
            ],
            v * 2,
          );
          v++;
        }
        if (j < SEGMENTS) {
          const a = v - 2;
          index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    const paper = new THREE.MeshStandardMaterial({
      map: printedWords(words),
      vertexColors: true,
      side: THREE.DoubleSide,
      roughness: 0.9,
    });
    // Print both sides of the paper, so words read the right way round
    // on the outside of the nest and on the inside.
    paper.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        'diffuseColor *= texture2D(map, vec2(gl_FrontFacing ? -vMapUv.x : vMapUv.x, vMapUv.y));',
      );
    };
    this.mesh = new THREE.Mesh(geometry, paper);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
  }
  show(strips: number) {
    this.mesh.geometry.setDrawRange(
      0,
      Math.round(Math.max(0, Math.min(this.total, strips))) * SEGMENTS * 6,
    );
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.map?.dispose();
    this.mesh.material.dispose();
  }
}
const PRINT =
  'resilient curious accomplish thoughtful opportunity consistent embrace meaningful kernel harbour notice borrow gather lantern whisper steady'.split(
    ' ',
  );
function printedWords(words: string[]) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 1024, 512);
  ctx.fillStyle = C.ink;
  ctx.font = '500 34px ' + BODY;
  ctx.textBaseline = 'middle';
  const list = words.length > 6 ? words : [...words, ...PRINT];
  // Six printed rows, two blank ones, so not every strip shouts.
  for (let row = 0; row < 6; row++) {
    let x = 10;
    for (let i = row * 3; x < 1000; i++) {
      const w = list[i % list.length].slice(0, 24);
      const width = ctx.measureText(w).width;
      if (x + width > 1014) break;
      ctx.fillText(w, x, row * 64 + 33);
      x += width + 44;
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

/** Stars that burst out of a right answer and fall under gravity. */
export class Stars {
  readonly mesh: THREE.InstancedMesh;
  private p: {
    x: THREE.Vector3;
    v: THREE.Vector3;
    r: THREE.Vector3;
    s: number;
    age: number;
  }[] = [];
  private next = 0;
  private o = new THREE.Object3D();
  constructor(
    readonly max = 60,
    size = 0.13,
  ) {
    this.mesh = new THREE.InstancedMesh(
      starGeometry(size, size * 0.35),
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.45 }),
      max,
    );
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    const color = new THREE.Color();
    for (let i = 0; i < max; i++) {
      this.p.push({
        x: new THREE.Vector3(),
        v: new THREE.Vector3(),
        r: new THREE.Vector3(),
        s: 0,
        age: 99,
      });
      this.mesh.setColorAt(
        i,
        color.set(i % 5 ? C.yolk : i % 2 ? C.paper : C.peri),
      );
      this.o.scale.setScalar(0);
      this.o.updateMatrix();
      this.mesh.setMatrixAt(i, this.o.matrix);
    }
  }
  burst(at: THREE.Vector3, amount: number, power = 4.2) {
    for (let i = 0; i < amount; i++) {
      const q = this.p[this.next++ % this.max];
      const a = Math.random() * Math.PI * 2;
      const e = Math.random();
      q.x.copy(at);
      q.v.set(
        Math.cos(a) * power * (0.35 + e * 0.6),
        power * (0.55 + Math.random() * 0.75),
        Math.sin(a) * power * 0.4 + 1.2,
      );
      q.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      q.s = 0.6 + Math.random() * 1.1;
      q.age = 0;
    }
  }
  step(dt: number) {
    let alive = false;
    this.p.forEach((q, i) => {
      if (q.age > 2.6) return;
      alive = true;
      q.age += dt;
      q.v.y -= 9.5 * dt;
      q.x.addScaledVector(q.v, dt);
      this.o.position.copy(q.x);
      this.o.rotation.set(q.r.x + q.age * 3, q.r.y + q.age * 4, q.r.z);
      this.o.scale.setScalar(
        q.s *
          Math.min(1, q.age * 8) *
          Math.min(1, Math.max(0, (2.6 - q.age) * 3)),
      );
      this.o.updateMatrix();
      this.mesh.setMatrixAt(i, this.o.matrix);
    });
    if (alive) this.mesh.instanceMatrix.needsUpdate = true;
    return alive;
  }
  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}

export function lights(scene: THREE.Scene, shadow = 2048) {
  scene.add(new THREE.HemisphereLight('#ffffff', '#b9c4ff', 1.75));
  const sun = new THREE.DirectionalLight('#fff6e6', 2.1);
  sun.position.set(-3.5, 7, 5.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadow, shadow);
  Object.assign(sun.shadow.camera, {
    left: -5.5,
    right: 5.5,
    top: 5,
    bottom: -4,
    near: 1,
    far: 20,
  });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 5;
  scene.add(sun);
  return sun;
}
export function ground(y: number, opacity: number) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 30),
    new THREE.ShadowMaterial({ color: C.ink, opacity }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  mesh.receiveShadow = true;
  return mesh;
}
export function createRenderer(canvas: HTMLCanvasElement) {
  // Asked on a spare canvas first: three.js logs errors when there is no WebGL.
  const probe = document.createElement('canvas').getContext('webgl2');
  if (!probe) throw new Error('WebGL is not available');
  probe.getExtension('WEBGL_lose_context')?.loseContext();
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0, 0);
  return renderer;
}

export class Stairs {
  readonly root = new THREE.Group();
  readonly blocks: THREE.Mesh[] = [];
  private labels: { canvas: HTMLCanvasElement; map: THREE.CanvasTexture }[] =
    [];
  static readonly days = [1 / 1440, 10 / 1440, 1, 4, 11, 30, 90];
  constructor() {
    const from = new THREE.Color(C.cobalt);
    const to = new THREE.Color(C.peri);
    Stairs.days.forEach((_, i) => {
      const h = Stairs.height(i);
      const block = new THREE.Mesh(
        new RoundedBoxGeometry(0.94, h, 1.25, 3, 0.07),
        new THREE.MeshStandardMaterial({
          color: from.clone().lerp(to, i / (Stairs.days.length - 1)),
          roughness: 0.65,
        }),
      );
      block.position.set(Stairs.x(i), h / 2 - 1.3, 0);
      block.castShadow = true;
      block.receiveShadow = true;
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 128;
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 8;
      const label = new THREE.Mesh(
        new THREE.PlaneGeometry(0.84, 0.42),
        new THREE.MeshBasicMaterial({ map, transparent: true }),
      );
      label.position.set(0, h / 2 - 0.27, 0.632);
      block.add(label);
      this.labels.push({ canvas, map });
      this.blocks.push(block);
      this.root.add(block);
    });
  }
  static x = (i: number) => (i - 3) * 0.99;
  static height = (i: number) => 0.55 + i * 0.36;
  static top(i: number) {
    return Stairs.height(i) - 1.3;
  }
  /** Where an interval in days lands on the stairs, on a log scale. */
  static place(days: number) {
    const d = Stairs.days;
    if (days <= d[0]) return 0;
    for (let i = 1; i < d.length; i++)
      if (days <= d[i])
        return i - 1 + Math.log(days / d[i - 1]) / Math.log(d[i] / d[i - 1]);
    return d.length - 1;
  }
  setLabels(labels: string[]) {
    this.labels.forEach(({ canvas, map }, i) => {
      const ctx = canvas.getContext('2d')!;
      ctx.clearRect(0, 0, 256, 128);
      ctx.fillStyle = i > 3 ? C.ink : '#fff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      let size = 50;
      do ctx.font = `600 ${(size -= 2)}px ${BODY}`;
      while (ctx.measureText(labels[i]).width > 240 && size > 20);
      ctx.fillText(labels[i], 128, 64);
      map.needsUpdate = true;
    });
  }
  dispose() {
    for (const b of this.blocks) {
      b.geometry.dispose();
      (b.material as THREE.Material).dispose();
      const l = b.children[0] as THREE.Mesh<
        THREE.PlaneGeometry,
        THREE.MeshBasicMaterial
      >;
      l.geometry.dispose();
      l.material.map?.dispose();
      l.material.dispose();
    }
  }
}
