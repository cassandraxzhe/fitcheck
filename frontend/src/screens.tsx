import { useEffect, useMemo, useState } from 'react'
import { api, CATEGORIES, CATEGORY_LABEL, emptyTags, type Category, type Item, type Outfit, type Stats, type Tags } from './api'
import { Icon, ItemTile, Rule, Sheet, Stat, TagEditor, Thumb } from './components'

// ---------------------------------------------------------------- Closet
export function Closet({ items, reload }: { items: Item[]; reload: () => void }) {
  const [filter, setFilter] = useState<Category | 'all' | 'unworn'>('all')
  const [adding, setAdding] = useState(false)
  const [open, setOpen] = useState<Item | null>(null)
  const unworn = items.filter(i => i.wear_count === 0)
  const shown = items.filter(i => filter === 'all' ? true : filter === 'unworn' ? i.wear_count === 0 : i.category === filter)

  return (
    <div className="page">
      <header className="masthead">
        <h1 className="t-title">Closet</h1>
        <span className="label">{items.length} piece{items.length === 1 ? '' : 's'}</span>
      </header>

      <div className="chips" style={{ marginTop: 14 }}>
        <button className={'chip' + (filter === 'all' ? ' on' : '')} onClick={() => setFilter('all')}>All</button>
        {CATEGORIES.map(c => {
          const n = items.filter(i => i.category === c).length
          return n ? <button key={c} className={'chip' + (filter === c ? ' on' : '')} onClick={() => setFilter(c)}>{CATEGORY_LABEL[c]} {n}</button> : null
        })}
      </div>

      {unworn.length > 0 && filter !== 'unworn' && (
        <div className="nudge">
          <span className="t-quote clay">{unworn.length} piece{unworn.length === 1 ? '' : 's'}, never worn.</span>
          <button className="link" onClick={() => setFilter('unworn')}>Start here</button>
        </div>
      )}
      {filter === 'unworn' && (
        <div className="nudge">
          <span className="t-quote clay">Wear one of these before buying anything new.</span>
          <button className="link" onClick={() => setFilter('all')}>All pieces</button>
        </div>
      )}

      {items.length === 0 && (
        <div className="empty">
          <p className="t-quote ink-2" style={{ margin: 0 }}>Your closet is empty.</p>
          <p className="caption">Add what you own. The more complete it is, the better the shopping check gets.</p>
          <button className="btn" onClick={() => setAdding(true)}>{Icon.plus(18)}Add a piece</button>
        </div>
      )}

      <div className="grid c2 wide" style={{ marginTop: 14 }}>
        {shown.map(i => (
          <ItemTile key={i.id} item={i} onClick={() => setOpen(i)} tag={i.wear_count ? undefined : 'Unworn'}
                    meta={i.wear_count ? `worn ${i.wear_count}×` : i.price ? `$${i.price}` : undefined} />
        ))}
      </div>

      <button className="fab" aria-label="Add a piece" onClick={() => setAdding(true)}>{Icon.plus(24)}</button>
      {adding && <AddItemSheet onClose={() => { setAdding(false); reload() }} />}
      {open && <ItemSheet item={open} onClose={() => { setOpen(null); reload() }} />}
    </div>
  )
}

export function AddItemSheet({ onClose, title = 'Add to closet' }: { onClose: () => void; title?: string }) {
  const [tags, setTags] = useState<Tags>(emptyTags())
  const [photo, setPhoto] = useState<File | null>(null)
  const [predictionId, setPredictionId] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [count, setCount] = useState(0)
  const [err, setErr] = useState('')
  const save = async (again: boolean) => {
    setSaving(true); setErr('')
    try {
      await api.createItem(tags, photo, predictionId)
      setCount(c => c + 1)
      if (again) { setTags(emptyTags()); setPhoto(null); setPredictionId(null) } else onClose()
    } catch (e) { setErr(String(e)) } finally { setSaving(false) }
  }
  return (
    <Sheet title={count ? `${title} · ${count} added` : title} onClose={onClose}>
      <TagEditor tags={tags} onChange={setTags} photo={photo} onPhoto={setPhoto} onPrediction={setPredictionId} compact />
      {err && <p className="error">{err}</p>}
      <div className="row" style={{ marginTop: 16 }}>
        <button className="btn lg grow" disabled={saving || !tags.category} onClick={() => save(true)}>Save, add another</button>
        <button className="btn lg secondary strong grow" disabled={saving} onClick={() => save(false)}>Save, done</button>
      </div>
    </Sheet>
  )
}

function ItemSheet({ item, onClose }: { item: Item; onClose: () => void }) {
  const [editing, setEditing] = useState(false)
  const [tags, setTags] = useState<Tags>({ ...item })
  const wear = async () => { await api.logWear({ item_ids: [item.id] }); onClose() }
  const remove = async () => { await api.deleteItem(item.id); onClose() }
  const archive = async () => { await api.updateItem(item.id, { archived: true }); onClose() }
  const save = async () => { await api.updateItem(item.id, tags); onClose() }
  const cpw = item.price && item.wear_count ? (item.price / item.wear_count).toFixed(2) : null

  if (editing) {
    return (
      <Sheet title="Edit piece" onClose={onClose}>
        <TagEditor tags={tags} onChange={setTags} photo={null} onPhoto={() => {}} />
        <div className="row" style={{ marginTop: 16 }}>
          <button className="btn lg grow" onClick={save}>Save</button>
          <button className="btn lg secondary grow" onClick={() => setEditing(false)}>Cancel</button>
        </div>
      </Sheet>
    )
  }
  return (
    <Sheet title={item.name || item.subcategory} onClose={onClose}>
      <div style={{ maxWidth: 320 }}><ItemTile item={item} /></div>
      <p className="caption" style={{ marginTop: 12 }}>
        {CATEGORY_LABEL[item.category]} · {item.subcategory} · {item.colors.join(', ')} · {item.pattern}{item.material ? ` · ${item.material}` : ''}
      </p>
      <div className="stats" style={{ marginTop: 8 }}>
        <Stat n={item.wear_count} label="wears" tone={item.wear_count ? undefined : 'clay'} />
        <Stat n={cpw ? `$${cpw}` : '—'} label="per wear" />
        <Stat n={item.last_worn ?? '—'} label="last worn" />
      </div>
      <div className="row wrap" style={{ marginTop: 20 }}>
        <button className="btn" onClick={wear}>Wore it today</button>
        <button className="btn secondary strong" onClick={() => setEditing(true)}>Edit</button>
        <button className="btn secondary" onClick={archive}>Passed it on</button>
        <button className="btn secondary" onClick={remove}>Delete</button>
      </div>
    </Sheet>
  )
}

// ---------------------------------------------------------------- Outfits
const SLOTS: { cat: Category; label: string }[] = [
  { cat: 'top', label: 'Top' }, { cat: 'bottom', label: 'Bottom' }, { cat: 'one_piece', label: 'or a one-piece' },
  { cat: 'outerwear', label: 'Layer' }, { cat: 'shoes', label: 'Shoes' }, { cat: 'accessory', label: 'Accessory' },
]

export function Outfits({ items, reload }: { items: Item[]; reload: () => void }) {
  const byId = useMemo(() => Object.fromEntries(items.map(i => [i.id, i])), [items])
  const [picked, setPicked] = useState<Record<string, number | null>>({})
  const [outfits, setOutfits] = useState<Outfit[]>([])
  const [suggestions, setSuggestions] = useState<{ score: number; item_ids: number[] }[] | null>(null)
  const [total, setTotal] = useState(0)
  const [msg, setMsg] = useState('')
  const loadOutfits = () => api.outfits().then(setOutfits)
  useEffect(() => { loadOutfits() }, [])

  const chosen = Object.values(picked).filter((x): x is number => x != null)
  const save = async () => { await api.createOutfit(chosen); setPicked({}); loadOutfits(); setMsg('Saved.') }
  const wearNow = async () => {
    const o = await api.createOutfit(chosen); await api.logWear({ outfit_id: o.id })
    setPicked({}); loadOutfits(); reload(); setMsg('Logged for today.')
  }
  const suggest = async () => { const r = await api.suggest(6); setSuggestions(r.suggestions); setTotal(r.total_possible) }
  const use = (ids: number[]) => {
    const next: Record<string, number | null> = {}
    ids.forEach(id => { const it = byId[id]; if (it) next[it.category] = id })
    setPicked(next); window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="page">
      <header className="masthead">
        <h1 className="t-title">Outfits</h1>
        <span className="label">{outfits.length} saved</span>
      </header>

      <Rule label="Nothing to wear?" action="Suggest" onAction={suggest} />
      {suggestions === null && <p className="caption" style={{ marginTop: 10 }}>Combinations from what you already own, favouring pieces you haven't worn lately.</p>}
      {suggestions && suggestions.length === 0 && <p className="caption" style={{ marginTop: 10 }}>Not enough compatible pieces yet. Add a few more tops, bottoms and shoes.</p>}
      {suggestions && suggestions.length > 0 && (
        <>
          <p className="t-quote ink-2" style={{ margin: '10px 0 0' }}>{total} workable outfits in your closet right now.</p>
          <div className="stack" style={{ marginTop: 10, gap: 8 }}>
            {suggestions.map((s, i) => (
              <div key={i} className="row">
                <div className="row grow" style={{ gap: 6 }}>{s.item_ids.map(id => <Thumb key={id} item={byId[id]} size={56} />)}</div>
                <button className="btn secondary strong" onClick={() => use(s.item_ids)}>Use</button>
              </div>
            ))}
          </div>
        </>
      )}

      <Rule label="Build one" />
      <div className="stack" style={{ marginTop: 12 }}>
        {SLOTS.map(s => {
          const opts = items.filter(i => i.category === s.cat)
          if (!opts.length) return null
          return (
            <div key={s.cat}>
              <div className="caption" style={{ marginBottom: 6 }}>{s.label}</div>
              <div className="scroller">
                {opts.map(i => <ItemTile key={i.id} item={i} ratio="square" selected={picked[s.cat] === i.id}
                  onClick={() => setPicked(p => ({ ...p, [s.cat]: p[s.cat] === i.id ? null : i.id }))} />)}
              </div>
            </div>
          )
        })}
      </div>
      <div className="row" style={{ marginTop: 14 }}>
        <button className="btn lg grow" disabled={chosen.length < 2} onClick={wearNow}>Wearing this today</button>
        <button className="btn lg secondary strong grow" disabled={chosen.length < 2} onClick={save}>Save for later</button>
      </div>
      {msg && <p className="caption" style={{ margin: '8px 0 0' }}>{msg}</p>}

      {outfits.length > 0 && (
        <>
          <Rule label="Saved" />
          <div className="stack" style={{ marginTop: 12, gap: 8 }}>
            {outfits.map(o => (
              <div key={o.id} className="row">
                <div className="row grow" style={{ gap: 6 }}>{o.item_ids.map(id => <Thumb key={id} item={byId[id]} size={56} />)}</div>
                <button className="btn secondary strong" onClick={async () => { await api.logWear({ outfit_id: o.id }); reload(); setMsg('Logged for today.') }}>Wore it</button>
                <button className="btn secondary icon" aria-label="Delete outfit" onClick={async () => { await api.deleteOutfit(o.id); loadOutfits() }}>{Icon.close(16)}</button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- You
export function You({ items, stats, theme, setTheme }: { items: Item[]; stats: Stats | null; theme: string; setTheme: (t: string) => void }) {
  const byId = Object.fromEntries(items.map(i => [i.id, i]))
  const worn = [...items].filter(i => i.wear_count > 0).sort((a, b) => b.wear_count - a.wear_count).slice(0, 6)
  return (
    <div className="page">
      <header className="masthead">
        <h1 className="t-title">You</h1>
        <span className="label">Since you started</span>
      </header>
      {stats && (
        <div className="stats" style={{ marginTop: 20 }}>
          <Stat n={stats.item_count} label="pieces" />
          <Stat n={stats.checks_skipped} label="purchases talked out of" tone="moss" />
          <Stat n={stats.possible_outfits} label="outfits possible" />
        </div>
      )}

      {stats && stats.worst_cost_per_wear.length > 0 && (
        <>
          <Rule label="Cost per wear" />
          <p className="caption" style={{ marginTop: 10 }}>Highest first. Wearing these more is the cheapest thing you can do.</p>
          <div className="stack" style={{ marginTop: 10, gap: 10 }}>
            {stats.worst_cost_per_wear.map(r => (
              <div key={r.item_id} className="row">
                <Thumb item={byId[r.item_id]} size={44} />
                <span className="grow" style={{ fontSize: 14 }}>{r.name}</span>
                <span className="t-stat" style={{ fontSize: 22 }}>${r.cost_per_wear}</span>
              </div>
            ))}
          </div>
        </>
      )}

      {worn.length > 0 && (
        <>
          <Rule label="Most worn" />
          <div className="grid c3 wide" style={{ marginTop: 12 }}>
            {worn.map(i => <ItemTile key={i.id} item={i} ratio="square" meta={`${i.wear_count}×`} />)}
          </div>
        </>
      )}

      <Rule label="Appearance" />
      <div className="chips" style={{ marginTop: 12 }}>
        {[['system', 'Match device'], ['light', 'Light'], ['dark', 'Dark']].map(([v, l]) => (
          <button key={v} className={'chip' + (theme === v ? ' on' : '')} onClick={() => setTheme(v)}>{l}</button>
        ))}
      </div>

      <Rule label="About" />
      <p className="caption" style={{ marginTop: 10 }}>
        FitCheck tags your photos with plain image processing on this device's server, no generative AI. Your closet stays yours: export it any time from the API at <code>/api/dataset</code>.
      </p>
    </div>
  )
}
