import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

export type OrbitSlide = {
  src: string
  alt: string
  title: string
  tags?: [string, string, string] | string[]
  caption?: string
}

export type OrbitSliderProps = {
  slides: OrbitSlide[]
  /** Seconds each slide stays before the next; the ring fills as it counts. 0 turns autoplay off. */
  interval?: number
  /** How long the reveal takes, in seconds. */
  duration?: number
  /** Optional eyebrow/brand overlay rendered cleanly at the top-left of the hero stage. */
  brandHeader?: ReactNode
  /** Optional CTA buttons rendered beneath the slide caption on the bottom-left. */
  actions?: ReactNode
  className?: string
}

const EASE = 'cubic-bezier(0.76, 0, 0.24, 1)'
// Where the dot sits on the ring, and how far apart the three labels are, in degrees (0 is three o'clock).
const DOT = -32
const STEP = 17
// Labels ride just outside the ring on desktop/tablet, and just inside on phones so they stay on screen.
const labelR = (g: { r: number; w: number }) => (g.w < 640 ? Math.max(48, g.r - 14) : g.r + 18)

/**
 * Circular orbit hero slider adapted for Sakharkar Vision Care's brand palette.
 * A thin ring over the eyewear photography carries three rotating tags and a pulsing reveal dot.
 * Each new slide opens out of the dot as a growing circle while the countdown ring advances.
 */
export function OrbitSlider({
  slides,
  interval = 3,
  duration = 1.2,
  brandHeader,
  actions,
  className = '',
}: OrbitSliderProps) {
  const host = useRef<HTMLElement>(null)
  const layers = useRef<(HTMLImageElement | null)[]>([null, null])
  const ring = useRef<SVGCircleElement>(null)
  const pulse = useRef<SVGCircleElement>(null)
  const labels = useRef<HTMLDivElement>(null)

  const [index, setIndex] = useState(0)
  // The slide before, and which way we went, for the labels' hand-over.
  const [prev, setPrev] = useState<{ index: number; dir: number } | null>(null)
  const goRef = useRef<(to: number) => void>(() => {})
  const [geo, setGeo] = useState({ cx: 0, cy: 0, r: 0, w: 0, h: 0 })
  const [isReducedMotion, setIsReducedMotion] = useState(false)
  const state = useRef({
    index: 0,
    front: 0,
    busy: false,
    timer: null as Animation | null,
    paused: false,
    mounted: true,
  })
  const reduced = useRef(false)

  const n = slides.length
  const safeIndex = n > 0 ? Math.min(index, n - 1) : 0
  const safePrev = prev && prev.index < n && safeIndex < n ? prev : null

  useEffect(() => {
    const s = state.current
    s.mounted = true
    return () => {
      s.mounted = false
    }
  }, [])

  // Preload slide imagery so circular transitions reveal decoded frames immediately.
  useEffect(() => {
    slides.forEach((sl) => {
      const img = new Image()
      img.src = sl.src
    })
  }, [slides])

  // Keep mutable animation state synchronized if slides list shrinks or empties.
  useEffect(() => {
    const s = state.current
    if (n === 0) {
      s.index = 0
      s.busy = false
      s.timer?.cancel()
      s.timer = null
      return
    }
    if (s.index >= n) {
      s.index = 0
      s.busy = false
    }
  }, [n])

  // Track prefers-reduced-motion reactively and compute responsive orbit geometry.
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const syncMotion = () => {
      reduced.current = mq.matches
      setIsReducedMotion(mq.matches)
    }
    syncMotion()
    mq.addEventListener('change', syncMotion)

    const el = host.current
    if (!el) {
      return () => mq.removeEventListener('change', syncMotion)
    }

    const fit = () => {
      const w = el.clientWidth
      const h = el.clientHeight
      const phone = w < 640
      setGeo(
        phone
          ? { cx: w * 0.5, cy: h * 0.44, r: Math.min(w * 0.34, h * 0.2), w, h }
          : { cx: w * 0.65, cy: h * 0.5, r: Math.min(w * 0.25, h * 0.34), w, h },
      )
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => {
      ro.disconnect()
      mq.removeEventListener('change', syncMotion)
    }
  }, [])

  const dotAt = useCallback(() => {
    const a = (DOT * Math.PI) / 180
    return { x: geo.cx + Math.cos(a) * geo.r, y: geo.cy + Math.sin(a) * geo.r }
  }, [geo])

  const hasRing = geo.r > 0 && n > 1

  // Countdown ring fills smoothly once per slide; starts reliably once SVG ring mounts.
  const countdown = useCallback(
    (wait = 0) => {
      const s = state.current
      const c = ring.current
      const old = s.timer
      s.timer = null
      if (!c || !interval || n <= 1 || reduced.current) {
        old?.cancel()
        return
      }
      const len = 2 * Math.PI * Number(c.getAttribute('r'))
      c.style.strokeDasharray = `${len}`
      const begin = () => {
        if (!s.mounted) return
        old?.cancel()
        const t = c.animate(
          { strokeDashoffset: [len, 0] },
          {
            duration: interval * 1000,
            delay: Math.max(0, wait - 320),
            easing: 'linear',
            fill: 'forwards',
          },
        )
        if (s.paused) t.pause()
        t.onfinish = () => goRef.current(s.index + 1)
        s.timer = t
      }
      if (!old) {
        begin()
        return
      }
      old.pause()
      const fade = c.animate(
        { opacity: [1, 0] },
        { duration: 320, easing: 'ease-out', fill: 'forwards' },
      )
      fade.onfinish = () => {
        fade.cancel()
        begin()
      }
    },
    [interval, n],
  )

  const reveal = useCallback(
    (next: number, forward: boolean, front: HTMLImageElement, back: HTMLImageElement) => {
      const s = state.current
      if (!s.mounted) return

      const { x, y } = dotAt()
      // Far enough to cover the furthest corner cleanly.
      const reach = Math.hypot(Math.max(x, geo.w - x), Math.max(y, geo.h - y)) + 6
      const ms = duration * 1000
      front.style.zIndex = '2'
      back.style.zIndex = '1'

      const done = () => {
        // Clear completed clip-path/transforms once front fully covers back so viewport resizes never clip.
        front.getAnimations().forEach((a) => a.cancel())
        back.getAnimations().forEach((a) => a.cancel())
        front.style.clipPath = ''
        front.style.transform = ''
        front.style.filter = ''
        back.style.transform = ''
        back.style.filter = ''
        s.front = 1 - s.front
        s.busy = false
      }

      if (reduced.current) {
        const anim = front.animate({ opacity: [0, 1] }, { duration: 320, fill: 'forwards' })
        anim.onfinish = done
      } else {
        pulse.current?.animate(
          { r: ['5px', '36px'], opacity: [0.8, 0] },
          { duration: 900, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
        )
        front.getAnimations().forEach((a) => a.cancel())
        const revealAnim = front.animate(
          {
            clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`],
            transform: ['scale(1.16)', 'scale(1)'],
          },
          { duration: ms, easing: EASE, fill: 'forwards' },
        )
        revealAnim.onfinish = done
        back.animate(
          { transform: ['scale(1)', 'scale(1.06)'], filter: ['brightness(1)', 'brightness(0.55)'] },
          { duration: ms, easing: EASE, fill: 'forwards' },
        )
      }

      setPrev({ index: s.index, dir: forward ? 1 : -1 })
      s.index = next
      setIndex(next)
      countdown(ms * 0.6)
    },
    [countdown, dotAt, duration, geo],
  )

  const go = useCallback(
    (to: number) => {
      const s = state.current
      if (s.busy || n <= 1) return
      const next = ((to % n) + n) % n
      if (next === s.index) return
      const forward = to > s.index || (s.index === n - 1 && next === 0 && to !== n - 2)
      const back = layers.current[s.front]
      const front = layers.current[1 - s.front]
      if (!back || !front) return

      s.busy = true
      front.src = slides[next].src
      front.alt = slides[next].alt
      front
        .decode()
        .catch(() => {})
        .then(() => {
          if (state.current.mounted) {
            reveal(next, forward, front, back)
          }
        })
    },
    [n, reveal, slides],
  )

  useEffect(() => {
    goRef.current = go
  }, [go])

  // Orbit tag labels hand-over around the ring.
  useLayoutEffect(() => {
    const box = labels.current
    if (!box || !safePrev || reduced.current || n <= 1) return
    const ms = duration * 1000
    Array.from(box.children).forEach((el) => {
      const node = el as HTMLElement
      const outgoing = Number(node.dataset.set) === safePrev.index
      const base = DOT + Number(node.dataset.slot) * STEP
      const keys = outgoing ? [base, base + safePrev.dir * 70] : [base - safePrev.dir * 70, base]
      node.animate(
        {
          transform: keys.map(
            (a) => `rotate(${a}deg) translateX(${labelR(geo)}px) rotate(${-a}deg)`,
          ),
          opacity: outgoing ? [1, 0] : [0, 1],
        },
        {
          duration: ms * 0.9,
          easing: EASE,
          fill: 'both',
          delay: outgoing ? 0 : ms * 0.12 + Number(node.dataset.slot) * 60,
        },
      )
    })
  }, [safeIndex, safePrev, duration, geo, n])

  // Start countdown once ring is rendered and pause when scrolled out of view.
  useEffect(() => {
    if (!hasRing || isReducedMotion) {
      state.current.timer?.cancel()
      state.current.timer = null
      return
    }

    countdown()
    const el = host.current
    if (!el) return
    const s = state.current
    const io = new IntersectionObserver(([entry]) => {
      s.paused = !entry.isIntersecting
      if (entry.isIntersecting) {
        s.timer?.play()
      } else {
        s.timer?.pause()
      }
    })
    io.observe(el)
    return () => {
      io.disconnect()
      s.timer?.cancel()
      s.timer = null
    }
  }, [countdown, hasRing, isReducedMotion])

  // Keyboard arrows and horizontal touch/pointer swipes (preserving vertical scroll).
  useEffect(() => {
    const el = host.current
    if (!el || n <= 1) return

    const onKey = (e: KeyboardEvent) => {
      if (!el.contains(document.activeElement) && document.activeElement !== document.body) {
        return
      }
      if (e.key === 'ArrowRight') go(state.current.index + 1)
      if (e.key === 'ArrowLeft') go(state.current.index - 1)
    }

    let start: { x: number; y: number } | null = null
    const down = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null
      if (target?.closest('button, a')) return
      start = { x: e.clientX, y: e.clientY }
    }
    const up = (e: PointerEvent) => {
      if (!start) return
      const dx = e.clientX - start.x
      const dy = e.clientY - start.y
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
        go(state.current.index + (dx < 0 ? 1 : -1))
      }
      start = null
    }
    const cancel = () => {
      start = null
    }

    window.addEventListener('keydown', onKey)
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', cancel)
    return () => {
      window.removeEventListener('keydown', onKey)
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', cancel)
    }
  }, [go, n])

  if (n === 0) {
    return (
      <section
        aria-label="Sakharkar Vision Care eyewear showcase"
        className={`relative flex min-h-[34rem] items-center justify-center bg-navy px-6 text-center text-ivory ${className}`}
      >
        <div className="space-y-2">
          <p className="font-display text-3xl font-semibold">Sakharkar Vision Care</p>
          <p className="text-sm text-ivory/75">Eyewear showcase slides will appear here.</p>
        </div>
      </section>
    )
  }

  const slide = slides[safeIndex]
  const len = 2 * Math.PI * geo.r
  const dot = dotAt()
  const tagsFor = (i: number) => (slides[i]?.tags ?? []).slice(0, 3)
  const sets = safePrev && safePrev.index !== safeIndex ? [safePrev.index, safeIndex] : [safeIndex]
  const previewOffsets = Array.from({ length: Math.min(4, n) }, (_, k) => k)

  return (
    <section
      ref={host}
      aria-roledescription="carousel"
      aria-label="Sakharkar Vision Care eyewear showcase"
      className={`relative min-h-[45rem] sm:min-h-[40rem] lg:h-[calc(100svh-4.5rem)] lg:min-h-[40rem] max-h-[56rem] w-full touch-pan-y overflow-hidden bg-navy text-ivory select-none ${className}`}
    >
      {[0, 1].map((k) => (
        <img
          key={k}
          ref={(el) => {
            layers.current[k] = el
          }}
          src={k === 0 ? slides[0].src : slides[1 % n].src}
          alt={k === 0 ? slides[0].alt : ''}
          draggable={false}
          className="absolute inset-0 size-full object-cover will-change-transform"
          style={{ zIndex: k === 0 ? 2 : 1 }}
        />
      ))}

      {/* Brand-calibrated Deep Navy contrast scrims keeping typography and orbit crisp over all photos */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[3] bg-navy/25"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[3] bg-[radial-gradient(92%_78%_at_0%_100%,rgba(16,27,45,0.92),rgba(16,27,45,0.52)_55%,transparent_85%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[3] bg-gradient-to-b from-navy/75 via-transparent to-navy/80"
      />

      {/* Optional Brand Header Overlay (Top-Left) */}
      {brandHeader && (
        <div className="pointer-events-none relative z-[5] px-[5vw] pt-6 sm:pt-8">
          <div className="pointer-events-auto max-w-lg">{brandHeader}</div>
        </div>
      )}

      {/* Orbit Ring, Countdown Stroke, Pulsing Dot, and Rotating Tags */}
      {geo.r > 0 && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[4]">
          <svg
            className="absolute inset-0 size-full overflow-visible"
            width={geo.w}
            height={geo.h}
          >
            <circle
              cx={geo.cx}
              cy={geo.cy}
              r={geo.r}
              fill="none"
              stroke="rgba(247, 245, 240, 0.34)"
              strokeWidth="1.25"
            />
            {n > 1 && (
              <circle
                ref={ring}
                cx={geo.cx}
                cy={geo.cy}
                r={geo.r}
                fill="none"
                stroke="#C6A46A"
                strokeWidth="2.25"
                strokeDasharray={len}
                strokeDashoffset={len}
                transform={`rotate(${DOT} ${geo.cx} ${geo.cy})`}
              />
            )}
            <circle
              ref={pulse}
              cx={dot.x}
              cy={dot.y}
              r="5"
              fill="none"
              stroke="#C6A46A"
              strokeWidth="1.5"
              opacity="0"
            />
            <circle
              cx={dot.x}
              cy={dot.y}
              r="5.5"
              fill="#F7F5F0"
              stroke="#C6A46A"
              strokeWidth="1.5"
            />
            <line
              x1={dot.x}
              y1={dot.y}
              x2={dot.x + (geo.w < 640 ? 34 : 58)}
              y2={dot.y - (geo.w < 640 ? 34 : 58)}
              stroke="rgba(198, 164, 106, 0.72)"
              strokeWidth="1.15"
            />
          </svg>

          <div ref={labels} className="absolute" style={{ left: geo.cx, top: geo.cy }}>
            {sets.flatMap((set) =>
              tagsFor(set).map((tag, i) => (
                <div
                  key={`${set}-${i}-${safeIndex}`}
                  data-set={set}
                  data-slot={i}
                  className="orbit-label absolute top-0 left-0 -translate-y-1/2 leading-none whitespace-nowrap"
                  style={{
                    transform: `rotate(${DOT + i * STEP}deg) translateX(${labelR(geo)}px) rotate(${-(DOT + i * STEP)}deg)`,
                    opacity: set === safeIndex ? 1 : 0,
                  }}
                >
                  <span
                    className={`inline-block rounded-full border border-gold/35 bg-navy/65 px-2.5 py-1 text-[11px] font-medium tracking-[0.06em] text-ivory uppercase backdrop-blur-xs shadow-xs sm:text-xs ${
                      geo.w < 640 ? '-translate-x-full' : ''
                    }`}
                  >
                    {tag}
                  </span>
                </div>
              )),
            )}
          </div>
        </div>
      )}

      {/* Animated Slide Title, Count, Caption, Optional Actions, Thumbnails & Arrows */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[5] flex flex-wrap items-end justify-between gap-6 px-[5vw] pb-7 sm:pb-[5vh]">
        <div className="max-w-[40rem]">
          <Swap
            index={safeIndex}
            prev={safePrev}
            className="mb-3 text-xs font-semibold tracking-[0.16em] text-gold tabular-nums uppercase sm:mb-4 sm:text-sm"
          >
            {(i) => (
              <span>
                {String(i + 1).padStart(2, '0')} / {String(n).padStart(2, '0')}
              </span>
            )}
          </Swap>

          <Swap
            index={safeIndex}
            prev={safePrev}
            words
            className="font-display text-[clamp(2.4rem,6.5vw,5.5rem)] leading-[0.95] font-semibold tracking-[-0.02em] text-ivory drop-shadow-[0_2px_12px_rgba(16,27,45,0.45)]"
          >
            {(i) => slides[i].title}
          </Swap>

          <Swap
            index={safeIndex}
            prev={safePrev}
            delay={90}
            className="mt-2.5 text-sm leading-relaxed text-ivory/85 sm:mt-3 sm:text-base"
          >
            {(i) => <span>{slides[i].caption ?? ''}</span>}
          </Swap>

          {actions && <div className="pointer-events-auto mt-5 flex flex-wrap gap-3">{actions}</div>}
        </div>

        {n > 1 && (
          <div className="pointer-events-auto flex items-center gap-3">
            {/* Next-up Thumbnail Reel */}
            <div
              className="relative mr-2 hidden h-14 sm:block"
              style={{ width: `${Math.max(48, (previewOffsets.length - 1) * 54)}px` }}
            >
              {previewOffsets.map((k) => {
                const i = (safeIndex + k) % n
                return (
                  <button
                    key={i}
                    type="button"
                    tabIndex={k === 0 ? -1 : 0}
                    onClick={() => go(safeIndex + k)}
                    aria-label={`Go to ${slides[i].title}`}
                    className="orbit-thumb absolute top-0 left-0 h-14 w-11 cursor-pointer animate-[orbit-join_0.9s_cubic-bezier(0.22,1,0.36,1)_both] overflow-hidden rounded-[6px] bg-navy ring-1 ring-gold/45 transition-[translate,opacity,scale,box-shadow] duration-[900ms] ease-[cubic-bezier(0.76,0,0.24,1)] hover:scale-[1.06] hover:ring-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                    style={{
                      translate: `${(k - 1) * 54}px 0`,
                      opacity: k === 0 ? 0 : 0.9,
                      pointerEvents: k === 0 ? 'none' : undefined,
                    }}
                  >
                    <img
                      src={slides[i].src}
                      alt=""
                      className="size-full object-cover"
                    />
                  </button>
                )
              })}
            </div>

            {([-1, 1] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => go(safeIndex + d)}
                aria-label={d < 0 ? 'Previous slide' : 'Next slide'}
                className="grid size-11 cursor-pointer place-items-center rounded-full border border-gold/45 bg-navy/70 text-ivory backdrop-blur-md transition-[background-color,border-color,transform] duration-300 ease-[cubic-bezier(0.19,1,0.22,1)] hover:border-teal hover:bg-teal active:scale-[0.94] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold sm:size-12"
              >
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
                  <path
                    d={d < 0 ? 'M11 4 6 9l5 5' : 'm7 4 5 5-5 5'}
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            ))}
          </div>
        )}
      </div>

      <p className="sr-only" aria-live="polite">
        Slide {safeIndex + 1} of {n}: {slide.title}
      </p>

      <style>{`
        @keyframes orbit-in { from { transform: translateY(calc(var(--dir) * 135%)); } to { transform: none; } }
        @keyframes orbit-out { from { transform: none; } to { transform: translateY(calc(var(--dir) * -135%)); } }
        @keyframes orbit-join { from { opacity: 0; } }
        @media (prefers-reduced-motion: reduce) {
          .orbit-move, .orbit-thumb, [class*="animate-[orbit"] { animation: none !important; transition-duration: 0.01ms !important; }
        }
      `}</style>
    </section>
  )
}

function Swap({
  index,
  prev,
  words = false,
  delay = 0,
  className = '',
  children,
}: {
  index: number
  prev: { index: number; dir: number } | null
  words?: boolean
  delay?: number
  className?: string
  children: (i: number) => ReactNode
}) {
  const dir = prev?.dir ?? 1
  const parts = (i: number, leaving: boolean) => {
    const content = children(i)
    const pieces = words && typeof content === 'string' ? content.split(' ') : [content]
    return pieces.map((piece, w) => (
      <span key={w} className="inline-block py-[0.1em] [clip-path:inset(0_-0.3em)]">
        <span
          className="orbit-move inline-block"
          style={{
            ['--dir' as string]: dir,
            animation: prev
              ? `${leaving ? 'orbit-out' : 'orbit-in'} 1s cubic-bezier(0.76, 0, 0.24, 1) ${
                  delay + w * 55 + (leaving ? 0 : 120)
                }ms both`
              : undefined,
          }}
        >
          {piece}
          {words && w < pieces.length - 1 ? '\u00a0' : null}
        </span>
      </span>
    ))
  }

  return (
    <div className={`grid ${className}`}>
      {prev && prev.index !== index && (
        <div key={`out-${prev.index}-${index}`} aria-hidden="true" className="[grid-area:1/1]">
          {parts(prev.index, true)}
        </div>
      )}
      <div key={`in-${index}`} className="[grid-area:1/1]">
        {parts(index, false)}
      </div>
    </div>
  )
}

export default OrbitSlider
