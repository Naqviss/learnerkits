import { describe, expect, it } from "vitest";
import { OrbitCamera } from "@/lib/canvas3d/camera";
import { Vec3 } from "@/lib/canvas3d/vec";
import { directionsFor } from "@/components/subjects/chemistry/MolecularScene";

describe("canvas3d vectors", () => {
  it("rotates about an axis and measures angles", () => {
    const v = new Vec3(1, 0, 0).applyAxisAngle(new Vec3(0, 0, 1), Math.PI / 2);
    expect(v.x).toBeCloseTo(0); expect(v.y).toBeCloseTo(1);
    expect(new Vec3(1, 0, 0).angleTo(new Vec3(0, 1, 0))).toBeCloseTo(Math.PI / 2);
    expect(new Vec3(1, 0, 0).cross(new Vec3(0, 1, 0)).z).toBeCloseTo(1);
  });
  it("keeps the tetrahedral bond angle from the VSEPR table", () => {
    const [a, b] = directionsFor(4, 0, 109.5);
    expect(a.angleTo(b) * 180 / Math.PI).toBeCloseTo(109.47, 1);
  });
});

describe("OrbitCamera", () => {
  const camera = () => { const c = new OrbitCamera(40); c.resize(400, 600); c.distance = 10; c.yaw = 0.3; c.pitch = 0.2; return c; };
  it("puts the target at the centre of the screen", () => {
    const c = camera(), p = c.projector()(c.target);
    expect(p.x).toBeCloseTo(200); expect(p.y).toBeCloseTo(300); expect(p.z).toBeCloseTo(10);
  });
  it("makes nearer things bigger and keeps right on the right", () => {
    const c = camera(), project = c.projector(), { right, forward } = c.basis();
    const near = project(c.target.clone().addScaledVector(forward, -3)), far = project(c.target.clone().addScaledVector(forward, 3));
    expect(near.scale).toBeGreaterThan(far.scale);
    expect(project(c.target.clone().add(right)).x).toBeGreaterThan(200);
  });
  it("sends a ray back through the pixel a point projects to", () => {
    const c = camera(), point = new Vec3(1.2, -0.7, 0.4), p = c.projector()(point);
    const back = c.pointOnViewPlane(p.x, p.y, point)!;
    expect(back.distanceTo(point)).toBeLessThan(1e-6);
  });
  it("fits a molecule in view without changing direction when asked", () => {
    const c = camera(), yaw = c.yaw;
    c.fit([{ c: new Vec3(20, 0, 0), r: 1 }, { c: new Vec3(-20, 0, 0), r: 1 }], true);
    expect(c.yaw).toBe(yaw);
    expect(c.target.x).toBeCloseTo(0);
    const project = c.projector();
    for (const x of [-21, 21]) { const s = project(new Vec3(x, 0, 0)); expect(s.x).toBeGreaterThan(0); expect(s.x).toBeLessThan(400); }
  });
});

describe("broadSideView", () => {
  it("looks at a flat molecule face-on, not edge-on", async () => {
    const { broadSideView } = await import("@/lib/canvas3d/camera");
    // A ring lying in the x-z plane: its normal is the y axis, so the view should be mostly along y.
    const ring = Array.from({ length: 6 }, (_, i) => new Vec3(Math.cos(i * Math.PI / 3) * 1.4, 0, Math.sin(i * Math.PI / 3) * 1.4));
    const view = broadSideView(ring)!;
    expect(Math.abs(view.y)).toBeGreaterThan(0.85);
  });
  it("gives no preference for fewer than three atoms", async () => {
    const { broadSideView } = await import("@/lib/canvas3d/camera");
    expect(broadSideView([new Vec3(), new Vec3(1, 0, 0)])).toBeUndefined();
  });
});
