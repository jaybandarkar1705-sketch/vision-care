import type { CustomerOrder, OrderStatus } from '../types/account'
import type {
  AdminCustomerRecord,
  AdminDashboardResponse,
  ProductUpsertPayload,
} from '../types/admin'
import type { Product } from '../types/product'
import { normalizeAdminProduct } from '../utils/productAssets'
import { apiRequest } from './apiClient.ts'

export function fetchAdminDashboardApi(): Promise<AdminDashboardResponse> {
  return apiRequest<AdminDashboardResponse>('/api/admin/dashboard')
}

export async function fetchAdminOrdersApi(status?: string): Promise<CustomerOrder[]> {
  const qs = status && status !== 'All' ? `?status=${encodeURIComponent(status)}` : ''
  const res = await apiRequest<{ success: boolean; orders: CustomerOrder[] }>(
    `/api/admin/orders${qs}`,
  )
  return res.orders ?? []
}

export async function updateAdminOrderStatusApi(
  orderId: string,
  status: OrderStatus,
  note?: string,
): Promise<CustomerOrder> {
  const res = await apiRequest<{ success: boolean; order: CustomerOrder }>(
    `/api/admin/orders/${encodeURIComponent(orderId)}/status`,
    {
      method: 'PUT',
      body: note?.trim() ? { status, note: note.trim() } : { status },
    },
  )
  return res.order
}

export async function fetchAdminCustomersApi(): Promise<AdminCustomerRecord[]> {
  const res = await apiRequest<{ success: boolean; customers: AdminCustomerRecord[] }>(
    '/api/admin/customers',
  )
  return res.customers ?? []
}

export async function fetchAdminInventoryApi(): Promise<Product[]> {
  const res = await apiRequest<{ success: boolean; inventory: Product[] }>(
    '/api/admin/inventory',
  )
  return (res.inventory ?? []).map(normalizeAdminProduct)
}

export async function createAdminProductApi(
  payload: ProductUpsertPayload,
): Promise<Product> {
  const res = await apiRequest<{ success: boolean; product: Product }>('/api/products', {
    method: 'POST',
    body: payload,
  })
  return normalizeAdminProduct(res.product)
}

export async function updateAdminProductApi(
  idOrSlug: string,
  payload: Partial<ProductUpsertPayload>,
): Promise<Product> {
  const res = await apiRequest<{ success: boolean; product: Product }>(
    `/api/products/${encodeURIComponent(idOrSlug)}`,
    {
      method: 'PUT',
      body: payload,
    },
  )
  return normalizeAdminProduct(res.product)
}

export async function deleteAdminProductApi(idOrSlug: string): Promise<void> {
  await apiRequest<{ success: boolean }>(
    `/api/products/${encodeURIComponent(idOrSlug)}`,
    { method: 'DELETE' },
  )
}
