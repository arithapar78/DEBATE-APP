export const uid = () => crypto.randomUUID()
export const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
export const stripTags = (h: string) => h.replace(/<\/(p|h\d|li|div)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
export const words = (s: string) => (s.match(/[\p{L}\p{N}'’$%.,-]*[\p{L}\p{N}]/gu) ?? []).length
export const fmtTime = (ms: number) => { const neg = ms < 0; const s = neg ? Math.floor(-ms / 1000) : Math.ceil(ms / 1000); return `${neg ? '+' : ''}${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }
export const speakSeconds = (wordCount: number, wpm: number) => Math.round((wordCount / Math.max(wpm, 1)) * 60)
export const day = (t = Date.now()) => new Date(t - new Date(t).getTimezoneOffset() * 60000).toISOString().slice(0, 10)
export function download(name: string, data: Blob | string, type = 'text/plain') {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(typeof data === 'string' ? new Blob([data], { type }) : data)
  a.download = name.replace(/[^\w.\- ]+/g, '_')
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
