export { API_BASE_URL, ApiClientError, apiRequest, isBackendConfigured } from './apiClient'
export type { ApiErrorPayload, ApiRequestOptions } from './apiClient'
export {
  fetchCurrentSession,
  googleLogin,
  loginCustomer,
  logoutCustomer,
  registerCustomer,
  requestPasswordReset,
  resetPassword,
  toCustomerProfile,
  verifyPersistedSession,
} from './authApi'
export type { ApiUser, AuthResponse } from './authApi'
export { fetchAdminProductsApi, fetchProductByIdOrSlug, fetchProducts } from './productsApi'
export type { ProductsListResponse, ProductsQueryParams } from './productsApi'
export {
  createAdminProductApi,
  deleteAdminProductApi,
  fetchAdminCustomersApi,
  fetchAdminDashboardApi,
  fetchAdminInventoryApi,
  fetchAdminOrdersApi,
  updateAdminOrderStatusApi,
  updateAdminProductApi,
} from './adminApi'
export {
  addToWishlistApi,
  createAddressApi,
  deleteAddressApi,
  fetchAddressesApi,
  fetchWishlistApi,
  removeFromWishlistApi,
  updateAddressApi,
  updateProfileApi,
} from './accountApi'
export type { ApiWishlistPayload } from './accountApi'
export {
  addCartItemApi,
  createOrderApi,
  fetchMyOrderApi,
  fetchMyOrdersApi,
  fetchServerCartApi,
  removeCartItemApi,
  updateCartItemApi,
} from './shopApi'
export type { ServerCartItem, ServerCartPayload } from './shopApi'
