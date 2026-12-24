import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Mic, Square } from 'lucide-react'
import { db, type Judged, type Practice } from '../db'
import { DOC_TYPES, Empty, FileButton, Page, useTask } from '../components/ui'
import { beep, ClockFace, useClock } from '../components/Clock'
import { useRecorder } from '../components/recorder'
import Verdict, { AudioPlayer } from '../components/Verdict'
import { askJson, doc, S } from '../lib/ai'
import { fileToHtml } from '../lib/files'
import { JUDGES, LEVELS, level, streak, xpFor, type JudgeType, type Level } from '../lib/judge'
import { flowText, judgeSpeech, makeScenario, speechHeading, type Scenario, type Setup } from '../lib/judging'
import { SPEECHES, type Side, type SpeechId } from '../lib/pf'
import { day, stripTags, uid, words } from '../lib/util'
import { useSettings } from '../lib/settings'

async function record(p: Omit<Practice, 'id' | 'updated' | 'xp' | 'score'>, result: Judged) {
  await db.practice.add({ ...p, id: uid(), updated: Date.now(), result, score: result.score, xp: xpFor(result.score, p.level) })
}

function SpeechRound({ setup, scenario, onDone }: { setup: Setup; scenario: Scenario; onDone: () => void }) {
  const s = useSettings()
  const speech = SPEECHES.find(x => x.id === setup.speech)!
  const [phase, setPhase] = useState<'prep' | 'speak' | 'review'>('prep')
  const prep = useClock(s.prepMin * 60000); const clock = useClock(speech.min * 60000)
  const rec = useRecorder(); const [notes, setNotes] = useState(''); const [text, setText] = useState(''); const [seconds, setSeconds] = useState(0)
  const [result, setResult] = useState<Judged | null>(null); const task = useTask(); const abort = useRef<AbortController | null>(null)
  useEffect(() => { prep.start() }, [])
  useEffect(() => () => abort.current?.abort(), [])
  useEffect(() => { if (phase === 'speak') setText(rec.segments.map(x => x.text).join(' ')) }, [rec.segments])
  // grace period: hard stop 10s after time, like a real round
  useEffect(() => { if (phase === 'speak' && clock.left <= -10000) finish() }, [clock.left])
  const begin = async () => { prep.pause(); if (await rec.start()) { setText(''); setPhase('speak'); beep(1); clock.start() } }
  const finish = () => { setSeconds(Math.max(0, Math.round(clock.elapsed / 1000))); clock.pause(); rec.stop(); setPhase('review') }
  const judge = () => task.run(async () => {
    if (words(text) < 20) throw new Error('The transcript is too short to judge (under 20 words).')
    abort.current = new AbortController()
    const context = `Resolution: ${setup.resolution}\n${setup.myCase ? `Debater's own case:\n${setup.myCase.slice(0, 15000)}\n` : ''}${flowText(scenario)}\nA good speech must answer: ${scenario.mustAnswer.join('; ')}\nCase (${setup.caseIsOpponents ? "opponent's" : "debater's own"}):\n${setup.caseText.slice(0, 20000)}`
    const r = await judgeSpeech({ context, transcript: text, speechLabel: `${setup.side} ${speech.name}`, judge: setup.judge, seconds, limit: speech.min * 60, signal: abort.current.signal })
    setResult(r)
    await record({ kind: 'speech', title: `${setup.side === 'pro' ? 'Pro' : 'Con'} ${speech.name} · ${JUDGES[setup.judge].label}`, speech: setup.speech, side: setup.side, judge: setup.judge, level: setup.level, transcript: text, seconds, audio: rec.audio }, r)
  })
  return <div className="col">
    <div className="panel col"><p>{scenario.task}</p>{scenario.motionNote && <p className="muted small">{scenario.motionNote}</p>}</div>
    <div className="panel scrollx"><h2>Flow so far <span className="tag">AI-generated opposition, not evidence</span></h2>
      {scenario.flow.length ? <table><thead><tr>{scenario.flow.map((f, i) => <th key={i} className={f.side.toLowerCase().startsWith('pro') ? 'pro' : 'con'}>{speechHeading(f)}</th>)}</tr></thead><tbody><tr>{scenario.flow.map((f, i) => <td key={i}>{f.args.map((a, j) => <p key={j}>{j + 1}. {a}</p>)}</td>)}</tr></tbody></table> : <Empty>You speak first.</Empty>}
      <details><summary className="muted">Your case / speech doc</summary><div className="cardbody" style={{ whiteSpace: 'pre-wrap' }}>{setup.caseText}</div></details>
    </div>
    {phase !== 'review' && <div className="split">
      <textarea rows={12} aria-label="Prep notes" placeholder="Prep notes / roadmap…" value={notes} onChange={e => setNotes(e.target.value)} />
      <div className="panel col" style={{ alignItems: 'center' }}>
        <h2>{phase === 'prep' ? 'Prep time' : speech.name}</h2>
        <ClockFace t={phase === 'prep' ? prep : clock} />
        {phase === 'prep' ? <><button className="primary" onClick={begin}><Mic size={14} />Start speech</button><button onClick={() => { prep.pause(); setPhase('review') }}>Type it instead</button></>
          : <><button className="primary" onClick={finish}><Square size={13} />Finish speech</button><p className="muted small" aria-live="polite">{rec.interim || (rec.segments.length ? `${words(text)} words heard` : 'Listening…')}</p></>}
        <p className="muted small">Your browser asks for mic permission. Audio stays on this device. Chrome sends audio to Google to transcribe it.</p>
        {rec.error && <p className="warn small">{rec.error}</p>}
      </div>
    </div>}
    {phase === 'review' && !result && <div className="panel col">
      <h2>Transcript</h2><p className="muted small">Fix obvious mis-hearings, then get your decision.</p>
      {rec.audio && <AudioPlayer blob={rec.audio} />}
      <textarea rows={12} aria-label="Transcript" value={text} onChange={e => setText(e.target.value)} />
      <div className="row"><input type="number" min={0} aria-label="Seconds used" value={seconds} onChange={e => setSeconds(+e.target.value)} style={{ width: 90 }} /><span className="muted small">seconds used · {words(text)} words</span></div>
      <div className="row"><button className="primary" disabled={task.busy} onClick={judge}>Get the {JUDGES[setup.judge].label} judge&apos;s decision</button><button onClick={() => { setPhase('prep'); setText(''); rec.clear(); clock.reset(); prep.reset() }}>Redo speech</button>{rec.audio && <button className="danger" onClick={rec.clear}>Delete recording</button>}</div>
      {task.status}
    </div>}
    {result && <><Verdict r={result} segments={rec.segments} /><div className="row"><button className="primary" onClick={() => { setResult(null); setText(''); rec.clear(); clock.reset(); prep.reset(); setPhase('prep'); prep.start() }}>Run it back</button><button onClick={onDone}>New drill</button></div></>}
  </div>
}

interface Turn { who: 'opp' | 'you'; text: string }
function Crossfire({ setup, onDone }: { setup: Setup; onDone: () => void }) {
  const clock = useClock(180000); const rec = useRecorder(); const task = useTask()
  const [turns, setTurns] = useState<Turn[]>([]); const [text, setText] = useState(''); const [result, setResult] = useState<Judged | null>(null)
  useEffect(() => { if (rec.segments.length) setText(rec.segments.map(x => x.text).join(' ')) }, [rec.segments])
  const log = (t: Turn[]) => t.map(x => `${x.who === 'you' ? 'DEBATER' : 'OPPONENT'}: ${x.text}`).join('\n')
  const opp = (t: Turn[]) => task.run(async () => {
    const r = await askJson<{ line: string }>({ system: `You are the opposing PF debater in crossfire. ${LEVELS[setup.level]} Alternate between answering the debater's questions and asking pointed ones. One or two sentences. Never cite sources that are not in the document.`, prompt: `${doc('case', setup.caseText)}\n${setup.caseIsOpponents ? 'This is YOUR case; defend it.' : "This is the debater's case; attack it."}\n${doc('crossfire so far', log(t) || '(you open)')}\nYour next line.`, schema: S.obj({ line: S.str }), effort: 'low' })
    setTurns([...t, { who: 'opp', text: r.line }])
    clock.start()
  })
  const send = () => { if (!text.trim()) return; rec.stop(); rec.clear(); const t = [...turns, { who: 'you' as const, text: text.trim() }]; setTurns(t); setText(''); opp(t) }
  const finish = () => task.run(async () => {
    clock.pause(); rec.stop()
    const mine = turns.filter(t => t.who === 'you').map(t => t.text).join(' ')
    if (words(mine) < 15) throw new Error('Say a bit more before asking for a decision.')
    const r = await judgeSpeech({ context: `Crossfire exchange:\n${log(turns)}`, transcript: mine, speechLabel: 'Crossfire (judge concessions, question quality, control and composure)', judge: setup.judge, seconds: Math.round(clock.elapsed / 1000), limit: 180 })
    setResult(r)
    await record({ kind: 'crossfire', title: `Crossfire · ${JUDGES[setup.judge].label}`, speech: '', side: setup.side, judge: setup.judge, level: setup.level, transcript: log(turns), seconds: Math.round(clock.elapsed / 1000) }, r)
  })
  if (result) return <div className="col"><Verdict r={result} /><button className="primary" onClick={onDone}>New drill</button></div>
  return <div className="split">
    <div className="panel col">
      <h2>Crossfire</h2>
      {!turns.length && <div className="row"><button className="primary" disabled={task.busy} onClick={() => opp([])}>Opponent asks first</button><span className="muted small">or ask your own question below.</span></div>}
      {turns.map((t, i) => <p key={i}><strong className={t.who === 'you' ? 'pro' : 'con'}>{t.who === 'you' ? 'You' : 'Opponent'}:</strong> {t.text}</p>)}
      <textarea rows={3} aria-label="Your question or answer" value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} />
      <div className="row"><button onClick={() => (rec.recording ? rec.stop() : rec.start().then(ok => { if (ok) clock.start() }))}>{rec.recording ? <><Square size={13} />Stop mic</> : <><Mic size={13} />Speak</>}</button><button className="primary" disabled={task.busy || !text.trim()} onClick={send}>Send</button><button disabled={task.busy} onClick={finish}>End and get decision</button></div>
      {rec.error && <p className="warn small">{rec.error}</p>}{task.status}
    </div>
    <div className="panel col" style={{ alignItems: 'center' }}><ClockFace t={clock} /><button onClick={clock.toggle}>{clock.running ? 'Pause' : 'Start'}</button></div>
  </div>
}

const REPS = { weighing: 'Give two competing impacts from a plausible PF topic (or this resolution) and ask the debater to weigh theirs.', frontline: 'State one specific opposing response and ask the debater to frontline it.', explain: 'Give a dense technical claim and ask the debater to explain it to a lay judge.', impromptu: 'Give a surprise topic and ask for a one-minute structured speech.' }
function QuickRep({ setup, kind, onDone }: { setup: Setup; kind: keyof typeof REPS; onDone: () => void }) {
  const [prompt, setPrompt] = useState(''); const [text, setText] = useState(''); const [result, setResult] = useState<Judged | null>(null)
  const rec = useRecorder(); const clock = useClock(60000); const task = useTask()
  const next = () => task.run(async () => {
    setResult(null); setText(''); rec.clear(); clock.reset()
    const r = await askJson<{ prompt: string }>({ system: `You write 60-second Public Forum drill prompts. ${LEVELS[setup.level]} Do not cite sources.`, prompt: `${REPS[kind]}\nResolution: ${setup.resolution}\n${setup.caseText ? doc('case', setup.caseText.slice(0, 8000)) : ''}\nVariation seed: ${Math.random().toString(36).slice(2)}`, schema: S.obj({ prompt: S.str }), effort: 'low' })
    setPrompt(r.prompt)
  })
  useEffect(() => { next() }, [])
  useEffect(() => { if (rec.segments.length) setText(rec.segments.map(x => x.text).join(' ')) }, [rec.segments])
  useEffect(() => { if (clock.left <= -5000 && rec.recording) rec.stop() }, [clock.left])
  const submit = () => task.run(async () => {
    rec.stop(); clock.pause()
    if (words(text) < 8) throw new Error('Answer with at least a sentence or two.')
    const seconds = Math.round(clock.elapsed / 1000)
    const r = await judgeSpeech({ context: `Drill prompt: ${prompt}`, transcript: text, speechLabel: `60-second ${kind} rep (ballot = "you" if the rep succeeds)`, judge: setup.judge, seconds, limit: 60 })
    setResult(r)
    await record({ kind: 'rep', title: `Quick ${kind} · ${JUDGES[setup.judge].label}`, speech: '', side: setup.side, judge: setup.judge, level: setup.level, transcript: text, seconds, audio: rec.audio }, r)
  })
  return <div className="col">
    <div className="panel col"><p>{prompt || 'Writing your prompt…'}</p>
      <div className="row"><ClockFace t={clock} />
        <button className="primary" disabled={!prompt} onClick={() => (rec.recording ? (rec.stop(), clock.pause()) : rec.start().then(ok => { if (ok) { clock.reset(); setTimeout(clock.start) } }))}>{rec.recording ? <><Square size={13} />Stop</> : <><Mic size={13} />Record answer</>}</button></div>
      <textarea rows={5} aria-label="Your answer" placeholder="Speak, or type your answer…" value={text} onChange={e => setText(e.target.value)} />
      <div className="row"><button disabled={task.busy || !prompt} onClick={submit}>Judge it</button><button disabled={task.busy} onClick={next}>Next prompt</button><button onClick={onDone}>Back</button></div>
      {rec.error && <p className="warn small">{rec.error}</p>}{task.status}
    </div>
    {result && <Verdict r={result} segments={rec.segments} />}
  </div>
}

type Mode = 'speech' | 'frontline' | 'crossfire' | keyof typeof REPS
export default function Drills() {
  const s = useSettings(); const [params] = useSearchParams(); const task = useTask()
  const cases = useLiveQuery(() => db.docs.orderBy('updated').reverse().filter(d => d.kind !== 'speech').toArray())
  const history = useLiveQuery(() => db.practice.orderBy('updated').reverse().toArray()) ?? []
  const [caseId, setCaseId] = useState(params.get('case') ?? ''); const [myId, setMyId] = useState('')
  const [f, setF] = useState<{ mode: Mode; side: Side; speech: SpeechId; judge: JudgeType; level: Level; opp: boolean }>({ mode: 'speech', side: 'con', speech: 'r', judge: 'flay', level: (s.level as Level) in LEVELS ? (s.level as Level) : 'varsity', opp: true })
  const [run, setRun] = useState<{ setup: Setup; scenario?: Scenario; mode: Mode; n: number } | null>(null)
  const [open, setOpen] = useState<Practice | null>(null)
  const picked = cases?.find(c => c.id === (caseId || cases[0]?.id))
  const xp = history.reduce((a, p) => a + p.xp, 0); const days = streak(history.map(p => day(p.updated)), day())
  const wins = history.filter(p => p.result?.ballot === 'you').length
  const badges = [history.length >= 1 && 'First rep', history.length >= 25 && '25 reps', days >= 7 && '7-day streak', history.some(p => p.judge === 'tech' && p.result?.ballot === 'you') && 'Tech ballot', history.some(p => p.judge === 'lay' && p.result?.ballot === 'you') && 'Parent approved', history.some(p => (p.result?.speaks ?? 0) >= 29.5) && '29.5 club'].filter(Boolean)
  const needsCase = !['weighing', 'impromptu', 'explain'].includes(f.mode)
  const go = () => task.run(async () => {
    if (needsCase && !picked) throw new Error('Pick or upload a case first.')
    const caseText = picked ? stripTags(picked.html).slice(0, 40000) : ''
    const setup: Setup = { resolution: s.resolution, caseText, caseName: picked?.title ?? 'none', side: f.side, speech: f.speech, judge: f.judge, level: f.level, frontline: f.mode === 'frontline', caseIsOpponents: f.opp, myCase: f.opp ? stripTags(cases?.find(c => c.id === myId)?.html ?? '').slice(0, 30000) : '' }
    const scenario = f.mode === 'speech' || f.mode === 'frontline' ? await makeScenario(setup) : undefined
    setRun({ setup, scenario, mode: f.mode, n: Date.now() })
  })
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF(x => {
    const n = { ...x, [k]: v }
    if (k === 'mode' && v === 'frontline') { n.opp = false; if (n.speech === 'c' || n.speech === 'f') n.speech = 's' }
    return n
  })
  const seg = <T extends string>(label: string, value: T, options: [T, string][], on: (v: T) => void) => <div className="row" role="group" aria-label={label}><span className="muted small" style={{ width: 62 }}>{label}</span>{options.map(([v, l]) => <button key={v} type="button" className={value === v ? 'on' : ''} aria-pressed={value === v} onClick={() => on(v)}>{l}</button>)}</div>

  if (run) return <Page title="Speech Drills" actions={<button onClick={() => setRun(null)}>Exit drill</button>}>
    {run.mode === 'crossfire' ? <Crossfire key={run.n} setup={run.setup} onDone={() => setRun(null)} />
      : run.scenario ? <SpeechRound key={run.n} setup={run.setup} scenario={run.scenario} onDone={() => setRun(null)} />
      : <QuickRep key={run.n} setup={run.setup} kind={run.mode as keyof typeof REPS} onDone={() => setRun(null)} />}
  </Page>

  return <Page title="Speech Drills" actions={<span className="row"><span className="tag">Lv {level(xp)}</span><span className="tag">{xp} XP</span><span className="tag">{days} day streak</span><span className="tag">{wins}-{history.filter(p => p.result).length - wins} record</span></span>}>
    <div className="split">
      <div className="panel col">
        {seg('Drill', f.mode, [['speech', 'Full speech'], ['frontline', 'Frontline'], ['crossfire', 'Crossfire'], ['weighing', 'Weighing'], ['explain', 'Explain'], ['impromptu', 'Impromptu']], v => set('mode', v as Mode))}
        <div className="row"><span className="muted small" style={{ width: 62 }}>Case</span>
          <select className="grow" aria-label="Case" value={picked?.id ?? ''} onChange={e => setCaseId(e.target.value)}>{!cases?.length && <option value="">No cases yet</option>}{cases?.map(c => <option key={c.id} value={c.id}>{c.title} ({c.side}{c.kind === 'block' ? ', blocks' : ''})</option>)}</select>
          <Link className="btn" to="/wiki">From the wiki</Link>
          <FileButton accept={DOC_TYPES} onFiles={x => task.run(async () => { const id = uid(); await db.docs.add({ id, kind: 'case', title: x[0].name.replace(/\.\w+$/, ''), side: 'pro', html: await fileToHtml(x[0]), category: '', against: '', updated: Date.now() }); setCaseId(id) })}>Upload</FileButton></div>
        {needsCase && seg('Case is', f.opp ? 'opp' : 'mine', [['opp', "Opponent's (hit it)"], ['mine', 'Mine (defend it)']], v => set('opp', v === 'opp'))}
        {needsCase && f.opp && <div className="row"><span className="muted small" style={{ width: 62 }}>My case</span><select className="grow" aria-label="My case" value={myId} onChange={e => setMyId(e.target.value)}><option value="">None (AI assumes a simple one)</option>{cases?.filter(c => c.id !== picked?.id).map(c => <option key={c.id} value={c.id}>{c.title} ({c.side})</option>)}</select></div>}
        {seg('Side', f.side, [['pro', 'Pro'], ['con', 'Con']], v => set('side', v))}
        {(f.mode === 'speech' || f.mode === 'frontline') && seg('Speech', f.speech, SPEECHES.filter(x => f.mode === 'speech' || x.id === 'r' || x.id === 's').map(x => [x.id, `${x.name} ${x.min}:00`] as [SpeechId, string]), v => set('speech', v))}
        {seg('Judge', f.judge, (Object.keys(JUDGES) as JudgeType[]).map(j => [j, JUDGES[j].label] as [JudgeType, string]), v => set('judge', v))}
        <p className="muted small" style={{ marginLeft: 70 }}>{JUDGES[f.judge].blurb}</p>
        {seg('Level', f.level, [['novice', 'Novice'], ['varsity', 'Varsity'], ['toc', 'TOC']], v => set('level', v))}
        <div className="row"><button className="primary" disabled={task.busy} onClick={go}>Start drill</button>{!s.apiKey && <Link to="/settings">Add your API key first</Link>}</div>
        {task.status}
      </div>
      <div className="col">
        <div className="panel"><h2>Badges</h2>{badges.length ? <div className="row">{badges.map(b => <span className="tag" key={b as string}>{b}</span>)}</div> : <p className="muted small">Finish a rep to earn your first.</p>}</div>
        <div className="panel"><h2>History</h2>
          {history.length > 1 && <div className="row" style={{ alignItems: 'flex-end', gap: 3, height: 50 }} role="img" aria-label="Recent scores">{history.slice(0, 20).reverse().map(p => <div key={p.id} title={`${p.score}`} style={{ width: 10, height: `${Math.max(4, p.score)}%`, background: 'var(--accent)' }} />)}</div>}
          {!history.length && <Empty>No reps yet.</Empty>}
          {history.slice(0, 12).map(p => <div className="item" key={p.id}><button className="link title" onClick={() => setOpen(open?.id === p.id ? null : p)}>{p.title}</button><span className="muted small">{p.score}</span></div>)}
        </div>
      </div>
    </div>
    {open?.result && <div className="col" style={{ marginTop: 14 }}><div className="row"><h2 className="grow">{open.title} · {new Date(open.updated).toLocaleString()}</h2>{open.audio && <><AudioPlayer blob={open.audio} /><button onClick={async () => { await db.practice.update(open.id, { audio: undefined }); setOpen({ ...open, audio: undefined }) }}>Delete recording</button></>}<button className="danger" onClick={async () => { await db.practice.delete(open.id); setOpen(null) }}>Delete</button></div><Verdict r={open.result} /><details className="panel"><summary>Transcript</summary><p style={{ whiteSpace: 'pre-wrap' }}>{open.transcript}</p></details></div>}
  </Page>
}
