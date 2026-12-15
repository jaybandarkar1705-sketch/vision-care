import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAccount } from '../../context'
import { ApiClientError, googleLogin, isBackendConfigured } from '../../services'
import type { AuthNotice } from './AuthNoticeBanner'

interface UseGoogleAuthOptions {
  mode: 'signin' | 'signup'
  redirectTo: string
  isBusy: boolean
  onNotice: (notice: AuthNotice | null) => void
}

/**
 * Shared Google Identity Services verification hook for customer Login and Sign Up pages,
 * guarding against duplicate requests and preserving standard session/redirect behavior.
 */
export function useGoogleAuth({ mode, redirectTo, isBusy, onNotice }: UseGoogleAuthOptions) {
  const navigate = useNavigate()
  const { establishBackendSession } = useAccount()
  const [isGoogleSubmitting, setIsGoogleSubmitting] = useState(false)
  const submitLockRef = useRef(false)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const handleGoogleCredential = useCallback(
    async (credential: string) => {
      if (submitLockRef.current || isBusy || isGoogleSubmitting) return
      if (!isBackendConfigured()) {
        onNotice({
          tone: 'info',
          title: 'Backend API URL Not Configured',
          message:
            'Configure VITE_API_BASE_URL in frontend/.env and start the Flask server before continuing with Google.',
        })
        return
      }

      submitLockRef.current = true
      setIsGoogleSubmitting(true)
      onNotice(null)

      try {
        const res = await googleLogin(credential)
        establishBackendSession(res.user)
        navigate(redirectTo, { replace: true })
      } catch (err) {
        if (!mountedRef.current) return
        if (err instanceof ApiClientError) {
          const title =
            err.status === 409
              ? 'Email Already Registered'
              : err.status === 403
                ? 'Google Sign-In Restricted'
                : err.status === 503
                  ? 'Google Sign-In Unavailable'
                  : 'Google Sign-In Failed'
          onNotice({
            tone: 'error',
            title,
            message: err.message,
          })
        } else {
          onNotice({
            tone: 'error',
            title: 'Connection Error',
            message: 'Unable to complete Google Sign-In because the backend request failed.',
          })
        }
      } finally {
        submitLockRef.current = false
        if (mountedRef.current) {
          setIsGoogleSubmitting(false)
        }
      }
    },
    [establishBackendSession, isBusy, isGoogleSubmitting, navigate, onNotice, redirectTo],
  )

  const handleGoogleConfigMissing = useCallback(() => {
    const label = mode === 'signin' ? 'Sign-In' : 'Sign-Up'
    onNotice({
      tone: 'info',
      title: `Google ${label} Not Configured`,
      message:
        'Configure VITE_GOOGLE_CLIENT_ID in frontend/.env and GOOGLE_CLIENT_ID on the Flask server to enable Google Sign-In.',
    })
  }, [mode, onNotice])

  const handleGoogleError = useCallback(
    (message: string) => {
      onNotice({
        tone: 'error',
        title: 'Google Sign-In Error',
        message,
      })
    },
    [onNotice],
  )

  return {
    isGoogleSubmitting,
    handleGoogleCredential,
    handleGoogleConfigMissing,
    handleGoogleError,
  }
}
