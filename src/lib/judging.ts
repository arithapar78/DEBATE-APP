import type { Judged } from '../db'
import { askJson, doc, S } from './ai'
import { JUDGES, LEVELS, verifiedQuote, type JudgeType, type Level } from './judge'
import { SPEECHES, type Side, type SpeechId, other } from './pf'
import { words } from './util'

export interface Scenario { motionNote: string; flow: { speech: string; side: string; args: string[] }[]; task: string; mustAnswer: string[] }
export interface Setup { resolution: string; caseText: string; caseName: string; side: Side; speech: SpeechId; judge: JudgeType; level: Level; frontline: boolean; caseIsOpponents: boolean; myCase?: string }
const speechName = (id: SpeechId) => SPEECHES.find(s => s.id === id)!.name

export async function makeScenario(s: Setup, signal?: AbortSignal) {
  const mine = s.caseIsOpponents ? `The attached case is the OPPONENT's (${other(s.side)}) case.` : `The attached case is the debater's own (${s.side}) case.`
  const sc = await askJson<Scenario>({
    system: `You build realistic Public Forum practice rounds. Stop the round exactly before the debater's speech. ${LEVELS[s.level]} The opponent debates the way a team facing a ${s.judge} judge would (${s.judge === 'tech' ? 'line by line, jargon fine' : 'plain language, narrative'}). Opposing arguments are analytics you write: give warrants but never cite authors, studies or statistics that are not in the attached document.`,
    prompt: `Resolution: ${s.resolution || '(infer from the case)'}\nDebater: ${s.side}, giving the ${speechName(s.speech)}.\n${mine}\n${s.frontline ? 'FRONTLINE DRILL: the opponent must have just read several distinct responses to the debater\'s arguments that the debater now has to frontline.' : ''}\n${doc(s.caseName, s.caseText)}\n${s.myCase ? `The debater's OWN case, which their side already read (build their constructive from this, add nothing):\n${doc('my case', s.myCase)}` : s.caseIsOpponents ? 'No own case was supplied: keep any constructive you assume for the debater to two short, generic contentions and say so in motionNote.' : ''}\n\nReturn the flow so far (each earlier speech as short numbered flow tags, empty list if the debater speaks first), a one-paragraph task, and the list of things a good speech must answer.`,
    schema: S.obj({ motionNote: S.str, flow: S.arr(S.obj({ speech: S.str, side: S.str, args: S.arr(S.str) })), task: S.str, mustAnswer: S.arr(S.str) }),
    effort: 'low', signal,
  })
  sc.flow.forEach(f => { f.args = f.args.map(a => a.replace(/^\s*\d+[.)]\s*/, '')) })
  return sc
}
const verdict = S.obj({
  ballot: S.enum('you', 'opponent'), speaks: S.num, score: S.int, rfd: S.str,
  rubric: S.arr(S.obj({ name: S.str, score: S.int, note: S.str })),
  strengths: S.arr(S.obj({ point: S.str, quote: S.str })),
  fixes: S.arr(S.obj({ point: S.str, quote: S.str, rewrite: S.str })),
  dropped: S.arr(S.str), nextDrill: S.str,
})
export async function judgeSpeech(o: { context: string; transcript: string; speechLabel: string; judge: JudgeType; seconds: number; limit: number; signal?: AbortSignal }): Promise<Judged> {
  const wc = words(o.transcript); const wpm = o.seconds > 5 ? Math.round(wc / (o.seconds / 60)) : 0
  const r = await askJson<Judged>({
    system: `${JUDGES[o.judge].persona}\nYou are judging one practice speech. The transcript comes from browser speech recognition, so ignore punctuation and likely mis-hearings. Judge only what was actually said; never credit or quote words that are not in the transcript. Rubric (0-10 each): Organization, Clarity, Warranting, Evidence use, Responsiveness, Weighing, Persuasiveness, Delivery (pace, filler, repetition), Time use. For a constructive, score Responsiveness on how well it pre-empts. "score" is 0-100 overall, "speaks" is 25-30. "quote" must be copied verbatim from the transcript, or be empty. "ballot" is whether this speech leaves the debater winning or losing the round for this judge. This is coaching, not an official result.`,
    prompt: `Speech: ${o.speechLabel}. Time used: ${o.seconds}s of ${o.limit}s. Pace: ${wpm ? wpm + ' wpm' : 'unknown (typed)'}.\n${doc('round so far', o.context)}\n${doc('debater transcript', o.transcript)}`,
    schema: verdict, effort: 'medium', signal: o.signal,
  })
  r.strengths = r.strengths.map(s => ({ ...s, quote: verifiedQuote(s.quote, o.transcript) }))
  r.fixes = r.fixes.map(s => ({ ...s, quote: verifiedQuote(s.quote, o.transcript) }))
  r.score = Math.max(0, Math.min(100, r.score)); r.speaks = Math.max(25, Math.min(30, r.speaks))
  return r
}
export const speechHeading = (f: { side: string; speech: string }) => (f.speech.toLowerCase().startsWith(f.side.toLowerCase()) ? f.speech : `${f.side} ${f.speech}`)
export const flowText = (sc: Scenario) => sc.flow.map(f => `${speechHeading(f)}:\n${f.args.map((a, i) => `  ${i + 1}. ${a}`).join('\n')}`).join('\n')
