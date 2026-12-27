import { useState } from "react";
import { canUseImmuneAction, immuneActions, immuneTurn, rechallenge, type ImmuneAction, type ImmuneState } from "@/lib/simulations/biologyLabs/model";
import styles from "./biology.module.css";

export function ImmuneLesson({state,onChange}:{state:ImmuneState;onChange:(next:ImmuneState)=>void}) {
 const {cleared,exposure,tissue,memory,turn}=state;
 const [firstTurns,setFirstTurns]=useState(0);
 const [prediction,setPrediction]=useState("");
 const [event,setEvent]=useState("");
 const [answer,setAnswer]=useState("");
 const primary=exposure===1;
 const failed=tissue<=0;

 function play(action:ImmuneAction){
  const next=immuneTurn(state,action);
  if(next===state)return;
  const delta=Math.round(next.pathogens-state.pathogens);
  const observation=delta<0?`Pathogen load fell by ${-delta}.`:delta>0?`Pathogen load rose by ${delta}.`:"Pathogen load stayed about the same.";
  const response=action==="Activate B cells"?"The matching B cells are preparing an antibody response.":
   state.primed?"The activated B cells have produced antibodies.":
   !primary&&turn===0?"Memory cells quickly restarted the antibody response.":"";
  setEvent([observation,response].filter(Boolean).join(" "));
  onChange(next);
 }

 return <div className={styles.immuneLesson}>
  <div className={styles.immunePhase}>
   <span>Exposure {exposure} of 2</span><strong>{primary?"First encounter":"Same pathogen returns"}</strong>
  </div>
  <p>{primary?"Clear the infection and build immune memory. Try an early innate response, then activate matching B cells.":"You’re starting with the same pathogen load and action points. See how memory changes the response."}</p>
  <div className={styles.immuneReadout}>
   <div><span>Action points</span><strong>{state.energy} / 10</strong></div>
   <div><span>Antibodies</span><strong>{state.primed?"Developing":state.antibodies}</strong></div>
   <div><span>Memory cells</span><strong>{memory?"Ready":"None yet"}</strong></div>
  </div>
  {event&&<p role="status" className={styles.immuneEvent}>{event}</p>}
  {!cleared&&!failed&&<div className={styles.immuneActions}>
   {(Object.keys(immuneActions) as ImmuneAction[]).map(action=>{
    const {label,cost,description}=immuneActions[action];
    return <button key={action} disabled={!canUseImmuneAction(state,action)} onClick={()=>play(action)}>
     <strong>{label}</strong><span>{cost?`${cost} points`:"Recover up to 4"}</span>
     <small>{description}</small>
    </button>;
   })}
  </div>}
  {failed&&<p role="status"><strong>Tissue health reached zero.</strong> Reset and try reducing the early pathogen load before you wait.</p>}
  {cleared&&primary&&<div className={styles.immuneEvent}>
   <strong>First encounter cleared in {turn} turns</strong>
   {memory?<><p>Memory cells remain after the infection clears. Predict what will happen when the same pathogen returns.</p>
    <label>Second response<select value={prediction} onChange={e=>setPrediction(e.target.value)}>
     <option value="">Choose a prediction</option><option>Fewer turns</option><option>Same number of turns</option><option>More turns</option>
    </select></label>
    <button onClick={()=>{setFirstTurns(turn);setEvent("The same pathogen has returned. Watch how quickly antibodies appear.");onChange(rechallenge(state));}}>Start second exposure</button>
   </>:<p>The innate response cleared this round. Reset and activate B cells to see how adaptive immunity builds memory.</p>}
  </div>}
  {state.won&&<div className={styles.immuneEvent}>
   <strong>Compare your two responses</strong>
   <p>First exposure <b>{firstTurns} turns</b> · Second exposure <b>{turn} turns</b>.</p>
   {prediction&&<p>Your prediction was “{prediction.toLowerCase()}”.</p>}
   <p>Remember the difference between the two defenses. Which one explains why antibodies appeared sooner during the second exposure?</p>
   <div className={styles.immuneActions}>
    {["Phagocytes","Memory cells"].map(label=><button key={label} aria-pressed={answer===label} onClick={()=>setAnswer(label)}>{label}</button>)}
   </div>
   {answer&&<p role="status">{answer==="Memory cells"?"Correct. Memory cells recognize the same pathogen and help restart the specific response quickly.":"Phagocytes help clear pathogens during both exposures. Think about which cells remain after the first infection."}</p>}
  </div>}
  <small>Turn counts and action points are game units. <a href="https://www.ncbi.nlm.nih.gov/books/NBK27158/">Read about immune memory ↗</a></small>
 </div>;
}
