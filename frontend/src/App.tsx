import { useCallback, useEffect, useState, type ReactElement } from 'react'
import { api, type Item, type Stats } from './api'
import { Icon } from './components'
import { Home } from './Home'
import { Onboarding } from './Onboarding'
import { Closet, Outfits, You } from './screens'

type Tab = 'home' | 'closet' | 'outfits' | 'you'
const TABS: { id: Tab; label: string; icon: (s?: number) => ReactElement }[] = [
  { id: 'home', label: 'Home', icon: Icon.home },
  { id: 'closet', label: 'Closet', icon: Icon.grid },
  { id: 'outfits', label: 'Outfits', icon: Icon.hanger },
  { id: 'you', label: 'You', icon: Icon.user },
]

const readTab = (): Tab => {
  const h = location.hash.replace('#', '') as Tab
  return TABS.some(t => t.id === h) ? h : 'home'
}
const safeGet = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const safeSet = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* private mode */ } }

export default function App() {
  const [tab, setTabState] = useState<Tab>(readTab)
  const [items, setItems] = useState<Item[] | null>(null)
  const [stats, setStats] = useState<Stats | null>(null)
  const [err, setErr] = useState('')
  const [theme, setThemeState] = useState(safeGet('fc-theme') ?? 'system')
  const [onboarded, setOnboarded] = useState(safeGet('fc-onboarded') === '1')

  const setTab = (t: Tab) => { location.hash = t; setTabState(t); window.scrollTo({ top: 0 }) }
  useEffect(() => { const f = () => setTabState(readTab()); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f) }, [])

  const setTheme = (t: string) => { setThemeState(t); safeSet('fc-theme', t) }
  useEffect(() => {
    if (theme === 'system') delete document.documentElement.dataset.theme
    else document.documentElement.dataset.theme = theme
  }, [theme])

  const reload = useCallback(() => {
    api.items().then(setItems).catch(e => setErr(String(e)))
    api.stats().then(setStats).catch(() => {})
  }, [])
  useEffect(() => { reload() }, [reload])

  const finishOnboarding = () => { safeSet('fc-onboarded', '1'); setOnboarded(true); reload() }

  if (items === null) return <div className="page"><div className="empty">{err ? <p className="error">Can't reach the API. Is the backend running? ({err})</p> : null}</div></div>
  if (!onboarded && items.length === 0) return <Onboarding onDone={finishOnboarding} />

  const go = (t: Tab) => setTab(t)
  return (
    <div className="shell">
      <nav className="sidenav" aria-label="Main">
        <div className="brand">FitCheck</div>
        {TABS.map(t => <a key={t.id} href={'#' + t.id} className={tab === t.id ? 'active' : ''} onClick={e => { e.preventDefault(); setTab(t.id) }}>{t.icon(18)}{t.label}</a>)}
      </nav>
      <main className="main">
        {err && <p className="error page">Can't reach the API ({err})</p>}
        {tab === 'home' && <Home items={items} stats={stats} reload={reload} go={go} />}
        {tab === 'closet' && <Closet items={items} reload={reload} />}
        {tab === 'outfits' && <Outfits items={items} reload={reload} />}
        {tab === 'you' && <You items={items} stats={stats} theme={theme} setTheme={setTheme} />}
      </main>
      <nav className="tabbar" aria-label="Main">
        {TABS.map(t => <a key={t.id} href={'#' + t.id} className={tab === t.id ? 'active' : ''} onClick={e => { e.preventDefault(); setTab(t.id) }}>{t.label}</a>)}
      </nav>
    </div>
  )
}
