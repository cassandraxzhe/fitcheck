import { useState } from 'react'
import { Icon } from './components'
import { AddItemSheet } from './screens'

const STEPS = [
  { label: 'How it works', h: 'Know your closet. Buy less.', p: 'FitCheck is a record of what you own, so that when you’re about to buy something, you can check whether you already have it.' },
  { label: 'Getting dressed', h: 'Fewer “nothing to wear” mornings.', p: 'Once your pieces are in, it suggests outfits from them, favouring the ones you haven’t worn lately.' },
  { label: 'Start small', h: 'Ten pieces is enough to begin.', p: 'Photograph the things you reach for most. Category and colour are all it needs; everything else is optional and can wait.' },
]

export function Onboarding({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0)
  const [adding, setAdding] = useState(false)
  const s = STEPS[i]
  const last = i === STEPS.length - 1
  return (
    <div className="onboard">
      <div>
        <div className="t-title" style={{ marginBottom: 48 }}>FitCheck</div>
        <span className="label">{s.label}</span>
        <h1 className="t-hero" style={{ margin: '12px 0 0', maxWidth: 420 }}>{s.h}</h1>
        <p className="ink-2" style={{ fontSize: 15, lineHeight: 1.5, maxWidth: 360, marginTop: 16 }}>{s.p}</p>
      </div>
      <div className="stack">
        <div className="dots" aria-hidden="true">{STEPS.map((_, k) => <span key={k} className={k === i ? 'on' : ''} />)}</div>
        <div className="row">
          {last
            ? <button className="btn lg clay split grow" onClick={() => setAdding(true)}><span className="row" style={{ gap: 10 }}>{Icon.camera()}Add my first piece</span>{Icon.arrow(18)}</button>
            : <button className="btn lg grow" onClick={() => setI(i + 1)}>Next</button>}
          <button className="btn lg secondary" onClick={onDone}>Skip</button>
        </div>
      </div>
      {adding && <AddItemSheet title="First pieces" onClose={() => { setAdding(false); onDone() }} />}
    </div>
  )
}
