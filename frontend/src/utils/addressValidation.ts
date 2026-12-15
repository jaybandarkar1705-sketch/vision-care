import { validateFullName, validatePhoneNumber } from './authValidation.ts'
import {
  validatePincode,
  validateRequiredAddressField,
} from './checkoutValidation.ts'

export interface AddressInputValues {
  label: string
  recipientName: string
  phone: string
  houseFlat: string
  streetArea: string
  city: string
  state: string
  pincode: string
  landmark?: string
}

export interface AddressFormErrors {
  label?: string
  recipientName?: string
  phone?: string
  houseFlat?: string
  streetArea?: string
  city?: string
  state?: string
  pincode?: string
}

export function validateAddressForm(values: AddressInputValues): AddressFormErrors {
  return {
    label: validateRequiredAddressField(values.label, 'Address label', 2),
    recipientName: validateFullName(values.recipientName),
    phone: validatePhoneNumber(values.phone),
    houseFlat: validateRequiredAddressField(values.houseFlat, 'House / Flat number', 1),
    streetArea: validateRequiredAddressField(values.streetArea, 'Street / Area', 3),
    city: validateRequiredAddressField(values.city, 'City', 2),
    state: validateRequiredAddressField(values.state, 'State', 2),
    pincode: validatePincode(values.pincode),
  }
}

export function hasAddressErrors(errors: AddressFormErrors): boolean {
  return Object.values(errors).some(Boolean)
}
