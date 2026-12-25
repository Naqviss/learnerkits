'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { saveKitFile } from '@/lib/save-kit-file';
import { Vec3 } from '@/lib/canvas3d/vec';
import { broadSideView } from '@/lib/canvas3d/camera';
import { Stage, pixelRatioFor } from '@/lib/canvas3d/stage';
import { Controls } from '@/lib/canvas3d/controls';
import { elementBySymbol } from '@/lib/simulations/chemistry/elements';
import type { Position, Structure } from '@/lib/simulations/chemistry/builder';
import { loadSettings, prefersReducedMotion, renderProfile } from '@/lib/settings/storage';
import styles from './builder.module.css';

export type SceneActions = { fit:()=>void; zoom:(factor:number)=>void; snapshot:()=>Promise<void> };
export type Representation = 'Ball & stick' | 'Sticks' | 'Space filling';
type Props = { fitKey:number; structure:Structure; selected:number|null; measured:number[]; representation:Representation; labels:boolean; rotate:boolean; moveAtoms:boolean; onMove:(moves:{id:number;position:Position}[])=>void; onPick:(id:number)=>void; onBond:(a:number,b:number)=>void };
type Runtime = { stage:Stage; controls:Controls; invalidate:()=>void; fit:(keep:boolean)=>void };
const SUPERSCRIPT:Record<string,string>={'0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸'};
const BOND_COLOR='#9baec4';
const hexColor=(c:string|undefined)=>/^#[0-9a-f]{6}$/i.test(c??'')?c!:'#9aa7b8';
const radiusOf=(element:string,representation:Representation)=>representation==='Sticks'?.16:representation==='Space filling'?(element==='H'?.55:.9):(element==='H'?.24:.39);

export const BuilderScene=forwardRef<SceneActions,Props>(function BuilderScene(props, ref) {
  const host=useRef<HTMLDivElement>(null), live=useRef(props); live.current=props;
  const runtime=useRef<Runtime|null>(null);
  // While an atom is being dragged, its live position (and its hydrogens') replaces the saved one.
  const overrides=useRef<Map<number,Vec3>|null>(null);
  const [failed,setFailed]=useState(false);
  useImperativeHandle(ref,()=>({
    fit:()=>runtime.current?.fit(false),
    zoom:(factor)=>runtime.current?.controls.zoomBy(factor),
    async snapshot() {
      const r=runtime.current;
      if(!r)return;
      const blob=await new Promise<Blob|null>(resolve=>r.stage.canvas.toBlob(resolve));
      if(!blob)throw new Error('Could not capture the model image.');
      await saveKitFile(blob,'molecular-structure.png');
    }
  }));
  useEffect(()=>{
    const container=host.current; if(!container)return;
    const canvas=document.createElement('canvas');
    if(!canvas.getContext('2d')){setFailed(true);return;}
    const settings=loadSettings(),reduced=prefersReducedMotion(settings);
    const stage=new Stage(canvas,38,pixelRatioFor(settings.quality));
    stage.simple=settings.quality==='low';
    container.appendChild(canvas);
    const camera=stage.camera;
    let dirty=true,visible=true;
    const invalidate=()=>{dirty=true;};
    stage.onInvalidate=invalidate;
    const controls=new Controls(canvas,camera,{pan:true,wheelZoom:true,minDistance:2,maxDistance:3000,rotateSpeed:.65,autoRotateSpeed:1,onChange:invalidate});
    controls.inertia=!reduced;
    const atomPosition=(id:number)=>overrides.current?.get(id)??Vec3.from(live.current.structure.atoms.find(a=>a.id===id)!.position);
    const spheres=()=>live.current.structure.atoms.map(a=>({c:atomPosition(a.id),r:radiusOf(a.element,live.current.representation)}));
    const fit=(keep:boolean)=>{
      controls.stop();
      const all=spheres();camera.fit(all,keep,5,keep?undefined:broadSideView(all.map(s=>s.c)));
      controls.setLimits(2,Math.max(3000,camera.distance*1.25));
      invalidate();
    };
    runtime.current={stage,controls,invalidate,fit};
    const seen=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)invalidate();});
    seen.observe(container);
    const resize=()=>{stage.resize(container.clientWidth,container.clientHeight);invalidate();};
    const observer=new ResizeObserver(resize);observer.observe(container);resize();

    const pointers=new Set<number>();
    let start={x:0,y:0}, moved=false;
    let drag:{id:number;pointer:number;original:Vec3;position:Vec3;offset:Vec3;followers:{id:number;original:Vec3}[]}|null=null;
    const local=(e:PointerEvent)=>{const rect=canvas.getBoundingClientRect();return{x:e.clientX-rect.left,y:e.clientY-rect.top};};
    const hitAt=(e:PointerEvent)=>{const p=local(e);return stage.pick(p.x,p.y,e.pointerType!=='mouse');};
    // The dragged atom and the hydrogens attached only to it move together.
    const positionsFor=(d:NonNullable<typeof drag>,at:'now'|'start')=>{
      const delta=at==='now'?d.position.clone().sub(d.original):new Vec3();
      return new Map<number,Vec3>([[d.id,d.original.clone().add(delta)],...d.followers.map(f=>[f.id,f.original.clone().add(delta)] as [number,Vec3])]);
    };
    const endDrag=(commit:boolean)=>{
      if(!drag)return;
      const completed=drag;drag=null;controls.enabled=true;
      if(canvas.hasPointerCapture(completed.pointer))canvas.releasePointerCapture(completed.pointer);
      canvas.style.cursor=live.current.moveAtoms?'grab':'default';
      overrides.current=null;invalidate();
      if(commit&&completed.position.distanceToSquared(completed.original)>1e-8){const moves=[...positionsFor(completed,'now')].map(([id,v])=>({id,position:v.toArray() as Position}));live.current.onMove(moves);}
      else if(commit)live.current.onPick(completed.id);
    };
    const down=(e:PointerEvent)=>{
      if(!pointers.size){start={x:e.clientX,y:e.clientY};moved=false;}
      pointers.add(e.pointerId);
      if(pointers.size>1){moved=true;endDrag(false);return;}
      if(e.button!==0||!live.current.moveAtoms||e.ctrlKey||e.metaKey||e.shiftKey)return;
      const id=hitAt(e)?.atom;
      if(typeof id!=='number')return;
      const original=atomPosition(id),p=local(e);
      const grab=camera.pointOnViewPlane(p.x,p.y,original);
      if(!grab)return;
      // Capture before the orbit controls see this pointer, so atom movement never rotates the camera.
      controls.enabled=false;canvas.setPointerCapture(e.pointerId);e.stopImmediatePropagation();
      const atoms=live.current.structure.atoms,bonds=live.current.structure.bonds;
      const followers=atoms.filter(a=>a.id!==id&&a.element==='H'&&bonds.filter(b=>b.a===a.id||b.b===a.id).length===1&&bonds.some(b=>(b.a===a.id&&b.b===id)||(b.b===a.id&&b.a===id))).map(a=>({id:a.id,original:Vec3.from(a.position)}));
      drag={id,pointer:e.pointerId,original,position:original.clone(),offset:original.clone().sub(grab),followers};
      canvas.style.cursor='grabbing';
    };
    const move=(e:PointerEvent)=>{
      if(pointers.has(e.pointerId)&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>5)moved=true;
      if(drag&&e.pointerId===drag.pointer){
        const p=local(e),point=camera.pointOnViewPlane(p.x,p.y,drag.original);
        if(point){point.add(drag.offset).clampScalar(-1000,1000);drag.position.copy(point);overrides.current=positionsFor(drag,'now');invalidate();}
        e.stopImmediatePropagation();return;
      }
      if(!e.buttons){const hit=hitAt(e);canvas.style.cursor=hit?.atom!==undefined?(live.current.moveAtoms?'grab':'pointer'):'grab';}
    };
    const up=(e:PointerEvent)=>{
      pointers.delete(e.pointerId);
      if(drag&&e.pointerId===drag.pointer){endDrag(true);e.stopImmediatePropagation();return;}
      if(e.button!==0||moved||pointers.size)return;
      const hit=hitAt(e);
      if(typeof hit?.atom==='number')live.current.onPick(hit.atom);
      else if(hit?.bond)live.current.onBond(...hit.bond);
    };
    const cancel=(e:PointerEvent)=>{pointers.delete(e.pointerId);moved=true;endDrag(false);};
    const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){moved=true;endDrag(false);}};
    const blur=()=>{pointers.clear();moved=true;endDrag(false);};
    canvas.addEventListener('pointerdown',down,true);canvas.addEventListener('pointermove',move,true);canvas.addEventListener('pointerup',up,true);canvas.addEventListener('pointercancel',cancel);canvas.addEventListener('lostpointercapture',cancel);
    window.addEventListener('keydown',escape);window.addEventListener('blur',blur);

    const draw=()=>{
      const p=live.current,{atoms,bonds}=p.structure,space=p.representation==='Space filling';
      const pos=new Map(atoms.map(a=>[a.id,atomPosition(a.id)])),atomsById=new Map(atoms.map(a=>[a.id,a.element]));
      stage.begin();
      if(!space)for(const b of bonds){
        const a=pos.get(b.a),end=pos.get(b.b);
        if(!a||!end)continue;
        const delta=end.clone().sub(a);
        if(delta.length()<=.001)continue;
        const direction=delta.clone().normalize(),side=direction.clone().cross(Math.abs(direction.z)<.9?new Vec3(0,0,1):new Vec3(0,1,0)).normalize();
        for(let i=0;i<b.order;i++){const lane=side.clone().multiplyScalar((i-(b.order-1)/2)*.19);stage.bond([b.a,b.b],a.clone().add(lane),end.clone().add(lane),.065,BOND_COLOR,radiusOf(atomsById.get(b.a)!,p.representation),radiusOf(atomsById.get(b.b)!,p.representation));}
      }
      for(const a of atoms){
        const radius=radiusOf(a.element,p.representation),isMeasured=p.measured.includes(a.id),isSelected=a.id===p.selected;
        const charge=a.charge?`${Math.abs(a.charge)>1?String(Math.abs(a.charge)).replace(/\d/g,d=>SUPERSCRIPT[d]):''}${a.charge>0?'⁺':'⁻'}`:'';
        stage.sphere(a.id,pos.get(a.id)!,radius,hexColor(elementBySymbol[a.element]?.color),{
          label:p.labels?`${a.element}${charge}`:undefined,
          halo:isMeasured?{color:'#ffd486',alpha:.3}:isSelected?{color:'#889aea',alpha:.38}:undefined,
        });
      }
      if(p.measured.length>=2){const points=p.measured.map(id=>pos.get(id)).filter((v):v is Vec3=>!!v);stage.line(points,'#ffd486',2,{front:true});}
      stage.end();
    };
    let frame=0,last=performance.now();
    const render=(now:number)=>{
      frame=requestAnimationFrame(render);
      const dt=Math.min(.05,(now-last)/1000);last=now;
      if(!visible||document.hidden)return;
      controls.autoRotate=live.current.rotate&&!reduced&&!drag&&!pointers.size;
      const moving=controls.update(dt);
      if(moving||dirty){dirty=false;draw();}
    };
    frame=requestAnimationFrame(render);
    return()=>{cancelAnimationFrame(frame);observer.disconnect();seen.disconnect();canvas.removeEventListener('pointerdown',down,true);canvas.removeEventListener('pointermove',move,true);canvas.removeEventListener('pointerup',up,true);canvas.removeEventListener('pointercancel',cancel);canvas.removeEventListener('lostpointercapture',cancel);window.removeEventListener('keydown',escape);window.removeEventListener('blur',blur);controls.dispose();canvas.remove();runtime.current=null;fittedKey.current=null;knownAtoms.current.clear();};
  },[]);
  const fittedKey=useRef<number|null>(null);
  const knownAtoms=useRef(new Set<number>());
  useEffect(()=>{
    const r=runtime.current;if(!r)return;
    const addedAtoms=props.structure.atoms.some(atom=>!knownAtoms.current.has(atom.id));
    knownAtoms.current=new Set(props.structure.atoms.map(atom=>atom.id));
    if(fittedKey.current!==props.fitKey){r.fit(false);fittedKey.current=props.fitKey;}
    // Runs after the new model exists, including attachments, separate atoms, hydrogen fill,
    // and atoms restored with undo/redo. Ordinary selection and bond edits keep the user's zoom.
    else if(addedAtoms)r.fit(true);
    r.invalidate();
  },[props.structure,props.selected,props.measured,props.labels,props.representation,props.fitKey,props.rotate]);
  return <div className={styles.canvas} data-move={props.moveAtoms} ref={host} role="img" aria-label={`Interactive 3D structure with ${props.structure.atoms.length} atoms. Use the atom list for keyboard editing.`}>{failed&&<div className={styles.fallback}><strong>3D rendering is unavailable</strong><p>You can still build and edit using the atom list, inspect bonds, and export your structure.</p></div>}</div>;
});
