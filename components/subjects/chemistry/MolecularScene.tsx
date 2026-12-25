"use client";

import { useEffect, useRef, useState } from "react";
import { Vec3 } from "@/lib/canvas3d/vec";
import { Stage, hex, pixelRatioFor } from "@/lib/canvas3d/stage";
import { Controls } from "@/lib/canvas3d/controls";
import { moleculeName, molecules, phase } from "@/lib/simulations/chemistry/model";
import type { SolidStructure } from "@/lib/simulations/chemistry/solidStructures";
import { bondLengths } from "@/lib/simulations/chemistry/bondLengths";
import { BuilderIcon } from "./builder/BuilderIcon";
import { loadSettings, prefersReducedMotion, renderProfile } from "@/lib/settings/storage";

export type Attachment = { atom: string; order: number };
export const atomColors: Record<string, number> = {
  H: 0xe9f2fa, O: 0xf05d70, C: 0x65788e, N: 0x6388ff, F: 0x8cdb95, B: 0xf2bd82,
  Al: 0xc9c2d6, Si: 0xe0c98f, P: 0xffab5e, S: 0xf5db6b, Cl: 0x5fd97a, Ga: 0xd9a8a8, Ge: 0x9fc2c2,
  As: 0xc9a0e0, Se: 0xffb870, Br: 0xb5544f, Sn: 0x8fa3a3, Sb: 0xb98fd1, Te: 0xd9b25e, I: 0xa15fc2, Xe: 0x6bc4d1,
  Be: 0x9fd67f, Mg: 0x7fbf7f, Ti: 0xc7ccd6, Zn: 0x9a9fd6, Cd: 0xf0d9a1, Hg: 0xc7c7dc, Pb: 0x7a7d87,
  Mo: 0x7fc2c2, W: 0x5fa3c9, U: 0x6f9fd1, Nb: 0x8fd1c9, Mn: 0xb583a8, Cr: 0x6f93d1,
  Na: 0xffbd69, Cu: 0xc9805d, Cs: 0xa678c5,
};

type CrystalPoint = { element: string; position: Vec3 };
type StructureGeometry = { atoms: CrystalPoint[]; bonds: [number, number, number][] };

function structureGeometry(structure: SolidStructure): StructureGeometry {
  const atoms: CrystalPoint[] = [], bonds: [number, number, number][] = [];
  const add = (element: string, x: number, y: number, z: number) => atoms.push({ element, position: new Vec3(x, y, z) });
  const edge = (a: number, b: number, order = 1) => { if (a !== b && !bonds.some(([x, y]) => x === a && y === b || x === b && y === a)) bonds.push([a, b, order]); };
  if (structure.layout === "rocksalt") {
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      add((x + y + z) % 2 === 0 ? structure.elements[0] : structure.elements[1], x * .85, y * .85, z * .85);
    }
  } else if (structure.layout === "cesium-chloride") {
    for (const x of [-1.15, 1.15]) for (const y of [-1.15, 1.15]) for (const z of [-1.15, 1.15]) add(structure.elements[0], x, y, z);
    add(structure.elements[1], 0, 0, 0);
  } else if (["fcc", "bcc"].includes(structure.layout)) {
    for (const x of [-1.35, 1.35]) for (const y of [-1.35, 1.35]) for (const z of [-1.35, 1.35]) add(structure.elements[0], x, y, z);
    if (structure.layout === "bcc") add(structure.elements[0], 0, 0, 0);
    else {
      for (const [axis, a, b] of [[0, 1, 2], [1, 0, 2], [2, 0, 1]]) {
        for (const signA of [-1, 1]) for (const signB of [-1, 1]) {
          const p = [0, 0, 0]; p[axis] = 0; p[a] = signA * 1.35; p[b] = signB * 1.35; add(structure.elements[0], p[0], p[1], p[2]);
        }
      }
    }
  } else if (structure.layout === "hcp") {
    for (let layer = 0; layer < 3; layer++) for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) {
      if (Math.abs(q + r) > 2) continue;
      const offset = layer % 2 ? .5 : 0;
      add(structure.elements[0], (q + r / 2 + offset) * .84, layer * .72, r * .73);
    }
  } else if (structure.layout === "diamond" || structure.layout === "silica") {
    const sites = [[0,0,0],[0,.5,.5],[.5,0,.5],[.5,.5,0]];
    for (let x = -1; x <= 0; x++) for (let y = -1; y <= 0; y++) for (let z = -1; z <= 0; z++) for (const [sx, sy, sz] of sites) {
      const base = [x + sx, y + sy, z + sz];
      for (const [bx, by, bz] of [[0,0,0],[.25,.25,.25]]) {
        add(structure.elements[0], (base[0]+bx)*2.6, (base[1]+by)*2.6, (base[2]+bz)*2.6);
      }
    }
    const networkAtoms = atoms.slice();
    const maxDistance = .44 * 2.6;
    for (let a = 0; a < networkAtoms.length; a++) for (let b = a + 1; b < networkAtoms.length; b++) {
      if (networkAtoms[a].position.distanceTo(networkAtoms[b].position) > maxDistance) continue;
      if (structure.layout === "diamond") edge(a, b);
      else {
        const midpoint = networkAtoms[a].position.clone().add(networkAtoms[b].position).multiplyScalar(.5);
        const oxygen = atoms.length; atoms.push({ element: structure.elements[1], position: midpoint });
        edge(a, oxygen); edge(b, oxygen);
      }
    }
    const center = new Vec3(); atoms.forEach(({ position }) => center.add(position)); center.multiplyScalar(1 / atoms.length); atoms.forEach(({ position }) => position.sub(center));
  } else if (structure.layout === "graphite" || structure.layout === "graphene") {
    const layers = structure.layout === "graphite" ? 3 : 1;
    const nodeMap = new Map<string, number>();
    const radius = .55;
    for (let layer = 0; layer < layers; layer++) for (let col = -2; col <= 2; col++) for (let row = -2; row <= 2; row++) {
      const cx = 1.5 * radius * col, cz = Math.sqrt(3) * radius * (row + (col & 1) * .5);
      const ring: number[] = [];
      for (let side = 0; side < 6; side++) {
        const angle = (side * 60) * Math.PI / 180;
        const px = cx + radius * Math.cos(angle), pz = cz + radius * Math.sin(angle);
        const key = `${Math.round(px*100)}:${Math.round(pz*100)}`;
        let index = nodeMap.get(key);
        if (index === undefined) { index = atoms.length; nodeMap.set(key, index); add(structure.elements[0], px, layer * .62, pz); }
        ring.push(index);
      }
      for (let side = 0; side < 6; side++) edge(ring[side], ring[(side+1)%6]);
    }
  } else if (structure.layout === "fullerene") {
    const indices: number[] = [];
    const count = 60, golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < count; i++) {
      const y = 1 - (i / (count - 1)) * 2, radius = Math.sqrt(1 - y*y), theta = golden * i;
      indices.push(atoms.length); add("C", Math.cos(theta)*radius*1.8, y*1.8, Math.sin(theta)*radius*1.8);
    }
    const pairs = new Set<string>();
    for (const i of indices) {
      const nearest = indices.filter(j => j !== i).map(j => ({ j, d: atoms[i].position.distanceToSquared(atoms[j].position) })).sort((a,b)=>a.d-b.d).slice(0,3);
      for (const { j } of nearest) { const key = [i,j].sort((a,b)=>a-b).join(":"); if (!pairs.has(key)) { pairs.add(key); edge(i,j); } }
    }
  } else if (structure.layout === "diatomic" || structure.layout === "ice" || structure.layout === "dry-ice") {
    const centers = [-1.8, 0, 1.8];
    for (const x of centers) for (const z of centers) {
      const y = (x === 0 ? -.8 : .8);
      if (structure.layout === "diatomic") {
        const a = atoms.length; add("I", x, y, z-.4); add("I", x, y, z+.4); edge(a,a+1);
      } else if (structure.layout === "ice") {
        const a = atoms.length; add("O", x, y, z); add("H", x-.28, y, z-.34); add("H", x+.28, y, z-.34); edge(a,a+1); edge(a,a+2);
      } else {
        const a = atoms.length; add("C", x, y, z); add("O", x, y, z-.48); add("O", x, y, z+.48); edge(a,a+1,2); edge(a,a+2,2);
      }
    }
  }
  return { atoms, bonds };
}

// Generic VSEPR direction table: given bonding domains (`count`) and lone pairs (`lone`),
// returns unit vectors for the bonding directions. Lone pairs are removed from the front of
// each domain-count's canonical position list, in the order real molecules prefer them
// (equatorial-first for 5 domains; a trans pair for the second lone pair at 6 domains) —
// this reproduces the correct idealized geometry for every AXnEm combination up to 6 domains.
export function directionsFor(count: number, lone: number, angleDeg: number): Vec3[] {
  const domains = count + lone;
  const rad = angleDeg * Math.PI / 180;
  if (domains <= 2) return [new Vec3(-1, 0, 0), new Vec3(1, 0, 0)].slice(0, count);
  if (domains === 3) {
    if (lone === 0) return [0, 1, 2].map(i => new Vec3(Math.cos(i * 2 * Math.PI / 3), Math.sin(i * 2 * Math.PI / 3), 0));
    return [-1, 1].map(sign => new Vec3(sign * Math.sin(rad / 2), -Math.cos(rad / 2), 0));
  }
  if (domains === 4) {
    if (lone === 0) return [[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]].map(p => new Vec3(...(p as [number,number,number])).normalize());
    if (lone === 1) {
      const vertical = Math.sqrt(Math.max(0, (Math.cos(rad) + .5) / 1.5));
      const radius = Math.sqrt(Math.max(0, 1 - vertical ** 2));
      return [0, 1, 2].map(i => new Vec3(radius * Math.cos(i * 2 * Math.PI / 3), -vertical, radius * Math.sin(i * 2 * Math.PI / 3)));
    }
    return [-1, 1].map(sign => new Vec3(sign * Math.sin(rad / 2), -Math.cos(rad / 2), 0));
  }
  if (domains === 5) {
    const equatorial = [0, 1, 2].map(i => new Vec3(Math.cos(i * 2 * Math.PI / 3), 0, Math.sin(i * 2 * Math.PI / 3)));
    const axial = [new Vec3(0, 1, 0), new Vec3(0, -1, 0)];
    return [...equatorial, ...axial].slice(lone, lone + count);
  }
  // domains === 6 (octahedral family): drop `lone` positions, taking the second lone pair
  // from the opposite (trans) side of the first so two lone pairs always end up square planar.
  const oct = [new Vec3(1,0,0), new Vec3(-1,0,0), new Vec3(0,1,0), new Vec3(0,-1,0), new Vec3(0,0,1), new Vec3(0,0,-1)];
  return oct.slice(lone, lone + count);
}

// Lone-pair directions for 5- and 6-domain centers: the positions directionsFor leaves empty.
// Smaller centers keep their lone pairs on top, opposite the downward-pointing bonds.
function loneDirectionsFor(count: number, lone: number): Vec3[] | undefined {
  const domains = count + lone;
  if (domains === 5) return [...[0, 1, 2].map(i => new Vec3(Math.cos(i * 2 * Math.PI / 3), 0, Math.sin(i * 2 * Math.PI / 3))), new Vec3(0, 1, 0), new Vec3(0, -1, 0)].slice(0, lone);
  if (domains === 6) return [new Vec3(1,0,0), new Vec3(-1,0,0), new Vec3(0,1,0), new Vec3(0,-1,0), new Vec3(0,0,1), new Vec3(0,0,-1)].slice(0, lone);
  return undefined;
}

// Which bond pairs to mark with an angle arc, and the label for each. Molecules with up to four
// domains show their data angle; larger ones show the ideal 90°/120° pair, marked "<" when lone
// pairs compress it (except shapes such as square planar and linear that stay ideal by symmetry).
function anglePairs(directions: Vec3[], m: typeof molecules[number]) {
  const domains = m.count + m.lone;
  const pairs: [number, number, number][] = [];
  directions.forEach((a, i) => directions.slice(i + 1).forEach((b, k) => pairs.push([i, i + 1 + k, Math.round(a.angleTo(b) * 180 / Math.PI)])));
  if (!pairs.length) return [];
  const compressed = m.lone > 0 && !["Square planar", "Linear"].includes(m.shape);
  const label = (ideal: number) => `${compressed ? "<" : ""}${ideal}°`;
  if (domains <= 4) return [{ pair: pairs[0], text: `${m.angle}°` }];
  const pick = (target: number) => pairs.find(([, , angle]) => Math.abs(angle - target) < 2);
  return [120, 90, 180].map((target) => ({ target, found: pick(target) }))
    .filter((item): item is { target: number; found: [number, number, number] } => item.found !== undefined)
    .filter((item, index, all) => item.target !== 180 || all.length === 1)
    .map(({ target, found }) => ({ pair: found, text: target === 180 ? "180°" : label(target) }));
}

type Ball = { symbol: string; pos: Vec3; r: number; label: boolean };
type Rod = { a: Vec3; b: Vec3; r: number; ra: number; rb: number };
const INITIAL_VIEW = { yaw: Math.atan2(3.1, 9.4), pitch: Math.asin(2.2 / Math.hypot(3.1, 2.2, 9.4)), distance: Math.hypot(3.1, 2.2, 9.4) };

export function MolecularScene({ molecule = 0, attachments, matter, structure, temperature = 25, paused, resetKey, onElementSelect, rotateByDefault = false }: { rotateByDefault?: boolean; onElementSelect?: (symbol: string) => void; molecule?: number; attachments?: Attachment[]; matter?: boolean; structure?: SolidStructure; temperature?: number; paused: boolean; resetKey: number }) {
  const host = useRef<HTMLDivElement>(null);
  const [autoRotate, setAutoRotate] = useState(rotateByDefault);
  const [showLonePairs, setShowLonePairs] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [showAngles, setShowAngles] = useState(true);
  const [showLengths, setShowLengths] = useState(true);
  const live = useRef({ paused, temperature, autoRotate });
  live.current = { paused, temperature, autoRotate };
  const cameraControls = useRef<{ zoomBy: (factor: number) => void; reset: () => void } | null>(null);
  const [failed, setFailed] = useState(false);
  const attached = attachments?.map(a => `${a.atom}:${a.order}`).join(",");
  const canShowLonePairs = !matter && !structure && attachments === undefined;
  const zoomBy = (factor: number) => cameraControls.current?.zoomBy(factor);

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    const canvas = document.createElement("canvas");
    if (!canvas.getContext) { setFailed(true); return; }
    setFailed(false);
    const settings = loadSettings(), profile = renderProfile(settings.quality);
    const reduced = prefersReducedMotion(settings);
    const stage = new Stage(canvas, 40, pixelRatioFor(settings.quality));
    stage.simple = settings.quality === "low";
    container.appendChild(canvas);
    const camera = stage.camera;
    const reset = () => { camera.yaw = INITIAL_VIEW.yaw; camera.pitch = INITIAL_VIEW.pitch; camera.distance = INITIAL_VIEW.distance; camera.target.set(0, 0, 0); camera.offsetX = camera.offsetY = 0; controls.stop(); dirty = true; }; // A three-quarter view keeps out-of-plane bonds visible.
    let dirty = true;
    stage.onInvalidate = () => { dirty = true; };
    const controls = new Controls(canvas, camera, { pan: false, wheelZoom: false /* normal page scrolling works over the stage */, minDistance: 6, maxDistance: 18, autoRotateSpeed: 2.4, onChange: () => { dirty = true; } });
    controls.inertia = true;
    reset();
    cameraControls.current = { zoomBy: (f) => controls.zoomBy(f), reset };

    const balls: Ball[] = [], rods: Rod[] = [], extras: ((s: Stage) => void)[] = [];
    const particles: Ball[] = [];
    const bondColor = hex(0xabc1d3);
    const atom = (element: string, pos: Vec3, radius: number, labelAtom = true) => {
      const ball: Ball = { symbol: element, pos: pos.clone(), r: radius, label: !matter && showLabels && labelAtom };
      balls.push(ball);
      return ball;
    };
    const bond = (end: Vec3, order: number) => {
      for (let j = 0; j < order; j++) { const off = new Vec3(0, 0, (j - (order - 1) / 2) * .2); rods.push({ a: off.clone(), b: end.clone().add(off), r: .065, ra: 0, rb: 0 }); }
    };
    const connect = (start: Vec3, end: Vec3, order = 1) => {
      const delta = end.clone().sub(start), distance = delta.length();
      const perpendicular = delta.clone().cross(Math.abs(delta.y) < distance * .9 ? new Vec3(0, 1, 0) : new Vec3(1, 0, 0)).normalize();
      for (let j = 0; j < order; j++) { const off = perpendicular.clone().multiplyScalar((j - (order - 1) / 2) * .14); rods.push({ a: start.clone().add(off), b: end.clone().add(off), r: .045, ra: 0, rb: 0 }); }
    };
    const perpendicularTo = (d: Vec3) => d.clone().cross(Math.abs(d.z) < .9 ? new Vec3(0, 0, 1) : new Vec3(0, 1, 0)).normalize();
    if (matter) {
      const box = [-3, 3].flatMap((x) => [-2, 2].flatMap((y) => [-1.5, 1.5].map((z) => new Vec3(x, y, z))));
      const edge = (i: number, j: number) => extras.push((s) => s.line([box[i], box[j]], "#89a5cf", 1, { alpha: .5 }));
      for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) { const d = (i ^ j); if (d === 1 || d === 2 || d === 4) edge(i, j); }
      for (let i = 0; i < 64; i++) particles.push(atom("O", new Vec3(), .14));
    } else if (structure) {
      const geometry = structureGeometry(structure);
      geometry.bonds.forEach(([a, b, order]) => connect(geometry.atoms[a].position, geometry.atoms[b].position, order));
      geometry.atoms.forEach(({ element, position }, i) => atom(element, position, structure.elements.length > 1 && structure.family.includes("ionic") ? .31 : .22, i < 22));
    } else {
      const m = molecules[molecule];
      atom(m.center, new Vec3(), .56);
      const directions = directionsFor(m.count, m.lone, m.angle);
      const items = attached === undefined ? directions.map(() => ({ atom: m.outer, order: m.order })) : attached ? attached.split(",").map(s => ({ atom: s.split(":")[0], order: Number(s.split(":")[1]) })) : [];
      items.forEach((item, i) => { const end = directions[i]?.clone().multiplyScalar(2); if (!end) return; bond(end, item.order); atom(item.atom, end, item.atom === "H" ? .34 : .48); });
      // Measured bond lengths (pm) beside a bond; axial and equatorial bonds are labeled separately.
      const length = bondLengths[m.formula];
      if (attachments === undefined && showLengths && length) {
        const oppositeLone = loneDirectionsFor(m.count, m.lone)?.map(d => d.clone().negate());
        const isAxial = (d: Vec3) => m.count + m.lone === 6 ? !!oppositeLone?.some(o => o.distanceTo(d) < .01) : Math.abs(d.y) > .9;
        const marks: [Vec3 | undefined, string][] = length.pm !== undefined
          ? [[directions[0], `${length.pm} pm`]]
          : [[directions.find(isAxial), `${length.axial} pm`], [directions.find(d => !isAxial(d)), `${length.equatorial} pm`]];
        for (const [direction, text] of marks) {
          if (!direction) continue;
          // Offset sideways from the bond so the label does not sit on the rod.
          const at = direction.clone().multiplyScalar(1.25).addScaledVector(perpendicularTo(direction), .38);
          extras.push((s) => s.text(at, text, "#9fe3ff", .26));
        }
      }
      // Bond-angle arcs drawn between bonded pairs, with the value at the arc's midpoint.
      if (attachments === undefined && showAngles) for (const { pair: [i, j], text } of anglePairs(directions, m)) {
        const a = directions[i], b = directions[j], angle = a.angleTo(b);
        let axis = a.clone().cross(b);
        if (axis.lengthSq() < 1e-6) axis = a.clone().cross(Math.abs(a.y) < .9 ? new Vec3(0, 1, 0) : new Vec3(0, 0, 1));
        axis.normalize();
        const points = Array.from({ length: 33 }, (_, k) => a.clone().applyAxisAngle(axis, angle * k / 32).multiplyScalar(1.05));
        const mid = a.clone().applyAxisAngle(axis, angle / 2).multiplyScalar(1.55);
        extras.push((s) => { s.line(points, "#ffc857", 2, { front: true }); s.text(mid, text, "#ffd479", .34); });
      }
      const loneDirections = loneDirectionsFor(m.count, m.lone);
      if (attachments === undefined && showLonePairs) for (let i = 0; i < m.lone; i++) {
        const direction = loneDirections?.[i];
        const dir = direction ?? new Vec3(0, 1, 0);
        const centre = direction ? direction.clone().multiplyScalar(1.15) : new Vec3((i - (m.lone - 1) / 2) * 1.2, 1.1, -.3);
        extras.push((s) => s.lobe(centre, dir, .8, .43, "#d2acff", .25));
        // The electron pair sits across the lobe, perpendicular to its long axis.
        const axis = new Vec3(0, 1, 0).cross(dir), across = new Vec3(1, 0, 0);
        if (axis.lengthSq() > 1e-8) across.applyAxisAngle(axis.normalize(), new Vec3(0, 1, 0).angleTo(dir));
        for (const dx of [-.12, .12]) { const at = centre.clone().addScaledVector(across, dx); extras.push((s) => s.sphere(undefined, at, .07, "#d5a9ff")); }
      }
    }

    // Each bond starts at the surface of the ball it belongs to, so find the radius of the atom at each end.
    const radiusAt = (p: Vec3) => balls.reduce((best, ball) => { const d = ball.pos.distanceTo(p); return d < best.d ? { d, r: ball.r } : best; }, { d: Infinity, r: 0 }).r;
    for (const rod of rods) { rod.ra = radiusAt(rod.a); rod.rb = radiusAt(rod.b); }

    const draw = () => {
      stage.begin();
      for (const e of extras) e(stage);
      for (const r of rods) stage.bond(undefined, r.a, r.b, r.r, bondColor, r.ra, r.rb);
      for (const b of balls) stage.sphere(onElementSelect ? b.symbol : undefined, b.pos, b.r, hex(atomColors[b.symbol] ?? atomColors.H), { label: b.label ? b.symbol : undefined });
      stage.end();
    };

    const events = new AbortController();
    if (onElementSelect) {
      let tap: { id: number; x: number; y: number } | null = null;
      const options = { signal: events.signal };
      canvas.addEventListener("pointerdown", (event) => {
        tap = event.isPrimary && event.button === 0
          ? { id: event.pointerId, x: event.clientX, y: event.clientY } : null;
      }, options);
      canvas.addEventListener("pointermove", (event) => {
        if (tap && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) > 6) tap = null;
      }, options);
      canvas.addEventListener("pointercancel", () => { tap = null; }, options);
      canvas.addEventListener("pointerup", (event) => {
        const start = tap;
        tap = null;
        if (!start || start.id !== event.pointerId || Math.hypot(event.clientX - start.x, event.clientY - start.y) > 6) return;
        const rect = canvas.getBoundingClientRect();
        const hit = stage.pick(event.clientX - rect.left, event.clientY - rect.top, event.pointerType !== "mouse");
        if (typeof hit?.atom === "string") onElementSelect(hit.atom);
      }, options);
    }
    let visible = true;
    const seen = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) dirty = true; });
    seen.observe(container);
    const resize = () => { stage.resize(container.clientWidth, container.clientHeight); dirty = true; };
    const observer = new ResizeObserver(resize); observer.observe(container); resize();
    let raf = 0, clock = 0, last = performance.now();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      if (!visible || document.hidden) return;
      if (!live.current.paused && !reduced) clock += dt;
      let animating = false;
      if (matter && !live.current.paused && !reduced) {
        animating = true;
        const state = phase(live.current.temperature), speed = Math.sqrt((live.current.temperature + 273.15) / 298);
        particles.forEach((p, i) => {
          const seed = i * 2.39996;
          if (state === "Solid") p.pos.set((i % 8 - 3.5) * .48 + Math.sin(clock * 8 + seed) * .025, -1.5 + Math.floor(i / 16) * .42 + Math.cos(clock * 8 + seed) * .025, (Math.floor(i / 8) % 2 - .5) * .55);
          else if (state === "Liquid") p.pos.set(Math.sin(seed + clock * .55 * speed) * 2.5, -1.6 + (Math.sin(seed * 3 + clock * speed) + 1) * .55, Math.cos(seed * 2 + clock * .4) * 1.15);
          else { const bounce = (v: number, span: number) => Math.abs(((v % (4 * span)) + 4 * span) % (4 * span) - 2 * span) - span; p.pos.set(bounce(seed + clock * speed * 1.9, 2.7), bounce(seed * 2 + clock * speed * 1.3, 1.7), bounce(seed * 3 + clock * speed, 1.2)); }
        });
      }
      controls.autoRotate = live.current.autoRotate && !live.current.paused && !reduced;
      if (controls.update(dt)) animating = true;
      if (animating || dirty) { dirty = false; draw(); }
    };
    raf = requestAnimationFrame(frame);
    return () => { events.abort(); cancelAnimationFrame(raf); observer.disconnect(); seen.disconnect(); controls.dispose(); cameraControls.current = null; canvas.remove(); };
  // Rebuild geometry only for a changed molecule/build, not for temperature, playback, or the auto-rotate toggle.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [molecule, attached, matter, structure, resetKey, showLonePairs, showLabels, showAngles, showLengths, onElementSelect]);
  const current = molecules[molecule];
  return <div className="chemMolecular"><div className="chemWebgl" ref={host} role="img" aria-label={matter ? `Water particles: ${phase(temperature)}` : structure ? `${structure.name}, ${structure.family}: ${structure.note}` : `${current.formula} (${moleculeName(current.formula)}) molecular model`} />{!matter && <div className="chemMoleculeCard" aria-hidden="true"><strong>{structure?.formula ?? current.formula}</strong><span>{structure ? `${structure.name} · ${structure.family}` : moleculeName(current.formula)}</span>{structure && <><small>{structure.note}</small><small>Reference distances: {structure.distances.join(" · ")}</small><small>Reference values; model not to scale.</small></>}</div>}{failed && <p className="chemRenderFallback">3D rendering is unavailable on this device. The controls, molecular data, and mission still work.</p>}<div className="chemOrbitBar"><span>Drag to rotate · touch to explore</span><div className="chemZoomGroup"><button aria-pressed={autoRotate} onClick={() => setAutoRotate(v => !v)}>Rotate</button>{canShowLonePairs && <button aria-pressed={showLonePairs} onClick={() => setShowLonePairs(v => !v)}>Lone pairs</button>}{!matter && <button aria-pressed={showLabels} onClick={() => setShowLabels(v => !v)}>Labels</button>}{canShowLonePairs && <button aria-pressed={showAngles} onClick={() => setShowAngles(v => !v)}>Angles</button>}{canShowLonePairs && bondLengths[current.formula] && <button aria-pressed={showLengths} onClick={() => setShowLengths(v => !v)}>Lengths</button>}</div></div><div className="stageFabs"><button className="stageFab" onClick={() => zoomBy(1 / 1.2)} aria-label="Zoom in"><BuilderIcon name="zoomIn" /></button><button className="stageFab" onClick={() => zoomBy(1.2)} aria-label="Zoom out"><BuilderIcon name="zoomOut" /></button><button className="stageFab" onClick={() => cameraControls.current?.reset()} aria-label="Reset view"><BuilderIcon name="fit" /></button></div></div>;
}
