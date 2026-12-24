import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Mic, Square } from 'lucide-react'
import { db } from '../db'
import { DOC_TYPES, Empty, FileButton, Page, useTask } from '../components/ui'
import { useRecorder } from '../components/recorder'
import Verdict, { AudioPlayer } from '../components/Verdict'
import { askJson, doc, S } from '../lib/ai'
import { fileToHtml } from '../lib/files'
import { clean } from '../lib/cards'
import { JUDGES, verifiedQuote, type JudgeType } from '../lib/judge'
import { judgeSpeech } from '../lib/judging'
import { download, esc, stripTags, uid, words } from '../lib/util'
import { useSettings } from '../lib/settings'
import { SPEECHES, type SpeechId } from '../lib/pf'

interface CaseResult { summary: string; scores: { name: string; score: number; note: string }[]; issues: { quote: string; problem: string; fix: string }[]; counters: { response: string; answer: string }[] }

function SpeechReview() {
  const task = useTask(); const rec = useRecorder()
  const [text, setText] = useState(''); const [speech, setSpeech] = useState<SpeechId>('r'); const [judge, setJudge] = useState<JudgeType>('flay'); const [round, setRound] = useState('')
  const [audio, setAudio] = useState<Blob>(); const [seconds, setSeconds] = useState(0); const [id, setId] = useState('')
  const past = useLiveQuery(() => db.practice.where('kind').equals('review').reverse().sortBy('updated')) ?? []
  useEffect(() => { if (rec.segments.length) { setText(rec.segments.map(x => x.text).join(' ')); setSeconds(rec.segments[rec.segments.length - 1].at) } }, [rec.segments])
  const current = past.find(p => p.id === id)
  const limit = SPEECHES.find(x => x.id === speech)!.min * 60
  const run = () => task.run(async () => {
    if (words(text) < 30) throw new Error('Paste or record at least 30 words.')
    const r = await judgeSpeech({ context: round || '(No round context supplied; judge the speech on its own.)', transcript: text, speechLabel: SPEECHES.find(x => x.id === speech)!.name, judge, seconds, limit })
    const pid = uid()
    await db.practice.add({ id: pid, updated: Date.now(), kind: 'review', title: `Review: ${SPEECHES.find(x => x.id === speech)!.name}`, speech, side: 'pro', judge, level: 'varsity', transcript: text, seconds, result: r, score: r.score, xp: Math.round(r.score / 2), audio: rec.audio ?? audio })
    setId(pid)
  })
  return <div className="col">
    <div className="panel col">
      <div className="row">
        <button onClick={() => (rec.recording ? rec.stop() : rec.start())}>{rec.recording ? <><Square size={13} />Stop recording</> : <><Mic size={13} />Record</>}</button>
        <FileButton accept="audio/*,video/*" onFiles={f => { if (f[0].size > 50e6) task.setError('Audio over 50 MB.'); else setAudio(f[0]) }}>Attach audio</FileButton>
        <FileButton accept={DOC_TYPES} onFiles={f => task.run(async () => { setText(stripTags(await fileToHtml(f[0]))) })}>Load transcript</FileButton>
        <select aria-label="Speech" value={speech} onChange={e => setSpeech(e.target.value as SpeechId)}>{SPEECHES.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        <select aria-label="Judge" value={judge} onChange={e => setJudge(e.target.value as JudgeType)}>{Object.entries(JUDGES).map(([k, v]) => <option key={k} value={k}>{v.label} judge</option>)}</select>
        <input type="number" aria-label="Seconds used" style={{ width: 80 }} value={seconds} onChange={e => setSeconds(+e.target.value)} /><span className="muted small">sec</span>
      </div>
      {(rec.audio ?? audio) && <AudioPlayer blob={(rec.audio ?? audio)!} />}
      {audio && !rec.audio && <p className="muted small">Uploaded audio is stored for playback but can&apos;t be transcribed here: paste what you said below, or record live instead.</p>}
      <textarea rows={8} aria-label="Speech transcript" placeholder="Transcript" value={text} onChange={e => setText(e.target.value)} />
      <textarea rows={2} aria-label="Round context" placeholder="Optional: what had happened in the round?" value={round} onChange={e => setRound(e.target.value)} />
      <div className="row"><button className="primary" disabled={task.busy} onClick={run}>Review speech</button></div>
      {rec.error && <p className="warn small">{rec.error}</p>}{task.status}
    </div>
    {current?.result && <Verdict r={current.result} segments={rec.segments} />}
    <div className="panel"><h2>Past reviews</h2>{!past.length && <Empty>None yet.</Empty>}{past.map(p => <div className="item" key={p.id}><button className="link title" onClick={() => setId(p.id)}>{p.title} · {new Date(p.updated).toLocaleString()}</button><span className="muted small">{p.score}</span><button className="ghost danger" onClick={() => db.practice.delete(p.id)}>Delete</button></div>)}</div>
  </div>
}

function CaseReview() {
  const s = useSettings(); const task = useTask()
  const cases = useLiveQuery(() => db.docs.orderBy('updated').reverse().filter(d => d.kind === 'case').toArray()) ?? []
  const past = useLiveQuery(() => db.reviews.orderBy('updated').reverse().toArray()) ?? []
  const [caseId, setCaseId] = useState(''); const [id, setId] = useState('')
  const picked = cases.find(c => c.id === caseId) ?? cases[0]
  const run = () => task.run(async () => {
    if (!picked || words(stripTags(picked.html)) < 40) throw new Error('Pick a case with at least 40 words.')
    const text = stripTags(picked.html)
    const r = await askJson<CaseResult>({
      system: 'You are an expert PF coach reviewing a case. Score 0-10: Argument strength, Evidence quality, Logical consistency, Internal links, Impact explanation, Framework, Weighing, Vulnerability, Resolution relevance, Clarity. Each issue quotes the case verbatim. All your text is coaching, never evidence.',
      prompt: `Resolution: ${s.resolution || '(not given)'}\n${doc(picked.title, text)}`,
      schema: S.obj({ summary: S.str, scores: S.arr(S.obj({ name: S.str, score: S.int, note: S.str })), issues: S.arr(S.obj({ quote: S.str, problem: S.str, fix: S.str })), counters: S.arr(S.obj({ response: S.str, answer: S.str })) }),
    })
    const html = `<p>${esc(r.summary)}</p><h3>Scores</h3><ul>${r.scores.map(x => `<li><strong>${esc(x.name)} ${x.score}/10</strong> ${esc(x.note)}</li>`).join('')}</ul><h3>Fixes</h3>${r.issues.map(x => `${verifiedQuote(x.quote, text) ? `<blockquote>“${esc(x.quote)}”</blockquote>` : ''}<p><strong>${esc(x.problem)}</strong><br>${esc(x.fix)}</p>`).join('')}<h3>Expect these responses</h3>${r.counters.map(x => `<p><strong>${esc(x.response)}</strong><br>${esc(x.answer)}</p>`).join('')}`
    const rid = uid(); await db.reviews.add({ id: rid, title: picked.title, html, updated: Date.now() }); setId(rid)
  })
  const cur = past.find(p => p.id === id)
  return <div className="col">
    <div className="row"><select aria-label="Case" value={picked?.id ?? ''} onChange={e => setCaseId(e.target.value)}>{!cases.length && <option value="">No cases yet</option>}{cases.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select><button className="primary" disabled={!picked || task.busy} onClick={run}>Review case</button></div>
    {task.status}
    {cur && <div className="panel prose"><div className="row"><h2 className="grow">{cur.title}</h2><button onClick={() => download(`${cur.title}-review.html`, cur.html, 'text/html')}>Export</button></div><div dangerouslySetInnerHTML={{ __html: clean(cur.html) }} /></div>}
    <div className="panel"><h2>Past reviews</h2>{!past.length && <Empty>None yet.</Empty>}{past.map(p => <div className="item" key={p.id}><button className="link title" onClick={() => setId(p.id)}>{p.title} · {new Date(p.updated).toLocaleString()}</button><button className="ghost danger" onClick={() => db.reviews.delete(p.id)}>Delete</button></div>)}</div>
  </div>
}
export default function Reviews({ kind }: { kind: 'speech' | 'case' }) {
  return <Page title={kind === 'speech' ? 'Speech Review' : 'Case Review'}>{kind === 'speech' ? <SpeechReview /> : <CaseReview />}</Page>
}
