/** Tiny 3D vector, with the handful of operations the molecule scenes need. Mutating methods return `this`. */
export class Vec3 {
  constructor(public x = 0, public y = 0, public z = 0) {}
  static from(v: readonly number[]) { return new Vec3(v[0], v[1], v[2]); }
  clone() { return new Vec3(this.x, this.y, this.z); }
  copy(v: Vec3) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
  set(x: number, y: number, z: number) { this.x = x; this.y = y; this.z = z; return this; }
  add(v: Vec3) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
  sub(v: Vec3) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
  multiplyScalar(s: number) { this.x *= s; this.y *= s; this.z *= s; return this; }
  addScaledVector(v: Vec3, s: number) { this.x += v.x * s; this.y += v.y * s; this.z += v.z * s; return this; }
  negate() { return this.multiplyScalar(-1); }
  dot(v: Vec3) { return this.x * v.x + this.y * v.y + this.z * v.z; }
  lengthSq() { return this.dot(this); }
  length() { return Math.sqrt(this.lengthSq()); }
  normalize() { const l = this.length() || 1; return this.multiplyScalar(1 / l); }
  setLength(l: number) { return this.normalize().multiplyScalar(l); }
  cross(v: Vec3) {
    const { x, y, z } = this;
    this.x = y * v.z - z * v.y; this.y = z * v.x - x * v.z; this.z = x * v.y - y * v.x;
    return this;
  }
  distanceTo(v: Vec3) { return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z); }
  distanceToSquared(v: Vec3) { return (this.x - v.x) ** 2 + (this.y - v.y) ** 2 + (this.z - v.z) ** 2; }
  angleTo(v: Vec3) {
    const d = Math.sqrt(this.lengthSq() * v.lengthSq());
    return d === 0 ? Math.PI / 2 : Math.acos(Math.max(-1, Math.min(1, this.dot(v) / d)));
  }
  /** Rotates about a unit axis (Rodrigues' formula). */
  applyAxisAngle(axis: Vec3, angle: number) {
    const c = Math.cos(angle), s = Math.sin(angle), k = axis.clone().cross(this), d = axis.dot(this) * (1 - c);
    return this.set(this.x * c + k.x * s + axis.x * d, this.y * c + k.y * s + axis.y * d, this.z * c + k.z * s + axis.z * d);
  }
  clampScalar(min: number, max: number) {
    return this.set(Math.min(max, Math.max(min, this.x)), Math.min(max, Math.max(min, this.y)), Math.min(max, Math.max(min, this.z)));
  }
  toArray(): [number, number, number] { return [this.x, this.y, this.z]; }
}
