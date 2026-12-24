import { useSyncExternalStore } from 'react'
export interface Settings { apiKey: string; model: string; theme: 'dark' | 'light'; name: string; level: string; resolution: string; school: string; wpm: number; onboarded: boolean; caselist: string; hidden: string[]; shorthand: string; prepMin: number; dailyCapUsd: number; wikiRelay: string }
const DEFAULTS: Settings = { apiKey: '', model: 'claude-opus-5-6', theme: 'dark', name: '', level: 'varsity', resolution: '', school: '', wpm: 200, onboarded: false, caselist: 'hspf26', hidden: [], shorthand: 'uq=uniqueness\nli=link\nil=internal link\nimp=impact\nnl=no link\nlt=link turn\nit=impact turn\nmag=magnitude\nprob=probability\ntf=timeframe\ned=economic decline', prepMin: 3, dailyCapUsd: 5, wikiRelay: '' }
const KEY = 'outweigh.settings'
const load = (): Settings => { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } } catch { return DEFAULTS } }
let current = load(); const subs = new Set<() => void>()
export const getSettings = () => current
export function setSettings(p: Partial<Settings>) { current = { ...current, ...p }; localStorage.setItem(KEY, JSON.stringify(current)); document.documentElement.dataset.theme = current.theme; subs.forEach(f => f()) }
export const useSettings = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, getSettings)
