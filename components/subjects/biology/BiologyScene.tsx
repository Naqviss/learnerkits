"use client";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { heartRoute, organelles, transport, type Values } from "@/lib/simulations/biologyLabs/model";
import { createMembraneModel } from "./membraneModel";
import { loadSettings, renderProfile } from "@/lib/settings/storage";

// BodyParts3D component IDs grouped by circulation step.
const heartParts: Record<number, number[]> = {
  1: [3441,3645], 2: [2424,2439], 3: [2421,2433,2436], 4: [2423,2419,2430,2437],
  5: [2417,2427,2434], 6: [2966,2924,3019], 8: [2933,2955,3020,3040],
  9: [2425,2438], 10: [2420,2432], 11: [2422,2418,2429],
  12: [2426,2431,2435], 13: [3411,3413,1931],
};
const tissueSteps: Record<string,number> = {
 VH_M_right_cardiac_atrium:2, VH_M_left_cardiac_atrium:9,
 VH_M_heart_right_ventricle:4, VH_M_heart_left_ventricle:11,
 VH_M_tricuspid_valve:3, VH_M_pulmonary_valve:5,
 VH_M_mitral_valve:10, VH_M_aortic_valve:12,
};
const labels = [
 {step:1, x:-1.85,y:2.45,z:.25, top:17, side:"left"},
 {step:13,x:.05,y:3.55,z:.4, top:12, side:"right"},
 {step:2,x:-2.15,y:0,z:1.45,top:48,side:"left"},
 {step:6,x:.85,y:2,z:1.8,top:36,side:"right"},
 {step:4,x:.05,y:-1.6,z:3.15,top:78,side:"left"},
 {step:11,x:3.04,y:-2.1,z:2.2,top:73,side:"right"},
];
const valves = [3,5,10,12];

export function BiologyScene({slug,values,time,heart,onSelect}:{slug:string;values:Values;time:number;heart:number;onSelect?:(index:number)=>void}){
 const leaders=useRef<HTMLCanvasElement>(null);
 const host=useRef<HTMLDivElement>(null),live=useRef({values,time,heart}),orbit=useRef<OrbitControls|null>(null),select=useRef(onSelect);live.current={values,time,heart};select.current=onSelect;const [failed,setFailed]=useState(false);
 useEffect(()=>{
  const container=host.current;if(!container)return;let renderer:THREE.WebGLRenderer,disposed=false;setFailed(false);
  try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});}catch{setFailed(true);return;}
  const profile=renderProfile(loadSettings().quality);renderer.setPixelRatio(Math.min(devicePixelRatio,profile.pixelRatioCap));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;container.appendChild(renderer.domElement);
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(43,1,.1,100);camera.position.set(9,6,12);const controls=new OrbitControls(camera,renderer.domElement);controls.enablePan=false;controls.enableZoom=true;controls.minDistance=7;controls.maxDistance=23;controls.enableDamping=true;controls.target.set(0,0,0);controls.update();controls.saveState();orbit.current=controls;
  scene.add(new THREE.HemisphereLight(0xe4edff,0x493f50,2.1));const key=new THREE.DirectionalLight(0xffffff,3);key.position.set(-5,9,7);key.castShadow=true;key.shadow.mapSize.set(1024,1024);scene.add(key);const rim=new THREE.DirectionalLight(0x7ea8ef,1.5);rim.position.set(7,2,-6);scene.add(rim);
  const geos=new Set<THREE.BufferGeometry>(),mats=new Set<THREE.Material>();
  function material(color:number,opacity=1,emissive=0){const m=new THREE.MeshStandardMaterial({color,roughness:.5,metalness:.04,transparent:opacity<1,opacity,side:THREE.DoubleSide,emissive,emissiveIntensity:.25});mats.add(m);return m;}
  function mesh(g:THREE.BufferGeometry,m:THREE.Material,parent:THREE.Object3D=scene){geos.add(g);const o=new THREE.Mesh(g,m);parent.add(o);return o;}
  function sphere(r:number,color:number,p:THREE.Vector3,parent:THREE.Object3D=scene,opacity=1){const o=mesh(new THREE.SphereGeometry(r,32,22),material(color,opacity),parent);o.position.copy(p);return o;}
  const selectable=new Map<THREE.Object3D,number>();let update=()=>{};
  if(slug==="animal-cell-3d"){
   const structureGroups:Record<string,number>={
    "nuclear-envelope":0,nucleolus:0,chromatin:0,mitochondria:1,
    "golgi-apparatus":2,ribosomes:3,lysosomes:4,"plasma-membrane":5,microvilli:5,
   };
   const parts: {material:THREE.MeshStandardMaterial; index:number}[]=[];
   const cell=new THREE.Group();
   scene.add(cell);
   camera.position.set(7,8,13);
   controls.minDistance=4;
   controls.update();
   controls.saveState();
   new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load("/models/biology/animal-cell.glb",({scene:organism})=>{
    const bounds=new THREE.Box3().setFromObject(organism);
    const diameter=bounds.getSize(new THREE.Vector3()).length();
    organism.position.sub(bounds.getCenter(new THREE.Vector3()));
    cell.scale.setScalar(15/diameter);
    organism.traverse(node=>{
     if(!(node instanceof THREE.Mesh))return;
     const material=node.material as THREE.MeshStandardMaterial;
     if(disposed){node.geometry.dispose();material.dispose();return;}
     geos.add(node.geometry);
     mats.add(material);
     const index=structureGroups[node.userData.structureId??node.name];
     if(index===undefined)return;
     selectable.set(node,index);
     parts.push({material,index});
    });
    if(!disposed)cell.add(organism);
   },undefined,()=>{if(!disposed)setFailed(true);});
   update=()=>{
    for(const {material,index} of parts){
     const highlighted=index===live.current.values.organelle;
     material.emissive.copy(material.color);
     material.emissiveIntensity=highlighted?.65:0;
    }
   };
  }else if(slug==="cell-membrane-transport"){
   camera.position.set(3.5,6,16);
   controls.update();
   controls.saveState();
   const {model,proteinModels}=createMembraneModel();
   model.traverse(node=>{
    if(node instanceof THREE.Mesh){geos.add(node.geometry);mats.add(node.material);}
   });
   scene.add(model);
   const outside=Array.from({length:24},(_,i)=>sphere(.11,0xe4bb82,new THREE.Vector3(-4.5+(i%8)*1.25,1.5+(i%3)*.45,-1.6+Math.floor(i/8)*1.6)));
   const inside=Array.from({length:24},(_,i)=>sphere(.11,0x9ac3fa,new THREE.Vector3(-4.5+(i%8)*1.25,-1.5-(i%3)*.45,-1.6+Math.floor(i/8)*1.6)));
   const movers=Array.from({length:12},()=>sphere(.14,0xf0d39e,new THREE.Vector3()));
   update=()=>{const {values:v,time:t}=live.current,m=transport(v);const protein=v.transport===2?2:v.transport===1&&v.molecule===1?1:0;proteinModels.forEach((model,i)=>model.visible=i===protein);outside.forEach((o,i)=>o.visible=i<Math.round(v.outside/100*24));inside.forEach((o,i)=>o.visible=i<Math.round(v.inside/100*24));movers.forEach((o,i)=>{o.visible=t>0&&m.valid;const p=(t*.12+i/12)%1,start=m.direction==="into cell"?2.3:-2.3,end=-start;o.position.set((v.transport===0?3.15:0)+(i%4-1.5)*.35,start+(end-start)*p,(Math.floor(i/4)-1)*.45);});};
  }else{
   camera.position.set(6,1,14);
   renderer.localClippingEnabled=true;
   controls.minDistance=4;
   controls.update();
   controls.saveState();
   const anatomy=new THREE.Group();
   scene.add(anatomy);
   const parts: {object:THREE.Mesh; mat:THREE.MeshStandardMaterial; step:number; id:number; tissue?:boolean; color:number}[]=[];
   const loadingRing=mesh(new THREE.TorusGeometry(.62,.035,10,64),material(0x96bdf1));
   new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load("/models/biology/bodyparts-heart.glb",gltf=>{
    gltf.scene.traverse(node=>{
     if(!(node instanceof THREE.Mesh))return;
     node.material.dispose();
     if(disposed){node.geometry.dispose();return;}
     geos.add(node.geometry);
     const id=Number(node.parent?.userData.bodyParts3dFileId.slice(2));
     const step=Number(Object.keys(heartParts).find(key=>heartParts[Number(key)].includes(id)) ?? 0);
     const color=!step?0xa62620:valves.includes(step)?0xffdfa1:step<7?0x3877c8:0xd73d51;
     const mat=material(color);
     mat.side=THREE.FrontSide;
     mat.roughness=.38;
     if(id===3441||id===1931)mat.clippingPlanes=[new THREE.Plane(new THREE.Vector3(0,1,0),4.25)];
     node.material=mat;
     parts.push({object:node,mat,step,id,color});
    });
    if(!disposed){loadingRing.visible=false;anatomy.add(gltf.scene);}
   },undefined,()=>{if(!disposed)setFailed(true);});
   const muscle = new THREE.Group();
   anatomy.add(muscle);
   // Register the reference organ approximately at the valve plane (metres to scene units).
   muscle.scale.setScalar(55);
   muscle.position.set(-.22,-27.115,-1.1);
   new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load("/models/biology/visible-human-heart.glb",({scene:organ})=>{
    organ.traverse(node=>{
     if(!(node instanceof THREE.Mesh))return;
     node.material.dispose();
     if(disposed){node.geometry.dispose();return;}
     geos.add(node.geometry);
     const step=tissueSteps[node.name]??0;
     const color=valves.includes(step)?0xffdaac:step===2||step===9?0x9c4149:0xb74642;
     const mat=material(color);
     mat.roughness=.49;
     mat.side=THREE.DoubleSide;
     const position=node.geometry.attributes.position;
     const colors=new Float32Array(position.count*3);
     for(let i=0;i<position.count;i++){
      const x=position.getX(i)*1000,y=position.getY(i)*1000,z=position.getZ(i)*1000;
      const tone=.85+.09*Math.sin(x*.35+z*.18)*Math.cos(y*.28)+.06*Math.sin(y*1.2+x*.35+z*.6);
      colors.set([tone,tone*tone,tone*tone],3*i);
     }
     node.geometry.setAttribute("color",new THREE.BufferAttribute(colors,3));
     mat.vertexColors=true;
     node.material=mat;
     parts.push({object:node,mat,step,id:0,tissue:true,color});
    });
    if(!disposed)muscle.add(organ);
   },undefined,()=>{if(!disposed)setFailed(true);});
   const overlay=leaders.current;
   const ctx=overlay?.getContext("2d");
   const anchor=new THREE.Vector3();
   function drawLabels(){
    if(!overlay||!ctx||!overlay.clientWidth)return;
    const w=overlay.clientWidth,h=overlay.clientHeight;
    if(overlay.width!==w*2||overlay.height!==h*2){overlay.width=w*2;overlay.height=h*2;}
    ctx.setTransform(2,0,0,2,0,0);
    ctx.clearRect(0,0,w,h);
    for(const label of labels){
     const button=overlay.parentElement?.querySelector<HTMLElement>("[data-step='"+label.step+"']");
     if(!button)continue;
     anchor.set(label.x,label.y,label.z).multiply(anatomy.scale).project(camera);
     const x=w*(1+anchor.x)/2,y=h*(1-anchor.y)/2;
     const left=label.side==="left";
     const start=button.offsetLeft+(left?button.offsetWidth:0);
     const row=button.offsetTop+button.offsetHeight/2;
     ctx.strokeStyle="#d2ebffc7";ctx.fillStyle="#fff";
     ctx.beginPath();ctx.moveTo(start,row);ctx.lineTo(start+(left?10:-10),row);ctx.lineTo(x,y);ctx.stroke();
     ctx.beginPath();ctx.arc(x,y,3,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#33435b";ctx.stroke();
    }
   }
   let phase=0,previous=performance.now(),lastView="";
   update=()=>{
    const {heart,values}=live.current;
    const now=performance.now();
    if(values.beating)phase=(phase+Math.min(100,now-previous)*values.bpm/60000)%1;
    previous=now;
    const squeeze=values.beating&&phase<.36?Math.sin(Math.PI*phase/.36)**2:0;
    anatomy.scale.set(1-.055*squeeze,1-.035*squeeze,1-.055*squeeze);
    loadingRing.rotation.y=now*.003;
    drawLabels();
    const view=[heart,values.layer,values.quiz,parts.length].join("/");
    if(view===lastView)return;
    lastView=view;
    selectable.clear();
    for(const {object,mat,step,id,tissue,color} of parts){
     const valve=valves.includes(step);
     const selected=step===heart&&step!==0;
     const cast=id>=2422&&id<=2425;
     const vessel=id>=2900||id===1931;
     const exterior=values.layer===3;
     object.visible=exterior ? !!tissue||vessel||step===0 :
       tissue ? false : values.layer===2 ? valve :
       values.layer===1 ? cast||valve : cast||valve||vessel||step===0;
     if(!object.visible)continue;
     mat.color.setHex(exterior&&vessel?(step<7?0x655e83:0xc44643):color);
     const dim=heart!==0&&heart!==7&&heart!==14&&!selected;
     mat.opacity=dim?(valves.includes(heart)?.075:.21):1;
     mat.transparent=dim;
     mat.depthWrite=!dim;
     mat.emissive.copy(mat.color).multiplyScalar(selected?.28:0);
     if(step&&!values.quiz)selectable.set(object,step);
    }
   };
  }
  const down=new THREE.Vector2();
  renderer.domElement.addEventListener("pointerdown",e=>down.set(e.clientX,e.clientY));
  const click=(event:PointerEvent)=>{if(!selectable.size||Math.hypot(event.clientX-down.x,event.clientY-down.y)>5)return;const rect=renderer.domElement.getBoundingClientRect(),pointer=new THREE.Vector2((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1),ray=new THREE.Raycaster();ray.setFromCamera(pointer,camera);const hits=ray.intersectObjects([...selectable.keys()]),hit=slug==="human-heart-3d"?hits[0]:hits.find(h=>selectable.get(h.object)!==5)||hits[0];if(hit)select.current?.(selectable.get(hit.object)!);};renderer.domElement.addEventListener("pointerup",click);
  const resize=()=>{const w=container.clientWidth,h=container.clientHeight;camera.aspect=w/Math.max(1,h);camera.fov=2*Math.atan(Math.tan(21.5*Math.PI/180)/Math.min(1,Math.max(.42,camera.aspect)))*180/Math.PI;camera.updateProjectionMatrix();renderer.setSize(w,h,false);};const ro=new ResizeObserver(resize);ro.observe(container);resize();let raf=0;const frame=()=>{controls.update();update();renderer.render(scene,camera);raf=requestAnimationFrame(frame);};raf=requestAnimationFrame(frame);
  return()=>{disposed=true;cancelAnimationFrame(raf);ro.disconnect();renderer.domElement.removeEventListener("pointerup",click);controls.dispose();orbit.current=null;geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());renderer.dispose();renderer.domElement.remove();};
 },[slug]);
 return <div className="bioThree" data-heart={slug==="human-heart-3d"}>{slug==="human-heart-3d"&&<span className="heartFocus">{heart===0?["Blood flow","Chambers & valves","Valves only","Anatomy"][values.layer]:heartRoute[heart]}</span>}<div ref={host} className="bioCanvas" role="img" aria-label={`${slug.replaceAll("-"," ")} interactive 3D model`}/>{slug==="human-heart-3d"&&!failed&&<div className="heartLabels">
   <canvas ref={leaders} aria-hidden="true"/>
   {!values.quiz&&values.labels&&heart===0&&values.layer!==2?labels.filter(l=>values.layer!==1||[2,4,11].includes(l.step)).map(l=>
    <button key={l.step} data-step={l.step} style={{top:l.top+"%",[l.side]:"2%"}} onClick={()=>onSelect?.(l.step)}>{heartRoute[l.step]}</button>):null}
  </div>}{failed&&<p className="bioFallback">The 3D specimen could not be loaded. You can still complete the activity with the mission controls.</p>}<div className="bioOrbit"><span>Drag to rotate · wheel or pinch to zoom</span><button onClick={()=>orbit.current?.reset()}>Reset view</button></div></div>;
}
