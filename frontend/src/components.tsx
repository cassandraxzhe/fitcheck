import { useEffect, useState, type ReactNode } from 'react'
import { api, CATEGORIES, CATEGORY_LABEL, PATTERNS, SEASONS, type Item, type TagResponse, type Tags } from './api'

// ---------------------------------------------------------------- icons (inline stroke SVG, no emoji)
const I = (d: ReactNode, size = 20) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
)
export const Icon = {
  camera: (s?: number) => I(<><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" /><circle cx="12" cy="13" r="4" /></>, s),
  arrow: (s?: number) => I(<path d="M5 12h14M13 6l6 6-6 6" />, s),
  back: (s?: number) => I(<path d="M19 12H5M11 18l-6-6 6-6" />, s),
  plus: (s?: number) => I(<path d="M12 5v14M5 12h14" />, s),
  close: (s?: number) => I(<path d="M18 6L6 18M6 6l12 12" />, s),
  home: (s?: number) => I(<path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7h-6v7H4a1 1 0 0 1-1-1z" />, s),
  grid: (s?: number) => I(<><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>, s),
  spark: (s?: number) => I(<path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4z" />, s),
  user: (s?: number) => I(<><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>, s),
  hanger: (s?: number) => I(<path d="M12 3a2.5 2.5 0 0 1 1 4.8V10l8.5 5.1A2 2 0 0 1 20.5 19h-17a2 2 0 0 1-1-3.9L11 10V7.8A2.5 2.5 0 0 1 12 3z" />, s),
}

// ---------------------------------------------------------------- primitives
export function Rule({ label, action, onAction, href }: { label: string; action?: string; onAction?: () => void; href?: string }) {
  return (
    <div className="rule">
      <span className="label">{label}</span>
      {action && (href
        ? <a className="link" href={href}>{action}</a>
        : <button className="link" onClick={onAction}>{action}</button>)}
    </div>
  )
}

export function Stat({ n, label, tone }: { n: ReactNode; label: string; tone?: 'clay' | 'moss' }) {
  return (
    <div className="stat">
      <div className={'t-stat' + (tone ? ' ' + tone : '')}>{n}</div>
      <div className="caption">{label}</div>
    </div>
  )
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}>
        <div className="sheet-head">
          <span className="t-title" style={{ fontSize: 26 }}>{title}</span>
          <button className="btn secondary icon" aria-label="Close" onClick={onClose}>{Icon.close(18)}</button>
        </div>
        {children}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- item tiles
const SWATCH: Record<string, string> = {
  black: '#1E1C19', white: '#EDE9E1', gray: '#8C8C8C', grey: '#8C8C8C', navy: '#2F3345', beige: '#D7C8AA', brown: '#6B4A33',
  red: '#A8352E', blue: '#4A6FA5', green: '#4C6E4A', olive: '#6B7140', pink: '#D9A0AE', yellow: '#D9B850', orange: '#D1823A',
  purple: '#6E4B8E', burgundy: '#6B1F2A', cream: '#F2E9D8', tan: '#BFA07A', khaki: '#A99D77', teal: '#2E7D80', charcoal: '#3A3A3A',
}
export const swatchFor = (colors: string[]) => SWATCH[colors[0]?.toLowerCase()] ?? 'var(--line-soft)'

export function ItemTile({ item, onClick, selected, meta, tag, ratio = 'portrait' }: {
  item: Item | Tags; onClick?: () => void; selected?: boolean; meta?: string; tag?: string; ratio?: 'portrait' | 'square' | 'tall'
}) {
  const photo = 'photo_path' in item ? item.photo_path : null
  const cls = 'img' + (ratio === 'square' ? ' sq' : ratio === 'tall' ? ' tall' : '')
  const body = (
    <>
      <div className={cls} style={photo ? undefined : { background: swatchFor(item.colors) }}>
        {photo && <img src={photo} alt="" loading="lazy" />}
        {tag && <span className="tag">{tag}</span>}
      </div>
      <div className="name">{item.name || item.subcategory || CATEGORY_LABEL[item.category]}</div>
      {meta && <div className="meta">{meta}</div>}
    </>
  )
  const cn = 'tile' + (selected ? ' selected' : '')
  return onClick
    ? <button type="button" className={cn} onClick={onClick} aria-pressed={selected} aria-label={item.name || item.subcategory}>{body}</button>
    : <div className={cn}>{body}</div>
}

export function Thumb({ item, size = 64, ghost }: { item?: Item; size?: number; ghost?: boolean }) {
  const style = { width: size, height: size, borderRadius: 'var(--r-tile)', overflow: 'hidden', flexShrink: 0 } as const
  if (ghost) return <div style={{ ...style, border: '2px dashed var(--clay)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--clay)' }}>{Icon.spark(18)}</div>
  if (!item) return <div style={{ ...style, background: 'var(--line-soft)' }} />
  return (
    <div style={{ ...style, background: swatchFor(item.colors) }}>
      {item.photo_path && <img src={item.photo_path} alt={item.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
    </div>
  )
}

// ---------------------------------------------------------------- tag editor
const COLOR_CHOICES = ['black', 'white', 'gray', 'navy', 'blue', 'green', 'olive', 'beige', 'brown', 'red', 'burgundy', 'pink', 'yellow', 'orange', 'purple', 'cream']

export function TagEditor({ tags, onChange, photo, onPhoto, onPrediction, allowText, compact }: {
  tags: Tags; onChange: (t: Tags) => void; photo: File | null; onPhoto: (f: File | null) => void
  onPrediction?: (id: number | null) => void; allowText?: boolean; compact?: boolean
}) {
  const [status, setStatus] = useState<{ available: boolean; text: boolean; uses_llm: boolean } | null>(null)
  const [tagging, setTagging] = useState(false)
  const [err, setErr] = useState('')
  const [desc, setDesc] = useState('')
  const [preview, setPreview] = useState<string | null>(null)
  const [more, setMore] = useState(!compact)

  useEffect(() => { api.taggingStatus().then(setStatus).catch(() => setStatus({ available: false, text: false, uses_llm: false })) }, [])
  useEffect(() => {
    if (!photo) { setPreview(null); return }
    const url = URL.createObjectURL(photo); setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])

  const applyTags = (t: TagResponse) => {
    if (t.error) { setErr(t.error); return }
    const { prediction_id, error: _e, ...fields } = t
    onPrediction?.(prediction_id ?? null)
    onChange({ ...tags, ...fields, colors: fields.colors ?? tags.colors, seasons: fields.seasons ?? tags.seasons })
  }
  const pick = async (f: File | null) => {
    setErr(''); onPhoto(f); onPrediction?.(null)
    if (f && status?.available) {
      setTagging(true)
      try { applyTags(await api.tagPhoto(f)) } catch (e) { setErr(String(e)) } finally { setTagging(false) }
    }
  }
  const fromText = async () => {
    if (!desc.trim()) return
    setErr(''); setTagging(true)
    try { applyTags(await api.tagText(desc)) } catch (e) { setErr(String(e)) } finally { setTagging(false) }
  }
  const set = <K extends keyof Tags>(k: K, v: Tags[K]) => onChange({ ...tags, [k]: v })
  const toggleSeason = (s: string) => set('seasons', tags.seasons.includes(s) ? tags.seasons.filter(x => x !== s) : [...tags.seasons, s])
  const toggleColor = (c: string) => set('colors', tags.colors.includes(c) ? tags.colors.filter(x => x !== c) : [...tags.colors, c].slice(0, 3))

  return (
    <div className="stack">
      <div className="photo-drop">
        {preview ? <img src={preview} alt="" /> : <span>{tagging ? 'Reading the colours…' : 'Tap to photograph it, or choose a photo'}</span>}
        <input type="file" accept="image/*" capture="environment" aria-label="Photo" onChange={e => pick(e.target.files?.[0] ?? null)} />
      </div>
      {status && !status.available && <p className="caption" style={{ margin: 0 }}>Automatic tagging is off. Fill in the tags below.</p>}
      {status?.available && photo && !tagging && (
        <p className="caption" style={{ margin: 0 }}>{status.uses_llm ? 'Auto-tagged. Correct anything that is wrong.' : 'Colours picked from the photo, no AI involved. Check them, then fill in the rest.'}</p>
      )}
      {allowText && status?.text && (
        <div className="row">
          <input className="grow" style={{ border: '1px solid var(--line)', borderRadius: 'var(--r-tile)', padding: '10px 12px', background: 'var(--surface)' }}
                 placeholder="Or describe it: olive linen overshirt" value={desc} onChange={e => setDesc(e.target.value)} aria-label="Describe the item" />
          <button className="btn secondary strong" onClick={fromText} disabled={tagging}>Tag</button>
        </div>
      )}
      {err && <p className="error" style={{ margin: 0 }}>{err}</p>}

      <div className="field"><label>Category</label>
        <div className="chips">{CATEGORIES.map(c => <button key={c} type="button" className={'chip' + (tags.category === c ? ' on' : '')} onClick={() => set('category', c)}>{CATEGORY_LABEL[c]}</button>)}</div>
      </div>
      <div className="field"><label>Colour{tags.colors.length ? ` · ${tags.colors.join(', ')}` : ''}</label>
        <div className="chips" style={{ gap: 8 }}>
          {COLOR_CHOICES.map(c => (
            <button key={c} type="button" className={'swatch' + (tags.colors.includes(c) ? ' on' : '')} style={{ background: SWATCH[c], flexShrink: 0 }}
                    aria-label={c} aria-pressed={tags.colors.includes(c)} onClick={() => toggleColor(c)} />
          ))}
        </div>
      </div>
      <div className="form">
        <div className="field full"><label>Name</label><input value={tags.name} onChange={e => set('name', e.target.value)} placeholder="Black wool crewneck" /></div>
        <div className="field"><label>Type</label><input value={tags.subcategory} onChange={e => set('subcategory', e.target.value)} placeholder="t-shirt, jeans…" /></div>
        <div className="field"><label>Material</label><input value={tags.material} onChange={e => set('material', e.target.value)} placeholder="cotton" /></div>
      </div>
      {!more && <button className="link" style={{ alignSelf: 'flex-start' }} onClick={() => setMore(true)}>More details</button>}
      {more && (
        <>
          <div className="form">
            <div className="field"><label>Pattern</label>
              <select value={tags.pattern} onChange={e => set('pattern', e.target.value)}>{PATTERNS.map(p => <option key={p}>{p}</option>)}</select></div>
            <div className="field"><label>Formality · {['', 'Lounge', 'Casual', 'Smart casual', 'Business', 'Formal'][tags.formality]}</label>
              <input type="range" min={1} max={5} value={tags.formality} onChange={e => set('formality', Number(e.target.value))} /></div>
          </div>
          <div className="field"><label>Seasons</label>
            <div className="chips">{SEASONS.map(s => <button key={s} type="button" className={'chip' + (tags.seasons.includes(s) ? ' on' : '')} onClick={() => toggleSeason(s)}>{s}</button>)}</div></div>
          <div className="form">
            <div className="field"><label>Brand</label><input value={tags.brand ?? ''} onChange={e => set('brand', e.target.value || null)} /></div>
            <div className="field"><label>Price</label><input type="number" inputMode="decimal" value={tags.price ?? ''} onChange={e => set('price', e.target.value ? Number(e.target.value) : null)} /></div>
          </div>
        </>
      )}
    </div>
  )
}
