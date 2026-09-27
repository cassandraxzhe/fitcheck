import { useEffect, useMemo, useState } from 'react'
import { api, CATEGORIES, CATEGORY_LABEL, emptyTags, type Category, type CheckResult, type Item, type Outfit, type Stats, type Tags } from './api'
import { ItemTile, TagEditor, Thumb } from './components'

// ---------------------------------------------------------------- Closet

export function Closet({ items, reload }: { items: Item[]; reload: () => void }) {
  const [filter, setFilter] = useState<Category | 'all'>('all')
  const [adding, setAdding] = useState(false)
  const [open, setOpen] = useState<Item | null>(null)
  const shown = items.filter(i => filter === 'all' || i.category === filter)

  return (
    <div>
      <div className="row" style={{ marginBottom: 10 }}>
        <div className="chips grow">
          <button className={'chip' + (filter === 'all' ? ' on' : '')} onClick={() => setFilter('all')}>All ({items.length})</button>
          {CATEGORIES.map(c => {
            const n = items.filter(i => i.category === c).length
            return n ? <button key={c} className={'chip' + (filter === c ? ' on' : '')} onClick={() => setFilter(c)}>{CATEGORY_LABEL[c]} {n}</button> : null
          })}
        </div>
      </div>
      <button className="btn block" onClick={() => setAdding(true)}>+ Add a piece</button>
      {shown.length === 0 && <div className="empty">Your closet is empty. Add what you own — the more complete it is, the better the shopping check gets.</div>}
      <div className="grid" style={{ marginTop: 12 }}>
        {shown.map(i => <ItemTile key={i.id} item={i} onClick={() => setOpen(i)} badge={i.wear_count ? `${i.wear_count}×` : 'unworn'} />)}
      </div>
      {adding && <AddItemSheet onClose={() => { setAdding(false); reload() }} />}
      {open && <ItemSheet item={open} onClose={() => { setOpen(null); reload() }} />}
    </div>
  )
}

function AddItemSheet({ onClose }: { onClose: () => void }) {
  const [tags, setTags] = useState<Tags>(emptyTags())
  const [photo, setPhoto] = useState<File | null>(null)
  const [predictionId, setPredictionId] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')
  const save = async (again: boolean) => {
    setSaving(true); setErr('')
    try {
      await api.createItem(tags, photo, predictionId)
      if (again) { setTags(emptyTags()); setPhoto(null); setPredictionId(null) } else onClose()
    } catch (e) { setErr(String(e)) } finally { setSaving(false) }
  }
  return (
    <div className="sheet" onClick={onClose}>
      <div className="panel" onClick={e => e.stopPropagation()}>
        <div className="row" style={{ marginBottom: 10 }}><h3 className="grow">Add to closet</h3><button className="btn small secondary" onClick={onClose}>Close</button></div>
        <TagEditor tags={tags} onChange={setTags} photo={photo} onPhoto={setPhoto} onPrediction={setPredictionId} />
        {err && <p className="error">{err}</p>}
        <div className="row">
          <button className="btn grow" disabled={saving} onClick={() => save(false)}>Save</button>
          <button className="btn grow secondary" disabled={saving} onClick={() => save(true)}>Save & add another</button>
        </div>
      </div>
    </div>
  )
}

function ItemSheet({ item, onClose }: { item: Item; onClose: () => void }) {
  const wear = async () => { await api.logWear({ item_ids: [item.id] }); onClose() }
  const remove = async () => { await api.deleteItem(item.id); onClose() }
  const archive = async () => { await api.updateItem(item.id, { archived: true }); onClose() }
  return (
    <div className="sheet" onClick={onClose}>
      <div className="panel" onClick={e => e.stopPropagation()}>
        {item.photo_path && <img src={item.photo_path} alt="" style={{ width: '100%', borderRadius: 12, marginBottom: 10 }} />}
        <h3>{item.name || item.subcategory}</h3>
        <p className="muted">{CATEGORY_LABEL[item.category]} · {item.subcategory} · {item.colors.join(', ')} · {item.pattern}{item.material ? ` · ${item.material}` : ''}</p>
        <p className="muted">Worn {item.wear_count}× {item.last_worn ? `· last ${item.last_worn}` : ''}{item.price && item.wear_count ? ` · $${(item.price / item.wear_count).toFixed(2)} per wear` : ''}</p>
        <div className="row wrap">
          <button className="btn small" onClick={wear}>Wore it today</button>
          <button className="btn small secondary" onClick={archive}>Archive (donated/sold)</button>
          <button className="btn small secondary" onClick={remove}>Delete</button>
        </div>
      </div>
    </div>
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
  const save = async () => {
    if (chosen.length < 2) return
    await api.createOutfit(chosen); setPicked({}); loadOutfits(); setMsg('Saved.')
  }
  const wearNow = async () => {
    if (chosen.length < 2) return
    const o = await api.createOutfit(chosen)
    await api.logWear({ outfit_id: o.id }); setPicked({}); loadOutfits(); reload(); setMsg('Logged for today.')
  }
  const suggest = async () => {
    const r = await api.suggest(6); setSuggestions(r.suggestions); setTotal(r.total_possible)
  }
  const useSuggestion = (ids: number[]) => {
    const next: Record<string, number | null> = {}
    ids.forEach(id => { const it = byId[id]; if (it) next[it.category] = id })
    setPicked(next); window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const wearOutfit = async (o: Outfit) => { await api.logWear({ outfit_id: o.id }); reload(); setMsg('Logged for today.') }

  return (
    <div>
      <div className="card">
        <h3>Build an outfit</h3>
        {SLOTS.map(s => {
          const opts = items.filter(i => i.category === s.cat)
          if (!opts.length) return null
          return (
            <div className="slot" key={s.cat}>
              <div className="label">{s.label}</div>
              <div className="scroller">
                {opts.map(i => <ItemTile key={i.id} item={i} selected={picked[s.cat] === i.id}
                  onClick={() => setPicked(p => ({ ...p, [s.cat]: p[s.cat] === i.id ? null : i.id }))} />)}
              </div>
            </div>
          )
        })}
        <div className="row">
          <button className="btn grow" disabled={chosen.length < 2} onClick={wearNow}>Wearing this today</button>
          <button className="btn grow secondary" disabled={chosen.length < 2} onClick={save}>Save for later</button>
        </div>
        {msg && <p className="muted small">{msg}</p>}
      </div>

      <div className="card">
        <div className="row"><h3 className="grow">Nothing to wear?</h3><button className="btn small secondary" onClick={suggest}>Suggest</button></div>
        {suggestions === null && <p className="muted small">Get combinations from what you already own, favouring pieces you haven't worn lately.</p>}
        {suggestions && suggestions.length === 0 && <p className="muted small">Not enough compatible pieces yet — add a few more tops, bottoms and shoes.</p>}
        {suggestions && suggestions.length > 0 && <p className="muted small">{total} workable outfits in your closet right now. A few to start:</p>}
        {suggestions?.map((s, i) => (
          <div key={i} className="row" style={{ marginTop: 8 }}>
            <div className="outfit-strip grow">{s.item_ids.map(id => <Thumb key={id} item={byId[id]} />)}</div>
            <button className="btn small secondary" onClick={() => useSuggestion(s.item_ids)}>Use</button>
          </div>
        ))}
      </div>

      {outfits.length > 0 && <h2>Saved outfits</h2>}
      {outfits.map(o => (
        <div key={o.id} className="card row">
          <div className="outfit-strip grow">{o.item_ids.map(id => <Thumb key={id} item={byId[id]} />)}</div>
          <button className="btn small" onClick={() => wearOutfit(o)}>Wore it</button>
          <button className="btn small secondary" onClick={async () => { await api.deleteOutfit(o.id); loadOutfits() }}>✕</button>
        </div>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------- Shopping check

export function Check({ items }: { items: Item[] }) {
  const [tags, setTags] = useState<Tags>(emptyTags())
  const [photo, setPhoto] = useState<File | null>(null)
  const [predictionId, setPredictionId] = useState<number | null>(null)
  const [result, setResult] = useState<CheckResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const byId = useMemo(() => Object.fromEntries(items.map(i => [i.id, i])), [items])

  const run = async () => {
    setBusy(true); setErr('')
    try { setResult(await api.check(tags, photo, predictionId)) } catch (e) { setErr(String(e)) } finally { setBusy(false) }
  }
  const reset = () => { setResult(null); setTags(emptyTags()); setPhoto(null); setPredictionId(null) }
  const addAnyway = async () => { await api.createItem(tags, photo); reset() }

  if (result) {
    const V = { skip: 'Skip it', maybe: 'Think twice', buy: 'Worth it' }[result.verdict]
    return (
      <div>
        <div className={'verdict ' + result.verdict}>
          <div className="small" style={{ opacity: 0.85 }}>{result.candidate.name || result.candidate.subcategory}</div>
          <div className="big">{V}</div>
          <div>{result.headline}</div>
        </div>
        <div className="stats" style={{ marginBottom: 12 }}>
          <div className="card stat"><span className="n">{result.outfits_unlocked}</span><span className="muted small">outfits it would unlock{result.category_baseline ? ` (typical ${CATEGORY_LABEL[result.candidate.category].toLowerCase()} here: ${result.category_baseline})` : ''}</span></div>
          <div className="card stat"><span className="n">{result.pairs_with_count}</span><span className="muted small">pieces it pairs with</span></div>
        </div>
        {result.duplicates.length > 0 && (
          <div className="card">
            <h3>You already have</h3>
            <div className="grid">{result.duplicates.map(d => <ItemTile key={d.item_id} item={d.item} badge={`${Math.round(d.similarity * 100)}% · ${d.item.wear_count ? d.item.wear_count + '×' : 'unworn'}`} />)}</div>
          </div>
        )}
        {result.duplicates.length === 0 && result.closest.length > 0 && (
          <div className="card">
            <h3>Closest things you own</h3>
            <div className="grid">{result.closest.slice(0, 3).map(d => <ItemTile key={d.item_id} item={d.item} badge={`${Math.round(d.similarity * 100)}%`} />)}</div>
          </div>
        )}
        {result.sample_outfits.length > 0 && (
          <div className="card">
            <h3>How it would wear</h3>
            {result.sample_outfits.map((combo, i) => (
              <div key={i} className="outfit-strip" style={{ marginTop: 6 }}>
                {combo.map((id, j) => id == null ? <div key={j} className="thumb" style={{ border: '2px dashed var(--buy)' }}>✦</div> : <Thumb key={j} item={byId[id]} />)}
              </div>
            ))}
            <p className="muted small">✦ = the piece you're considering</p>
          </div>
        )}
        <div className="row">
          <button className="btn grow" onClick={reset}>Check another</button>
          <button className="btn grow secondary" onClick={addAnyway}>I bought it — add to closet</button>
        </div>
      </div>
    )
  }

  return (
    <div>
      <p className="muted">In a store or on a product page? Snap it or describe it, and see whether your closet already covers it.</p>
      <TagEditor tags={tags} onChange={setTags} photo={photo} onPhoto={setPhoto} onPrediction={setPredictionId} allowText />
      {err && <p className="error">{err}</p>}
      <button className="btn block" disabled={busy || items.length === 0} onClick={run}>{busy ? 'Checking…' : 'Do I need this?'}</button>
      {items.length === 0 && <p className="muted small">Add some pieces to your closet first.</p>}
    </div>
  )
}

// ---------------------------------------------------------------- Stats

export function StatsScreen({ items }: { items: Item[] }) {
  const [s, setS] = useState<Stats | null>(null)
  useEffect(() => { api.stats().then(setS) }, [items])
  if (!s) return null
  const byId = Object.fromEntries(items.map(i => [i.id, i]))
  return (
    <div>
      <div className="stats">
        <div className="card stat"><span className="n">{s.item_count}</span><span className="muted small">pieces</span></div>
        <div className="card stat"><span className="n">{s.possible_outfits}</span><span className="muted small">outfits you can make</span></div>
        <div className="card stat"><span className="n">{s.never_worn_count}</span><span className="muted small">never worn</span></div>
        <div className="card stat"><span className="n">{s.checks_skipped}<span className="muted" style={{ fontSize: 14 }}>/{s.checks_run}</span></span><span className="muted small">purchases talked out of</span></div>
      </div>
      {s.never_worn_ids.length > 0 && (
        <div className="card">
          <h3>Never worn — start here before buying</h3>
          <div className="grid">{s.never_worn_ids.map(id => byId[id] && <ItemTile key={id} item={byId[id]} />)}</div>
        </div>
      )}
      {s.worst_cost_per_wear.length > 0 && (
        <div className="card">
          <h3>Highest cost per wear</h3>
          {s.worst_cost_per_wear.map(r => <div key={r.item_id} className="row"><span className="grow">{r.name}</span><span className="muted">${r.cost_per_wear}</span></div>)}
        </div>
      )}
    </div>
  )
}
