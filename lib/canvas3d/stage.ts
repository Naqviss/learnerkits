import { OrbitCamera, type Projected } from "./camera";
import { Vec3 } from "./vec";

// A small software 3D renderer on a plain 2D canvas: shaded sphere sprites, flat-shaded bonds and
// text, drawn back to front. For molecules of a few hundred atoms this is lighter than WebGL on phones:
// no shaders, no GPU context to lose, and nothing to compile when a screen opens.

/** Canvas drawing is cheap, so phones render at their full pixel density (a 3x screen stays sharp). */
export const pixelRatioFor = (quality: string) => (quality === "low" ? 1.5 : quality === "medium" ? 2 : 3);
export const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;
const parse = (css: string): [number, number, number] => {
  const m = /^#([0-9a-f]{6})$/i.exec(css);
  const n = m ? parseInt(m[1], 16) : 0xcccccc;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mix = (css: string, target: number, amount: number) => {
  const [r, g, b] = parse(css);
  const f = (v: number) => Math.round(v + (target - v) * amount);
  return `rgb(${f(r)},${f(g)},${f(b)})`;
};

// ---- Lighting -------------------------------------------------------------------------------
// The same three lights the old WebGL scene used (a sky/ground hemisphere light, a white key light from the
// upper left and a cool back light), a glossy plastic-like surface, and a filmic tone curve. Shading each
// pixel of a ball (and each stripe of a bond) this way keeps colours rich instead of washed out.
type RGB = [number, number, number];
const unit = (x: number, y: number, z: number): RGB => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
const KEY = unit(-4, 5, 6), BACK = unit(4, 1, -3), EYE: RGB = [0, 0, 1];
const HALF = unit(KEY[0] + EYE[0], KEY[1] + EYE[1], KEY[2] + EYE[2]);
const linear = (v: number) => Math.pow(v / 255, 2.2);
const SKY = parse("#e8eeff").map(linear) as RGB, GROUND = parse("#303540").map(linear) as RGB, COOL = parse("#7e9fe8").map(linear) as RGB;
// Light is scaled so a surface facing the key light shows about its true colour, and bright highlights roll off
// smoothly instead of bleaching the colour toward pastel (a plain filmic curve did that to saturated reds).
const LIGHT = 0.56;
const film = (x: number) => (x < 0.75 ? x : 0.75 + 0.25 * (1 - Math.exp(-(x - 0.75) / 0.25)));
const encode = (x: number) => Math.round(255 * Math.pow(Math.min(1, Math.max(0, film(x * LIGHT))), 1 / 2.2));
/** Colour of a surface point with unit normal `n` (x right, y up, z toward the viewer). */
function shade(albedo: RGB, n: RGB): RGB {
  const key = Math.max(0, n[0] * KEY[0] + n[1] * KEY[1] + n[2] * KEY[2]) * 4 / Math.PI;
  const back = Math.max(0, n[0] * BACK[0] + n[1] * BACK[1] + n[2] * BACK[2]) * 3 / Math.PI;
  const up = 0.5 + 0.5 * n[1];
  const spec = Math.pow(Math.max(0, n[0] * HALF[0] + n[1] * HALF[1] + n[2] * HALF[2]), 70) * 1.6;
  const out: RGB = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    const hemi = (GROUND[i] + (SKY[i] - GROUND[i]) * up) * 3 / Math.PI;
    // Plastic-like gloss: the highlight is mostly white, tinted a little by the surface colour.
    out[i] = encode(albedo[i] * (key + hemi + back * COOL[i]) + spec * (0.82 + 0.18 * albedo[i]) / LIGHT * 0.9);
  }
  return out;
}
const albedoOf = (css: string): RGB => parse(css).map(linear) as RGB;
const rgb = (c: RGB) => `rgb(${c[0]},${c[1]},${c[2]})`;

const SPRITE = 384;
const LEVELS = [32, 64, 128, 256, SPRITE];
const sprites = new Map<string, HTMLCanvasElement[]>();
/** A lit ball of one colour, shaded once at high resolution and kept at several smaller sizes so scaling stays crisp. */
function sprite(color: string, pixels: number) {
  let levels = sprites.get(color);
  if (!levels) {
    const big = document.createElement("canvas");
    big.width = big.height = SPRITE;
    const g = big.getContext("2d")!, image = g.createImageData(SPRITE, SPRITE), data = image.data, c = SPRITE / 2, r = c - 2, alb = albedoOf(color);
    for (let py = 0; py < SPRITE; py++) for (let px = 0; px < SPRITE; px++) {
      const x = (px + 0.5 - c) / r, y = -(py + 0.5 - c) / r, d2 = x * x + y * y;
      if (d2 >= 1.04) continue;
      const nz = Math.sqrt(Math.max(0, 1 - d2)), edge = Math.min(1, Math.max(0, (1 - Math.sqrt(d2)) * r / 1.5));
      const col = shade(alb, d2 >= 1 ? unit(x, y, 0.001) : [x, y, nz]), i = (py * SPRITE + px) * 4;
      data[i] = col[0]; data[i + 1] = col[1]; data[i + 2] = col[2]; data[i + 3] = Math.round(edge * 255);
    }
    g.putImageData(image, 0, 0);
    levels = LEVELS.map((size) => {
      if (size === SPRITE) return big;
      const small = document.createElement("canvas");
      small.width = small.height = size;
      const sg = small.getContext("2d")!;
      sg.imageSmoothingQuality = "high";
      sg.drawImage(big, 0, 0, size, size);
      return small;
    });
    sprites.set(color, levels);
  }
  return levels.find((l) => l.width >= pixels) ?? levels[levels.length - 1];
}

const STOPS = 9, TURNS = 24;
const stripes = new Map<string, string[]>();
/** Colours across a bond's width, lit like a cylinder lying in the screen plane. `angle` is the direction of the lit side of the bond. */
function stripe(color: string, angle: number) {
  const bucket = ((Math.round((angle / (Math.PI * 2)) * TURNS) % TURNS) + TURNS) % TURNS, key = `${color}|${bucket}`;
  let list = stripes.get(key);
  if (!list) {
    const alb = albedoOf(color), a = (bucket / TURNS) * Math.PI * 2, nx = Math.cos(a), ny = Math.sin(a);
    list = Array.from({ length: STOPS }, (_, i) => {
      const t = (i / (STOPS - 1)) * 2 - 1; // -1 shadow edge ... +1 lit edge
      return rgb(shade(alb, [nx * t, ny * t, Math.sqrt(Math.max(0, 1 - t * t)) || 0.001]));
    });
    stripes.set(key, list);
  }
  return list;
}

type Queued = { z: number; draw: () => void };
export type AtomHit = { id: number | string; x: number; y: number; r: number; z: number };
export type BondHit = { ends: [number, number]; ax: number; ay: number; bx: number; by: number; w: number; z: number };

export class Stage {
  readonly camera: OrbitCamera;
  readonly ctx: CanvasRenderingContext2D;
  private dpr = 1;
  private cssW = 1;
  private cssH = 1;
  private scale = 1; // lowered automatically when frames take too long
  private slow = 0;
  private started = 0;
  /** Called when the stage changed resolution by itself and needs to be drawn again. */
  onInvalidate?: () => void;
  private queue: Queued[] = [];
  private overlay: (() => void)[] = [];
  private project: (p: Vec3) => Projected = () => ({ x: 0, y: 0, z: 1, scale: 1 });
  atoms: AtomHit[] = [];
  bonds: BondHit[] = [];
  simple = false; // low quality: no bond highlights
  private zNear = 0;
  private zFar = 1;
  /** 0 for the nearest thing on screen, 1 for the farthest. */
  private depth(z: number) { return this.zFar - this.zNear < 1e-6 ? 0 : Math.max(0, Math.min(1, (z - this.zNear) / (this.zFar - this.zNear))); }

  constructor(readonly canvas: HTMLCanvasElement, fov: number, private pixelRatioCap: number) {
    this.camera = new OrbitCamera(fov);
    this.ctx = canvas.getContext("2d", { alpha: true })!;
  }

  /** Sizes the backing store to the CSS size. Returns true when it changed. */
  resize(width: number, height: number) {
    this.cssW = width; this.cssH = height;
    const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, this.pixelRatioCap) * this.scale);
    const w = Math.max(1, Math.round(width * dpr)), h = Math.max(1, Math.round(height * dpr));
    this.camera.resize(width, height);
    if (this.canvas.width === w && this.canvas.height === h && this.dpr === dpr) return false;
    this.canvas.width = w; this.canvas.height = h; this.dpr = dpr;
    return true;
  }

  begin() {
    this.started = performance.now();
    const { ctx, canvas } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.queue = []; this.overlay = []; this.atoms = []; this.bonds = [];
    this.project = this.camera.projector();
  }

  projectPoint(p: Vec3) { return this.project(p); }

  /** A ball. `label` is the element symbol drawn on its camera-facing side. */
  sphere(id: number | string | undefined, c: Vec3, radius: number, color: string, o: { label?: string; halo?: { color: string; alpha: number }; alpha?: number } = {}) {
    const p = this.project(c);
    if (p.z <= 0.05) return;
    const r = radius * p.scale;
    if (id !== undefined) this.atoms.push({ id, x: p.x, y: p.y, r, z: p.z });
    const { ctx } = this;
    this.queue.push({ z: p.z, draw: () => {
      if (o.halo) { ctx.globalAlpha = o.halo.alpha; ctx.fillStyle = o.halo.color; ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.22, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
      if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(sprite(color, r * 2 * this.dpr), p.x - r, p.y - r, r * 2, r * 2);
      // Depth cue: things farther back sink toward the dark background.
      const fade = this.depth(p.z) * 0.14;
      if (fade > 0.01) { ctx.fillStyle = `rgba(6,12,40,${fade.toFixed(3)})`; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill(); }
      ctx.globalAlpha = 1;
      if (o.label) this.writeText(o.label, p.x, p.y, r * (o.label.length > 1 ? 0.54 : 0.64) * (o.label.length > 3 ? 0.8 : 1), "#ffffff");
    } });
  }

  /** One straight bond, drawn as two shaded halves (one per atom) so each half sorts with its own atom. `ra`/`rb` are the atoms' radii: the bond starts at the ball's surface. */
  bond(ends: [number, number] | undefined, a: Vec3, b: Vec3, radius: number, color: string, ra = 0, rb = 0) {
    const pa = this.project(a), pb = this.project(b);
    if (pa.z <= 0.05 || pb.z <= 0.05) return;
    const mid = this.project(a.clone().add(b).multiplyScalar(0.5));
    const w = Math.max(1.5, radius * 2 * mid.scale);
    if (ends) this.bonds.push({ ends, ax: pa.x, ay: pa.y, bx: pb.x, by: pb.y, w, z: mid.z });
    const dir = b.clone().sub(a), len = dir.length();
    if (len < 1e-6) return;
    dir.multiplyScalar(1 / len);
    const trim = (r: number) => Math.min(len * 0.45, Math.sqrt(Math.max(0, r * r - radius * radius)));
    const sa = this.project(a.clone().addScaledVector(dir, trim(ra))), sb = this.project(b.clone().addScaledVector(dir, -trim(rb)));
    const { ctx } = this;
    const half = (from: Projected, z: number) => {
      // Overlap the halves by a pixel so no hairline shows where they meet.
      let dx = mid.x - from.x, dy = mid.y - from.y;
      const len2 = Math.hypot(dx, dy) || 1;
      dx /= len2; dy /= len2;
      const tx = mid.x + dx, ty = mid.y + dy;
      let nx = -dy, ny = dx;
      if (nx * -0.55 + ny * -0.8 < 0) { nx = -nx; ny = -ny; } // n points toward the light (up and left)
      // Screen direction of the lit side, with y up for the lighting maths.
      const angle = Math.atan2(-ny, nx);
      this.queue.push({ z, draw: () => {
        const hw = w / 2, cx = (from.x + tx) / 2, cy = (from.y + ty) / 2;
        const gradient = ctx.createLinearGradient(cx - nx * hw, cy - ny * hw, cx + nx * hw, cy + ny * hw), colors = stripe(color, angle);
        colors.forEach((c, i) => gradient.addColorStop(i / (STOPS - 1), c));
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.moveTo(from.x + nx * hw, from.y + ny * hw); ctx.lineTo(tx + nx * hw, ty + ny * hw);
        ctx.lineTo(tx - nx * hw, ty - ny * hw); ctx.lineTo(from.x - nx * hw, from.y - ny * hw);
        ctx.closePath(); ctx.fill();
        const fade = this.depth(z) * 0.14;
        if (fade > 0.01) { ctx.fillStyle = `rgba(6,12,40,${fade.toFixed(3)})`; ctx.fill(); }
      } });
    };
    half(sa, (sa.z + mid.z) / 2);
    half(sb, (sb.z + mid.z) / 2);
  }

  /** A translucent egg-shaped lobe pointing along `dir` (lone pairs). */
  lobe(c: Vec3, dir: Vec3, long: number, short: number, fill: string, alpha: number) {
    const p0 = this.project(c), p1 = this.project(c.clone().addScaledVector(dir, long));
    if (p0.z <= 0.05) return;
    const b = short * p0.scale, a = Math.max(Math.hypot(p1.x - p0.x, p1.y - p0.y), b), angle = Math.atan2(p1.y - p0.y, p1.x - p0.x);
    const { ctx } = this;
    this.queue.push({ z: p0.z, draw: () => {
      ctx.globalAlpha = alpha; ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(p0.x, p0.y, a, b, angle, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = alpha * 1.6; ctx.strokeStyle = fill; ctx.lineWidth = 1; ctx.stroke(); ctx.globalAlpha = 1;
    } });
  }

  /** A poly-line in world space, in front of everything (angle arcs, the measure line) or sorted with the model. */
  line(points: Vec3[], color: string, widthPx: number, o: { alpha?: number; front?: boolean } = {}) {
    const pts = points.map((p) => this.project(p));
    if (pts.some((p) => p.z <= 0.05)) return;
    const { ctx } = this;
    const draw = () => {
      ctx.globalAlpha = o.alpha ?? 1; ctx.strokeStyle = color; ctx.lineWidth = widthPx; ctx.lineJoin = "round"; ctx.lineCap = "round";
      ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke(); ctx.globalAlpha = 1;
    };
    if (o.front) this.overlay.push(draw);
    else this.queue.push({ z: Math.min(...pts.map((p) => p.z)) + 0.001, draw });
  }

  /** Flat text drawn in front of the model, centred on a world point. `height` is in world units. */
  text(at: Vec3, text: string, color: string, height: number) {
    const p = this.project(at);
    if (p.z <= 0.05) return;
    this.overlay.push(() => this.writeText(text, p.x, p.y, height * p.scale * 0.75, color));
  }

  private writeText(text: string, x: number, y: number, size: number, color: string) {
    const { ctx } = this;
    if (size < 4) return;
    ctx.font = `700 ${size.toFixed(1)}px Inter, Arial, sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(1.5, size * 0.13); ctx.strokeStyle = "rgba(10,16,28,.85)"; ctx.strokeText(text, x, y + size * 0.04);
    ctx.fillStyle = color; ctx.fillText(text, x, y + size * 0.04);
  }

  /** Draws the queued items far to near, then the overlay. */
  end() {
    this.queue.sort((a, b) => b.z - a.z);
    if (this.queue.length) { this.zFar = this.queue[0].z; this.zNear = this.queue[this.queue.length - 1].z; }
    for (const item of this.queue) item.draw();
    for (const draw of this.overlay) draw();
    // Frames that keep taking more than ~14 ms mean a slow device: lower the pixel density a step (never below 1x).
    this.slow = performance.now() - this.started > 14 ? this.slow + 1 : Math.max(0, this.slow - 1);
    if (this.slow >= 20 && this.dpr > 1.01) {
      this.slow = 0; this.scale *= 0.75;
      if (this.resize(this.cssW, this.cssH)) this.onInvalidate?.();
    }
  }

  /** The atom or bond under a screen point. Fingertips get a wider margin than a mouse. */
  pick(x: number, y: number, touch: boolean): { atom?: number | string; bond?: [number, number] } | undefined {
    // A ball wins over the bonds that start inside it; bonds are only hit on the stick between atoms.
    let front: AtomHit | undefined;
    for (const a of this.atoms) if (Math.hypot(a.x - x, a.y - y) <= a.r && (!front || a.z < front.z)) front = a;
    if (front) return { atom: front.id };
    let stick: BondHit | undefined;
    for (const b of this.bonds) {
      const dx = b.bx - b.ax, dy = b.by - b.ay, l2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((x - b.ax) * dx + (y - b.ay) * dy) / l2));
      if (Math.hypot(b.ax + dx * t - x, b.ay + dy * t - y) <= b.w / 2 + (touch ? 8 : 3) && (!stick || b.z < stick.z)) stick = b;
    }
    if (stick) return { bond: stick.ends };
    // Small atoms (hydrogen) are hard to hit with a fingertip: accept the nearest atom within a few pixels.
    let near: AtomHit | undefined, limit = touch ? 20 : 8;
    for (const a of this.atoms) { const d = Math.hypot(a.x - x, a.y - y); if (d < limit) { limit = d; near = a; } }
    return near ? { atom: near.id } : undefined;
  }
}
