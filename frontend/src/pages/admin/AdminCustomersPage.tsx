import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { AlertCircle, Mail, Phone, Search, User, Users, X } from 'lucide-react'
import { OrderStatusBadge } from '../../components/account'
import { Badge, Card } from '../../components/common'
import {
  ApiClientError,
  fetchAdminCustomersApi,
  fetchAdminOrdersApi,
} from '../../services'
import { svcEase } from '../../styles/motion'
import type { CustomerOrder } from '../../types/account'
import type { AdminCustomerRecord } from '../../types/admin'
import { formatInr } from '../../utils/productPricing'

function formatDate(iso?: string): string {
  if (!iso) return ''
  const dt = new Date(iso)
  if (Number.isNaN(dt.getTime())) return iso
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

/**
 * Admin Customer Directory displaying sanitized customer accounts, search filtering,
 * and slide-over customer order history without exposing sensitive auth credentials.
 */
export function AdminCustomersPage() {
  const prefersReducedMotion = Boolean(useReducedMotion())
  const [customers, setCustomers] = useState<AdminCustomerRecord[]>([])
  const [orders, setOrders] = useState<CustomerOrder[]>([])
  const [search, setSearch] = useState('')
  const [selectedCustomer, setSelectedCustomer] = useState<AdminCustomerRecord | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadTick, setReloadTick] = useState(0)

  const triggerReload = () => {
    setIsLoading(true)
    setError(null)
    setReloadTick((t) => t + 1)
  }

  useEffect(() => {
    document.title = 'Customers | Admin · Sakharkar Vision Care'
    let cancelled = false

    Promise.all([fetchAdminCustomersApi(), fetchAdminOrdersApi()])
      .then(([custList, orderList]) => {
        if (cancelled) return
        setCustomers(custList)
        setOrders(orderList)
        setError(null)
      })
      .catch((err) => {
        if (cancelled) return
        setError(
          err instanceof ApiClientError ? err.message : 'Unable to load customer accounts.',
        )
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [reloadTick])

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return customers
    return customers.filter((c) =>
      `${c.fullName} ${c.email} ${c.phone}`.toLowerCase().includes(q),
    )
  }, [customers, search])

  const selectedCustomerOrders = useMemo(() => {
    if (!selectedCustomer) return []
    const emailNorm = selectedCustomer.email.toLowerCase()
    return orders.filter((o) => o.customer.email.toLowerCase() === emailNorm)
  }, [selectedCustomer, orders])

  useEffect(() => {
    if (!selectedCustomer) return undefined
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedCustomer(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [selectedCustomer])

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: svcEase }}
      className="space-y-6"
    >
      {/* Search Bar */}
      <Card variant="elevated" padding="md">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-navy">
              Registered Customers ({filteredCustomers.length})
            </h2>
            <p className="text-xs text-charcoal-muted">
              Verified public profile fields and order history only (password hashes and tokens are
              never exposed).
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-charcoal-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email or phone..."
              aria-label="Search customers"
              className="min-h-10 w-full rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory pr-3 pl-9 text-sm text-navy outline-none focus:border-teal"
            />
          </div>
        </div>
      </Card>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-[var(--svc-radius-md)] border border-danger/35 bg-[var(--svc-danger-soft)] px-4 py-3 text-sm text-danger"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </span>
          <button
            type="button"
            onClick={triggerReload}
            className="cursor-pointer text-xs font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* Customers Table */}
      <Card variant="elevated" padding="md">
        {isLoading ? (
          <div className="space-y-3 py-4">
            {[1, 2, 3].map((idx) => (
              <div key={idx} className="h-14 animate-pulse rounded bg-ivory-muted" />
            ))}
          </div>
        ) : filteredCustomers.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <div className="mx-auto flex size-14 items-center justify-center rounded-full border border-gold/40 bg-ivory text-teal">
              <Users className="size-6" aria-hidden="true" />
            </div>
            <h3 className="font-display text-2xl font-semibold text-navy">No Customers Found</h3>
            <p className="mx-auto max-w-md text-sm text-charcoal-muted">
              No registered customer accounts match this search, or no customers have registered yet.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-ivory-border text-xs font-semibold tracking-wider text-charcoal-muted uppercase">
                <tr>
                  <th className="py-3 pr-4">Customer</th>
                  <th className="py-3 pr-4">Phone</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 pr-4">Registered</th>
                  <th className="py-3 pr-4 text-right">Orders</th>
                  <th className="py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-border">
                {filteredCustomers.map((customer) => (
                  <tr key={customer.id} className="hover:bg-ivory/60">
                    <td className="py-3.5 pr-4">
                      <p className="font-semibold text-navy">{customer.fullName}</p>
                      <p className="text-xs text-charcoal-muted">{customer.email}</p>
                    </td>
                    <td className="py-3.5 pr-4 text-xs text-charcoal">{customer.phone}</td>
                    <td className="py-3.5 pr-4">
                      <Badge
                        variant={customer.status === 'active' ? 'teal' : 'danger'}
                        size="sm"
                        dot
                      >
                        {customer.status}
                      </Badge>
                    </td>
                    <td className="py-3.5 pr-4 text-xs text-charcoal-muted">
                      {formatDate(customer.createdAt)}
                    </td>
                    <td className="py-3.5 pr-4 text-right font-semibold text-navy tabular-nums">
                      {customer.orderCount}
                    </td>
                    <td className="py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedCustomer(customer)}
                        className="cursor-pointer rounded-[var(--svc-radius-sm)] border border-ivory-border px-3 py-1.5 text-xs font-semibold text-navy transition-colors hover:border-teal hover:text-teal"
                      >
                        View History
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Customer Detail Drawer */}
      <AnimatePresence>
        {selectedCustomer && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-customer-drawer-title"
            className="fixed inset-0 z-50 flex justify-end"
          >
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedCustomer(null)}
              className="fixed inset-0 bg-navy/60 backdrop-blur-xs"
              aria-hidden="true"
            />
            <motion.aside
              initial={prefersReducedMotion ? false : { x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.25, ease: svcEase }}
              className="relative z-10 flex h-full w-full max-w-lg flex-col bg-ivory-pure shadow-[var(--svc-shadow-lg)]"
            >
              <div className="flex items-start justify-between gap-4 border-b border-gold/25 bg-navy px-6 py-5 text-ivory">
                <div>
                  <Badge variant="gold" size="sm">
                    Customer Account
                  </Badge>
                  <h2
                    id="admin-customer-drawer-title"
                    className="mt-1.5 font-display text-2xl font-semibold"
                  >
                    {selectedCustomer.fullName}
                  </h2>
                  <p className="text-xs text-ivory/75">
                    Member since {formatDate(selectedCustomer.createdAt)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCustomer(null)}
                  aria-label="Close customer drawer"
                  className="cursor-pointer rounded-full p-1.5 text-ivory/80 hover:bg-ivory/10 hover:text-ivory"
                >
                  <X className="size-5" aria-hidden="true" />
                </button>
              </div>

              <div className="flex-1 space-y-6 overflow-y-auto p-6">
                <div className="space-y-2.5 rounded-[var(--svc-radius-md)] border border-ivory-border p-4 text-sm">
                  <div className="flex items-center gap-2 text-navy">
                    <User className="size-4 text-teal" aria-hidden="true" />
                    <span className="font-semibold">Account Details</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-charcoal-muted">
                    <Mail className="size-3.5 text-teal" aria-hidden="true" />
                    <span>{selectedCustomer.email}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-charcoal-muted">
                    <Phone className="size-3.5 text-teal" aria-hidden="true" />
                    <span>{selectedCustomer.phone}</span>
                  </div>
                  <div className="pt-1">
                    <Badge variant={selectedCustomer.status === 'active' ? 'teal' : 'danger'} size="sm">
                      Status: {selectedCustomer.status}
                    </Badge>
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="font-display text-xl font-semibold text-navy">
                    Order History ({selectedCustomerOrders.length})
                  </h3>

                  {selectedCustomerOrders.length === 0 ? (
                    <p className="rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory/60 p-4 text-sm text-charcoal-muted">
                      This customer has not placed any orders yet.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {selectedCustomerOrders.map((order) => (
                        <div
                          key={order.orderId}
                          className="space-y-2 rounded-[var(--svc-radius-md)] border border-ivory-border p-4 text-sm"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-navy">{order.orderId}</span>
                            <OrderStatusBadge status={order.status} />
                          </div>
                          <p className="text-xs text-charcoal-muted">
                            {formatDate(order.createdAt)} ·{' '}
                            {order.items.reduce((sum, i) => sum + i.quantity, 0)} item(s) ·{' '}
                            {order.paymentMethod.toUpperCase()} ({order.paymentStatus ?? 'pending'})
                          </p>
                          <p className="font-semibold text-navy tabular-nums">
                            Total: {formatInr(order.pricing.finalTotalInr)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
