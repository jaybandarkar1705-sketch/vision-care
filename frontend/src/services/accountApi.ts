import type { SavedAddress } from '../types/account'
import type { Product } from '../types/product'
import type { AddressInputValues } from '../utils/addressValidation.ts'
import { normalizeApiProduct } from '../utils/productAssets'
import { apiRequest } from './apiClient.ts'
import type { ApiUser } from './authApi.ts'

export function updateProfileApi(payload: {
  fullName: string
  email: string
  phone: string
}) {
  return apiRequest<{ success: boolean; user: ApiUser }>('/api/users/me', {
    method: 'PUT',
    body: payload,
  })
}

export async function fetchAddressesApi(): Promise<SavedAddress[]> {
  const res = await apiRequest<{ success: boolean; addresses: SavedAddress[] }>('/api/addresses')
  return res.addresses ?? []
}

export async function createAddressApi(
  values: AddressInputValues,
  isDefault: boolean,
): Promise<SavedAddress> {
  const res = await apiRequest<{ success: boolean; address: SavedAddress }>('/api/addresses', {
    method: 'POST',
    body: { ...values, isDefault },
  })
  return res.address
}

export async function updateAddressApi(
  id: string,
  values: AddressInputValues,
  isDefault: boolean,
): Promise<SavedAddress> {
  const res = await apiRequest<{ success: boolean; address: SavedAddress }>(
    `/api/addresses/${encodeURIComponent(id)}`,
    {
      method: 'PUT',
      body: { ...values, isDefault },
    },
  )
  return res.address
}

export async function deleteAddressApi(id: string): Promise<void> {
  await apiRequest<{ success: boolean }>(`/api/addresses/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

export interface ApiWishlistPayload {
  productIds: string[]
  products: Product[]
}

export async function fetchWishlistApi(): Promise<ApiWishlistPayload> {
  const res = await apiRequest<{ success: boolean; wishlist: ApiWishlistPayload }>('/api/wishlist')
  const raw = res.wishlist ?? { productIds: [], products: [] }
  return {
    productIds: raw.productIds ?? [],
    products: (raw.products ?? []).map(normalizeApiProduct),
  }
}

export async function addToWishlistApi(productId: string): Promise<ApiWishlistPayload> {
  const res = await apiRequest<{ success: boolean; wishlist: ApiWishlistPayload }>(
    `/api/wishlist/${encodeURIComponent(productId)}`,
    { method: 'POST' },
  )
  const raw = res.wishlist ?? { productIds: [], products: [] }
  return {
    productIds: raw.productIds ?? [],
    products: (raw.products ?? []).map(normalizeApiProduct),
  }
}

export async function removeFromWishlistApi(productId: string): Promise<ApiWishlistPayload> {
  const res = await apiRequest<{ success: boolean; wishlist: ApiWishlistPayload }>(
    `/api/wishlist/${encodeURIComponent(productId)}`,
    { method: 'DELETE' },
  )
  const raw = res.wishlist ?? { productIds: [], products: [] }
  return {
    productIds: raw.productIds ?? [],
    products: (raw.products ?? []).map(normalizeApiProduct),
  }
}
