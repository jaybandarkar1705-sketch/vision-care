import { useCallback, useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ChevronLeft, ChevronRight, Eye, Pause, Play, Sparkles, X } from 'lucide-react'
import { useResilientImage } from '../../hooks/useResilientImage'
import { svcEase, svcTransitionFast } from '../../styles/motion'
import { cn } from '../../utils/cn'
import { Badge } from '../common'

export type GalleryFrameFinish = 'black' | 'oak' | 'white'
export type GalleryFrameAspect = 'portrait' | 'square' | 'landscape'

export interface GalleryFrameItem {
  id: string
  title: string
  category: string
  caption: string
  imageSrc: string
  imageAlt: string
  finish: GalleryFrameFinish
  aspect: GalleryFrameAspect
  wireDropPx: number
  depthLayer: 'front' | 'mid' | 'back'
  initialTiltDeg: number
  swingAmplitudeDeg: number
  swingDurationSec: number
  swingDelaySec: number
}

export interface PictureRailGalleryProps {
  items: GalleryFrameItem[]
  onExploreClick?: (item: GalleryFrameItem) => void
  className?: string
}

const FRAME_MOLDING_STYLES: Record<GalleryFrameFinish, string> = {
  black:
    'bg-gradient-to-br from-[#252B33] via-[#151B24] to-[#0D131C] p-[9px] sm:p-[11px] ring-1 ring-white/10',
  oak:
    'bg-gradient-to-br from-[#CAA574] via-[#AB804F] to-[#8F683A] p-[9px] sm:p-[11px] ring-1 ring-[#6E4D27]/35',
  white:
    'bg-gradient-to-br from-[#FFFFFF] via-[#F4F0E8] to-[#E6E0D4] p-[9px] sm:p-[11px] ring-1 ring-navy/15',
}

const FRAME_WIDTH_CLASSES: Record<GalleryFrameAspect, string> = {
  portrait: 'w-[186px] sm:w-[216px] lg:w-[240px]',
  square: 'w-[212px] sm:w-[244px] lg:w-[272px]',
  landscape: 'w-[246px] sm:w-[286px] lg:w-[322px]',
}

const ASPECT_CLASSES: Record<GalleryFrameAspect, string> = {
  portrait: 'aspect-[3/4]',
  square: 'aspect-square',
  landscape: 'aspect-[4/3]',
}

const DEPTH_SHADOWS: Record<GalleryFrameItem['depthLayer'], string> = {
  front:
    'shadow-[12px_24px_38px_-10px_rgba(16,27,45,0.28),4px_8px_14px_-4px_rgba(16,27,45,0.16)]',
  mid:
    'shadow-[8px_18px_30px_-8px_rgba(16,27,45,0.22),2px_6px_10px_-3px_rgba(16,27,45,0.12)]',
  back:
    'shadow-[5px_12px_22px_-8px_rgba(16,27,45,0.18),2px_4px_8px_-3px_rgba(16,27,45,0.1)]',
}

const AUTO_SCROLL_SPEED_PX_PER_SEC = 44

function wrapOffset(value: number, span: number): number {
  if (span <= 0) return 0
  const wrapped = ((value % span) - span) % span
  return wrapped === 0 ? 0 : wrapped
}

interface HangingFrameProps {
  item: GalleryFrameItem
  wireHeight: number
  reducedMotion: boolean
  isInteractiveDuplicate?: boolean
  onSelect: (item: GalleryFrameItem) => void
}

function HangingFrame({
  item,
  wireHeight,
  reducedMotion,
  isInteractiveDuplicate = false,
  onSelect,
}: HangingFrameProps) {
  const [isHovered, setIsHovered] = useState(false)
  const {
    imgRef,
    currentSrc,
    isLoaded: imageLoaded,
    isFailed: imageFailed,
    handleLoad,
    handleError,
  } = useResilientImage({ src: item.imageSrc })

  const hoverTargetRotate = item.initialTiltDeg >= 0 ? -1.4 : 1.4
  const restingScale = item.depthLayer === 'back' ? 0.96 : 1

  return (
    <div
      className={cn(
        'relative flex shrink-0 flex-col items-center',
        FRAME_WIDTH_CLASSES[item.aspect],
        item.depthLayer === 'front' && 'z-20',
        item.depthLayer === 'mid' && 'z-10',
        item.depthLayer === 'back' && 'z-0',
      )}
    >
      {/* Brass Picture Rail Clamp riding directly on the horizontal rail */}
      <div className="relative z-30 -mt-[5px] flex flex-col items-center" aria-hidden="true">
        <span className="h-2.5 w-3.5 rounded-t-[2px] rounded-b-[4px] border border-[#8E6F3C] bg-gradient-to-b from-[#DFC086] to-[#B28D50] shadow-xs" />
        <span className="size-1.5 -mt-0.5 rounded-full bg-gold ring-1 ring-navy/40" />
      </div>

      {/* Swinging Pendulum Unit: Dual Suspension Wires + Physical Frame */}
      <motion.div
        style={{ transformOrigin: '50% 0px' }}
        animate={
          reducedMotion
            ? { rotate: 0, scale: restingScale, y: 0 }
            : isHovered
              ? {
                  y: -8,
                  scale: 1.03,
                  rotate: hoverTargetRotate,
                }
              : {
                  y: 0,
                  scale: restingScale,
                  rotate: [
                    item.initialTiltDeg - item.swingAmplitudeDeg,
                    item.initialTiltDeg + item.swingAmplitudeDeg,
                    item.initialTiltDeg - item.swingAmplitudeDeg,
                  ],
                }
        }
        transition={
          reducedMotion
            ? { duration: 0.01 }
            : isHovered
              ? { duration: 0.3, ease: svcEase }
              : {
                  y: { duration: 0.35, ease: svcEase },
                  scale: { duration: 0.35, ease: svcEase },
                  rotate: {
                    duration: item.swingDurationSec,
                    delay: item.swingDelaySec,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  },
                }
        }
        onHoverStart={() => setIsHovered(true)}
        onHoverEnd={() => setIsHovered(false)}
        className={cn('relative flex w-full flex-col items-center', isHovered && 'z-30')}
      >
        {/* Dual Metallic Hanging Wires */}
        <svg
          viewBox={`0 0 120 ${wireHeight}`}
          style={{ height: `${wireHeight}px` }}
          className="pointer-events-none w-[72%] overflow-visible select-none"
          aria-hidden="true"
        >
          <line
            x1="60"
            y1="0"
            x2="14"
            y2={wireHeight}
            stroke="#59626E"
            strokeWidth="1.2"
            strokeOpacity="0.82"
          />
          <line
            x1="60"
            y1="0"
            x2="106"
            y2={wireHeight}
            stroke="#59626E"
            strokeWidth="1.2"
            strokeOpacity="0.82"
          />
          <circle cx="14" cy={wireHeight} r="2" fill="#C6A46A" />
          <circle cx="106" cy={wireHeight} r="2" fill="#C6A46A" />
        </svg>

        {/* Physical Frame Molding & Museum Mat */}
        <button
          type="button"
          tabIndex={isInteractiveDuplicate ? -1 : 0}
          onClick={() => onSelect(item)}
          aria-label={isInteractiveDuplicate ? undefined : `Inspect ${item.title} (${item.category})`}
          className={cn(
            'group relative w-full cursor-pointer rounded-[3px] text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal',
            'transition-shadow duration-300 ease-[var(--svc-ease-out)]',
            FRAME_MOLDING_STYLES[item.finish],
            isHovered
              ? 'shadow-[14px_28px_46px_-10px_rgba(16,27,45,0.34),6px_10px_18px_-4px_rgba(16,27,45,0.18)]'
              : DEPTH_SHADOWS[item.depthLayer],
          )}
        >
          <div className="bg-[#FAF8F3] p-2 shadow-[inset_0_2px_5px_rgba(16,27,45,0.16)] sm:p-2.5">
            <div
              className={cn(
                'relative w-full overflow-hidden bg-ivory-muted ring-1 ring-navy/10',
                ASPECT_CLASSES[item.aspect],
              )}
            >
              {!imageFailed && currentSrc ? (
                <img
                  ref={imgRef}
                  src={currentSrc}
                  alt={isInteractiveDuplicate ? '' : item.imageAlt}
                  draggable={false}
                  loading="eager"
                  onLoad={handleLoad}
                  onError={handleError}
                  className={cn(
                    'size-full object-cover transition-[transform,opacity] duration-500 ease-[var(--svc-ease-out)] select-none',
                    imageLoaded ? 'opacity-100' : 'opacity-0',
                    !reducedMotion && 'group-hover:scale-105',
                  )}
                />
              ) : (
                <div className="flex size-full flex-col items-center justify-center gap-2 bg-ivory-muted p-4 text-center text-xs text-charcoal-muted">
                  <Eye className="size-5 text-teal" aria-hidden="true" />
                  <span>{item.title}</span>
                </div>
              )}

              {!imageLoaded && !imageFailed && (
                <div className="absolute inset-0 animate-pulse bg-ivory-muted" aria-hidden="true" />
              )}

              {/* Subtle Glass Reflection Sheen */}
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/8 to-white/18 opacity-60 transition-opacity duration-300 group-hover:opacity-90"
                aria-hidden="true"
              />

              {/* Interactive Gallery Hover Placard */}
              <div
                className={cn(
                  'pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-navy/90 via-navy/50 to-transparent p-2.5 text-ivory transition-opacity duration-300',
                  'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100',
                )}
              >
                <div className="min-w-0">
                  <p className="truncate text-[10px] font-semibold tracking-[0.14em] text-gold uppercase">
                    {item.category}
                  </p>
                  <p className="truncate font-display text-sm font-semibold leading-tight text-ivory">
                    {item.title}
                  </p>
                </div>
                <span className="hidden shrink-0 rounded-full bg-ivory/15 px-2 py-0.5 text-[10px] font-medium text-ivory backdrop-blur-xs sm:inline-block">
                  View
                </span>
              </div>
            </div>

            {/* Museum Mat Caption Bar */}
            <div className="mt-2 flex items-center justify-between gap-2 px-0.5">
              <span className="truncate font-display text-xs font-semibold tracking-[0.02em] text-navy sm:text-sm">
                {item.title}
              </span>
              <span className="shrink-0 text-[10px] font-medium tracking-[0.08em] text-charcoal-muted uppercase">
                {item.finish}
              </span>
            </div>
          </div>
        </button>
      </motion.div>
    </div>
  )
}

/**
 * Single continuous horizontal scrolling PictureRailGallery.
 * Frames glide seamlessly right-to-left beneath a continuous architectural rail,
 * pause on hover, support smooth mouse drag and touch swipe with momentum,
 * and open a keyboard-accessible inspection lightbox on click.
 */
export function PictureRailGallery({
  items,
  onExploreClick,
  className,
}: PictureRailGalleryProps) {
  const prefersReducedMotion = Boolean(useReducedMotion())
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const [isHovered, setIsHovered] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [manualPaused, setManualPaused] = useState(false)
  const [isCompactScreen, setIsCompactScreen] = useState(false)

  const viewportRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const setARef = useRef<HTMLDivElement>(null)

  const loopWidthRef = useRef(0)
  const offsetRef = useRef(0)
  const velocityRef = useRef(0)
  const hoveredRef = useRef(false)
  const modalOpenRef = useRef(false)
  const manualPausedRef = useRef(false)
  const reducedMotionRef = useRef(prefersReducedMotion)
  const didDragRef = useRef(false)

  const dragStateRef = useRef<{
    active: boolean
    horizontalLocked: boolean
    pointerId: number | null
    startX: number
    startY: number
    startOffset: number
    lastX: number
    lastTime: number
  }>({
    active: false,
    horizontalLocked: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    startOffset: 0,
    lastX: 0,
    lastTime: 0,
  })

  useEffect(() => {
    reducedMotionRef.current = prefersReducedMotion
  }, [prefersReducedMotion])

  useEffect(() => {
    modalOpenRef.current = selectedIndex !== null
  }, [selectedIndex])

  useEffect(() => {
    manualPausedRef.current = manualPaused
  }, [manualPaused])

  // Track compact breakpoint for proportional suspension wire lengths.
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)')
    const sync = () => setIsCompactScreen(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  // Measure Set A width dynamically for seamless sub-pixel modulo loop wrapping.
  useEffect(() => {
    const setA = setARef.current
    if (!setA) return

    const updateSpan = () => {
      const width = setA.getBoundingClientRect().width
      loopWidthRef.current = width
      offsetRef.current = wrapOffset(offsetRef.current, width)
      if (trackRef.current) {
        trackRef.current.style.transform = `translate3d(${offsetRef.current}px, 0, 0)`
      }
    }

    updateSpan()
    const ro = new ResizeObserver(updateSpan)
    ro.observe(setA)
    return () => ro.disconnect()
  }, [items])

  // Continuous 60fps requestAnimationFrame loop handling marquee glide + momentum coasting.
  useEffect(() => {
    let rafId = 0
    let lastTimestamp = performance.now()

    const step = (now: number) => {
      const dt = Math.min((now - lastTimestamp) / 1000, 0.05)
      lastTimestamp = now

      const loopWidth = loopWidthRef.current
      const drag = dragStateRef.current

      if (loopWidth > 0 && !drag.horizontalLocked) {
        let delta = 0

        if (Math.abs(velocityRef.current) > 8) {
          delta += velocityRef.current * dt
          velocityRef.current *= Math.pow(0.92, dt * 60)
          if (Math.abs(velocityRef.current) <= 8) {
            velocityRef.current = 0
          }
        } else if (
          !reducedMotionRef.current &&
          !hoveredRef.current &&
          !modalOpenRef.current &&
          !manualPausedRef.current
        ) {
          delta -= AUTO_SCROLL_SPEED_PX_PER_SEC * dt
        }

        if (delta !== 0) {
          offsetRef.current = wrapOffset(offsetRef.current + delta, loopWidth)
          if (trackRef.current) {
            trackRef.current.style.transform = `translate3d(${offsetRef.current}px, 0, 0)`
          }
        }
      }

      rafId = window.requestAnimationFrame(step)
    }

    rafId = window.requestAnimationFrame(step)
    return () => window.cancelAnimationFrame(rafId)
  }, [])

  const nudgeGallery = useCallback((direction: -1 | 1) => {
    const loopWidth = loopWidthRef.current
    if (loopWidth <= 0) return
    velocityRef.current = direction * -780
  }, [])

  const handlePointerEnter = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return
    hoveredRef.current = true
    setIsHovered(true)
  }

  const handlePointerLeave = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return
    hoveredRef.current = false
    setIsHovered(false)
  }

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    didDragRef.current = false
    velocityRef.current = 0
    dragStateRef.current = {
      active: true,
      horizontalLocked: false,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startOffset: offsetRef.current,
      lastX: e.clientX,
      lastTime: performance.now(),
    }
  }

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current
    if (!drag.active || drag.pointerId !== e.pointerId) return

    const dx = e.clientX - drag.startX
    const dy = e.clientY - drag.startY

    if (!drag.horizontalLocked) {
      if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) {
        // User intends to scroll the page vertically; release horizontal tracking cleanly.
        drag.active = false
        return
      }
      if (Math.abs(dx) > 6 && Math.abs(dx) >= Math.abs(dy)) {
        drag.horizontalLocked = true
        didDragRef.current = true
        setIsDragging(true)
        e.currentTarget.setPointerCapture(e.pointerId)
      } else {
        return
      }
    }

    const now = performance.now()
    const elapsed = Math.max((now - drag.lastTime) / 1000, 0.004)
    const stepDx = e.clientX - drag.lastX
    velocityRef.current = Math.max(-1400, Math.min(1400, stepDx / elapsed))
    drag.lastX = e.clientX
    drag.lastTime = now

    const loopWidth = loopWidthRef.current
    if (loopWidth > 0) {
      offsetRef.current = wrapOffset(drag.startOffset + dx, loopWidth)
      if (trackRef.current) {
        trackRef.current.style.transform = `translate3d(${offsetRef.current}px, 0, 0)`
      }
    }
  }

  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current
    if (!drag.active || drag.pointerId !== e.pointerId) return

    if (drag.horizontalLocked && e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }

    drag.active = false
    drag.horizontalLocked = false
    drag.pointerId = null
    setIsDragging(false)
    if (didDragRef.current) {
      window.setTimeout(() => {
        didDragRef.current = false
      }, 60)
    }
  }

  const handleSelectItem = (item: GalleryFrameItem) => {
    if (didDragRef.current) {
      didDragRef.current = false
      return
    }
    const idx = items.findIndex((entry) => entry.id === item.id)
    setSelectedIndex(idx >= 0 ? idx : null)
  }

  const selectedItem =
    selectedIndex !== null && items[selectedIndex] ? items[selectedIndex] : null

  useEffect(() => {
    if (selectedIndex === null) return undefined
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedIndex(null)
      } else if (event.key === 'ArrowRight' && items.length > 1) {
        setSelectedIndex((prev) =>
          prev === null ? null : (prev + 1) % items.length,
        )
      } else if (event.key === 'ArrowLeft' && items.length > 1) {
        setSelectedIndex((prev) =>
          prev === null ? null : (prev - 1 + items.length) % items.length,
        )
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [selectedIndex, items.length])

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.55, ease: svcEase }}
      className={cn('relative w-full', className)}
    >
      {/* Full-Width Single Architectural Picture Rail Molding */}
      <div className="relative z-30 h-3.5 w-full border-t border-gold/65 bg-gradient-to-b from-[#2E3642] via-charcoal to-navy shadow-[0_5px_14px_rgba(16,27,45,0.26)]">
        <div
          className="absolute inset-x-0 top-[2px] h-[1px] bg-gradient-to-r from-transparent via-gold/75 to-transparent"
          aria-hidden="true"
        />
      </div>

      {/* Continuous Horizontal Scrolling Stage */}
      <div
        ref={viewportRef}
        role="region"
        aria-label="Continuous horizontal eyewear gallery"
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className={cn(
          'relative w-full overflow-hidden touch-pan-y select-none pb-10',
          isDragging ? 'cursor-grabbing' : 'cursor-grab',
        )}
      >
        {/* Subtle Ivory Edge Vignettes */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 z-30 w-6 bg-gradient-to-r from-ivory via-ivory/60 to-transparent sm:w-14"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-30 w-6 bg-gradient-to-l from-ivory via-ivory/60 to-transparent sm:w-14"
        />

        {/* Infinite Loop Track: Set A + Set B */}
        <div
          ref={trackRef}
          className="flex w-max items-start will-change-transform"
        >
          {/* Set A (Primary accessible exhibits) */}
          <div
            ref={setARef}
            className="flex shrink-0 items-start gap-6 pr-6 sm:gap-8 sm:pr-8 lg:gap-10 lg:pr-10"
          >
            {items.map((item) => (
              <HangingFrame
                key={`set-a-${item.id}`}
                item={item}
                wireHeight={
                  isCompactScreen
                    ? Math.max(16, Math.round(item.wireDropPx * 0.55))
                    : item.wireDropPx
                }
                reducedMotion={prefersReducedMotion}
                onSelect={handleSelectItem}
              />
            ))}
          </div>

          {/* Set B (Seamless loop continuation, hidden from assistive tech & duplicate tabbing) */}
          <div
            aria-hidden="true"
            className="flex shrink-0 items-start gap-6 pr-6 sm:gap-8 sm:pr-8 lg:gap-10 lg:pr-10"
          >
            {items.map((item) => (
              <HangingFrame
                key={`set-b-${item.id}`}
                item={item}
                wireHeight={
                  isCompactScreen
                    ? Math.max(16, Math.round(item.wireDropPx * 0.55))
                    : item.wireDropPx
                }
                reducedMotion={prefersReducedMotion}
                isInteractiveDuplicate
                onSelect={handleSelectItem}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Discreet Rail Controls & Interaction Status Bar */}
      <div className="mx-auto flex max-w-[var(--svc-container-wide)] flex-wrap items-center justify-between gap-3 px-[var(--svc-gutter)]">
        <div className="flex items-center gap-2 text-xs text-charcoal-muted">
          <span
            className={cn(
              'size-2 rounded-full transition-colors',
              prefersReducedMotion
                ? 'bg-charcoal-muted'
                : isHovered || manualPaused || isDragging
                  ? 'bg-gold'
                  : 'bg-teal',
            )}
            aria-hidden="true"
          />
          <span>
            {prefersReducedMotion
              ? 'Reduced motion active · Use arrows or drag to browse'
              : isHovered
                ? 'Paused on hover · Click any frame to inspect'
                : isDragging
                  ? 'Dragging gallery wall'
                  : manualPaused
                    ? 'Auto-scroll paused · Click play to resume'
                    : 'Hover to pause · Drag or swipe to explore · Click to inspect'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {!prefersReducedMotion && (
            <button
              type="button"
              onClick={() => setManualPaused((prev) => !prev)}
              aria-label={manualPaused ? 'Resume gallery scroll' : 'Pause gallery scroll'}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-ivory-border bg-ivory-pure px-3 text-xs font-medium text-navy transition-colors hover:border-teal hover:text-teal"
            >
              {manualPaused ? (
                <>
                  <Play className="size-3.5" aria-hidden="true" />
                  <span>Resume</span>
                </>
              ) : (
                <>
                  <Pause className="size-3.5" aria-hidden="true" />
                  <span>Pause</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => nudgeGallery(-1)}
            aria-label="Scroll gallery backward"
            className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-navy/20 bg-ivory-pure text-navy transition-colors hover:border-teal hover:bg-teal hover:text-ivory"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => nudgeGallery(1)}
            aria-label="Scroll gallery forward"
            className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-navy/20 bg-ivory-pure text-navy transition-colors hover:border-teal hover:bg-teal hover:text-ivory"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>

      {/* Lightbox Frame Inspection Modal */}
      <AnimatePresence>
        {selectedItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={svcTransitionFast}
            className="fixed inset-0 z-[var(--svc-z-modal)] flex items-center justify-center bg-navy/80 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="gallery-modal-title"
            onClick={() => setSelectedIndex(null)}
          >
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
              transition={svcTransitionFast}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-2xl overflow-hidden rounded-[var(--svc-radius-xl)] border border-gold/35 bg-ivory-pure shadow-[var(--svc-shadow-lg)]"
            >
              <button
                type="button"
                onClick={() => setSelectedIndex(null)}
                aria-label="Close gallery preview"
                className="absolute top-3.5 right-3.5 z-10 inline-flex size-9 cursor-pointer items-center justify-center rounded-full bg-navy/85 text-ivory transition-colors hover:bg-teal"
              >
                <X className="size-4" />
              </button>

              <div className="grid grid-cols-1 md:grid-cols-2">
                <div className="flex items-center justify-center bg-ivory-muted p-4 sm:p-6">
                  <div
                    className={cn(
                      'w-full rounded-[4px]',
                      FRAME_MOLDING_STYLES[selectedItem.finish],
                    )}
                  >
                    <div className="bg-[#FAF8F3] p-2.5">
                      <img
                        src={selectedItem.imageSrc}
                        alt={selectedItem.imageAlt}
                        className="aspect-[4/3] w-full object-cover md:aspect-[3/4]"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-col justify-between gap-6 p-6 sm:p-8">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="gold" size="sm" icon={<Sparkles className="size-3" />}>
                        {selectedItem.category}
                      </Badge>
                      <Badge variant="outline" size="sm">
                        {selectedItem.finish} frame
                      </Badge>
                    </div>
                    <p className="text-xs font-semibold tracking-[0.14em] text-charcoal-muted uppercase">
                      Exhibit {String((selectedIndex ?? 0) + 1).padStart(2, '0')} of{' '}
                      {String(items.length).padStart(2, '0')}
                    </p>
                    <h3
                      id="gallery-modal-title"
                      className="font-display text-3xl font-semibold text-navy"
                    >
                      {selectedItem.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-charcoal-muted">
                      {selectedItem.caption}
                    </p>
                  </div>

                  <div className="space-y-3 border-t border-ivory-border pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedIndex((prev) =>
                              prev === null
                                ? 0
                                : (prev - 1 + items.length) % items.length,
                            )
                          }
                          aria-label="Previous gallery frame"
                          className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-navy/20 text-navy transition-colors hover:border-teal hover:bg-teal hover:text-ivory"
                        >
                          <ChevronLeft className="size-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedIndex((prev) =>
                              prev === null ? 0 : (prev + 1) % items.length,
                            )
                          }
                          aria-label="Next gallery frame"
                          className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-navy/20 text-navy transition-colors hover:border-teal hover:bg-teal hover:text-ivory"
                        >
                          <ChevronRight className="size-4" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          const chosen = selectedItem
                          setSelectedIndex(null)
                          onExploreClick?.(chosen)
                        }}
                        className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-[var(--svc-radius-md)] bg-teal px-5 text-sm font-semibold text-ivory transition-colors hover:bg-teal-hover"
                      >
                        Explore Collection
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
