import { useCallback, useEffect, useRef, useState } from 'react'

export interface UseResilientImageOptions {
  src: string | null | undefined
  fallbackSrc?: string
}

interface ImageLoadState {
  sourceKey: string
  currentSrc: string
  triedFallback: boolean
  isLoaded: boolean
  isFailed: boolean
}

function buildInitialState(
  rawSrc: string | null | undefined,
  rawFallback: string | undefined,
): ImageLoadState {
  const primary = rawSrc?.trim() ?? ''
  const fallback = rawFallback?.trim() ?? ''
  const currentSrc = primary || fallback
  return {
    sourceKey: `${primary}::${fallback}`,
    currentSrc,
    triedFallback: Boolean(fallback && currentSrc === fallback),
    isLoaded: false,
    isFailed: !currentSrc,
  }
}

/**
 * Manages product/showcase image load visibility and one-shot fallback recovery,
 * including already-cached images (`img.complete && naturalWidth > 0`) that may
 * resolve before `onLoad` attaches.
 */
export function useResilientImage({ src, fallbackSrc }: UseResilientImageOptions) {
  const normalizedFallback = fallbackSrc?.trim() ?? ''
  const activeKey = `${src?.trim() ?? ''}::${normalizedFallback}`

  const imgRef = useRef<HTMLImageElement | null>(null)
  const [state, setState] = useState<ImageLoadState>(() => buildInitialState(src, fallbackSrc))

  if (state.sourceKey !== activeKey) {
    setState(buildInitialState(src, fallbackSrc))
  }

  useEffect(() => {
    const node = imgRef.current
    if (!node || !state.currentSrc || state.isLoaded || state.isFailed) return
    if (node.complete && node.naturalWidth > 0) {
      setState((prev) =>
        prev.currentSrc === state.currentSrc && !prev.isLoaded
          ? { ...prev, isLoaded: true, isFailed: false }
          : prev,
      )
    }
  }, [state.currentSrc, state.isLoaded, state.isFailed])

  const handleLoad = useCallback(() => {
    setState((prev) =>
      prev.isLoaded && !prev.isFailed ? prev : { ...prev, isLoaded: true, isFailed: false },
    )
  }, [])

  const handleError = useCallback(() => {
    setState((prev) => {
      if (
        !prev.triedFallback &&
        normalizedFallback &&
        normalizedFallback !== prev.currentSrc
      ) {
        return {
          ...prev,
          currentSrc: normalizedFallback,
          triedFallback: true,
          isLoaded: false,
          isFailed: false,
        }
      }
      return prev.isFailed ? prev : { ...prev, isFailed: true }
    })
  }, [normalizedFallback])

  return {
    imgRef,
    currentSrc: state.currentSrc,
    isLoaded: state.isLoaded,
    isFailed: state.isFailed,
    handleLoad,
    handleError,
  }
}
