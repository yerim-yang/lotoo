import './style.css'
import {
  ballTone,
  createDrawId,
  drawBonus,
  drawNumbers,
  formatNumbers,
  loadHistory,
  padNum,
  saveHistory,
  type DrawResult,
} from './lotto'

const app = document.querySelector<HTMLDivElement>('#app')!

const saturdayLabel = formatKoreanDate(new Date())

app.innerHTML = `
  <header class="site-header">
    <a class="brand-mark" href="/" aria-label="토요드로우 홈">
      <strong>TOYODRAW</strong>
      <span>토요드로우</span>
    </a>
    <p class="date-chip">${saturdayLabel}</p>
  </header>

  <main class="hero">
    <div class="hero-copy">
      <h1 class="hero-brand">TOYODRAW</h1>
      <p class="hero-line">토요일 저녁, 운명을 숫자로. 6/45 번호를 한 번에 뽑아보세요.</p>
    </div>

    <section class="draw-stage" aria-live="polite" aria-atomic="true">
      <div class="balls" id="balls"></div>
      <p class="bonus-label" id="bonus-label">보너스</p>
      <p class="placeholder" id="placeholder">버튼을 누르면 번호가 하나씩 떠오릅니다</p>
    </section>

    <div class="controls">
      <button type="button" class="btn-primary" id="draw-btn">번호 추첨하기</button>
      <button type="button" class="btn-ghost" id="copy-btn" disabled>번호 복사</button>
      <button type="button" class="btn-ghost" id="share-btn" disabled>공유하기</button>
    </div>

    <div class="toggle-row">
      <label class="toggle">
        <input type="checkbox" id="bonus-toggle" checked />
        <span>보너스 번호 포함</span>
      </label>
    </div>

    <div class="result-bar" id="result-bar" aria-hidden="true">
      <span>이번 추첨</span>
      <code id="result-text"></code>
    </div>
  </main>

  <section class="history" aria-labelledby="history-title">
    <div class="history-head">
      <h2 id="history-title">오늘의 추첨</h2>
      <p>이 기기에서만 저장됩니다</p>
    </div>
    <ul class="history-list" id="history-list"></ul>
  </section>

  <footer class="site-footer">
    재미용 번호 생성기입니다. 실제 당첨과 무관하며, 복권 구매는 책임감 있게.
  </footer>

  <div class="toast" id="toast" role="status"></div>
  <div class="confetti-layer" id="confetti" aria-hidden="true"></div>
`

const ballsEl = document.querySelector<HTMLDivElement>('#balls')!
const placeholderEl = document.querySelector<HTMLParagraphElement>('#placeholder')!
const bonusLabelEl = document.querySelector<HTMLParagraphElement>('#bonus-label')!
const drawBtn = document.querySelector<HTMLButtonElement>('#draw-btn')!
const copyBtn = document.querySelector<HTMLButtonElement>('#copy-btn')!
const shareBtn = document.querySelector<HTMLButtonElement>('#share-btn')!
const bonusToggle = document.querySelector<HTMLInputElement>('#bonus-toggle')!
const resultBar = document.querySelector<HTMLDivElement>('#result-bar')!
const resultText = document.querySelector<HTMLElement>('#result-text')!
const historyList = document.querySelector<HTMLUListElement>('#history-list')!
const toastEl = document.querySelector<HTMLDivElement>('#toast')!
const confettiEl = document.querySelector<HTMLDivElement>('#confetti')!

let history = loadHistory()
let current: DrawResult | null = null
let drawing = false
let toastTimer = 0

renderHistory()

drawBtn.addEventListener('click', () => {
  void runDraw()
})

copyBtn.addEventListener('click', async () => {
  if (!current) return
  const text = formatNumbers(current.numbers, current.bonus)
  try {
    await navigator.clipboard.writeText(text)
    showToast('번호를 복사했어요')
  } catch {
    showToast('복사에 실패했어요')
  }
})

shareBtn.addEventListener('click', async () => {
  if (!current) return
  const text = `TOYODRAW 추첨 번호\n${formatNumbers(current.numbers, current.bonus)}`
  if (navigator.share) {
    try {
      await navigator.share({ title: 'TOYODRAW', text })
      return
    } catch {
      /* user cancelled or failed — fall through to clipboard */
    }
  }
  try {
    await navigator.clipboard.writeText(text)
    showToast('공유 문구를 복사했어요')
  } catch {
    showToast('공유에 실패했어요')
  }
})

async function runDraw(): Promise<void> {
  if (drawing) return
  drawing = true
  drawBtn.disabled = true
  copyBtn.disabled = true
  shareBtn.disabled = true
  resultBar.classList.remove('is-visible')
  resultBar.setAttribute('aria-hidden', 'true')
  bonusLabelEl.classList.remove('is-visible')
  placeholderEl.hidden = true

  const withBonus = bonusToggle.checked
  const numbers = drawNumbers()
  const bonus = withBonus ? drawBonus(numbers) : null
  const sequence = bonus == null ? [...numbers] : [...numbers, bonus]

  ballsEl.innerHTML = ''

  for (let i = 0; i < sequence.length; i += 1) {
    const n = sequence[i]
    const isBonus = bonus != null && i === sequence.length - 1
    await revealBall(n, isBonus)
    if (isBonus) bonusLabelEl.classList.add('is-visible')
  }

  current = {
    id: createDrawId(),
    numbers,
    bonus,
    drawnAt: new Date().toISOString(),
  }

  history = [current, ...history].slice(0, 12)
  saveHistory(history)
  renderHistory()

  resultText.textContent = formatNumbers(numbers, bonus)
  resultBar.classList.add('is-visible')
  resultBar.setAttribute('aria-hidden', 'false')

  burstConfetti()
  showToast('추첨 완료!')

  drawing = false
  drawBtn.disabled = false
  drawBtn.textContent = '다시 추첨하기'
  copyBtn.disabled = false
  shareBtn.disabled = false
}

function revealBall(n: number, isBonus: boolean): Promise<void> {
  return new Promise((resolve) => {
    const ball = document.createElement('div')
    ball.className = `ball ball--${ballTone(n)} is-spinning`
    if (isBonus) ball.classList.add('ball--bonus')
    ball.textContent = '·'
    ball.setAttribute('aria-hidden', 'true')
    ballsEl.appendChild(ball)

    const spinMs = prefersReducedMotion() ? 0 : 420 + Math.random() * 280

    window.setTimeout(() => {
      ball.classList.remove('is-spinning')
      ball.textContent = padNum(n)
      ball.classList.add('is-visible')
      ball.setAttribute('aria-label', isBonus ? `보너스 ${n}` : `${n}`)
      ball.removeAttribute('aria-hidden')
      window.setTimeout(resolve, prefersReducedMotion() ? 0 : 180)
    }, spinMs)
  })
}

function renderHistory(): void {
  if (history.length === 0) {
    historyList.innerHTML = `<li class="history-empty">아직 추첨 기록이 없어요. 첫 번호를 뽑아보세요.</li>`
    return
  }

  historyList.innerHTML = history
    .map((item, index) => {
      const time = new Date(item.drawnAt).toLocaleTimeString('ko-KR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
      const main = item.numbers
        .map(
          (n) =>
            `<span class="ball ball--${ballTone(n)} is-visible">${padNum(n)}</span>`,
        )
        .join('')
      const bonus =
        item.bonus == null
          ? ''
          : `<span class="ball ball--${ballTone(item.bonus)} ball--bonus is-visible">${padNum(item.bonus)}</span>`
      return `
        <li class="history-item" style="animation-delay: ${index * 40}ms">
          <span class="history-meta">${time}</span>
          <div class="history-balls">${main}${bonus}</div>
        </li>
      `
    })
    .join('')
}

function showToast(message: string): void {
  toastEl.textContent = message
  toastEl.classList.add('is-visible')
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => {
    toastEl.classList.remove('is-visible')
  }, 2200)
}

function burstConfetti(): void {
  if (prefersReducedMotion()) return
  confettiEl.innerHTML = ''
  const colors = ['#1f9a6a', '#f0c14d', '#ff7a59', '#4aa3e8', '#55b84a', '#14201c']
  const count = 36

  for (let i = 0; i < count; i += 1) {
    const piece = document.createElement('span')
    piece.className = 'confetti-piece'
    piece.style.left = `${Math.random() * 100}%`
    piece.style.background = colors[i % colors.length]
    piece.style.animationDuration = `${1.4 + Math.random() * 1.4}s`
    piece.style.animationDelay = `${Math.random() * 0.25}s`
    piece.style.transform = `rotate(${Math.random() * 360}deg)`
    confettiEl.appendChild(piece)
  }

  window.setTimeout(() => {
    confettiEl.innerHTML = ''
  }, 3200)
}

function formatKoreanDate(date: Date): string {
  const weekday = date.toLocaleDateString('ko-KR', { weekday: 'long' })
  const rest = date.toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
  const isSaturday = date.getDay() === 6
  return isSaturday ? `${rest} · ${weekday} 추첨일` : `${rest} · ${weekday}`
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
