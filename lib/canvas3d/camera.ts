import { Vec3 } from "./vec";

export type Projected = { x: number; y: number; z: number; scale: number };

/** Orbit camera looking at `target`. yaw turns around the vertical axis, pitch lifts the camera. */
export class OrbitCamera {
  target = new Vec3();
  yaw = 0.245;
  pitch = 0.17;
  distance = 9;
  /** Panning shifts the picture on screen (pixels) but never the pivot, so the model always turns about its own centre. */
  offsetX = 0;
  offsetY = 0;
  width = 1;
  height = 1;
  constructor(public fov = 40) {}

  get aspect() { return this.width / Math.max(1, this.height); }
  /** Pixels per world unit at depth 1. */
  get focal() { return (this.height / 2) / Math.tan((this.fov * Math.PI) / 360); }

  position() {
    const cp = Math.cos(this.pitch);
    return new Vec3(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp).multiplyScalar(this.distance).add(this.target);
  }
  /** Camera axes: forward points at the target, right and up span the screen. */
  basis() {
    const forward = this.target.clone().sub(this.position()).normalize();
    const right = forward.clone().cross(new Vec3(0, 1, 0)).normalize();
    const up = right.clone().cross(forward).normalize();
    return { forward, right, up };
  }
  setDirection(direction: Vec3) {
    const d = direction.clone().normalize();
    this.yaw = Math.atan2(d.x, d.z);
    this.pitch = Math.asin(Math.max(-1, Math.min(1, d.y)));
  }
  resize(width: number, height: number) { this.width = Math.max(1, width); this.height = Math.max(1, height); }

  /** Screen position (CSS pixels) and depth of a world point. Points behind the camera give z <= 0. */
  projector() {
    const eye = this.position(), { forward, right, up } = this.basis(), f = this.focal, cx = this.width / 2 + this.offsetX, cy = this.height / 2 + this.offsetY;
    return (p: Vec3): Projected => {
      const dx = p.x - eye.x, dy = p.y - eye.y, dz = p.z - eye.z;
      const z = dx * forward.x + dy * forward.y + dz * forward.z;
      const s = f / Math.max(z, 1e-4);
      return { x: cx + (dx * right.x + dy * right.y + dz * right.z) * s, y: cy - (dx * up.x + dy * up.y + dz * up.z) * s, z, scale: s };
    };
  }
  /** World-space ray through a screen pixel. */
  ray(px: number, py: number) {
    const eye = this.position(), { forward, right, up } = this.basis(), f = this.focal;
    const dir = forward.clone().addScaledVector(right, (px - this.width / 2 - this.offsetX) / f).addScaledVector(up, -(py - this.height / 2 - this.offsetY) / f).normalize();
    return { origin: eye, direction: dir };
  }
  /** Where a screen pixel's ray meets the plane through `point` that faces the camera. */
  pointOnViewPlane(px: number, py: number, point: Vec3) {
    const { origin, direction } = this.ray(px, py), { forward } = this.basis();
    const denom = direction.dot(forward);
    if (Math.abs(denom) < 1e-6) return null;
    const t = point.clone().sub(origin).dot(forward) / denom;
    return t < 0 ? null : origin.clone().addScaledVector(direction, t);
  }
  /** Frames a set of spheres. `keepOrientation` leaves the viewing direction alone. */
  fit(spheres: { c: Vec3; r: number }[], keepOrientation: boolean, minDistance = 5, facing?: Vec3) {
    if (!spheres.length) { this.target.set(0, 0, 0); this.distance = Math.max(minDistance, 9); return; }
    const lo = new Vec3(Infinity, Infinity, Infinity), hi = new Vec3(-Infinity, -Infinity, -Infinity);
    for (const { c, r } of spheres) {
      lo.set(Math.min(lo.x, c.x - r), Math.min(lo.y, c.y - r), Math.min(lo.z, c.z - r));
      hi.set(Math.max(hi.x, c.x + r), Math.max(hi.y, c.y + r), Math.max(hi.z, c.z + r));
    }
    const size = hi.clone().sub(lo).length();
    const fov = (this.fov * Math.PI) / 180, effective = 2 * Math.atan(Math.tan(fov / 2) * Math.min(1, this.aspect));
    this.target.copy(lo).add(hi).multiplyScalar(0.5);
    this.distance = Math.max(minDistance, (size / (2 * Math.sin(effective / 2))) * 1.15);
    if (!keepOrientation) { this.setDirection(facing ?? new Vec3(0.25, 0.18, 1)); this.offsetX = this.offsetY = 0; }
  }
}

/**
 * A viewing direction that shows a molecule from its broadest side, tilted a little so depth is visible.
 * Flat molecules (rings, caffeine) would otherwise often start edge-on. Principal axes come from the atom spread.
 */
export function broadSideView(points: Vec3[]): Vec3 | undefined {
  if (points.length < 3) return undefined;
  const mean = points.reduce((m, p) => m.add(p), new Vec3()).multiplyScalar(1 / points.length);
  const cov = [0, 0, 0, 0, 0, 0]; // xx yy zz xy xz yz
  for (const p of points) { const d = p.clone().sub(mean); cov[0] += d.x * d.x; cov[1] += d.y * d.y; cov[2] += d.z * d.z; cov[3] += d.x * d.y; cov[4] += d.x * d.z; cov[5] += d.y * d.z; }
  const mul = (v: Vec3) => new Vec3(cov[0] * v.x + cov[3] * v.y + cov[4] * v.z, cov[3] * v.x + cov[1] * v.y + cov[5] * v.z, cov[4] * v.x + cov[5] * v.y + cov[2] * v.z);
  const power = (start: Vec3, avoid?: Vec3) => {
    let v = start.clone().normalize();
    for (let i = 0; i < 40; i++) {
      v = mul(v);
      if (avoid) v.addScaledVector(avoid, -v.dot(avoid));
      if (v.lengthSq() < 1e-12) return undefined;
      v.normalize();
    }
    return v;
  };
  const major = power(new Vec3(1, 0.37, 0.11));
  if (!major) return undefined;
  const second = power(new Vec3(0.2, 1, 0.53), major) ?? major.clone().cross(new Vec3(0, 1, 0)).normalize();
  const normal = major.clone().cross(second).normalize();
  if (normal.lengthSq() < 0.5) return undefined;
  if (normal.z < 0) normal.negate();
  // Tilt toward the two long axes so bonds sticking out of the plane stay visible.
  return normal.clone().addScaledVector(second, 0.32).addScaledVector(major, 0.2).normalize();
}
