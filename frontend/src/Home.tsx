import { useEffect, useMemo, useState } from 'react'
import { api, CATEGORY_LABEL, emptyTags, type CheckResult, type Item, type Stats, type Tags } from './api'
import { Icon, ItemTile, Rule, Sheet, Stat, TagEditor, Thumb } from './components'

const fmtDate = () => new Date().toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })

export function Home({ items, stats, reload, go }: { items: Item[]; stats: Stats | null; reload: () => void; go: (t: 'closet' | 'outfits') => void }) {
  const byId = useMemo(() => Object.fromEntries(items.map(i => [i.id, i])), [items])
  const [checking, setChecking] = useState(false)
  const [today, setToday] = useState<number[] | null>(null)
  const [msg, setMsg] = useState('')

  const suggest = async () => {
    const r = await api.suggest(1)
    setToday(r.suggestions[0]?.item_ids ?? [])
  }
  useEffect(() => { if (items.length >= 3) suggest() }, [items.length])

  const wearToday = async () => {
    if (!today?.length) return
    const o = await api.createOutfit(today, '', 'suggested')
    await api.logWear({ outfit_id: o.id })
    setMsg('Logged for today.'); reload()
  }

  return (
    <div className="page">
      <header className="masthead">
        <h1 className="t-title">FitCheck</h1>
        <span className="label">{fmtDate()}</span>
      </header>

      <section className="dark-card" aria-labelledby="check-h">
        <span className="label">Before you buy</span>
        <h2 id="check-h" className="t-hero" style={{ margin: 0 }}>Do you already own this?</h2>
        <p className="sub" style={{ margin: 0 }}>Photograph it in the shop. We check it against the {items.length} thing{items.length === 1 ? '' : 's'} in your closet.</p>
        <button className="btn lg clay split" onClick={() => setChecking(true)} disabled={items.length === 0}>
          <span className="row" style={{ gap: 10 }}>{Icon.camera()}Check an item</span>{Icon.arrow(18)}
        </button>
        {items.length === 0 && <span className="caption" style={{ color: 'var(--on-dark-2)' }}>Add a few pieces to your closet first.</span>}
      </section>

      {items.length >= 3 && (
        <>
          <Rule label="Today" action="Another" onAction={suggest} />
          {today && today.length > 0 ? (
            <>
              <div className="grid c3" style={{ marginTop: 12 }}>
                {today.slice(0, 3).map(id => byId[id] && <ItemTile key={id} item={byId[id]} ratio="tall" />)}
              </div>
              <p className="t-quote ink-2" style={{ margin: '8px 0 0' }}>{today.map(id => byId[id]?.name).filter(Boolean).join(', ')}.</p>
              <div className="row" style={{ marginTop: 10 }}>
                <button className="btn secondary strong grow" onClick={wearToday}>Wearing this</button>
                <button className="btn secondary grow" onClick={() => go('outfits')}>Build my own</button>
              </div>
              {msg && <p className="caption" style={{ margin: '8px 0 0' }}>{msg}</p>}
            </>
          ) : <p className="caption" style={{ marginTop: 12 }}>Not enough compatible pieces yet for a suggestion.</p>}
        </>
      )}

      {stats && (
        <>
          <Rule label="Closet health" action="Open closet" onAction={() => go('closet')} />
          <div className="stats" style={{ marginTop: 12, borderTop: 0, paddingTop: 0 }}>
            <Stat n={stats.possible_outfits} label="outfits possible" />
            <Stat n={stats.never_worn_count} label="never worn" tone={stats.never_worn_count ? 'clay' : undefined} />
            <Stat n={`${stats.checks_skipped}/${stats.checks_run}`} label="checks said skip" tone="moss" />
          </div>
        </>
      )}

      {checking && <CheckSheet items={items} onClose={() => { setChecking(false); reload() }} />}
    </div>
  )
}

// ---------------------------------------------------------------- shopping check + verdict
function CheckSheet({ items, onClose }: { items: Item[]; onClose: () => void }) {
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
  const addAnyway = async () => { await api.createItem(tags, photo); onClose() }

  if (result) {
    const V = { skip: 'Skip', maybe: 'Maybe', buy: 'Worth it' }[result.verdict]
    const dot = { skip: 'var(--clay-soft)', maybe: 'var(--on-dark-label)', buy: 'var(--moss)' }[result.verdict]
    const cat = CATEGORY_LABEL[result.candidate.category].toLowerCase()
    return (
      <Sheet title="Verdict" onClose={onClose}>
        <p className="label" style={{ margin: 0 }}>{result.candidate.name || result.candidate.subcategory || cat}</p>
        <section className="dark-card" style={{ marginTop: 12 }}>
          <span className="label">Our take</span>
          <div className="t-verdict">{V}<span style={{ fontStyle: 'italic', color: dot }}>.</span></div>
          <p className="sub" style={{ margin: 0 }}>{result.headline}</p>
        </section>

        <div className="stats divided" style={{ marginTop: 14 }}>
          <Stat n={result.outfits_unlocked} label={result.category_baseline ? `outfits · typical ${cat} here: ${result.category_baseline}` : 'outfits it unlocks'} />
          <Stat n={result.duplicates.length} label="near duplicates" tone={result.duplicates.length ? 'clay' : undefined} />
          <Stat n={result.pairs_with_count} label="pieces it pairs with" />
        </div>

        {result.duplicates.length > 0 && (
          <>
            <Rule label="Already yours" />
            <div className="grid c3" style={{ marginTop: 12 }}>
              {result.duplicates.slice(0, 3).map(d => (
                <ItemTile key={d.item_id} item={d.item} ratio="square" meta={`${Math.round(d.similarity * 100)}% · ${d.item.wear_count ? `worn ${d.item.wear_count}×` : '0×'}`} tag={d.item.wear_count ? undefined : 'Unworn'} />
              ))}
            </div>
          </>
        )}
        {result.duplicates.length === 0 && result.closest.length > 0 && (
          <>
            <Rule label="Closest things you own" />
            <div className="grid c3" style={{ marginTop: 12 }}>
              {result.closest.slice(0, 3).map(d => <ItemTile key={d.item_id} item={d.item} ratio="square" meta={`${Math.round(d.similarity * 100)}%`} />)}
            </div>
          </>
        )}
        {result.sample_outfits.length > 0 && (
          <>
            <Rule label="How it would wear" />
            <div className="stack" style={{ marginTop: 12, gap: 8 }}>
              {result.sample_outfits.map((combo, i) => (
                <div key={i} className="row" style={{ gap: 6 }}>
                  {combo.map((id, j) => id == null ? <Thumb key={j} ghost /> : <Thumb key={j} item={byId[id]} />)}
                </div>
              ))}
            </div>
            <p className="caption" style={{ margin: '8px 0 0' }}>The dashed square is the piece you're considering.</p>
          </>
        )}
        {result.verdict === 'skip' && result.duplicates.some(d => !d.item.wear_count) && (
          <p className="tip t-quote" style={{ margin: '14px 0 0' }}>Wear the one you haven't yet, tomorrow. If it still isn't earning its place in a month, pass it on.</p>
        )}

        <div className="row" style={{ marginTop: 20 }}>
          <button className="btn lg grow" onClick={result.verdict === 'skip' ? onClose : reset}>{result.verdict === 'skip' ? 'Skip it' : 'Check another'}</button>
          <button className="btn lg secondary strong grow" onClick={addAnyway}>Bought it</button>
        </div>
        {result.verdict === 'skip' && <button className="link" style={{ marginTop: 12 }} onClick={reset}>Check another</button>}
      </Sheet>
    )
  }

  return (
    <Sheet title="Check an item" onClose={onClose}>
      <TagEditor tags={tags} onChange={setTags} photo={photo} onPhoto={setPhoto} onPrediction={setPredictionId} allowText compact />
      {err && <p className="error">{err}</p>}
      <button className="btn lg block" style={{ marginTop: 16 }} disabled={busy} onClick={run}>{busy ? 'Checking…' : 'Do I already own this?'}</button>
    </Sheet>
  )
}
