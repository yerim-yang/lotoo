export const LOTTO_MAX = 45
export const PICK_COUNT = 6

export type BallTone = 'yellow' | 'blue' | 'red' | 'gray' | 'green'

export interface DrawResult {
  id: string
  numbers: number[]
  bonus: number | null
  drawnAt: string
}

export function ballTone(n: number): BallTone {
  if (n <= 10) return 'yellow'
  if (n <= 20) return 'blue'
  if (n <= 30) return 'red'
  if (n <= 40) return 'gray'
  return 'green'
}

export function padNum(n: number): string {
  return String(n).padStart(2, '0')
}

/** Cryptographically strong pick without replacement */
export function drawNumbers(count = PICK_COUNT, max = LOTTO_MAX): number[] {
  const pool = Array.from({ length: max }, (_, i) => i + 1)
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = secureInt(i + 1)
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool.slice(0, count).sort((a, b) => a - b)
}

export function drawBonus(exclude: number[]): number {
  const pool = Array.from({ length: LOTTO_MAX }, (_, i) => i + 1).filter(
    (n) => !exclude.includes(n),
  )
  return pool[secureInt(pool.length)]
}

function secureInt(maxExclusive: number): number {
  if (maxExclusive <= 0) return 0
  const arr = new Uint32Array(1)
  const limit = Math.floor(0xffffffff / maxExclusive) * maxExclusive
  let value = 0
  do {
    crypto.getRandomValues(arr)
    value = arr[0]
  } while (value >= limit)
  return value % maxExclusive
}

export function formatNumbers(numbers: number[], bonus: number | null): string {
  const main = numbers.map(padNum).join(' · ')
  return bonus == null ? main : `${main}  +  ${padNum(bonus)}`
}

const STORAGE_KEY = 'toyodraw-history-v1'

export function loadHistory(): DrawResult[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as DrawResult[]
    return Array.isArray(parsed) ? parsed.slice(0, 12) : []
  } catch {
    return []
  }
}

export function saveHistory(items: DrawResult[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, 12)))
}

export function createDrawId(): string {
  return `${Date.now()}-${secureInt(1_000_000)}`
}
