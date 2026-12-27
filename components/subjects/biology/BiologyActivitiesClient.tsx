"use client";
import { SIMULATION_LEARNING_TOOLS_ENABLED } from "@/lib/settings/simulationFeatures";
import { onEachFrame } from "@/lib/simulations/frameLoop";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { SubjectDefinition, SimulationCard } from "@/lib/subjects/catalog";
import { activities, codons, dnaComplement, dnaTemplate, foodChoices, heartRoute, heartNotes, heartOxygen, initialImmune, initialValues, logistic, mission, organelles, photosynthesis, predatorPrey, proteinTarget, rnaTarget, selection, sequenceMove, stages, transport, type Values } from "@/lib/simulations/biologyLabs/model";
import dynamic from "next/dynamic";
import { BiologyScene } from "./BiologyScene";
import { ImmuneLesson } from "./ImmuneLesson";
import { BiologyDisplay } from "./BiologyDisplay";
import styles from "../chemistry/chemistry.module.css";
import bio from "./biology.module.css";

const BodyAtlas = dynamic(()=>import("./BodyAtlas"));
const STORE="learnerkits-biology-missions-v1";
type Journal={completed:string[];observations:Record<string,string[]>};
const emptyJournal=():Journal=>({completed:[],observations:{}});
function loadJournal(){try{const p=JSON.parse(localStorage.getItem(STORE)||"{}");const observations=Object.fromEntries(Object.entries(p.observations||{}).filter((entry):entry is [string,string[]]=>{const [key,value]=entry;return activities.some(a=>a.slug===key)&&Array.isArray(value)&&value.every(v=>typeof v==="string");}));return{completed:Array.isArray(p.completed)?p.completed.filter((v:unknown)=>typeof v==="string"&&activities.some(a=>a.slug===v)):[],observations};}catch{return emptyJournal();}}
const sceneSlugs=["animal-cell-3d","cell-membrane-transport","human-heart-3d"];
const fmt=(n:number,d=1)=>Number.isFinite(n)?n.toFixed(d):"—";
function readouts(slug:string,v:Values,time:number,sequence:{index:number;mistakes:number},dna:string,rna:string,protein:string[],heart:number,edges:string[],immune:ReturnType<typeof initialImmune>):[string,string][]{switch(slug){
 case"population-growth":return[["Generation",fmt(time*2,0)],["Population",fmt(logistic(v,time*2),0)],["Percent of capacity",`${fmt(logistic(v,time*2)/v.capacity*100,0)}%`]];
 case"predator-prey":{const p=predatorPrey(v,Math.max(1,Math.ceil(time*6))).at(-1)!;return[["Year",fmt(time*6,0)],["Prey",fmt(p.a,0)],["Predators",fmt(p.b||0,0)]];}
 case"animal-cell-3d":return[["Selected",organelles[v.organelle].name],["Function match",v.function?organelles[v.function-1]?.function||"Unknown":"Not chosen"],["Structures identified","Record each match"]];
 case"cell-membrane-transport":{const m=transport(v);return[["Observed route",m.kind],["Direction",m.valid?m.direction:"No net transport"],["Relative rate",m.valid?fmt(m.rate,1):"0"]];}
 case"mitosis-challenge":return[["Current stage",stages[sequence.index]],["Stages completed",`${sequence.index} / 6`],["Sequence errors",String(sequence.mistakes)]];
 case"dna-replication":return[["Template",dnaTemplate],["New strand",dna||"—"],["Pairs built",`${dna.length} / ${dnaComplement.length}`]];
 case"protein-synthesis":return[["mRNA",rna||"—"],["Codons complete",`${Math.floor(rna.length/3)} / 4`],["Peptide",protein.join(" · ")||"—"]];
 case"human-heart-3d":return[["Current location",heartRoute[heart]],["Route checkpoints",`${heart} / ${heartRoute.length-1}`],["Blood oxygen",heartOxygen(heart)]];
 case"natural-selection":{const end=selection(v,Math.floor(time*2)).at(-1)!.a;return[["Generation",fmt(time*2,0)],["Dark trait",`${fmt(end,1)}%`],["Light trait",`${fmt(100-end,1)}%`]];}
 case"food-web-builder":return[["Links selected",`${edges.length} / 7`],["Removal",v.removed?"Grasshopper":"None"],["Predicted response",["Not chosen","Frog declines","Rabbit declines","Fish increase"][v.prediction]]];
 case"photosynthesis-lab":return[["Relative rate",`${fmt(photosynthesis(v),1)}%`],["Resource budget",`${v.light}% light · ${v.co2} ppm`],["Temperature",`${v.temperature}°C`]];
 default:return[["Exposure",String(immune.exposure)],["Pathogens",fmt(immune.pathogens,0)],["Tissue health",`${fmt(immune.tissue,0)}%`]];
}}

export function BiologyActivitiesClient({locale,subject,simulation}:{locale:string;subject:SubjectDefinition;simulation:SimulationCard}){
 if(simulation.slug==="human-body-3d")return <BodyAtlas locale={locale}/>;
 return <BiologyActivity locale={locale} simulation={simulation}/>;
}
function BiologyActivity({locale,simulation}:{locale:string;simulation:SimulationCard}){
 const activity=activities.find(a=>a.slug===simulation.slug)!,slug=activity.slug;
 function defaults():Values {
  return slug==="human-heart-3d"?{bpm:72,stroke:70,beating:1,layer:3,quiz:0,labels:1}:initialValues(activity);
 }
 const [immuneReset,setImmuneReset]=useState(0);
 const [tour,setTour]=useState(false);
 const [wrong,setWrong]=useState("");
 const [values,setValues]=useState(()=>defaults()),[time,setTime]=useState(0),[running,setRunning]=useState(false),[speed,setSpeed]=useState(1),[journal,setJournal]=useState<Journal>(emptyJournal),[feedback,setFeedback]=useState<{ok:boolean;text:string}|null>(null),[hint,setHint]=useState(false),[saved,setSaved]=useState(true);
 const [sequence,setSequence]=useState({index:0,mistakes:0}),[dna,setDna]=useState(""),[rna,setRna]=useState(""),[protein,setProtein]=useState<string[]>([]),[heart,setHeart]=useState(0),[heartMistakes,setHeartMistakes]=useState(0),[edges,setEdges]=useState<string[]>([]),[immune,setImmune]=useState(initialImmune);
 const live=useRef({running,speed});live.current={running,speed};
 useEffect(()=>setJournal(loadJournal()),[]);
 useEffect(()=>{let last=performance.now();const stop=onEachFrame(()=>{const now=performance.now(),dt=Math.min(.1,(now-last)/1000);last=now;if(live.current.running&&!document.hidden)setTime(t=>Math.min(10,t+dt*live.current.speed));});return stop;},[]);
 useEffect(()=>{if(time>=10)setRunning(false);},[time]);
 function update(key:string,value:number){setValues(v=>({...v,[key]:value}));setFeedback(null);setTime(0);setRunning(false);}
 function reset(){if(slug==="immune-system-defense")setImmuneReset(n=>n+1);setTour(false);setWrong("");setValues(defaults());setTime(0);setRunning(false);setSequence({index:0,mistakes:0});setDna("");setRna("");setProtein([]);setHeart(0);setHeartMistakes(0);setEdges([]);setImmune(initialImmune());setFeedback(null);}
 const result=mission(slug,values,time>=10,{sequence,dna,rna,protein,heart,edges,immune}),stamps=journal.observations[slug]||[],complete=journal.completed.includes(slug);
 function check(){const current=mission(slug,values,time>=10,{sequence,dna,rna,protein,heart,edges,immune});if(!current.ok){setFeedback(current);return;}const stored=loadJournal(),steps=[...new Set([...(stored.observations[slug]||[]),...(journal.observations[slug]||[]),current.step])],done=steps.length>=current.required,next={completed:[...new Set([...stored.completed,...journal.completed,...(done?[slug]:[])])],observations:{...stored.observations,...journal.observations,[slug]:steps}};setJournal(next);try{localStorage.setItem(STORE,JSON.stringify(next));setSaved(true);}catch{setSaved(false);}setFeedback({ok:true,text:`${done?"Mission complete · biology badge earned!":`${steps.length}/${current.required} discoveries recorded.`} ${current.text}`});}
 function run(){setTime(0);setRunning(true);setFeedback(null);}
 const end=heartRoute.length-1;
 useEffect(()=>{
  if(!tour)return;
  if(heart===end){setTour(false);return;}
  const timer=setTimeout(()=>setHeart(heart+1),4500);
  return ()=>clearTimeout(timer);
 },[tour,heart,end]);
 function inspect(step:number){
  setTour(false);
  setHeart(step);
  if(values.layer===3&&[3,5,10,12].includes(step))update("layer",0);
  if(values.layer===2&&![3,5,10,12].includes(step)||values.layer===1&&[1,6,8,13].includes(step))update("layer",0);
 }
 const heartOptions=heart<end?[heartRoute[heart+1],heartRoute[(heart+4)%end],heartRoute[(heart+7)%end]].sort():[];
 const stageOptions=sequence.index<6?[...new Set([sequence.index+1,(sequence.index+3)%6+1,(sequence.index+4)%6+1])].filter(i=>i<=6):[];
 const custom=["mitosis-challenge","dna-replication","protein-synthesis","human-heart-3d","food-web-builder","immune-system-defense"].includes(slug);
 return <div className={`${styles.page} ${bio.page}`}>
  <header className={styles.header}><div><Link className={styles.back} href={`/${locale}/simulations`}>← Biology & Ecosystems</Link><div className={styles.eyebrow}>BIOLOGY / LAB {String(activities.findIndex(a=>a.slug===slug)+1).padStart(2,"0")}</div><h2>{simulation.title}</h2><p>{simulation.outcome}</p></div>{SIMULATION_LEARNING_TOOLS_ENABLED&&<div className={`${styles.notebook} ${bio.badges}`}><span>YOUR BIOLOGY BADGES</span><strong>{journal.completed.length}<small> / 12</small></strong><span>{journal.completed.length>=9?"Systems biologist":journal.completed.length>=5?"Lab investigator":"Trainee scientist"}</span><div>{activities.map(a=><i key={a.slug} data-earned={journal.completed.includes(a.slug)}/>)}</div></div>}</header>
  {slug!=="human-heart-3d"&&slug!=="immune-system-defense"&&<div className={bio.ribbon}><strong>◉ {activity.tag}</strong><span>{activity.run?"Change one variable. Run the model. Record evidence.":"Solve the biological system one step at a time."}</span>{SIMULATION_LEARNING_TOOLS_ENABLED&&<b>+1 BIOLOGY BADGE</b>}</div>}
  <div className={styles.workspace}><section className={styles.scenePanel}><div className={styles.sceneTop}><span><i/>{sceneSlugs.includes(slug)?"INTERACTIVE 3D SPECIMEN":"LIVE BIOLOGY WORKBENCH"}</span><span className={bio.status}>{running?"● MODEL RUNNING":time>=10?"RUN COMPLETE":"READY"}</span></div><div className={styles.stage}>{sceneSlugs.includes(slug)?<BiologyScene slug={slug} values={values} time={time} heart={heart} onSelect={i=>{if(slug==="human-heart-3d")inspect(i);if(slug==="animal-cell-3d")update("organelle",i);}}/>:<BiologyDisplay slug={slug} values={values} time={time} sequence={sequence} dna={dna} rna={rna} protein={protein} heart={heart} edges={edges} immune={immune}/>}</div>
   {(slug!=="human-heart-3d"||heart>0||!!values.quiz)&&<div className={styles.metrics}>{readouts(slug,values,time,sequence,dna,rna,protein,heart,edges,immune).map(([label,value])=><div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>}
   {activity.run&&<div className={bio.transport}><button onClick={()=>{if(time>=10)setTime(0);setRunning(r=>!r);}}>{running?"Ⅱ Pause":time>=10?"↻ Replay":"▶ Run model"}</button><progress value={time} max="10" aria-label="Model playback"/><span>{fmt(time*10,0)}%</span><select value={speed} aria-label="Playback speed" onChange={e=>setSpeed(Number(e.target.value))}><option value="1">1×</option><option value="2">2×</option><option value=".5">½×</option></select></div>}
   {slug==="immune-system-defense"&&<div className={bio.legend}><span>Pink particles · pathogens</span><span>Blue Y shapes · antibodies</span></div>}
   {slug==="animal-cell-3d"&&<div className={bio.legend}>{organelles.map((o,i)=><button key={o.name} aria-pressed={values.organelle===i} onClick={()=>update("organelle",i)}><i style={{background:`#${o.color.toString(16).padStart(6,"0")}`}}/>{o.name}</button>)}</div>}
   {slug==="cell-membrane-transport"&&<div className={bio.legend}><span>Gold: outside molecules</span><span>Blue: inside molecules</span><span>{transport(values).valid?`${transport(values).kind} is possible`:"Membrane blocks this setup"}</span></div>}
   {slug==="human-heart-3d"&&<div className={bio.heartInfo}>
    {!values.quiz&&<div className={bio.stepBar}>
     <button disabled={!heart} onClick={()=>inspect(heart-1)}>← Back</button>
     <button onClick={()=>{update("layer",0);if(heart===end)setHeart(0);setTour(!tour);}}>{tour?"Pause tour":"▶ Follow blood flow"}</button>
     <button disabled={heart===end} onClick={()=>inspect(heart+1)}>Next →</button>
    </div>}
    {heart===0&&!values.quiz?<><strong>{["Blood flow","Four chambers","Four valves","Explore the heart"][values.layer]}</strong> · {[
     "Follow blood from the body to the lungs, then back through the heart.",
     "The upper chambers receive blood. The lower chambers pump it out.",
     "Valves open to let blood through and close to stop it flowing backward.",
     "Tap a label to learn what each part does. Facing the heart, the person’s right is on your left."
    ][values.layer]}</>:<><strong>{heartRoute[heart]}</strong> · {heartNotes[heart]}</>}
    {values.layer<2&&<p>🔵 Oxygen-poor　 🔴 Oxygen-rich　 Gold · valves</p>}
    <small>{values.layer===3?"Reference heart with approximate vessel alignment.":"Chamber shapes show blood spaces."} The pulse is illustrative.</small>
   </div>}
   <div className={bio.caption}>{slug==="human-heart-3d"?<><a href="https://doi.org/10.48539/HBM564.WKNG.249">Human Reference Atlas · Browne & Schlehlein</a> · <a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html" target="_blank" rel="noreferrer">BodyParts3D anatomical mesh</a> · © The Database Center for Life Science · CC BY 4.0 · adapted and colored for learning.</>:<>{slug==="animal-cell-3d"?<>Cutaway model by <a href="https://github.com/organui/organui/blob/master/apps/web/public/models/cell.ATTRIBUTION.md">OrganUI</a> · CC0 · Organelles are enlarged for visibility.</>:slug==="cell-membrane-transport"?<>Protein shown · {values.transport===2?<a href="https://www.rcsb.org/structure/3WGV">Sodium–potassium pump</a>:values.transport===1&&values.molecule===1?<a href="https://www.rcsb.org/structure/4PYP">GLUT1</a>:<a href="https://www.rcsb.org/structure/1J4N">Aquaporin 1 (water channel)</a>}. The molecules trace the selected route as a teaching animation.</>:<>Educational model · sizes, rates, and visual density may be rescaled.</>} Open “Model assumptions & science” before drawing real-world conclusions.</>}</div>
  </section><aside className={styles.controlsPanel}>{SIMULATION_LEARNING_TOOLS_ENABLED&&<><div className={styles.mission}><div className={styles.missionLabel}><span>YOUR MISSION</span><b>{complete?"✓ BADGE EARNED":"IN PROGRESS"}</b></div><h2>{activity.mission}</h2><div className={bio.stamps}>{Array.from({length:result.required},(_,i)=><span key={i} data-filled={stamps.length>i}>{stamps.length>i?"✓":"◇"}</span>)}<small>{Math.min(stamps.length,result.required)} / {result.required}</small></div><button className={styles.hintButton} onClick={()=>setHint(h=>!h)} aria-expanded={hint}>{hint?"Close hint":"Need a hint?"}</button>{hint&&<p>{activity.hint}</p>}</div>
   </>}<div className={styles.controlTitle}><h2>{custom?"Model controls":"Tools & controls"}</h2><button onClick={reset}>↺ Reset</button></div>
   {!custom&&<div className={styles.controls}>{activity.controls.map(c=><label key={c.key} className={styles.control}><span><b>{c.label}</b>{!c.options&&<output>{fmt(values[c.key],c.step<.01?4:c.step<1?2:0)} {c.unit}</output>}</span>{c.options?<select value={values[c.key]} onChange={e=>update(c.key,Number(e.target.value))}>{c.options.map((option,i)=><option value={i} key={option}>{option}</option>)}</select>:<input type="range" min={c.min} max={c.max} step={c.step} value={values[c.key]} onChange={e=>update(c.key,Number(e.target.value))}/>}</label>)}</div>}
   {slug==="mitosis-challenge"&&<div className={bio.gameControls}><p>Current stage: <strong>{stages[sequence.index]}</strong></p>{stageOptions.map(i=><button key={i} onClick={()=>{setSequence(s=>sequenceMove(s,i));setFeedback(null);}}>{stages[i]} <span>→</span></button>)}</div>}
   {slug==="dna-replication"&&<div className={bio.gameControls}><p>Pair with template base <strong>{dnaTemplate[dna.length]||"complete"}</strong></p><div className={bio.baseKeys}>{["A","T","C","G"].map(base=><button disabled={dna.length>=dnaTemplate.length} key={base} onClick={()=>setDna(d=>d+base)}>{base}</button>)}</div><button onClick={()=>setDna(d=>d.slice(0,-1))}>← Remove last base</button></div>}
   {slug==="protein-synthesis"&&<div className={bio.gameControls}>{rna.length<rnaTarget.length?<><p>Transcribe DNA base <strong>{[..."TACCGATTTACT"][rna.length]}</strong> into mRNA</p><div className={bio.baseKeys}>{["A","U","C","G"].map(base=><button key={base} onClick={()=>setRna(r=>r+base)}>{base}</button>)}</div><button onClick={()=>setRna(r=>r.slice(0,-1))}>← Remove RNA base</button></>:<><p>Codon <strong>{rna.slice(protein.length*3,protein.length*3+3)||"complete"}</strong> codes for…</p><div className={bio.aminoKeys}>{proteinTarget.map(a=><button disabled={protein.length>=4} key={a} onClick={()=>setProtein(p=>[...p,a])}>{a}</button>)}</div><button onClick={()=>setProtein(p=>p.slice(0,-1))}>← Remove amino acid</button><button disabled={protein.length>0} onClick={()=>setRna(r=>r.slice(0,-1))}>Edit mRNA</button></>}</div>}
   {slug==="human-heart-3d"&&<div className={bio.heartTools}>
    <div>{["Explore","Flow quiz"].map((label,i)=><button key={label} aria-pressed={values.quiz===i} onClick={()=>{reset();update("quiz",i);update("layer",i?0:3);}}>{label}</button>)}</div>
    {values.quiz ? <>
     <strong>{heart===end?"Circuit complete!":"Where does blood go after "+heartRoute[heart]+"?"}</strong>
     {heartOptions.map(option=><button key={option} onClick={()=>{
      if(option===heartRoute[heart+1]){setHeart(heart+1);setWrong("");}
      else{setHeartMistakes(m=>m+1);setWrong(option);}
     }}>{option}</button>)}
     <span role="status">{wrong&&"Try again. "+heartNotes[heartRoute.indexOf(wrong)]} Errors · {heartMistakes}</span>
     {heart===end&&<button onClick={()=>{setHeart(0);setHeartMistakes(0);}}>Try again</button>}
    </>:<>
     <label>View<select value={values.layer} onChange={e=>{
      const layer=Number(e.target.value);
      setTour(false);setHeart(0);update("layer",layer);
     }}><option value="3">Anatomy · heart muscle</option><option value="0">Blood flow · oxygen levels</option><option value="1">Chambers & valves</option><option value="2">Valves only</option></select></label>
     {values.layer!==2&&<button onClick={()=>{setTour(false);setHeart(0);update("labels",heart?1:1-values.labels);}}>{heart?"Back to overview":values.labels?"Hide labels":"Show labels"}</button>}
     <label>Tap a structure or select a step<select value={heart} onChange={e=>inspect(Number(e.target.value))}>
      {heartRoute.map((name,i)=><option key={i} value={i}>{i===0?"Overview · body":i===end?"Return to body":name}</option>)}
     </select></label>

    </>}
    <label>Heart rate · {values.bpm} bpm<input type="range" min="40" max="180" value={values.bpm} onChange={e=>update("bpm",+e.target.value)}/></label>
    <label>Stroke volume · {values.stroke} mL/beat<input type="range" min="30" max="140" value={values.stroke} onChange={e=>update("stroke",+e.target.value)}/></label>
    <output>Cardiac output · <b>{(values.bpm*values.stroke/1000).toFixed(2)} L/min</b><br/>Heart rate × stroke volume</output>
    <button onClick={()=>update("beating",1-values.beating)}>{values.beating?"Pause heartbeat":"Resume heartbeat"}</button>
    {activity.source&&<a href={activity.source[1]} target="_blank" rel="noreferrer">Blood flow guide · NHLBI ↗</a>}
   </div>}
   {slug==="food-web-builder"&&<><div className={bio.webButtons}>{foodChoices.map(edge=><button key={edge} aria-pressed={edges.includes(edge)} onClick={()=>setEdges(list=>list.includes(edge)?list.filter(e=>e!==edge):[...list,edge])}>{edges.includes(edge)?"✓ ":"+ "}{edge}</button>)}</div><div className={styles.controls}>{activity.controls.map(c=><label key={c.key} className={styles.control}><span><b>{c.label}</b></span><select value={values[c.key]} onChange={e=>update(c.key,Number(e.target.value))}>{c.options!.map((o,i)=><option value={i} key={o}>{o}</option>)}</select></label>)}</div></>}
   {slug==="immune-system-defense"&&<ImmuneLesson key={immuneReset} state={immune} onChange={setImmune}/>}
   {activity.run&&<button className={styles.action} onClick={run}>▶ Run a fresh model</button>}{SIMULATION_LEARNING_TOOLS_ENABLED&&<><button className={styles.checkButton} onClick={check}>Record discovery <span>→</span></button><div className={styles.feedback} aria-live="polite">{feedback?<div data-success={feedback.ok}><strong>{feedback.ok?"✓ Lab journal updated":"Keep investigating"}</strong><p>{feedback.text}</p></div>:<p>Interact with the model, test your prediction, then record your discovery.</p>}</div>{!saved&&<p className={styles.saveWarning}>Completed for this session; browser storage is unavailable.</p>}
   </>}
  </aside></div>
 </div>;
}
