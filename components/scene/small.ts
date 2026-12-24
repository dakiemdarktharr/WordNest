import * as THREE from 'three';
import {
  createRenderer,
  ground,
  lights,
  loadCardFonts,
  Nest,
  Stars,
} from './kit';
import { subscribeResize } from './resize';

/** The learner's own nest: one strip of paper for every word they remember. */
export class NestView {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 40);
  private nest: Nest;
  private root = new THREE.Group();
  private shown = 0;
  private goal = 0;
  private spin = -0.4;
  private spinTo = 0;
  private drag: { x: number; from: number } | null = null;
  private raf = 0;
  private last = 0;
  private gone = false;
  private fit = 1;
  private off: (() => void)[] = [];
  constructor(
    private canvas: HTMLCanvasElement,
    words: string[],
    private reduced: boolean,
  ) {
    this.renderer = createRenderer(canvas);
    lights(this.scene, 1024);
    this.nest = new Nest(340, words);
    this.nest.show(0);
    this.root.add(this.nest.mesh);
    this.scene.add(this.root, ground(-0.98, 0.18));
    this.camera.position.set(0, 3.9, 8.1);
    this.camera.lookAt(0, -0.3, 0);
    const down = (e: PointerEvent) => {
      this.drag = { x: e.clientX, from: this.spinTo };
      canvas.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!this.drag) return;
      this.spinTo = this.drag.from + (e.clientX - this.drag.x) * 0.01;
      this.wake();
    };
    const up = () => {
      this.drag = null;
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    this.off.push(
      () => canvas.removeEventListener('pointerdown', down),
      () => canvas.removeEventListener('pointermove', move),
      () => canvas.removeEventListener('pointerup', up),
      () => canvas.removeEventListener('pointercancel', up),
      subscribeResize(canvas, (w, h) => {
        this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
        this.renderer.setSize(w, h, false);
        this.camera.aspect = w / h;
        this.fit = Math.min(1, w / h / 1.15);
        this.wake();
      }),
    );
    void loadCardFonts().then(() => this.wake());
  }
  setCount(strips: number) {
    this.goal = Math.min(this.nest.total, strips);
    this.wake();
  }
  dispose() {
    this.gone = true;
    cancelAnimationFrame(this.raf);
    for (const off of this.off) off();
    this.nest.dispose();
    this.renderer.dispose();
  }
  private wake() {
    if (this.gone || this.raf) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame((t) => this.frame(t));
  }
  private frame(now: number) {
    this.raf = 0;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.reduced) {
      this.shown = this.goal;
      this.spin = this.spinTo;
    } else {
      this.shown = THREE.MathUtils.damp(this.shown, this.goal, 3, dt);
      this.spin = THREE.MathUtils.damp(this.spin, this.spinTo, 6, dt);
    }
    this.nest.show(Math.round(this.shown));
    this.root.rotation.y = this.spin;
    // Stand close to a young nest and step back as it grows.
    const age = Math.min(1, this.shown / 260);
    this.camera.zoom = this.fit * THREE.MathUtils.lerp(1.75, 1.05, age);
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);
    if (
      Math.abs(this.shown - this.goal) > 0.4 ||
      Math.abs(this.spin - this.spinTo) > 0.002
    )
      this.wake();
  }
}

/** A single shower of stars over the results page. */
export function starShower(canvas: HTMLCanvasElement, amount: number) {
  const renderer = createRenderer(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40);
  camera.position.z = 9;
  lights(scene, 512);
  const stars = new Stars(amount, 0.2);
  scene.add(stars.mesh);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  stars.burst(new THREE.Vector3(0, -0.4, 0), amount, 6.4);
  let last = performance.now();
  let raf = requestAnimationFrame(function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const alive = stars.step(dt);
    renderer.render(scene, camera);
    if (alive) raf = requestAnimationFrame(frame);
  });
  return () => {
    cancelAnimationFrame(raf);
    stars.dispose();
    renderer.dispose();
  };
}
