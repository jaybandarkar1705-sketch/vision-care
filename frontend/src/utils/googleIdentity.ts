export interface GoogleCredentialResponse {
  credential?: string
  select_by?: string
}

export interface GoogleIdConfiguration {
  client_id: string
  callback: (response: GoogleCredentialResponse) => void
  auto_select?: boolean
  cancel_on_tap_outside?: boolean
  use_fedcm_for_prompt?: boolean
}

export interface GoogleRenderButtonOptions {
  type?: 'standard' | 'icon'
  theme?: 'outline' | 'filled_blue' | 'filled_black'
  size?: 'large' | 'medium' | 'small'
  text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin'
  shape?: 'rectangular' | 'pill' | 'circle' | 'square'
  width?: number
  logo_alignment?: 'left' | 'center'
}

export interface GoogleAccountsIdApi {
  initialize: (config: GoogleIdConfiguration) => void
  renderButton: (parent: HTMLElement, options: GoogleRenderButtonOptions) => void
  cancel: () => void
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsIdApi
      }
    }
  }
}

const GSI_SCRIPT_SRC = 'https://accounts.google.com/gsi/client'
const GSI_SCRIPT_TIMEOUT_MS = 10_000

let gsiLoadPromise: Promise<GoogleAccountsIdApi> | null = null

export function getGoogleClientId(): string {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env
  return (env?.VITE_GOOGLE_CLIENT_ID ?? '').trim()
}

/**
 * Load the official Google Identity Services client library once without duplicate script tags.
 */
export function loadGoogleIdentityScript(): Promise<GoogleAccountsIdApi> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('Google Sign-In is only available in a browser environment.'))
  }

  const readyApi = window.google?.accounts?.id
  if (readyApi) {
    return Promise.resolve(readyApi)
  }

  if (gsiLoadPromise) {
    return gsiLoadPromise
  }

  gsiLoadPromise = new Promise<GoogleAccountsIdApi>((resolve, reject) => {
    const fail = (message: string) => {
      gsiLoadPromise = null
      reject(new Error(message))
    }

    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${GSI_SCRIPT_SRC}"]`,
    )
    const script = existing ?? document.createElement('script')

    const timer = window.setTimeout(() => {
      fail('Timed out loading Google Identity Services.')
    }, GSI_SCRIPT_TIMEOUT_MS)

    const onLoad = () => {
      window.clearTimeout(timer)
      const api = window.google?.accounts?.id
      if (api) {
        resolve(api)
      } else {
        fail('Google Identity Services loaded without expected client API.')
      }
    }

    const onError = () => {
      window.clearTimeout(timer)
      fail('Unable to load Google Identity Services script. Check network or content blockers.')
    }

    script.addEventListener('load', onLoad, { once: true })
    script.addEventListener('error', onError, { once: true })

    if (!existing) {
      script.src = GSI_SCRIPT_SRC
      script.async = true
      script.defer = true
      document.head.appendChild(script)
    }
  })

  return gsiLoadPromise
}
