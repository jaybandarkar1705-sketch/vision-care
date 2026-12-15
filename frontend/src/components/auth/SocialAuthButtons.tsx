import { useCallback, useEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { isBackendConfigured } from '../../services'
import { cn } from '../../utils/cn'
import {
  getGoogleClientId,
  loadGoogleIdentityScript,
} from '../../utils/googleIdentity'

export interface SocialAuthButtonsProps {
  mode: 'signin' | 'signup'
  disabled?: boolean
  isLoading?: boolean
  onCredential: (credential: string) => void
  onConfigMissing?: () => void
  onError?: (message: string) => void
}

/**
 * Google Sign-In control integrating the official Google Identity Services library
 * when VITE_GOOGLE_CLIENT_ID and backend API URL are configured, with honest fallback otherwise.
 */
export function SocialAuthButtons({
  mode,
  disabled = false,
  isLoading = false,
  onCredential,
  onConfigMissing,
  onError,
}: SocialAuthButtonsProps) {
  const clientId = getGoogleClientId()
  const backendReady = isBackendConfigured()
  const canUseGsi = Boolean(clientId) && backendReady

  const buttonHostRef = useRef<HTMLDivElement | null>(null)
  const credentialCbRef = useRef(onCredential)
  const errorCbRef = useRef(onError)
  const blockedRef = useRef(disabled || isLoading)

  const [scriptState, setScriptState] = useState<'idle' | 'loading' | 'ready' | 'error'>(() =>
    canUseGsi ? 'loading' : 'idle',
  )
  const [retryTick, setRetryTick] = useState(0)

  useEffect(() => {
    credentialCbRef.current = onCredential
  }, [onCredential])

  useEffect(() => {
    errorCbRef.current = onError
  }, [onError])

  useEffect(() => {
    blockedRef.current = disabled || isLoading
  }, [disabled, isLoading])

  const renderGsiButton = useCallback(() => {
    const container = buttonHostRef.current
    const gsi = window.google?.accounts?.id
    if (!container || !gsi || !canUseGsi) return

    container.innerHTML = ''
    const measuredWidth = Math.round(container.clientWidth || 320)
    const width = Math.min(380, Math.max(220, measuredWidth))

    gsi.initialize({
      client_id: clientId,
      callback: (response) => {
        if (blockedRef.current) return
        const token = response?.credential?.trim()
        if (!token) {
          errorCbRef.current?.('Google did not return a valid ID token credential.')
          return
        }
        credentialCbRef.current(token)
      },
      auto_select: false,
      cancel_on_tap_outside: true,
    })

    gsi.renderButton(container, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      text: mode === 'signup' ? 'signup_with' : 'continue_with',
      shape: 'rectangular',
      logo_alignment: 'left',
      width,
    })
  }, [canUseGsi, clientId, mode])

  useEffect(() => {
    if (!canUseGsi) {
      return
    }

    let cancelled = false

    void loadGoogleIdentityScript()
      .then(() => {
        if (cancelled) return
        setScriptState('ready')
        renderGsiButton()
      })
      .catch((err) => {
        if (cancelled) return
        setScriptState('error')
        errorCbRef.current?.(
          err instanceof Error ? err.message : 'Unable to initialize Google Sign-In.',
        )
      })

    return () => {
      cancelled = true
      try {
        window.google?.accounts?.id?.cancel()
      } catch {
        // Ignore cleanup errors if GIS is not fully initialized.
      }
    }
  }, [canUseGsi, renderGsiButton, retryTick])

  const actionLabel = mode === 'signin' ? 'Continue' : 'Sign up'
  const showInteractiveGsi = canUseGsi && scriptState === 'ready'
  const busy = disabled || isLoading

  const handleFallbackClick = () => {
    if (busy) return
    if (canUseGsi && scriptState === 'error') {
      setScriptState('loading')
      setRetryTick((t) => t + 1)
      return
    }
    onConfigMissing?.()
  }

  return (
    <div className="space-y-2.5">
      {canUseGsi && (
        <div
          className={cn(
            'relative flex min-h-11 w-full items-center justify-center rounded-[var(--svc-radius-md)] transition-opacity',
            !showInteractiveGsi && 'hidden',
            busy && 'pointer-events-none opacity-60',
          )}
        >
          <div
            ref={buttonHostRef}
            aria-label={`${actionLabel} with Google`}
            className="flex min-h-11 w-full items-center justify-center"
          />
          {isLoading && (
            <div
              role="status"
              aria-live="polite"
              className="absolute inset-0 flex items-center justify-center gap-2 rounded-[var(--svc-radius-md)] border border-ivory/30 bg-navy/85 text-xs font-semibold text-ivory backdrop-blur-xs"
            >
              <Loader2 className="size-4 animate-spin text-gold" aria-hidden="true" />
              <span>Verifying Google account...</span>
            </div>
          )}
        </div>
      )}

      {!showInteractiveGsi && (
        <button
          type="button"
          disabled={busy || (canUseGsi && scriptState === 'loading')}
          onClick={handleFallbackClick}
          className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2.5 rounded-[var(--svc-radius-md)] border border-ivory/28 bg-ivory/[0.08] px-4 py-2.5 text-sm font-medium text-ivory shadow-[inset_0_1px_0_rgba(247,245,240,0.22)] backdrop-blur-md transition-[background-color,border-color,box-shadow,transform] duration-200 hover:border-gold/75 hover:bg-ivory/[0.16] hover:shadow-[0_6px_20px_rgba(16,27,45,0.3),inset_0_1px_0_rgba(247,245,240,0.35)] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
        >
          {isLoading || (canUseGsi && scriptState === 'loading') ? (
            <Loader2 className="size-4 shrink-0 animate-spin text-gold" aria-hidden="true" />
          ) : (
            <svg viewBox="0 0 24 24" className="size-4 shrink-0" aria-hidden="true">
              <path
                fill="#F7F5F0"
                d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.5a4.7 4.7 0 0 1-2 3.1v2.6h3.3c1.9-1.8 3-4.4 3-7.5Z"
              />
              <path
                fill="#C6A46A"
                d="M12 22c2.7 0 5-.9 6.7-2.4l-3.3-2.6c-.9.6-2.1 1-3.4 1-2.6 0-4.9-1.8-5.7-4.2H2.9v2.7A10 10 0 0 0 12 22Z"
              />
              <path
                fill="#2D8C87"
                d="M6.3 13.8a6 6 0 0 1 0-3.7V7.4H2.9a10 10 0 0 0 0 9.2l3.4-2.8Z"
              />
              <path
                fill="#F7F5F0"
                d="M12 6c1.5 0 2.8.5 3.9 1.5l2.9-2.9A10 10 0 0 0 2.9 7.4l3.4 2.7C7.1 7.8 9.4 6 12 6Z"
              />
            </svg>
          )}
          <span>
            {canUseGsi && scriptState === 'loading'
              ? 'Loading Google Sign-In...'
              : canUseGsi && scriptState === 'error'
                ? 'Retry Google Sign-In'
                : `${actionLabel} with Google`}
          </span>
        </button>
      )}

      {!canUseGsi && (
        <p className="text-center text-[11px] text-ivory/65">
          Set `VITE_GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_ID` to enable Google Sign-In.
        </p>
      )}
    </div>
  )
}
