import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Banknote,
  ChevronRight,
  CreditCard,
  Lock,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Smartphone,
  User,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { Badge, Button, Card, Input } from '../../components/common'
import { AppShell, Container, Footer, Navbar, Section } from '../../components/layout'
import { OrderSummaryCard } from '../../components/shop'
import { useAccount, useCart } from '../../context'
import { useCatalogProducts } from '../../hooks/useCatalog'
import { ApiClientError, createOrderApi, isBackendConfigured } from '../../services'
import type {
  CustomerDetails,
  DemoOrderRecord,
  PaymentMethod,
  ShippingAddress,
} from '../../types/order'
import {
  calculateCartTotals,
  resolveDetailedCartItems,
} from '../../utils/cartPricing'
import {
  hasCheckoutErrors,
  validateCheckoutForm,
  validatePincode,
  validateRequiredAddressField,
  validateUpiHandle,
} from '../../utils/checkoutValidation'
import type { CheckoutFormErrors } from '../../utils/checkoutValidation'
import { validateEmail, validateFullName, validatePhoneNumber } from '../../utils/authValidation'
import { cn } from '../../utils/cn'

const PAYMENT_OPTIONS: Array<{
  id: PaymentMethod
  label: string
  subtitle: string
  icon: typeof Smartphone
}> = [
  {
    id: 'upi',
    label: 'UPI',
    subtitle: 'Instant UPI ID preview (demo checkout UI)',
    icon: Smartphone,
  },
  {
    id: 'card',
    label: 'Credit / Debit Card',
    subtitle: 'Payment gateway ready (pending client credentials)',
    icon: CreditCard,
  },
  {
    id: 'cod',
    label: 'Cash on Delivery',
    subtitle: 'Pay upon delivery (demo checkout option)',
    icon: Banknote,
  },
]

function buildDemoOrderId(): string {
  const stamp = Date.now().toString().slice(-6)
  return `SVC-DEMO-2026-${stamp}`
}

/**
 * Multi-section Checkout page with customer details, shipping address, payment UI options,
 * strict client validation, and honest demo-order separation.
 */
export function CheckoutPage() {
  const navigate = useNavigate()
  const backendEnabled = isBackendConfigured()
  const {
    isBackendAuthenticated,
    isSessionLoading,
    isDemoMode,
    profile,
    addresses,
    prependRecordedOrder,
    expireBackendSession,
  } = useAccount()
  const { products: catalogProducts } = useCatalogProducts()
  const {
    items,
    appliedCouponCode,
    applyCoupon,
    removeCoupon,
    saveDemoOrder,
    clearCart,
  } = useCart()

  const idempotencyKeyRef = useRef<string>(
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `ord-${Date.now()}`,
  )
  const [isSubmitting, setIsSubmitting] = useState(false)

  const [customer, setCustomer] = useState<CustomerDetails>({
    fullName: '',
    email: '',
    phone: '',
  })

  const [address, setAddress] = useState<ShippingAddress>({
    houseFlat: '',
    streetArea: '',
    city: '',
    state: '',
    pincode: '',
    landmark: '',
  })

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi')
  const [upiHandle, setUpiHandle] = useState('')
  const [errors, setErrors] = useState<CheckoutFormErrors>({})
  const [formBannerError, setFormBannerError] = useState<string | null>(null)

  useEffect(() => {
    document.title = 'Checkout | Sakharkar Vision Care'
  }, [])

  const detailedLines = useMemo(
    () => resolveDetailedCartItems(items, catalogProducts),
    [items, catalogProducts],
  )

  const totals = useMemo(
    () =>
      calculateCartTotals(
        detailedLines.map((line) => ({
          product: line.product,
          quantity: line.quantity,
        })),
        appliedCouponCode,
      ),
    [detailedLines, appliedCouponCode],
  )

  const checkingSession = backendEnabled && isSessionLoading && !isBackendAuthenticated && !isDemoMode
  const canSubmitLiveOrder = backendEnabled && isBackendAuthenticated
  const mustSignInFirst = backendEnabled && !isSessionLoading && !isBackendAuthenticated && !isDemoMode

  const handlePrefillFromAccount = () => {
    setCustomer({
      fullName: profile.fullName,
      email: profile.email,
      phone: profile.phone,
    })
    const defaultAddr = addresses.find((a) => a.isDefault) ?? addresses[0]
    if (defaultAddr) {
      setAddress({
        houseFlat: defaultAddr.houseFlat,
        streetArea: defaultAddr.streetArea,
        city: defaultAddr.city,
        state: defaultAddr.state,
        pincode: defaultAddr.pincode,
        landmark: defaultAddr.landmark ?? '',
      })
    }
    setErrors({})
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormBannerError(null)

    if (checkingSession) {
      setFormBannerError('Verifying your session status. Please wait a moment and try again.')
      return
    }

    if (mustSignInFirst) {
      setFormBannerError('Please sign in to place a real customer order.')
      return
    }

    const validationErrors = validateCheckoutForm(
      customer,
      address,
      paymentMethod,
      upiHandle,
    )
    setErrors(validationErrors)

    if (hasCheckoutErrors(validationErrors)) {
      setFormBannerError(
        'Please complete all highlighted customer, address, and payment fields.',
      )
      return
    }

    if (canSubmitLiveOrder) {
      setIsSubmitting(true)
      try {
        const order = await createOrderApi(
          {
            customer: {
              fullName: customer.fullName.trim(),
              email: customer.email.trim(),
              phone: customer.phone.trim(),
            },
            shippingAddress: {
              houseFlat: address.houseFlat.trim(),
              streetArea: address.streetArea.trim(),
              city: address.city.trim(),
              state: address.state.trim(),
              pincode: address.pincode.trim(),
              landmark: address.landmark?.trim() || undefined,
            },
            paymentMethod,
            upiHandle: paymentMethod === 'upi' ? upiHandle.trim() : undefined,
            couponCode: appliedCouponCode || undefined,
            items: detailedLines.map((line) => ({
              productId: line.product.id,
              variantName: line.variant.name,
              variantHex: line.variant.hex,
              quantity: line.quantity,
            })),
          },
          idempotencyKeyRef.current,
        )

        saveDemoOrder(order)
        prependRecordedOrder(order)
        clearCart()
        navigate('/order-confirmation')
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 401) {
          expireBackendSession('Your session expired or auth cookies were not sent. Please sign in again.')
          setFormBannerError(
            'Authentication session was not verified (HTTP 401). Please sign in again to place your order.',
          )
        } else if (err instanceof ApiClientError) {
          setErrors((prev) => ({ ...prev, ...err.fieldErrors }))
          setFormBannerError(err.message)
        } else {
          setFormBannerError('Unable to submit order because the backend request failed.')
        }
      } finally {
        setIsSubmitting(false)
      }
      return
    }

    const demoOrder: DemoOrderRecord = {
      orderId: buildDemoOrderId(),
      isDemoOrder: true,
      createdAt: new Date().toISOString(),
      status: 'demo-preview',
      customer: {
        fullName: customer.fullName.trim(),
        email: customer.email.trim(),
        phone: customer.phone.trim(),
      },
      shippingAddress: {
        houseFlat: address.houseFlat.trim(),
        streetArea: address.streetArea.trim(),
        city: address.city.trim(),
        state: address.state.trim(),
        pincode: address.pincode.trim(),
        landmark: address.landmark?.trim() || undefined,
      },
      paymentMethod,
      upiHandle: paymentMethod === 'upi' ? upiHandle.trim() : undefined,
      paymentStatusNote:
        paymentMethod === 'card'
          ? 'Card payment gateway integration pending client configuration; no real charge occurred.'
          : paymentMethod === 'upi'
            ? 'Demo UPI preview selected; no live UPI transaction occurred.'
            : 'Demo Cash on Delivery selected; no real order dispatched.',
      items: detailedLines.map((line) => ({
        productId: line.product.id,
        slug: line.product.slug,
        name: line.product.name,
        category: line.product.category,
        variantName: line.variant.name,
        variantHex: line.variant.hex,
        unitPriceInr: line.unitPriceInr,
        quantity: line.quantity,
        lineTotalInr: line.lineSubtotalInr,
        image: line.product.images[0],
      })),
      pricing: {
        subtotalInr: totals.subtotalInr,
        discountInr: totals.discountInr,
        shippingInr: totals.shippingInr,
        finalTotalInr: totals.finalTotalInr,
        appliedCouponCode: totals.appliedCoupon?.code ?? null,
      },
    }

    saveDemoOrder(demoOrder)
    clearCart()
    navigate('/order-confirmation')
  }

  return (
    <AppShell header={<Navbar />} footer={<Footer />}>
      {/* Breadcrumb Bar */}
      <Section surface="subtle" spacing="none" className="border-b border-ivory-border py-3.5">
        <Container>
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-1.5 text-xs text-charcoal-muted sm:text-sm"
          >
            <Link to="/" className="hover:text-navy">
              Home
            </Link>
            <ChevronRight className="size-3.5" aria-hidden="true" />
            <Link to="/cart" className="hover:text-navy">
              Shopping Cart
            </Link>
            <ChevronRight className="size-3.5" aria-hidden="true" />
            <span className="font-medium text-navy">Checkout</span>
          </nav>
        </Container>
      </Section>

      <Section surface="navy" spacing="sm" className="border-b border-gold/25">
        <Container>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="space-y-2">
              <Badge variant="gold" dot>
                {canSubmitLiveOrder
                  ? 'Sakharkar Vision Care · Customer Checkout'
                  : 'Demo Checkout Preview · No Real Payment'}
              </Badge>
              <h1 className="font-display text-3xl font-semibold text-ivory sm:text-4xl">
                Checkout
              </h1>
            </div>
            <Link
              to="/cart"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-gold hover:underline sm:text-sm"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              <span>Return to Cart</span>
            </Link>
          </div>
        </Container>
      </Section>

      <Section surface="ivory" spacing="md">
        <Container>
          {detailedLines.length === 0 ? (
            <Card
              variant="elevated"
              padding="lg"
              className="mx-auto max-w-xl space-y-5 py-14 text-center"
            >
              <h2 className="font-display text-3xl font-semibold text-navy">
                Your Cart is Empty
              </h2>
              <p className="text-sm text-charcoal-muted">
                Please add eyewear frames to your shopping cart before proceeding to
                checkout.
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <Link
                  to="/eyeglasses"
                  className="inline-flex min-h-11 items-center rounded-[var(--svc-radius-md)] bg-teal px-5 text-sm font-semibold text-ivory hover:bg-teal-hover"
                >
                  Browse Eyeglasses
                </Link>
                <Link
                  to="/sunglasses"
                  className="inline-flex min-h-11 items-center rounded-[var(--svc-radius-md)] border border-navy/25 px-5 text-sm font-semibold text-navy hover:bg-navy/5"
                >
                  Browse Sunglasses
                </Link>
              </div>
            </Card>
          ) : (
            <form onSubmit={handleSubmit} noValidate>
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
                {/* Left Column: Customer, Shipping & Payment Sections */}
                <div className="space-y-6 lg:col-span-7">
                  {checkingSession && (
                    <div className="flex items-center justify-between gap-3 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory-pure p-4 text-sm text-navy">
                      <span className="font-medium">Verifying your customer session...</span>
                    </div>
                  )}

                  {mustSignInFirst && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--svc-radius-md)] border border-gold/45 bg-[var(--svc-gold-soft)] p-4 text-sm text-navy">
                      <div className="space-y-0.5">
                        <p className="font-semibold">Sign In Required for Order Placement</p>
                        <p className="text-xs text-charcoal-muted">
                          Orders must link to your authenticated customer account in MongoDB.
                        </p>
                      </div>
                      <Link
                        to="/login"
                        state={{ from: '/checkout' }}
                        className="inline-flex min-h-9 items-center rounded-[var(--svc-radius-md)] bg-navy px-4 text-xs font-semibold text-ivory hover:bg-teal"
                      >
                        Sign In to Continue
                      </Link>
                    </div>
                  )}

                  {canSubmitLiveOrder && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--svc-radius-md)] border border-teal/35 bg-[var(--svc-teal-soft)] p-3.5 text-xs text-navy sm:text-sm">
                      <span>Signed in as {profile.email}</span>
                      <button
                        type="button"
                        onClick={handlePrefillFromAccount}
                        className="cursor-pointer font-semibold text-teal underline-offset-4 hover:underline"
                      >
                        Prefill from Saved Profile & Default Address
                      </button>
                    </div>
                  )}

                  {formBannerError && (
                    <div
                      role="alert"
                      className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--svc-radius-md)] border border-danger/40 bg-[var(--svc-danger-soft)] p-4 text-sm text-danger"
                    >
                      <div className="flex items-start gap-3">
                        <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                        <span>{formBannerError}</span>
                      </div>
                      {mustSignInFirst && (
                        <Link
                          to="/login"
                          state={{ from: '/checkout' }}
                          className="inline-flex min-h-9 shrink-0 items-center rounded-[var(--svc-radius-md)] bg-navy px-3.5 text-xs font-semibold text-ivory transition-colors hover:bg-teal"
                        >
                          Sign In Again
                        </Link>
                      )}
                    </div>
                  )}

                  {/* Section 1: Customer Details */}
                  <Card variant="elevated" padding="lg" className="space-y-5">
                    <div className="flex items-center gap-2.5 border-b border-ivory-border pb-3">
                      <span className="flex size-7 items-center justify-center rounded-full bg-navy text-xs font-semibold text-ivory">
                        1
                      </span>
                      <h2 className="font-display text-2xl font-semibold text-navy">
                        Customer Details
                      </h2>
                    </div>

                    <div className="space-y-4">
                      <Input
                        label="Full Name"
                        name="fullName"
                        autoComplete="name"
                        placeholder="Aarav Sakharkar"
                        value={customer.fullName}
                        onChange={(e) => {
                          setCustomer((prev) => ({ ...prev, fullName: e.target.value }))
                          if (errors.fullName) {
                            setErrors((prev) => ({ ...prev, fullName: undefined }))
                          }
                        }}
                        onBlur={() =>
                          setErrors((prev) => ({
                            ...prev,
                            fullName: validateFullName(customer.fullName),
                          }))
                        }
                        error={errors.fullName}
                        leftIcon={<User className="size-4" />}
                        required
                      />

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Input
                          label="Email Address"
                          type="email"
                          name="email"
                          autoComplete="email"
                          placeholder="you@example.com"
                          value={customer.email}
                          onChange={(e) => {
                            setCustomer((prev) => ({ ...prev, email: e.target.value }))
                            if (errors.email) {
                              setErrors((prev) => ({ ...prev, email: undefined }))
                            }
                          }}
                          onBlur={() =>
                            setErrors((prev) => ({
                              ...prev,
                              email: validateEmail(customer.email),
                            }))
                          }
                          error={errors.email}
                          leftIcon={<Mail className="size-4" />}
                          required
                        />

                        <Input
                          label="Phone Number"
                          type="tel"
                          name="phone"
                          autoComplete="tel"
                          placeholder="+91 98765 43210"
                          value={customer.phone}
                          onChange={(e) => {
                            setCustomer((prev) => ({ ...prev, phone: e.target.value }))
                            if (errors.phone) {
                              setErrors((prev) => ({ ...prev, phone: undefined }))
                            }
                          }}
                          onBlur={() =>
                            setErrors((prev) => ({
                              ...prev,
                              phone: validatePhoneNumber(customer.phone),
                            }))
                          }
                          error={errors.phone}
                          leftIcon={<Phone className="size-4" />}
                          required
                        />
                      </div>
                    </div>
                  </Card>

                  {/* Section 2: Shipping Address */}
                  <Card variant="elevated" padding="lg" className="space-y-5">
                    <div className="flex items-center gap-2.5 border-b border-ivory-border pb-3">
                      <span className="flex size-7 items-center justify-center rounded-full bg-navy text-xs font-semibold text-ivory">
                        2
                      </span>
                      <h2 className="font-display text-2xl font-semibold text-navy">
                        Shipping Address
                      </h2>
                    </div>

                    <div className="space-y-4">
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Input
                          label="House / Flat Number"
                          name="houseFlat"
                          autoComplete="address-line1"
                          placeholder="Flat 402, Lotus Residency"
                          value={address.houseFlat}
                          onChange={(e) => {
                            setAddress((prev) => ({ ...prev, houseFlat: e.target.value }))
                            if (errors.houseFlat) {
                              setErrors((prev) => ({ ...prev, houseFlat: undefined }))
                            }
                          }}
                          onBlur={() =>
                            setErrors((prev) => ({
                              ...prev,
                              houseFlat: validateRequiredAddressField(
                                address.houseFlat,
                                'House / Flat number',
                                1,
                              ),
                            }))
                          }
                          error={errors.houseFlat}
                          leftIcon={<MapPin className="size-4" />}
                          required
                        />

                        <Input
                          label="Street / Area"
                          name="streetArea"
                          autoComplete="address-line2"
                          placeholder="MG Road, Camp"
                          value={address.streetArea}
                          onChange={(e) => {
                            setAddress((prev) => ({ ...prev, streetArea: e.target.value }))
                            if (errors.streetArea) {
                              setErrors((prev) => ({ ...prev, streetArea: undefined }))
                            }
                          }}
                          onBlur={() =>
                            setErrors((prev) => ({
                              ...prev,
                              streetArea: validateRequiredAddressField(
                                address.streetArea,
                                'Street / Area',
                                3,
                              ),
                            }))
                          }
                          error={errors.streetArea}
                          required
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <Input
                          label="City"
                          name="city"
                          autoComplete="address-level2"
                          placeholder="Pune"
                          value={address.city}
                          onChange={(e) => {
                            setAddress((prev) => ({ ...prev, city: e.target.value }))
                            if (errors.city) {
                              setErrors((prev) => ({ ...prev, city: undefined }))
                            }
                          }}
                          onBlur={() =>
                            setErrors((prev) => ({
                              ...prev,
                              city: validateRequiredAddressField(address.city, 'City', 2),
                            }))
                          }
                          error={errors.city}
                          required
                        />

                        <Input
                          label="State"
                          name="state"
                          autoComplete="address-level1"
                          placeholder="Maharashtra"
                          value={address.state}
                          onChange={(e) => {
                            setAddress((prev) => ({ ...prev, state: e.target.value }))
                            if (errors.state) {
                              setErrors((prev) => ({ ...prev, state: undefined }))
                            }
                          }}
                          onBlur={() =>
                            setErrors((prev) => ({
                              ...prev,
                              state: validateRequiredAddressField(
                                address.state,
                                'State',
                                2,
                              ),
                            }))
                          }
                          error={errors.state}
                          required
                        />

                        <Input
                          label="PIN Code"
                          name="pincode"
                          inputMode="numeric"
                          maxLength={6}
                          autoComplete="postal-code"
                          placeholder="411001"
                          value={address.pincode}
                          onChange={(e) => {
                            setAddress((prev) => ({ ...prev, pincode: e.target.value }))
                            if (errors.pincode) {
                              setErrors((prev) => ({ ...prev, pincode: undefined }))
                            }
                          }}
                          onBlur={() =>
                            setErrors((prev) => ({
                              ...prev,
                              pincode: validatePincode(address.pincode),
                            }))
                          }
                          error={errors.pincode}
                          required
                        />
                      </div>

                      <Input
                        label="Landmark (Optional)"
                        name="landmark"
                        placeholder="Near City Central Plaza"
                        value={address.landmark ?? ''}
                        onChange={(e) =>
                          setAddress((prev) => ({ ...prev, landmark: e.target.value }))
                        }
                      />
                    </div>
                  </Card>

                  {/* Section 3: Payment Method (Gateway-Ready UI without faking live charges) */}
                  <Card variant="elevated" padding="lg" className="space-y-5">
                    <div className="flex items-center justify-between gap-2 border-b border-ivory-border pb-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex size-7 items-center justify-center rounded-full bg-navy text-xs font-semibold text-ivory">
                          3
                        </span>
                        <h2 className="font-display text-2xl font-semibold text-navy">
                          Payment Method
                        </h2>
                      </div>
                      <Badge variant="outline" size="sm" icon={<Lock className="size-3" />}>
                        Demo UI Ready
                      </Badge>
                    </div>

                    <div
                      role="radiogroup"
                      aria-label="Select payment method"
                      className="grid grid-cols-1 gap-3 sm:grid-cols-3"
                    >
                      {PAYMENT_OPTIONS.map((option) => {
                        const Icon = option.icon
                        const selected = paymentMethod === option.id
                        return (
                          <button
                            key={option.id}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => {
                              setPaymentMethod(option.id)
                              if (option.id !== 'upi' && errors.upiHandle) {
                                setErrors((prev) => ({ ...prev, upiHandle: undefined }))
                              }
                            }}
                            className={cn(
                              'flex cursor-pointer flex-col gap-2 rounded-[var(--svc-radius-md)] border p-4 text-left transition-colors',
                              selected
                                ? 'border-teal bg-[var(--svc-teal-soft)] shadow-xs'
                                : 'border-ivory-border bg-ivory hover:border-gold',
                            )}
                          >
                            <div className="flex items-center justify-between">
                              <Icon
                                className={cn(
                                  'size-5',
                                  selected ? 'text-teal' : 'text-navy',
                                )}
                                aria-hidden="true"
                              />
                              <span
                                className={cn(
                                  'size-4 rounded-full border-2',
                                  selected
                                    ? 'border-teal bg-teal ring-2 ring-ivory inset-ring'
                                    : 'border-charcoal-muted/40',
                                )}
                              />
                            </div>
                            <p className="text-sm font-semibold text-navy">
                              {option.label}
                            </p>
                            <p className="text-[11px] leading-snug text-charcoal-muted">
                              {option.subtitle}
                            </p>
                          </button>
                        )
                      })}
                    </div>

                    {paymentMethod === 'upi' && (
                      <div className="space-y-2 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory p-4">
                        <Input
                          label="UPI ID (Demo Checkout Preview)"
                          name="upiHandle"
                          placeholder="name@upi"
                          value={upiHandle}
                          onChange={(e) => {
                            setUpiHandle(e.target.value)
                            if (errors.upiHandle) {
                              setErrors((prev) => ({ ...prev, upiHandle: undefined }))
                            }
                          }}
                          onBlur={() =>
                            setErrors((prev) => ({
                              ...prev,
                              upiHandle: validateUpiHandle(upiHandle, paymentMethod),
                            }))
                          }
                          error={errors.upiHandle}
                          hint="No live UPI payment request will be sent until payment gateway credentials are configured."
                          required
                        />
                      </div>
                    )}

                    {paymentMethod === 'card' && (
                      <div className="flex items-start gap-3 rounded-[var(--svc-radius-md)] border border-gold/45 bg-[var(--svc-gold-soft)] p-4 text-xs leading-relaxed text-navy sm:text-sm">
                        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden="true" />
                        <div>
                          <p className="font-semibold">
                            Card Gateway Integration Pending (Stage 8+)
                          </p>
                          <p className="mt-0.5 text-charcoal-muted">
                            For security, raw card numbers are not collected or stored in
                            frontend storage until a verified payment provider is
                            configured.
                          </p>
                        </div>
                      </div>
                    )}

                    {paymentMethod === 'cod' && (
                      <div className="flex items-start gap-3 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory p-4 text-xs leading-relaxed text-charcoal-muted sm:text-sm">
                        <Banknote className="mt-0.5 size-4 shrink-0 text-teal" aria-hidden="true" />
                        <span>
                          Cash on Delivery is selected in demo preview mode. Actual COD
                          serviceability and order confirmation will connect to the Flask
                          backend in Stage 8.
                        </span>
                      </div>
                    )}
                  </Card>
                </div>

                {/* Right Column: Sticky Order Summary */}
                <div className="lg:sticky lg:top-24 lg:col-span-5">
                  <OrderSummaryCard
                    lines={detailedLines}
                    totals={totals}
                    appliedCouponCode={appliedCouponCode}
                    onApplyCoupon={applyCoupon}
                    onRemoveCoupon={removeCoupon}
                    showLineItems
                    actions={
                      <>
                        <Button
                          type="submit"
                          variant="primary"
                          size="lg"
                          fullWidth
                          isLoading={isSubmitting}
                          disabled={checkingSession || mustSignInFirst || isSubmitting}
                          rightIcon={<ArrowRight className="size-4" />}
                        >
                          {canSubmitLiveOrder
                            ? isSubmitting
                              ? 'Recording Order...'
                              : 'Place Order (Pending Payment)'
                            : checkingSession
                              ? 'Verifying Session...'
                              : mustSignInFirst
                                ? 'Sign In Required to Place Order'
                                : 'Generate Demo Order Summary'}
                        </Button>
                        <p className="text-center text-[11px] leading-relaxed text-charcoal-muted">
                          {canSubmitLiveOrder
                            ? 'Order totals and inventory are verified atomically on the Flask backend; online payment verification requires payment gateway setup.'
                            : mustSignInFirst
                              ? 'Please sign in with your Sakharkar Vision Care customer account above to place a live order.'
                              : 'Demo checkout preview only — no real payment or live order will be created.'}
                        </p>
                      </>
                    }
                  />
                </div>
              </div>
            </form>
          )}
        </Container>
      </Section>
    </AppShell>
  )
}
