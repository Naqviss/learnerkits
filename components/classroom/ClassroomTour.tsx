"use client";

import { useEffect, useRef, useState } from "react";
import type * as THREE from "three";
import sales from "../exam-prep/sales.module.css";
import styles from "./teacherSales.module.css";

const stages = [
  { label: "Class", heading: "Welcome, Year 10", lines: ["Physics classroom", "Join code   PHY10A"], copy: "Invite students with one class code. Everyone gets the same place to find lessons and assignments." },
  { label: "Lesson", heading: "Forces & motion", lines: ["01   Predict the outcome", "02   Test it in the force lab"], copy: "Teach from an editable subject kit, with a timed outline, a worksheet and a simulation for the topic." },
  { label: "Exam", heading: "End-of-unit paper", lines: ["A   Multiple choice", "B   Show your reasoning"], copy: "Combine question-bank items with your own questions. Assign the paper to your class with a due date." },
  { label: "Results", heading: "Class results", lines: ["Forces       80% correct", "Motion       50% correct"], copy: "Review automatic multiple-choice marks and score written answers yourself. In this example, motion is the topic to revisit." },
];

function buildRoom(T: typeof THREE, host: HTMLElement) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);
  const scene = new T.Scene();
  const room = new T.Group();
  // Broad floor bounce keeps chair backs and the undersides of desks legible.
  scene.add(room, new T.HemisphereLight(0xfffaf2, 0xe2e7ee, 2.45));
  const frontFill = new T.DirectionalLight(0xf3f8ff, 1.7);
  frontFill.position.set(6, 4, 8);
  scene.add(frontFill);
  const sun = new T.DirectionalLight(0xffedd0, 2.4);
  sun.position.set(-5, 4.6, 2.8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: .1, far: 18 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = .015;
  scene.add(sun);
  const camera = new T.OrthographicCamera(-5,5,4,-4,.1,60);
  camera.position.set(7,6.6,10);
  camera.lookAt(0,1,0);
  function block(x:number,y:number,z:number,w:number,h:number,d:number,color:number) {
    const mesh = new T.Mesh(new T.BoxGeometry(w,h,d), new T.MeshStandardMaterial({color}));
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.position.set(x,y,z);
    room.add(mesh);
    return mesh;
  }
  // Canvas grain follows the long edge of each desktop.
  const grain = document.createElement("canvas");
  grain.width = 512;
  grain.height = 128;
  const brush = grain.getContext("2d")!;
  brush.fillStyle = "#cda475";
  brush.fillRect(0, 0, 512, 128);
  for (let y = 0; y < 128; y += 1.5) {
    brush.strokeStyle = y % 3 === 0 ? "#976d4b48" : "#f5d7a954";
    brush.beginPath();
    brush.moveTo(0, y);
    brush.bezierCurveTo(140, y + Math.sin(y) * 5, 280, y - 4, 512, y + 1);
    brush.stroke();
  }
  const oak = new T.CanvasTexture(grain);
  oak.colorSpace = T.SRGBColorSpace;
  block(0, -.12, 0, 6, .26, 4.8, 0x495461);
  block(0, .035, 0, 5.96, .07, 4.76, 0xc1bbb0);
  for (let x = -2; x <= 2; x++) block(x, .071, 0, .012, .003, 4.75, 0x9e9a92);
  for (let z = -2; z <= 2; z++) block(0, .071, z, 5.94, .003, .012, 0x9e9a92);
  block(0, 1.48, -2.32, 6, 2.92, .14, 0xe6ded0);
  block(0, .14, -2.22, 5.86, .15, .08, 0x798581);
  // Openings in the cutaway wall let the directional light fall across the desks.
  block(-2.91, .53, 0, .14, .98, 4.68, 0xd9d8ca);
  block(-2.91, 2.76, 0, .14, .36, 4.68, 0xeae5d9);
  for (const z of [-2.23, -.75, .75, 2.23]) block(-2.91, 1.8, z, .15, 1.6, .14, 0xe9e5d9);
  for (const z of [-1.5, 0, 1.5]) {
    const glass = block(-2.92, 1.8, z, .025, 1.56, 1.4, 0xa2dcf2);
    glass.material.transparent = true;
    glass.material.opacity = .26;
    glass.castShadow = false;
    block(-2.88, 1.92, z, .08, .045, 1.4, 0xf3f1eb);
  }
  block(-2.82, 1.02, 0, .34, .08, 4.65, 0xd5c3a9);
  block(0,1.83,-2.19,4.4,1.76,.15,0xb4bbb8);
  block(0,.99,-2.04,4.35,.05,.18,0x808f92);
  block(.74,1.04,-2.02,.21,.05,.045,0xf0ebdb);
  block(1.47,1.05,-2.03,.27,.08,.1,0x6e5c51);
  const clock = new T.Mesh(new T.CylinderGeometry(.245,.245,.07,40), new T.MeshStandardMaterial({color:0xfff9ec}));
  clock.rotation.x = Math.PI / 2;
  clock.position.set(2.54,2.48,-2.17);
  room.add(clock);
  for (let tick=0; tick<12; tick++) {
    const angle=tick*Math.PI/6;
    block(2.54+.19*Math.sin(angle),2.48+.19*Math.cos(angle),-2.125,.015,.035,.01,0x30383d).rotation.z=-angle;
  }
  block(2.54,2.55,-2.11,.018,.15,.01,0x30383d);
  block(2.59,2.51,-2.11,.12,.018,.01,0x30383d).rotation.z=.52;
  // Wall-mounted diffusers light the desk rows from inside the room.
  for (const x of [-1.45, 1.45]) {
    block(x, 2.82, -2.17, 1.08, .1, .16, 0x969fa2);
    const diffuser = block(x, 2.8, -2.07, 1, .065, .07, 0xfff6dd);
    diffuser.material.emissive.setHex(0xffe6be);
    diffuser.material.emissiveIntensity = 1.1;
    const lamp = new T.PointLight(0xffecd3, 5, 7);
    lamp.position.set(x, 2.73, -1.92);
    room.add(lamp);
  }
  const board = document.createElement("canvas");
  board.width=880; board.height=352;
  const texture=new T.CanvasTexture(board);
  texture.colorSpace=T.SRGBColorSpace;
  const screen=new T.Mesh(new T.PlaneGeometry(4.2,1.58),new T.MeshBasicMaterial({map:texture}));
  screen.position.set(0,1.83,-2.10);
  room.add(screen);
  for(const x of [-1.65,0,1.65]) for(const z of [-.55,1.05]) {
    const desktop = block(x,.77,z,1.12,.065,.64,0xffffff);
    desktop.material.map = oak;
    for (const dx of [-.46,.46]) for (const dz of [-.23,.23]) {
      const leg = block(x+dx,.41,z+dz,.038,.68,.038,0x58616a);
      leg.material.metalness = .45;
    }
    block(x,.67,z-.22,.97,.11,.04,0x6d7680);
    const seatZ = z + .51 + .035 * Math.sin(x + z);
    block(x,.46,seatZ,.46,.055,.4,0x518597);
    block(x,.69,seatZ+.18,.46,.27,.048,0x6193a2).rotation.x=.13;
    for (const dx of [-.18,.18]) {
      block(x+dx,.26,seatZ-.14,.035,.37,.035,0x616c71);
      block(x+dx,.44,seatZ+.15,.035,.73,.035,0x616c71);
    }
    const book = block(x-.2,.82,z,.28,.035,.36,0xf6eedb);
    const cover = block(x-.2,.844,z,.286,.012,.362,x===0?0x9a5447:0x52748f);
    book.rotation.y = cover.rotation.y = .12*Math.cos(x+z);
    block(x+.16,.815,z+.02,.018,.018,.24,0xcda14d).rotation.y=.3;
  }
  const bounds = new T.Box3().setFromObject(room);
  const corners: THREE.Vector3[] = [];
  for (const x of [bounds.min.x, bounds.max.x])
    for (const y of [bounds.min.y, bounds.max.y])
      for (const z of [bounds.min.z, bounds.max.z])
        corners.push(new T.Vector3(x, y, z));
  const viewBounds = new T.Box3();
  const point = new T.Vector3();
  camera.updateMatrixWorld();
  let aspect = 1;
  function renderRoom() {
    room.updateMatrixWorld();
    viewBounds.makeEmpty();
    for (const corner of corners) {
      point.copy(corner).applyMatrix4(room.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
      viewBounds.expandByPoint(point);
    }
    const { min, max } = viewBounds;
    const centerX = (min.x + max.x) / 2;
    const centerY = (min.y + max.y) / 2;
    const halfHeight = .55 * Math.max(max.y - min.y, (max.x - min.x) / aspect);
    camera.left = centerX - halfHeight * aspect;
    camera.right = centerX + halfHeight * aspect;
    camera.top = centerY + halfHeight;
    camera.bottom = centerY - halfHeight;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  const resize = new ResizeObserver(() => {
    const width = host.clientWidth, height = host.clientHeight;
    if (!width || !height) return;
    aspect = width / height;
    renderer.setSize(width, height, false);
    renderRoom();
  });
  resize.observe(host);
  let frame=0;
  return {
    show(index:number) {
      const ctx=board.getContext("2d")!;
      const stage=stages[index];
      ctx.fillStyle="#123d48";ctx.fillRect(0,0,880,352);
      ctx.fillStyle="#fff6dc";ctx.font="bold 66px Georgia";ctx.fillText(stage.heading,40,105);
      ctx.font="40px sans-serif";stage.lines.forEach((line,i)=>ctx.fillText(line,44,190+i*64));
      texture.needsUpdate=true;
      cancelAnimationFrame(frame);
      const start=performance.now(), from=room.rotation.y, target=(index-1.5)*.09;
      const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      function draw(now:number) {
        const t=reduced?1:Math.min(1,(now-start)/550);
        room.rotation.y=from+(target-from)*(1-(1-t)**3);
        renderRoom();
        if(t<1) frame=requestAnimationFrame(draw);
      }
      draw(start);
    },
    dispose() {
      resize.disconnect();cancelAnimationFrame(frame);
      room.traverse(object=>{
        if(object instanceof T.Mesh){object.geometry.dispose();object.material.dispose();}
      });
      oak.dispose();texture.dispose();renderer.dispose();renderer.domElement.remove();
    }
  };
}

export function ClassroomTour() {
  const [stage,setStage]=useState(0);
  const [ready,setReady]=useState(false);
  const host=useRef<HTMLDivElement>(null);
  const room=useRef<ReturnType<typeof buildRoom> | null>(null);
  useEffect(()=>{
    let active=true;
    import("three").then(T=>{
      if(!active || !host.current) return;
      room.current=buildRoom(T,host.current);
      setReady(true);
    }).catch(()=>{ if(active) setReady(false); });
    return ()=>{active=false;room.current?.dispose();room.current=null;};
  },[]);
  useEffect(()=>{room.current?.show(stage);},[ready,stage]);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const timer = window.setInterval(() => {
      if (!document.hidden && !motion.matches) {
        setStage(index => (index + 1) % stages.length);
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [paused]);
  const current=stages[stage];
  return <section className={`${sales.preview} ${styles.tour}`} aria-label="Sample classroom tour" onMouseEnter={() => setPaused(true)} onMouseLeave={event => setPaused(event.currentTarget.contains(document.activeElement))} onFocus={() => setPaused(true)} onBlur={event => setPaused(event.currentTarget.matches(":hover") || event.currentTarget.contains(event.relatedTarget))}>
    <div className={styles.model} ref={host} aria-hidden="true">{!ready && <div className={styles.chalk}><b>{current.heading}</b>{current.lines.map(line=><span key={line}>{line}</span>)}</div>}</div>
    <div className={styles.switcher} aria-label="Explore a sample class" role="group">{stages.map((s,i)=><button type="button" key={s.label} aria-pressed={stage===i} onClick={()=>setStage(i)}>{s.label}</button>)}</div>
    <div aria-live={paused ? "polite" : "off"} className={styles.detail}><small>Sample classroom</small><h2>{current.heading}</h2><p>{current.copy}</p></div>
  </section>;
}
