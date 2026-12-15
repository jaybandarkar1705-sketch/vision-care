import type { CustomerDetails, PaymentMethod, ShippingAddress } from '../types/order'
import {
  validateEmail,
  validateFullName,
  validatePhoneNumber,
} from './authValidation.ts'

export interface CheckoutFormErrors {
  fullName?: string
  email?: string
  phone?: string
  houseFlat?: string
  streetArea?: string
  city?: string
  state?: string
  pincode?: string
  upiHandle?: string
}

const PINCODE_PATTERN = /^[1-9]\d{5}$/
const UPI_PATTERN = /^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9]{2,}$/

export function validateRequiredAddressField(
  value: string,
  fieldLabel: string,
  minLength = 2,
): string | undefined {
  const trimmed = value.trim()
  if (!trimmed) return `${fieldLabel} is required.`
  if (trimmed.length < minLength) {
    return `${fieldLabel} must be at least ${minLength} characters.`
  }
  return undefined
}

export function validatePincode(value: string): string | undefined {
  const trimmed = value.trim()
  if (!trimmed) return 'PIN code is required.'
  if (!PINCODE_PATTERN.test(trimmed)) {
    return 'Enter a valid 6-digit Indian PIN code.'
  }
  return undefined
}

export function validateUpiHandle(
  value: string,
  method: PaymentMethod,
): string | undefined {
  if (method !== 'upi') return undefined
  const trimmed = value.trim()
  if (!trimmed) return 'Enter a demo UPI ID (e.g. name@upi) to preview UPI checkout.'
  if (!UPI_PATTERN.test(trimmed)) {
    return 'Enter a valid UPI ID format (e.g. name@bank).'
  }
  return undefined
}

export function validateCheckoutForm(
  customer: CustomerDetails,
  address: ShippingAddress,
  paymentMethod: PaymentMethod,
  upiHandle: string,
): CheckoutFormErrors {
  return {
    fullName: validateFullName(customer.fullName),
    email: validateEmail(customer.email),
    phone: validatePhoneNumber(customer.phone),
    houseFlat: validateRequiredAddressField(address.houseFlat, 'House / Flat number', 1),
    streetArea: validateRequiredAddressField(address.streetArea, 'Street / Area', 3),
    city: validateRequiredAddressField(address.city, 'City', 2),
    state: validateRequiredAddressField(address.state, 'State', 2),
    pincode: validatePincode(address.pincode),
    upiHandle: validateUpiHandle(upiHandle, paymentMethod),
  }
}

export function hasCheckoutErrors(errors: CheckoutFormErrors): boolean {
  return Object.values(errors).some(Boolean)
}
