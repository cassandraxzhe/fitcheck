import { useCallback, useEffect, useState } from 'react'
import { api, type Item } from './api'
import { Check, Closet, Outfits, StatsScreen } from './screens'

type Tab = 'closet' | 'outfits' | 'check' | 'stats'
const TABS: { id: Tab; label: string; glyph: string }[] = [
  { id: 'closet', label: 'Closet', glyph: '▦' },
  { id: 'outfits', label: 'Outfits', glyph: '✦' },
  { id: 'check', label: 'Check', glyph: '?' },
  { id: 'stats', label: 'Stats', glyph: '◔' },
]
const SUB: Record<Tab, string> = {
  closet: 'Everything you own', outfits: 'Wear what you have', check: 'Before you buy', stats: 'Waste avoided',
}

export default function App() {
  const [tab, setTab] = useState<Tab>('closet')
  const [items, setItems] = useState<Item[]>([])
  const [err, setErr] = useState('')
  const reload = useCallback(() => { api.items().then(setItems).catch(e => setErr(String(e))) }, [])
  useEffect(() => { reload() }, [reload])

  return (
    <div className="app">
      <div className="topbar"><h1>FitCheck</h1><span className="sub">{SUB[tab]}</span></div>
      {err && <p className="error">Can't reach the API — is the backend running? ({err})</p>}
      {tab === 'closet' && <Closet items={items} reload={reload} />}
      {tab === 'outfits' && <Outfits items={items} reload={reload} />}
      {tab === 'check' && <Check items={items} />}
      {tab === 'stats' && <StatsScreen items={items} />}
      <nav className="tabbar">
        {TABS.map(t => <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}><span className="glyph">{t.glyph}</span>{t.label}</button>)}
      </nav>
    </div>
  )
}
