import * as THREE from 'three';
import {
  Card,
  createRenderer,
  ground,
  lights,
  loadCardFonts,
  Nest,
  Stairs,
  Stars,
  type Pair,
} from './kit';

const COUNT = 7;
const LAST = 4;
type Pose = { p: THREE.Vector3; q: THREE.Quaternion; s: number };
const pose = (): Pose => ({
  p: new THREE.Vector3(),
  q: new THREE.Quaternion(),
  s: 1,
});
const euler = new THREE.Euler();
const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp = (t: number) => Math.min(1, Math.max(0, t));
/** Camera position, look-at target, and where that target sits on the screen
 * (fraction of width and height) for a wide and for a narrow window. */
const VIEWS = [
  {
    eye: [0, 2.7, 8.4],
    at: [0, 0.05, 0],
    wide: [0.71, 0.56],
    tall: [0.5, 0.74],
    near: 0.94,
  },
  {
    eye: [0.9, 0.5, 9],
    at: [0, 0, 0],
    wide: [0.72, 0.52],
    tall: [0.5, 0.23],
    near: 1.2,
  },
  {
    eye: [-0.6, 0.5, 8],
    at: [0, 0, 0],
    wide: [0.72, 0.52],
    tall: [0.5, 0.215],
    near: 1.75,
  },
  {
    eye: [-2.7, 3.5, 13.6],
    at: [0, 0.35, 0],
    wide: [0.725, 0.55],
    tall: [0.5, 0.26],
    near: 1,
  },
  {
    eye: [0, 4.1, 7.8],
    at: [0, 0, 0],
    wide: [0.5, 0.68],
    tall: [0.5, 0.68],
    near: 1,
  },
] as const;

export type StoryEvents = {
  /** A visitor turned the card in the practice scene by clicking it. */
  onFlip: (flipped: boolean) => void;
};

/** One scene for the whole page: cards sit in a nest, line up next to the
 * notepad, stack up for practice, climb the review stairs and come home. */
export class Story {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
  private cards: Card[] = [];
  private nest = new Nest();
  private stairs = new Stairs();
  private stars = new Stars();
  private nestRoot = new THREE.Group();
  private floor = ground(-1.3, 0.2);
  private target = 0;
  private p = 0;
  private words: Pair[] = [];
  private focus = 0;
  private stepTo = 2;
  private stepFrom = 2;
  private stepT = 1;
  private grown = 0;
  private pointer = new THREE.Vector2(9, 9);
  private sway = new THREE.Vector2();
  private ray = new THREE.Raycaster();
  private hover = -1;
  private raf = 0;
  private last = 0;
  private visible = true;
  private w = 1;
  private h = 1;
  private a = pose();
  private b = pose();
  private off: (() => void)[] = [];
  private gone = false;

  constructor(
    private canvas: HTMLCanvasElement,
    private reduced: boolean,
    private events: StoryEvents,
  ) {
    this.renderer = createRenderer(canvas);
    const ani = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    lights(this.scene);
    for (let i = 0; i < COUNT; i++) {
      const card = new Card(i, ani);
      card.root.scale.setScalar(0.001);
      this.cards.push(card);
      this.scene.add(card.root);
    }
    this.nestRoot.add(this.nest.mesh);
    this.nest.show(0);
    this.scene.add(
      this.nestRoot,
      this.stairs.root,
      this.stars.mesh,
      this.floor,
    );
    this.stairs.root.position.y = -9;
    if (reduced) this.grown = 1;
    const listen = <K extends keyof WindowEventMap>(
      type: K,
      fn: (e: WindowEventMap[K]) => void,
    ) => {
      window.addEventListener(type, fn, { passive: true });
      this.off.push(() => window.removeEventListener(type, fn));
    };
    listen('pointermove', (e) => this.move(e));
    listen('click', (e) => this.click(e));
    const sizer = new ResizeObserver(() => this.resize());
    sizer.observe(canvas);
    const seen = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      this.wake();
    });
    seen.observe(canvas);
    this.off.push(
      () => sizer.disconnect(),
      () => seen.disconnect(),
    );
    this.resize();
  }
  async start(words: Pair[], labels: string[]) {
    await loadCardFonts(words.map((w) => w.word + w.meaning).join(''));
    if (this.gone) return;
    this.setWords(words);
    this.setLabels(labels);
    this.wake();
  }
  setLabels(labels: string[]) {
    this.stairs.setLabels(labels);
    this.wake();
  }
  setWords(words: Pair[]) {
    this.words = words;
    this.cards.forEach((card, i) => {
      if (words[i]) card.setText(words[i]);
    });
    this.wake();
  }
  /** Scroll position in scenes: 0 is the hero, 4 the closing nest. */
  setProgress(p: number) {
    this.target = this.reduced ? Math.round(p) : p;
    this.wake();
  }
  setFocus(index: number, flipped: boolean) {
    this.focus = index;
    this.cards.forEach((c, i) => {
      c.flipped = i === index && flipped;
    });
    this.wake();
  }
  setInterval(days: number) {
    const now = this.stepAt();
    this.stepFrom = now;
    this.stepTo = Stairs.place(days);
    this.stepT = this.reduced ? 1 : 0;
    this.wake();
  }
  celebrate() {
    if (this.reduced) return;
    this.stars.burst(new THREE.Vector3(0, 0.3, 0.6), 26);
    this.wake();
  }
  dispose() {
    this.gone = true;
    cancelAnimationFrame(this.raf);
    for (const off of this.off) off();
    for (const card of this.cards) card.dispose();
    this.nest.dispose();
    this.stairs.dispose();
    this.stars.dispose();
    this.renderer.dispose();
  }

  private stepAt() {
    return THREE.MathUtils.lerp(this.stepFrom, this.stepTo, smooth(this.stepT));
  }
  private shown() {
    return Math.min(COUNT, this.words.length);
  }
  private poseFor(stage: number, i: number, out: Pose) {
    const n = Math.max(1, this.shown());
    out.s = i < n ? 1 : 0.001;
    if (stage === 0 || stage === 4) {
      // A bouquet of cards standing in the nest.
      const k = i - (n - 1) / 2;
      out.p.set(
        k * 0.51,
        0.48 - Math.abs(k) * 0.1 + (stage === 4 ? 0.05 : 0),
        i % 2 ? -0.42 : 0.18,
      );
      euler.set(-0.12 + (i % 2 ? -0.06 : 0.02), k * 0.06, -k * 0.12);
      if (out.s === 1) out.s = 0.97;
    } else if (stage === 1) {
      // One card per line of the notepad.
      const cols = n > 4 ? 3 : 2;
      const visible = Math.min(n, 6);
      const rows = Math.ceil(visible / cols);
      const row = Math.floor(i / cols);
      const inRow = Math.min(cols, visible - row * cols);
      out.p.set(
        ((i % cols) - (inRow - 1) / 2) * 1.28,
        ((rows - 1) / 2 - row) * 1.55,
        0,
      );
      euler.set(0.02, -0.06, (i % 2 ? 1 : -1) * 0.035);
      if (i >= 6) out.s = 0.001;
    } else if (stage === 2) {
      // A pack, with the card being practised on top.
      const order = (i - this.focus + n) % n;
      out.p.set(order * 0.1, -order * 0.045, -order * 0.24);
      euler.set(
        0,
        0.06,
        order ? (order % 2 ? -1 : 1) * (0.05 + order * 0.018) : 0,
      );
      out.s = i < n ? 2.35 : 0.001;
    } else {
      const order = (i - this.focus + n) % n;
      if (order === 0) {
        const at = this.stepAt();
        const lo = Math.floor(at);
        const y = THREE.MathUtils.lerp(
          Stairs.top(lo),
          Stairs.top(Math.min(6, lo + 1)),
          at - lo,
        );
        const hop = Math.sin(Math.PI * this.stepT) * 0.9;
        // Between two steps the card rests on the higher one.
        const rest = Stairs.top(Math.ceil(at - 0.001));
        out.p.set(Stairs.x(at), Math.max(y, rest) + 0.66 + hop, 0.05);
        euler.set(
          -0.08,
          -0.25,
          this.stepT < 1 ? Math.sin(Math.PI * this.stepT) * -0.25 : 0,
        );
      } else {
        // Only the word being rated climbs; the others step out of the way.
        out.p.set(Stairs.x(order - 1), -2.6, -1.4);
        euler.set(-0.6, 0, 0);
        out.s = 0.001;
      }
    }
    out.q.setFromEuler(euler);
  }
  private resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return;
    this.w = w;
    this.h = h;
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, w < 800 ? 1.75 : 2),
    );
    this.renderer.setSize(w, h, false);
    this.wake();
  }
  private frameCamera(k: number, f: number) {
    const from = VIEWS[k];
    const to = VIEWS[Math.min(LAST, k + 1)];
    const mix = (a: number, b: number) => THREE.MathUtils.lerp(a, b, f);
    const aspect = this.w / this.h;
    const tall = this.w < 900;
    const spot = tall ? 'tall' : 'wide';
    const fx = mix(from[spot][0], to[spot][0]);
    const fy = mix(from[spot][1], to[spot][1]);
    // Keep the subject the same share of the free space at any window shape.
    const fit = tall
      ? Math.max(1.5, 0.86 / aspect) * mix(from.near, to.near) * 1.02
      : Math.max(1, 1.82 / aspect);
    this.camera.position
      .set(
        mix(from.eye[0], to.eye[0]),
        mix(from.eye[1], to.eye[1]),
        mix(from.eye[2], to.eye[2]),
      )
      .multiplyScalar(fit);
    this.camera.position.x += this.sway.x * 0.55;
    this.camera.position.y -= this.sway.y * 0.3;
    this.camera.lookAt(
      mix(from.at[0], to.at[0]),
      mix(from.at[1], to.at[1]),
      mix(from.at[2], to.at[2]),
    );
    this.camera.aspect = aspect;
    this.camera.setViewOffset(
      this.w,
      this.h,
      (0.5 - fx) * this.w,
      (0.5 - fy) * this.h,
      this.w,
      this.h,
    );
  }
  private wake() {
    if (this.gone || this.raf || !this.visible) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame((t) => this.frame(t));
  }
  private frame(now: number) {
    this.raf = 0;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const instant = this.reduced;
    let busy = false;
    this.p = instant
      ? this.target
      : THREE.MathUtils.damp(this.p, this.target, 8, dt);
    if (Math.abs(this.p - this.target) > 0.0005) busy = true;
    if (this.words.length && this.grown < 1) {
      this.grown = Math.min(1, this.grown + dt / 1.5);
      busy = true;
    }
    if (this.stepT < 1) {
      this.stepT = Math.min(1, this.stepT + dt / 0.75);
      busy = true;
    }
    const inside = Math.abs(this.pointer.x) <= 1 && !instant;
    const sx = inside ? this.pointer.x : 0;
    const sy = inside ? this.pointer.y : 0;
    this.sway.x = THREE.MathUtils.damp(this.sway.x, sx, 3, dt);
    this.sway.y = THREE.MathUtils.damp(this.sway.y, sy, 3, dt);
    if (Math.abs(this.sway.x - sx) + Math.abs(this.sway.y - sy) > 0.002)
      busy = true;

    const p = Math.min(LAST, Math.max(0, this.p));
    const k = Math.min(LAST - 1, Math.floor(p));
    const f = p - k;
    this.frameCamera(k, smooth(f));

    // Nest: built once on arrival, sinks away for the middle scenes.
    const build = smooth(this.grown);
    this.nest.show(build * this.nest.total);
    const away = p < 1 ? smooth(p) : p > 3 ? smooth(1 - (p - 3)) : 1;
    this.nestRoot.position.y = -away * 5.5;
    this.nestRoot.rotation.y = -0.5 + build * 0.5 + p * 0.35;
    this.nestRoot.visible = away < 0.999;
    const stairsIn = 1 - clamp(Math.abs(p - 3));
    this.stairs.root.visible = stairsIn > 0.001;
    this.stairs.root.position.y = 0;
    this.stairs.blocks.forEach((block, i) => {
      const rise = smooth(clamp(stairsIn * 1.7 - i * 0.1));
      block.position.y = Stairs.height(i) / 2 - 1.3 - (1 - rise) * 7;
    });
    const shade = Math.max(clamp(1 - p * 2), stairsIn, clamp((p - 3.4) * 2));
    this.floor.visible = shade > 0.01;
    this.floor.position.y = p > 0.6 && p < 3.5 ? -1.3 : -1.0;
    (this.floor.material as THREE.ShadowMaterial).opacity = 0.22 * shade;

    this.cards.forEach((card, i) => {
      const local = smooth(clamp(f * 1.35 - (i / COUNT) * 0.35));
      this.poseFor(k, i, this.a);
      this.poseFor(k + 1, i, this.b);
      const { root } = card;
      root.position.lerpVectors(this.a.p, this.b.p, local);
      root.position.z += Math.sin(Math.PI * local) * 0.9;
      root.quaternion.slerpQuaternions(this.a.q, this.b.q, local);
      if (i % 2 && local > 0 && local < 1)
        root.rotateY((1 - Math.cos(Math.PI * local)) * Math.PI);
      let s = THREE.MathUtils.lerp(this.a.s, this.b.s, local);
      if (this.grown < 1) {
        // Cards pop up out of the finished nest, one after another.
        const pop = clamp((this.grown - 0.5 - i * 0.045) / 0.22);
        const eased = 1 - Math.pow(1 - pop, 3);
        s *= eased + Math.sin(pop * Math.PI) * 0.12;
        root.position.y -= (1 - eased) * 0.9;
      }
      const lift = i === this.hover ? 1 : 0;
      card.lift = instant
        ? lift
        : THREE.MathUtils.damp(card.lift, lift, 12, dt);
      if (Math.abs(card.lift - lift) > 0.003) busy = true;
      root.position.y += card.lift * 0.13;
      root.position.z += card.lift * 0.2;
      root.scale.setScalar(Math.max(0.001, s * (1 + card.lift * 0.05)));
      root.visible = s > 0.01;
      if (card.step(dt, instant)) busy = true;
    });
    if (this.stars.step(dt)) busy = true;
    this.renderer.render(this.scene, this.camera);
    if (busy && this.visible)
      this.raf = requestAnimationFrame((t) => this.frame(t));
  }
  private aim(e: { clientX: number; clientY: number }) {
    const box = this.canvas.getBoundingClientRect();
    this.pointer.set(
      ((e.clientX - box.left) / box.width) * 2 - 1,
      -((e.clientY - box.top) / box.height) * 2 + 1,
    );
  }
  private hit(e: MouseEvent) {
    if (
      (e.target as Element | null)?.closest?.(
        'button,a,input,textarea,label,header,footer,[role="dialog"]',
      )
    )
      return -1;
    this.ray.setFromCamera(this.pointer, this.camera);
    const found = this.ray.intersectObjects(
      this.cards.filter((c) => c.root.visible).map((c) => c.body),
      false,
    )[0];
    return found ? Number(found.object.userData.card) : -1;
  }
  private move(e: PointerEvent) {
    if (!this.visible || e.pointerType === 'touch') return;
    this.aim(e);
    this.hover = this.hit(e);
    this.canvas.parentElement?.classList.toggle('over-card', this.hover >= 0);
    this.wake();
  }
  private click(e: MouseEvent) {
    if (!this.visible) return;
    this.aim(e);
    const i = this.hit(e);
    if (e instanceof PointerEvent && e.pointerType === 'touch')
      this.pointer.set(9, 9);
    if (i < 0) return;
    const stage = Math.round(this.p);
    if (stage === 2 && i !== this.focus) return;
    this.cards[i].flipped = !this.cards[i].flipped;
    if (stage === 2) this.events.onFlip(this.cards[i].flipped);
    this.wake();
  }
}
