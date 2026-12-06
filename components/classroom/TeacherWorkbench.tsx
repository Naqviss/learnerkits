"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { LessonPreview } from "./LessonPreview";
import sales from "../exam-prep/sales.module.css";
import s from "./teacherSales.module.css";

const questions = [
  { topic: "Acceleration", text: "A 2 kg trolley experiences a net force of 6 N. What is its acceleration?", choices: ["3 m/s²", "12 m/s²"], correct: 0, reason: "Divide net force by mass: 6 ÷ 2 = 3 m/s²." },
  { topic: "Balanced forces", text: "A moving trolley experiences zero net force. What happens to its velocity?", choices: ["It falls to zero", "It stays constant"], correct: 1, reason: "Zero net force means zero acceleration, so velocity stays constant." },
];

const stages = [
  { title: "Prepare the class", tools: "Classroom & lesson planner" },
  { title: "Build the exam", tools: "Question bank & paper preview" },
  { title: "Assign and mark", tools: "Assignments & results" },
];

const outcomes = ["Passed", "Need improvement", "Failed"];
const outcomeColors = ["#18765f", "#926012", "#ac4152"];
const sampleHistory: Record<string, number[][]> = {
  PHY10A: [[12, 8, 4], [15, 6, 3], [18, 4, 2]],
  PHY10B: [[11, 7, 4], [14, 5, 3], [13, 7, 2]],
  PHYSG1: [[4, 3, 2], [5, 3, 1], [7, 1, 1]],
};

function ResultsHistory({ code, name }: { code: string; name: string }) {
  const history = sampleHistory[code];
  return <figure className={s.history}>
    <figcaption><strong>Class results over time</strong><small>{name} · Sample history</small></figcaption>
    {history ? <>
      <ul className={s.outcomes}>{outcomes.map((label, index) =>
        <li key={label}><i style={{ background: outcomeColors[index] }} />{label}</li>
      )}</ul>
      {history.map((counts, week) => <div key={week} className={s.historyRow}>
        <span>Week {week + 1}</span>
        <div className={s.historyBar}>{counts.map((count, index) =>
          <span key={outcomes[index]} style={{ flex: count, background: outcomeColors[index] }}>
            {count}<span className={s.chartLabel}> students · {outcomes[index]}</span>
          </span>
        )}</div>
      </div>)}
    </> : <p>This classroom has no past assessments yet.</p>}
  </figure>;
}

export function TeacherWorkbench() {
  const [rooms, setRooms] = useState([
    { name: "Year 10 Physics A", code: "PHY10A" },
    { name: "Year 10 Physics B", code: "PHY10B" },
    { name: "Physics Study Group", code: "PHYSG1" },
  ]);
  const [roomIndex, setRoomIndex] = useState(0);
  const room = rooms[roomIndex];
  const [creating, setCreating] = useState(false);
  const [roomName, setRoomName] = useState("");
  function selectRoom(index: number) {
    setRoomIndex(index);
    setAssigned(false);
    setMarked(false);
    setAnswers({});
  }
  const [stage, setStage] = useState(0);
  const navigation = useRef<HTMLDivElement>(null);
  function goToStage(index: number) {
    setStage(index);
    navigation.current?.querySelectorAll("button")[index]?.focus();
  }
  const [paper, setPaper] = useState([0]);
  const [assigned, setAssigned] = useState(false);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [marked, setMarked] = useState(false);
  function editPaper(next: number[]) {
    setPaper(next);
    setAssigned(false);
    setMarked(false);
    setAnswers({});
  }
  const score = paper.filter(id => answers[id] === questions[id].correct).length;
  return <section className={s.bench} id="sample-workspace" aria-labelledby="tools-heading">
    <header className={sales.head}><span className="eyebrow">Interactive preview</span><h2 id="tools-heading">From lesson plan to class results in three steps.</h2><p>Plan a lesson, build a paper, and see who needs more practice. Try all three in one sample workspace.</p></header>
    <div className={s.workspace}>
      <div className={s.stageNav} role="group" aria-label="Sample workspace stages" ref={navigation}>
        {stages.map((item, index) => <button key={item.title} type="button" aria-controls="workspace-content" aria-pressed={stage === index} onClick={() => setStage(index)}>
          <span className={s.stepNumber}>{index + 1}</span><span><strong>{item.title}</strong><small>{item.tools}</small></span>
        </button>)}
      </div>
      <div id="workspace-content">
        <div className={s.tools} hidden={stage !== 0}>
          <article><h3>Open your classroom</h3><p>Select a classroom or create a new one. Students use its join code for lessons and assignments.</p>
            <div className={s.rooms} role="radiogroup" aria-label="Preview classroom">
              {rooms.map((item, index) => <label className={s.roomCard} key={item.code}>
                <input type="radio" name="preview-classroom" checked={roomIndex === index} onChange={() => selectRoom(index)} />
                <span className={s.roomCover} aria-hidden="true"><i/><i/><i/></span>
                <span className={s.roomDetails}><strong>{item.name}</strong><small>Join code <code>{item.code}</code></small></span>
              </label>)}
            </div>
            {creating ? <form className={s.createForm} onSubmit={event => {
              event.preventDefault();
              if (!roomName.trim()) return;
              setRooms([...rooms, { name: roomName.trim(), code: "CLS" + String(rooms.length + 1).padStart(3, "0") }]);
              selectRoom(rooms.length);
              setRoomName("");
              setCreating(false);
            }}>
              <label>Classroom name <input autoFocus required maxLength={60} value={roomName} onChange={event => setRoomName(event.target.value)} /></label>
              <div><button disabled={!roomName.trim()}>Create classroom</button>{" "}<button type="button" onClick={() => setCreating(false)}>Cancel</button></div>
            </form> : <button className={s.createRoom} type="button" onClick={() => setCreating(true)}><span aria-hidden="true">＋</span> Create a new classroom</button>}
          </article>
          <article><h3>Plan the period</h3><p>Choose the time you have. Open an activity to see what students will do.</p><LessonPreview /></article>
        </div>
        <div className={s.tools} hidden={stage !== 1}>
          <article><h3>Question bank</h3><p>Select questions to add them to the paper.</p>
            {questions.map((q, id) => <label className={s.choice} key={q.topic}>
              <input type="checkbox" checked={paper.includes(id)} onChange={e => editPaper(e.target.checked ? [...paper, id].sort() : paper.filter(item => item !== id))} />
              <span><strong>{q.topic}</strong><br/>{q.text}</span>
            </label>)}
          </article>
          <article><h3>Student paper</h3><p>Your selection appears here in exam order.</p>
            <div className={s.sheet}><small>{room.name} · {paper.length} {paper.length === 1 ? "mark" : "marks"}</small><strong>Forces assessment</strong>
              {paper.length ? <ol>{paper.map(id => <li key={id}>{questions[id].text}</li>)}</ol> : <p>Select a question to begin.</p>}
            </div>
          </article>
        </div>
        <div className={s.tools} hidden={stage !== 2}>
          <article><h3>Teacher assignment</h3><p>Send your paper to the sample class to open the student test.</p>
            <div className={s.dispatch}><strong>Forces assessment</strong><span>{room.name} · {paper.length} {paper.length === 1 ? "question" : "questions"}</span></div>
            {paper.length ? <button disabled={assigned} onClick={() => setAssigned(true)}>{assigned ? `Assigned to ${room.name} ✓` : "Assign sample paper"}</button> : <button onClick={() => goToStage(1)}>Choose questions</button>}
          </article>
          <article><h3>Student test &amp; results</h3><ResultsHistory code={room.code} name={room.name} /><p>Try the paper as a student. Each correct answer earns one mark.</p>
            {!assigned ? <div className={s.dispatch}>Waiting for the teacher to assign the paper.</div> : <form onSubmit={e => {e.preventDefault(); setMarked(true);}}>
              {paper.map(id => <fieldset key={id}><legend>{questions[id].text}</legend>
                {questions[id].choices.map((answer, i) => <label key={answer}><input type="radio" name={'sample-'+id} required checked={answers[id] === i} onChange={() => {setAnswers({...answers, [id]: i}); setMarked(false);}}/> {answer}</label>)}
                {marked && <p><strong>{answers[id] === questions[id].correct ? "Correct." : "Review this answer."}</strong> {questions[id].reason}</p>}
              </fieldset>)}
              <button>Mark my test</button>
              <div role="status">{marked && <p className={s.score}>Your result <strong>{score} / {paper.length}</strong></p>}</div>
            </form>}
          </article>
        </div>
      </div>
      <footer className={s.stageFoot}><span>{room.name} · Forces &amp; motion</span>
        {stage < 2 ? <button disabled={stage === 1 && !paper.length} onClick={() => goToStage(stage + 1)}>{stages[stage + 1].title} →</button> : <Link href="/en/teacher-kit/dashboard">Open my workspace →</Link>}
      </footer>
    </div>
  </section>;
}
