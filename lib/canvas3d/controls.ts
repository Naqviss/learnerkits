import type { OrbitCamera } from "./camera";

type Options = {
  pan: boolean;          // two-finger / right-button / shift-drag panning
  wheelZoom: boolean;    // mouse wheel and pinch zoom
  minDistance: number;
  maxDistance: number;
  rotateSpeed?: number;
  autoRotateSpeed?: number; // OrbitControls-style: 2 = one turn in 30 s
  onChange: () => void;
};

/** Drag to orbit, pinch or wheel to zoom, two fingers to pan, with a little inertia. */
export class Controls {
  enabled = true;
  autoRotate = false;
  inertia = true;
  private pointers = new Map<number, { x: number; y: number }>();
  private velocity = { yaw: 0, pitch: 0 };
  private lastMove = 0;
  private pinch = 0;
  private mode: "rotate" | "pan" = "rotate";
  private abort = new AbortController();

  constructor(private canvas: HTMLCanvasElement, private camera: OrbitCamera, private o: Options) {
    const opts = { signal: this.abort.signal };
    canvas.style.touchAction = "none";
    canvas.addEventListener("pointerdown", this.down, opts);
    canvas.addEventListener("pointermove", this.move, opts);
    canvas.addEventListener("pointerup", this.up, opts);
    canvas.addEventListener("pointercancel", this.up, opts);
    canvas.addEventListener("contextmenu", (e) => e.preventDefault(), opts);
    if (o.wheelZoom) canvas.addEventListener("wheel", this.wheel, { ...opts, passive: false });
  }

  dispose() { this.abort.abort(); }

  zoomBy(factor: number) {
    this.camera.distance = Math.min(this.o.maxDistance, Math.max(this.o.minDistance, this.camera.distance * factor));
    this.o.onChange();
  }
  setLimits(min: number, max: number) { this.o.minDistance = min; this.o.maxDistance = max; }
  stop() { this.velocity.yaw = this.velocity.pitch = 0; }

  private rotate(dx: number, dy: number) {
    const k = (2 * Math.PI / Math.max(1, this.camera.height)) * (this.o.rotateSpeed ?? 0.65);
    const cam = this.camera;
    cam.yaw -= dx * k;
    cam.pitch = Math.max(-1.5, Math.min(1.5, cam.pitch + dy * k));
  }
  private panBy(dx: number, dy: number) {
    // Slide the picture, not the pivot: rotation keeps turning the model about its own centre.
    const cam = this.camera, limit = Math.max(cam.width, cam.height);
    cam.offsetX = Math.max(-limit, Math.min(limit, cam.offsetX + dx));
    cam.offsetY = Math.max(-limit, Math.min(limit, cam.offsetY + dy));
  }
  private down = (e: PointerEvent) => {
    if (!this.enabled) return;
    this.canvas.setPointerCapture?.(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.stop();
    if (this.pointers.size === 1) this.mode = this.o.pan && (e.button === 2 || e.shiftKey || e.ctrlKey || e.metaKey) ? "pan" : "rotate";
    if (this.pointers.size === 2) this.pinch = this.spread();
  };
  private spread() { const [a, b] = [...this.pointers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }
  private move = (e: PointerEvent) => {
    const p = this.pointers.get(e.pointerId);
    if (!p || !this.enabled) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (this.pointers.size === 1) {
      if (this.mode === "pan") this.panBy(dx, dy);
      else {
        const before = { yaw: this.camera.yaw, pitch: this.camera.pitch };
        this.rotate(dx, dy);
        const now = performance.now(), dt = Math.max(8, now - this.lastMove);
        this.velocity = { yaw: (this.camera.yaw - before.yaw) * 16 / dt, pitch: (this.camera.pitch - before.pitch) * 16 / dt };
        this.lastMove = now;
      }
    } else if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.entries()];
      const other = a[0] === e.pointerId ? b[1] : a[1];
      // Both fingers' average movement pans; the change in their spacing zooms.
      if (this.o.pan) this.panBy(dx / 2, dy / 2);
      p.x = e.clientX; p.y = e.clientY;
      const spread = Math.hypot(p.x - other.x, p.y - other.y);
      if (this.o.wheelZoom && this.pinch > 0 && spread > 0) this.zoomBy(this.pinch / spread);
      this.pinch = spread;
      this.o.onChange();
      return;
    }
    p.x = e.clientX; p.y = e.clientY;
    this.o.onChange();
  };
  private up = (e: PointerEvent) => {
    this.pointers.delete(e.pointerId);
    if (this.canvas.hasPointerCapture?.(e.pointerId)) this.canvas.releasePointerCapture(e.pointerId);
    if (this.pointers.size === 1) this.pinch = 0;
    // A drag that ends while still moving keeps coasting; a drag that paused before release stops.
    if (!this.pointers.size && (!this.inertia || performance.now() - this.lastMove > 60)) this.stop();
  };
  private wheel = (e: WheelEvent) => {
    if (!this.enabled) return;
    e.preventDefault();
    const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    this.zoomBy(Math.pow(0.95, 0.7 * Math.abs(delta * 0.01)) ** (delta < 0 ? 1 : -1));
  };

  /** Advances inertia and auto-rotation by `dt` seconds. Returns true while the view is still moving. */
  update(dt: number) {
    let moving = false;
    if (!this.pointers.size) {
      const step = dt * 60;
      if (Math.abs(this.velocity.yaw) > 1e-4 || Math.abs(this.velocity.pitch) > 1e-4) {
        this.camera.yaw += this.velocity.yaw * step;
        this.camera.pitch = Math.max(-1.5, Math.min(1.5, this.camera.pitch + this.velocity.pitch * step));
        const decay = Math.pow(0.88, step);
        this.velocity.yaw *= decay; this.velocity.pitch *= decay;
        moving = true;
      } else this.stop();
      if (this.autoRotate) { this.camera.yaw -= ((2 * Math.PI) / 60) * (this.o.autoRotateSpeed ?? 2) * dt; moving = true; }
    }
    return moving;
  }
}
