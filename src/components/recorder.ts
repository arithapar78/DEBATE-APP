import { useEffect, useRef, useState } from 'react'
export interface Seg { at: number; text: string }
interface Rec { continuous: boolean; interimResults: boolean; lang: string; onresult: (e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void; onend: () => void; onerror: (e: { error: string }) => void; start(): void; stop(): void }
const SR = () => (window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: new () => Rec }).webkitSpeechRecognition
export const canTranscribe = () => !!SR()

/** Records audio locally and, where the browser supports it, transcribes live. */
export function useRecorder() {
  const [recording, setRecording] = useState(false); const [segments, setSegments] = useState<Seg[]>([]); const [interim, setInterim] = useState('')
  const [audio, setAudio] = useState<Blob | undefined>(); const [error, setError] = useState('')
  const media = useRef<MediaRecorder | null>(null); const rec = useRef<Rec | null>(null); const live = useRef(false); const t0 = useRef(0)
  const stop = () => {
    live.current = false; setRecording(false); setInterim('')
    rec.current?.stop()
    if (media.current?.state !== 'inactive') media.current?.stop()
  }
  const start = async () => {
    setError(''); setSegments([]); setAudio(undefined)
    let stream: MediaStream
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }) }
    catch { setError('Microphone access was not granted. You can still type or paste your speech below.'); return false }
    const chunks: Blob[] = []; const m = new MediaRecorder(stream)
    m.ondataavailable = e => chunks.push(e.data)
    m.onstop = () => { setAudio(new Blob(chunks, { type: m.mimeType })); stream.getTracks().forEach(t => t.stop()) }
    m.start(); media.current = m; live.current = true; t0.current = Date.now(); setRecording(true)
    const C = SR()
    if (!C) { setError('This browser has no speech recognition (use Chrome or Edge). Audio is recorded; type the speech afterwards.'); return true }
    const r = new C(); r.continuous = true; r.interimResults = true; r.lang = 'en-US'
    r.onresult = e => {
      let tmp = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i]
        if (res.isFinal) { const seg = { at: Math.round((Date.now() - t0.current) / 1000), text: res[0].transcript.trim() }; setSegments(s => [...s, seg]) } else tmp += res[0].transcript
      }
      setInterim(tmp)
    }
    r.onerror = e => { if (e.error !== 'no-speech' && e.error !== 'aborted') setError(`Transcription problem: ${e.error}. Audio is still recording.`) }
    r.onend = () => { if (live.current) { try { r.start() } catch { /* already running */ } } }
    r.start(); rec.current = r
    return true
  }
  useEffect(() => () => stop(), [])
  return { recording, segments, interim, audio, error, start, stop, clear: () => { setSegments([]); setAudio(undefined) } }
}
