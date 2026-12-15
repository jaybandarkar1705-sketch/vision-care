import { createContext, useContext } from 'react'
import type { ApiUser } from '../services'
import type {
  AuthMode,
  CustomerOrder,
  CustomerProfile,
  SavedAddress,
} from '../types/account'
import type { AddressInputValues } from '../utils/addressValidation'

export interface AccountContextValue {
  authMode: AuthMode
  isBackendAuthenticated: boolean
  isDemoMode: boolean
  /** True when user holds either a verified Flask session or an explicit Demo Preview session */
  isDemoAuthenticated: boolean
  isSessionLoading: boolean
  isDataLoading: boolean
  apiError: string | null
  profile: CustomerProfile
  addresses: SavedAddress[]
  orders: CustomerOrder[]
  establishBackendSession: (user: ApiUser) => void
  expireBackendSession: (message?: string) => void
  enterDemoMode: () => void
  exitDemoMode: () => void
  logout: () => Promise<void>
  refreshAccountData: () => Promise<void>
  prependRecordedOrder: (order: CustomerOrder) => void
  updateProfile: (updates: { fullName: string; email: string; phone: string }) => Promise<void>
  addAddress: (values: AddressInputValues, setDefault: boolean) => Promise<void>
  updateAddress: (id: string, values: AddressInputValues, setDefault: boolean) => Promise<void>
  deleteAddress: (id: string) => Promise<void>
  setDefaultAddress: (id: string) => Promise<void>
}

export const AccountContext = createContext<AccountContextValue | null>(null)

export function useAccount(): AccountContextValue {
  const ctx = useContext(AccountContext)
  if (!ctx) {
    throw new Error('useAccount must be used within an AccountProvider')
  }
  return ctx
}
