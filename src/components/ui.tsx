import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Loader2 } from 'lucide-react'

export function Page({ title, actions, children, wide }: { title: string; actions?: ReactNode; children: ReactNode; wide?: boolean }) {
  return <div className={`page${wide ? ' wide' : ''}`}><div className="head"><h1>{title}</h1>{actions}</div>{children}</div>
}
export const Empty = ({ children }: { children: ReactNode }) => <div className="empty">{children}</div>
export const Spinner = ({ label = 'Working…' }: { label?: string }) => <span className="row muted" role="status"><Loader2 size={14} className="spin" />{label}</span>
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    if (!ref.current?.contains(document.activeElement)) ref.current?.focus()
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', key)
    return () => { window.removeEventListener('keydown', key); prev?.focus?.() }
  }, [])
  return <div className="scrim" onMouseDown={e => e.target === e.currentTarget && onClose()}><div className="modal col" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}><div className="row"><h2 className="grow">{title}</h2><button className="ghost" onClick={onClose}>Close</button></div>{children}</div></div>
}
/** Run an async action with busy + error state. */
export function useTask() {
  const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [msg, setMsg] = useState('')
  const run = async (fn: () => Promise<string | void>) => {
    setBusy(true); setError(''); setMsg('')
    try { setMsg((await fn()) || '') } catch (e) { setError(e instanceof Error ? e.message : String(e)) } finally { setBusy(false) }
  }
  const status = <>{busy && <Spinner />}{error && <div className="error" role="alert">{error}</div>}{msg && <div className="note" role="status">{msg}</div>}</>
  return { busy, run, status, setError }
}
export function FileButton({ accept, multiple, onFiles, children }: { accept: string; multiple?: boolean; onFiles: (f: File[]) => void; children: ReactNode }) {
  const ref = useRef<HTMLInputElement>(null)
  return <><button type="button" onClick={() => ref.current?.click()}>{children}</button><input ref={ref} type="file" hidden accept={accept} multiple={multiple} onChange={e => { const f = [...(e.target.files ?? [])]; e.target.value = ''; if (f.length) onFiles(f) }} /></>
}
export const DOC_TYPES = '.docx,.pdf,.txt,.md,.html,.htm'
