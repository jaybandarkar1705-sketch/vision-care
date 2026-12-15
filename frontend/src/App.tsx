import { useEffect } from 'react'
import { MotionConfig } from 'framer-motion'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AccountLayout, ProtectedAccountRoute } from './components/account'
import { AdminLayout, ProtectedAdminRoute } from './components/admin'
import { AuthLayout } from './components/auth'
import { AccountProvider, CartProvider, WishlistProvider } from './context'
import { Home } from './pages/Home'
import {
  AccountAddressesPage,
  AccountOrderDetailsPage,
  AccountOrdersPage,
  AccountOverviewPage,
  AccountProfilePage,
  AccountWishlistPage,
} from './pages/account'
import {
  AdminCustomersPage,
  AdminDashboardPage,
  AdminInventoryPage,
  AdminLoginPage,
  AdminOrdersPage,
  AdminProductsPage,
  AdminSettingsPage,
} from './pages/admin'
import {
  ForgotPasswordPage,
  LoginPage,
  ResetPasswordPage,
  SignUpPage,
} from './pages/auth'
import { ProductDetailsPage, ProductListingPage } from './pages/product'
import { CartPage, CheckoutPage, OrderConfirmationPage, WishlistPage } from './pages/shop'

function ScrollToTop() {
  const { pathname, hash } = useLocation()

  useEffect(() => {
    if (hash) {
      const target = document.querySelector(hash)
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' })
        return
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [pathname, hash])

  return null
}

/**
 * Root application router connecting Homepage, Auth, Product Catalog,
 * Shopping Cart & Checkout, and guarded Customer Account pages.
 */
export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AccountProvider>
        <WishlistProvider>
          <CartProvider>
            <BrowserRouter>
              <ScrollToTop />
              <Routes>
                <Route path="/" element={<Home />} />
                <Route
                  path="/eyeglasses"
                  element={<ProductListingPage lockedCategory="eyeglasses" />}
                />
                <Route
                  path="/sunglasses"
                  element={<ProductListingPage lockedCategory="sunglasses" />}
                />
                <Route
                  path="/premium-glasses"
                  element={<ProductListingPage lockedCategory="premium-glasses" />}
                />
                <Route path="/products" element={<ProductListingPage />} />
                <Route path="/products/:slug" element={<ProductDetailsPage />} />
                <Route path="/wishlist" element={<WishlistPage />} />
                <Route path="/cart" element={<CartPage />} />
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route path="/order-confirmation" element={<OrderConfirmationPage />} />
                <Route element={<ProtectedAccountRoute />}>
                  <Route path="/account" element={<AccountLayout />}>
                    <Route index element={<AccountOverviewPage />} />
                    <Route path="profile" element={<AccountProfilePage />} />
                    <Route path="orders" element={<AccountOrdersPage />} />
                    <Route path="orders/:orderId" element={<AccountOrderDetailsPage />} />
                    <Route path="addresses" element={<AccountAddressesPage />} />
                    <Route path="wishlist" element={<AccountWishlistPage />} />
                  </Route>
                </Route>
                <Route element={<AuthLayout />}>
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/signup" element={<SignUpPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/reset-password" element={<ResetPasswordPage />} />
                </Route>
                <Route path="/admin/login" element={<AdminLoginPage />} />
                <Route element={<ProtectedAdminRoute />}>
                  <Route path="/admin" element={<AdminLayout />}>
                    <Route index element={<AdminDashboardPage />} />
                    <Route path="products" element={<AdminProductsPage />} />
                    <Route path="orders" element={<AdminOrdersPage />} />
                    <Route path="customers" element={<AdminCustomersPage />} />
                    <Route path="inventory" element={<AdminInventoryPage />} />
                    <Route path="settings" element={<AdminSettingsPage />} />
                  </Route>
                </Route>
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </CartProvider>
        </WishlistProvider>
      </AccountProvider>
    </MotionConfig>
  )
}

export default App
