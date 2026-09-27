export type Category = 'top' | 'bottom' | 'one_piece' | 'outerwear' | 'shoes' | 'accessory'
export const CATEGORIES: Category[] = ['top', 'bottom', 'one_piece', 'outerwear', 'shoes', 'accessory']
export const CATEGORY_LABEL: Record<Category, string> = {
  top: 'Top', bottom: 'Bottom', one_piece: 'One-piece', outerwear: 'Outerwear', shoes: 'Shoes', accessory: 'Accessory',
}
export const SEASONS = ['spring', 'summer', 'fall', 'winter'] as const
export const PATTERNS = ['solid', 'stripe', 'plaid', 'floral', 'graphic', 'other'] as const

export interface Tags {
  name: string
  category: Category
  subcategory: string
  colors: string[]
  pattern: string
  material: string
  formality: number
  seasons: string[]
  brand?: string | null
  price?: number | null
  notes?: string
}

export interface Item extends Tags {
  id: number
  photo_path: string | null
  archived: boolean
  created_at: string
  wear_count: number
  last_worn: string | null
}

export interface Outfit {
  id: number
  name: string
  item_ids: number[]
  source: string
  created_at: string
}

export interface CheckResult {
  id: number
  candidate: Tags
  verdict: 'skip' | 'maybe' | 'buy'
  headline: string
  duplicates: { item_id: number; similarity: number; item: Item }[]
  closest: { item_id: number; similarity: number; item: Item }[]
  outfits_unlocked: number
  category_baseline: number
  pairs_with_count: number
  sample_outfits: (number | null)[][]
}

export interface Stats {
  item_count: number
  never_worn_count: number
  never_worn_ids: number[]
  possible_outfits: number
  checks_run: number
  checks_skipped: number
  worst_cost_per_wear: { item_id: number; name: string; cost_per_wear: number }[]
}

export type TagResponse = Partial<Tags> & { error?: string; prediction_id?: number }

export const emptyTags = (): Tags => ({
  name: '', category: 'top', subcategory: '', colors: [], pattern: 'solid', material: '',
  formality: 2, seasons: [...SEASONS], brand: null, price: null, notes: '',
})

async function j<T>(r: Response): Promise<T> {
  if (!r.ok) throw new Error((await r.text()) || r.statusText)
  return r.json()
}

export const api = {
  items: () => fetch('/api/items').then(j<Item[]>),
  createItem: (tags: Tags, photo?: File | null, predictionId?: number | null) => {
    const fd = new FormData()
    fd.append('tags', JSON.stringify(tags))
    if (photo) fd.append('photo', photo)
    if (predictionId) fd.append('prediction_id', String(predictionId))
    return fetch('/api/items', { method: 'POST', body: fd }).then(j<Item>)
  },
  updateItem: (id: number, patch: Partial<Item>) =>
    fetch(`/api/items/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) }).then(j<Item>),
  deleteItem: (id: number) => fetch(`/api/items/${id}`, { method: 'DELETE' }).then(j<{ ok: true }>),

  taggingStatus: () => fetch('/api/tagging/status').then(j<{ available: boolean; backend: string; uses_llm: boolean; text: boolean; model: string }>),
  tagPhoto: (photo: File) => {
    const fd = new FormData()
    fd.append('photo', photo)
    return fetch('/api/tag', { method: 'POST', body: fd }).then(j<TagResponse>)
  },
  tagText: (description: string) =>
    fetch('/api/tag/text', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ description }) })
      .then(j<TagResponse>),

  outfits: () => fetch('/api/outfits').then(j<Outfit[]>),
  createOutfit: (item_ids: number[], name = '', source = 'manual') =>
    fetch('/api/outfits', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ item_ids, name, source }) }).then(j<Outfit>),
  deleteOutfit: (id: number) => fetch(`/api/outfits/${id}`, { method: 'DELETE' }).then(j<{ ok: true }>),
  suggest: (n = 5) => fetch(`/api/outfits/suggest?n=${n}`).then(j<{ suggestions: { score: number; item_ids: number[] }[]; total_possible: number }>),
  logWear: (body: { outfit_id?: number; item_ids?: number[] }) =>
    fetch('/api/wear', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(j),

  check: (tags: Tags, photo?: File | null, predictionId?: number | null) => {
    const fd = new FormData()
    fd.append('tags', JSON.stringify(tags))
    if (photo) fd.append('photo', photo)
    if (predictionId) fd.append('prediction_id', String(predictionId))
    return fetch('/api/check', { method: 'POST', body: fd }).then(j<CheckResult>)
  },
  stats: () => fetch('/api/stats').then(j<Stats>),
}
