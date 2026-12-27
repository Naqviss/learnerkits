"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { bodyQuizOrder } from "@/lib/simulations/biologyLabs/model";
import styles from "./bodyAtlas.module.css";

const structures = [
 {id:"brain",name:"Brain",system:"Nervous",color:0xf3a58f,job:"Processes sensory information and coordinates movement.",example:"When you reach for a cup, your brain uses vision to guide your hand."},
 {id:"airways",name:"Trachea & bronchi",system:"Respiratory",color:0x67d9e4,job:"Carry air from the throat into both lungs.",example:"Follow the windpipe down to the two main bronchi. Smaller branches carry air toward the air sacs where gas exchange happens."},
 {id:"heart",name:"Heart",system:"Circulatory",color:0xf34150,job:"Pumps blood to the lungs and around the body.",example:"During exercise, your heart beats faster to help deliver more oxygen to working muscles."},
 {id:"liver",name:"Liver",system:"Digestive",color:0xb55342,job:"Makes bile and processes nutrients absorbed from food.",example:"Look under the ribs on the person’s right. Bile helps break large fat droplets into smaller ones."},
 {id:"stomach",name:"Stomach & esophagus",system:"Digestive",color:0xffa080,job:"Move swallowed food down a tube and mix it with acid and enzymes.",example:"Muscle contractions push food down the esophagus. The stomach churns it before releasing it into the small intestine."},
 {id:"intestines",name:"Intestines",system:"Digestive",color:0xf3b476,job:"Absorb nutrients and recover water from digested food.",example:"Most nutrients enter the body through the small intestine. The large intestine absorbs more water and forms stool."},
 {id:"kidneys",name:"Kidneys",system:"Urinary",color:0xcb5268,job:"Filter blood and adjust water and salt levels by producing urine.",example:"Turn the body around. These paired organs sit toward the back, on either side of the spine."},
 {id:"bladder",name:"Ureters & bladder",system:"Urinary",color:0xf4c64c,job:"Carry urine from the kidneys and store it until urination.",example:"Each ureter runs down to the bladder. Its muscular wall stretches as urine collects."},
 {id:"skeleton",name:"Skeleton",system:"Skeletal",color:0xf3e3c8,job:"Supports the body and protects organs with a framework of bones.",example:"The skull surrounds the brain. The rib cage protects the heart and lungs."},
 {id:"diaphragm",name:"Diaphragm",system:"Respiratory",color:0xb96a6a,job:"Contracts and flattens to help draw air into the lungs.",example:"Rotate the model to see how this dome-shaped muscle separates the chest from the abdomen."},
 {id:"gallbladder",name:"Gallbladder",system:"Digestive",color:0x84904c,job:"Stores and concentrates bile made by the liver.",example:"Look underneath the liver to find this small sac. It releases bile into the small intestine."},
 {id:"pancreas",name:"Pancreas",system:"Digestive",color:0xd69870,job:"Makes digestive enzymes and hormones including insulin.",example:"Rotate to see the pancreas behind the stomach. Its digestive enzymes enter the first part of the small intestine."},
];
const systems=["All systems",...new Set(structures.map(part=>part.system))];
// Label anchors in the centered BodyParts3D coordinate system (mm).
const landmarks=[
 {id:"brain",point:[0,757,22],row:13,left:true},
 {id:"airways",point:[0,563,5],row:17,left:false},
 {id:"heart",point:[17,446,64],row:25,left:true},
 {id:"liver",point:[-74,330,53],row:34,left:true},
 {id:"stomach",point:[85,294,45],row:30,left:false},
 {id:"intestines",point:[25,164,58],row:43,left:false},
 {id:"skeleton",point:[-90,-181,0],row:61,left:true},
];

export default function BodyAtlas({locale}:{locale:string}){
 const annotations=useRef<HTMLDivElement>(null);
 const host=useRef<HTMLDivElement>(null);
 const [selected,setSelected]=useState("");
 const [system,setSystem]=useState(systems[0]);
 const [question,setQuestion]=useState(-1);
 const [feedback,setFeedback]=useState("");
 const [status,setStatus]=useState("Loading anatomy…");
 const [bones,setBones]=useState(true);
 const [reset,setReset]=useState(0);
 const active=structures.find(part=>part.id===selected);
 const quiz=question>=0;
 const target=structures.find(part=>part.id===bodyQuizOrder[question]);
 const state=useRef({selected,system,bones,reset});
 state.current={selected,system,bones,reset};

 function choose(id:string){
  if(quiz){
   if(!target)return;
   if(id!==target.id){
    setFeedback("Try again. "+structures.find(part=>part.id===id)?.job);
    return;
   }
   setQuestion(question+1);
   setFeedback("Correct · "+target.name);
  }
  setSelected(id);
 }
 const pick=useRef(choose);
 pick.current=choose;
 function restart(test=false){
  setSelected("");setFeedback("");setSystem(systems[0]);setBones(true);
  setQuestion(test?0:-1);setReset(n=>n+1);
 }

 useEffect(()=>{
  const container=host.current;
  if(!container)return;
  let renderer:THREE.WebGLRenderer;
  try{renderer=new THREE.WebGLRenderer({alpha:true,antialias:true});}
  catch{setStatus("3D unavailable. Use the organ list to explore.");return;}
  const canvas=renderer.domElement;
  container.append(canvas);
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  const camera=new THREE.PerspectiveCamera(34,1,1,9000);
  camera.position.set(0,0,3100);
  const controls=new OrbitControls(camera,canvas);
  controls.enableDamping=true;
  controls.enablePan=false;
  controls.minDistance=160;controls.maxDistance=5400;
  const scene=new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfffaff,0x8098b0,1.25));
  const light=new THREE.DirectionalLight(0xfff3eb,2);
  light.position.set(-3,5,6);
  scene.add(light);
  const rim=new THREE.DirectionalLight(0xcbe2ff,.85);
  rim.position.set(3,2,-5);
  scene.add(rim);
  const meshes:THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>[]=[];
  const centers=new Map<string,THREE.Sphere>();
  let bodySphere=new THREE.Sphere(new THREE.Vector3(),900);
  let disposed=false;
  new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load("/models/biology/body-atlas.glb",({scene:body})=>{
   body.traverse(node=>{
    if(!(node instanceof THREE.Mesh))return;
    node.material.dispose();
    if(disposed){node.geometry.dispose();return;}
    const part=structures.find(p=>p.id===node.name);
    node.material=new THREE.MeshStandardMaterial({
     color:part?.color??0x7fcaf4,
     roughness:node.name==="skeleton"?.78:.54,
    });
    meshes.push(node);
    centers.set(node.name,new THREE.Box3().setFromObject(node).getBoundingSphere(new THREE.Sphere()));
   });
   if(!disposed){
    scene.add(body);
    bodySphere=new THREE.Box3().setFromObject(body).getBoundingSphere(new THREE.Sphere());
    last="";
    setStatus("");
   }
  },undefined,()=>{if(!disposed)setStatus("Model unavailable. Use the organ list below.");});
  let last="";
  const resize=new ResizeObserver(()=>{
   const w=container.clientWidth,h=container.clientHeight;
   renderer.setSize(w,h,false);
   camera.aspect=w/Math.max(h,1);camera.updateProjectionMatrix();last="";
  });
  resize.observe(container);
  const start=new THREE.Vector2();
  canvas.onpointerdown=e=>start.set(e.clientX,e.clientY);
  canvas.onpointerup=e=>{
   if(Math.hypot(start.x-e.clientX,start.y-e.clientY)>5)return;
   const rect=canvas.getBoundingClientRect();
   const ray=new THREE.Raycaster();
   ray.setFromCamera(new THREE.Vector2(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height),camera);
   const hits=ray.intersectObjects(meshes.filter(m=>m.visible&&m.name!=="outline"));
   const hit=hits.find(h=>h.object.name!=="skeleton")??hits[0];
   if(hit)pick.current(hit.object.name);
  };
  const point=new THREE.Vector3();
  renderer.setAnimationLoop(()=>{
   const {selected,system,bones,reset}=state.current;
   const key=[selected,system,bones,reset,meshes.length].join("/");
   if(key!==last){
    last=key;
    const focus=centers.get(selected);
    controls.target.copy(focus?.center??new THREE.Vector3());
    const verticalFov=camera.fov*Math.PI/180;
    const horizontalFov=2*Math.atan(Math.tan(verticalFov/2)*camera.aspect);
    const fitDistance=(sphere:THREE.Sphere)=>Math.max(
      sphere.radius/Math.tan(verticalFov/2),
      sphere.radius/Math.tan(horizontalFov/2),
    )*1.18;
    const viewSphere=focus??bodySphere;
    controls.target.copy(viewSphere.center);
    const distance=focus?Math.max(450,fitDistance(viewSphere)):fitDistance(viewSphere);
    camera.position.copy(controls.target);
    camera.position.z+=selected==="kidneys"?-distance:distance;
    camera.lookAt(controls.target);
    controls.saveState();
    for(const mesh of meshes){
     const id=mesh.name;
     const match=structures.find(p=>p.id===id)?.system===system;
     mesh.visible=id==="outline"||match||(system===systems[0]&&(id!=="skeleton"||bones));
     let opacity=1;
     if(id==="outline")opacity=selected?.025:.085;
     else if(selected&&selected!==id)opacity=.065;
     else if(id==="skeleton"&&!match&&!selected)opacity=.32;
     mesh.material.transparent=opacity<1;
     mesh.material.depthWrite=opacity===1;
     mesh.material.opacity=opacity;
    }
   }
   controls.update();
   renderer.render(scene,camera);
   const overlay=annotations.current;
   if(!overlay)return;
   const w=overlay.clientWidth,h=overlay.clientHeight;
   landmarks.forEach(({point:position,left},index)=>{
    const button=overlay.children[index] as HTMLElement;
    if(!button||button.hidden)return;
    point.fromArray(position).project(camera);
    const dx=(1+point.x)*w/2-button.offsetLeft-(left?button.offsetWidth:0);
    const dy=(1-point.y)*h/2-button.offsetTop-button.offsetHeight/2;
    const line=button.firstElementChild as HTMLElement;
    line.style.width=Math.hypot(dx,dy)+"px";
    line.style.transform="rotate("+Math.atan2(dy,dx)+"rad)";
   });
  });
  return ()=>{
   disposed=true;renderer.setAnimationLoop(null);resize.disconnect();controls.dispose();
   for(const mesh of meshes){mesh.geometry.dispose();mesh.material.dispose();}
   renderer.dispose();canvas.remove();
  };
 },[]);

 return <div className={styles.atlas}>
  <section className={styles.viewer}>
   <div className={styles.canvas} ref={host} role="img" aria-label="Rotatable human anatomy model"/>
   {!status&&!quiz&&!selected&&system===systems[0]&&<div ref={annotations} className={styles.annotations}>
    {landmarks.map(({id,row,left})=><button key={id} hidden={id==="skeleton"&&!bones} style={{top:row+"%",[left?"left":"right"]:"3%"}} onClick={()=>choose(id)}>
     <i style={{left:left?"100%":"0"}}/>{id==="airways"?"Airways":id[0].toUpperCase()+id.slice(1)}
    </button>)}
   </div>}
   <strong>{status||active?.name||system}</strong>
   <button onClick={()=>{setSelected("");setReset(n=>n+1);}}>Reset view</button>
   <span>Drag to rotate · Pinch or scroll to zoom</span>
  </section>
  <aside>
   <div className={styles.tabs}>
    <button aria-pressed={!quiz} onClick={()=>restart()}>Explore</button>
    <button aria-pressed={quiz} onClick={()=>restart(true)}>Quiz</button>
   </div>
   {quiz?<div aria-live="polite">
    <small>{question} / {bodyQuizOrder.length} identified</small>
    <h3>{target?"Which structure does this?":"All structures identified!"}</h3>
    <p>{target?.job}</p><b>{feedback}</b>
    {!target&&<button onClick={()=>restart(true)}>Play again</button>}
   </div>:<>
    <label>Body system<select value={system} onChange={event=>{setSelected("");setSystem(event.target.value);}}>{systems.map(name=><option key={name}>{name}</option>)}</select></label>
    {system===systems[0]&&<label><input type="checkbox" checked={bones} onChange={()=>{setBones(!bones);if(selected==="skeleton")setSelected("");}}/> Show skeleton</label>}
    <div aria-live="polite"><h3>{active?.name??"Find an organ"}</h3>
     <p>{active?.job??"Tap the body or choose a structure below to see it up close."}</p>
     {active&&<p>{active.example}</p>}
     {selected==="heart"&&<Link href={`/${locale}/simulations/human-heart-3d`}>Follow blood through the heart →</Link>}
    </div>
   </>}
   <div className={styles.list}>{structures.filter(p=>system===systems[0]||system===p.system).map(part=>
    <button key={part.id} aria-pressed={selected===part.id} onClick={()=>{if(part.id==="skeleton")setBones(true);choose(part.id);}}>{part.name}</button>)}</div>
   <small>Selected structures · Simplified and colored from <a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html">BodyParts3D</a> © The Database Center for Life Science · CC BY 4.0</small>
  </aside>
 </div>;
}
