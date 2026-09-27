import { useEffect, useRef, useState } from 'react'
import { api, CATEGORIES, CATEGORY_LABEL, PATTERNS, SEASONS, type Item, type TagResponse, type Tags } from './api'

const CAT_GLYPH: Record<string, string> = { top: '👕', bottom: '👖', one_piece: '👗', outerwear: '🧥', shoes: '👟', accessory: '🧢' }

export function ItemTile({ item, onClick, selected, badge }: { item: Item | Tags; onClick?: () => void; selected?: boolean; badge?: string }) {
  const photo = 'photo_path' in item ? item.photo_path : null
  return (
    <div className={'tile' + (selected ? ' selected' : '')} onClick={onClick}>
      {photo ? <img src={photo} alt={item.name} loading="lazy" /> : <div className="ph">{CAT_GLYPH[item.category]}</div>}
      {badge && <span className="badge">{badge}</span>}
      <div className="cap">{item.name || item.subcategory || CATEGORY_LABEL[item.category]}</div>
    </div>
  )
}

export function Thumb({ item }: { item?: Item }) {
  if (!item) return <div className="thumb">?</div>
  return <div className="thumb">{item.photo_path ? <img src={item.photo_path} alt={item.name} /> : CAT_GLYPH[item.category]}</div>
}

/** Photo picker + AI tagging + editable tag form. Shared by Add Item and Shopping Check. */
export function TagEditor({ tags, onChange, photo, onPhoto, onPrediction, allowText }: {
  tags: Tags; onChange: (t: Tags) => void; photo: File | null; onPhoto: (f: File | null) => void
  onPrediction?: (id: number | null) => void; allowText?: boolean
}) {
  const [aiAvailable, setAiAvailable] = useState<boolean | null>(null)
  const [textTagging, setTextTagging] = useState(false)
  const [usesLlm, setUsesLlm] = useState(false)
  const [tagging, setTagging] = useState(false)
  const [err, setErr] = useState('')
  const [desc, setDesc] = useState('')
  const [preview, setPreview] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    api.taggingStatus().then(s => { setAiAvailable(s.available); setTextTagging(s.text); setUsesLlm(s.uses_llm) }).catch(() => setAiAvailable(false))
  }, [])
  useEffect(() => {
    if (!photo) { setPreview(null); return }
    const url = URL.createObjectURL(photo)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])

  const applyTags = (t: TagResponse) => {
    if (t.error) { setErr(t.error); return }
    const { prediction_id, error: _e, ...fields } = t
    onPrediction?.(prediction_id ?? null)
    onChange({ ...tags, ...fields, colors: fields.colors ?? tags.colors, seasons: fields.seasons ?? tags.seasons })
  }

  const pick = async (f: File | null) => {
    setErr('')
    onPhoto(f)
    onPrediction?.(null)
    if (f && aiAvailable) {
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
  const toggle = (k: 'seasons', v: string) => set(k, tags[k].includes(v) ? tags[k].filter(x => x !== v) : [...tags[k], v])

  return (
    <div>
      <div className="photo-drop">
        {preview ? <img src={preview} alt="" /> : <div className="muted">{tagging ? 'Looking at it…' : 'Tap to take a photo or choose one'}</div>}
        <input ref={fileRef} type="file" accept="image/*" capture="environment" onChange={e => pick(e.target.files?.[0] ?? null)} />
      </div>
      {aiAvailable === false && <p className="muted small">Automatic tagging is off — fill in the tags below.</p>}
      {aiAvailable && photo && !tagging && (usesLlm
        ? <p className="muted small">Auto-tagged — correct anything that's wrong.</p>
        : <p className="muted small">Colours picked from the photo (no AI involved) — check them, then fill in the rest.</p>)}
      {allowText && textTagging && (
        <div className="row" style={{ margin: '10px 0' }}>
          <input className="grow" style={{ border: '1px solid var(--line)', borderRadius: 10, padding: 9 }} placeholder="…or describe it: 'olive linen overshirt'"
                 value={desc} onChange={e => setDesc(e.target.value)} />
          <button className="btn small secondary" onClick={fromText} disabled={tagging}>Tag</button>
        </div>
      )}
      {err && <p className="error">{err}</p>}

      <div className="field"><label>Name</label><input value={tags.name} onChange={e => set('name', e.target.value)} placeholder="Black wool crewneck" /></div>
      <div className="row">
        <div className="field grow"><label>Category</label>
          <select value={tags.category} onChange={e => set('category', e.target.value as Tags['category'])}>
            {CATEGORIES.map(c => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}
          </select></div>
        <div className="field grow"><label>Type</label><input value={tags.subcategory} onChange={e => set('subcategory', e.target.value)} placeholder="t-shirt, jeans…" /></div>
      </div>
      <div className="row">
        <div className="field grow"><label>Colors (main first, comma-separated)</label>
          <input value={tags.colors.join(', ')} onChange={e => set('colors', e.target.value.split(',').map(s => s.trim().toLowerCase()).filter(Boolean))} placeholder="black, white" /></div>
      </div>
      <div className="row">
        <div className="field grow"><label>Pattern</label>
          <select value={tags.pattern} onChange={e => set('pattern', e.target.value)}>{PATTERNS.map(p => <option key={p}>{p}</option>)}</select></div>
        <div className="field grow"><label>Material</label><input value={tags.material} onChange={e => set('material', e.target.value)} placeholder="cotton" /></div>
      </div>
      <div className="field"><label>Formality: {['', 'Lounge', 'Casual', 'Smart casual', 'Business', 'Formal'][tags.formality]}</label>
        <input type="range" min={1} max={5} value={tags.formality} onChange={e => set('formality', Number(e.target.value))} /></div>
      <div className="field"><label>Seasons</label>
        <div className="chips">{SEASONS.map(s => <button key={s} type="button" className={'chip' + (tags.seasons.includes(s) ? ' on' : '')} onClick={() => toggle('seasons', s)}>{s}</button>)}</div></div>
      <div className="row">
        <div className="field grow"><label>Brand (optional)</label><input value={tags.brand ?? ''} onChange={e => set('brand', e.target.value || null)} /></div>
        <div className="field grow"><label>Price (optional)</label><input type="number" inputMode="decimal" value={tags.price ?? ''} onChange={e => set('price', e.target.value ? Number(e.target.value) : null)} /></div>
      </div>
    </div>
  )
}
