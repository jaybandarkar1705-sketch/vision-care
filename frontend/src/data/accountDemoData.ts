import type { CustomerOrder, CustomerProfile, SavedAddress } from '../types/account'
import { DEMO_PRODUCTS } from './productsData'
import { getEffectivePrice } from '../utils/productPricing'

export const DEFAULT_DEMO_PROFILE: CustomerProfile = {
  id: 'svc-demo-user-01',
  fullName: 'Aarav Sakharkar (Demo)',
  email: 'customer.demo@sakharkarvisioncare.example',
  phone: '+91 98200 11223',
  isDemo: true,
}

export const DEFAULT_DEMO_ADDRESSES: SavedAddress[] = [
  {
    id: 'addr-demo-home',
    label: 'Home (Demo)',
    recipientName: 'Aarav Sakharkar',
    phone: '+91 98200 11223',
    houseFlat: '402, Lotus Courtyard',
    streetArea: 'Bhandarkar Road, Deccan',
    city: 'Pune',
    state: 'Maharashtra',
    pincode: '411004',
    landmark: 'Sample placeholder address',
    isDefault: true,
  },
  {
    id: 'addr-demo-office',
    label: 'Studio (Demo)',
    recipientName: 'Aarav Sakharkar',
    phone: '+91 98200 11223',
    houseFlat: 'Suite 14, Heritage Enclave',
    streetArea: 'MG Road, Camp',
    city: 'Pune',
    state: 'Maharashtra',
    pincode: '411001',
    isDefault: false,
  },
]

const p1 = DEMO_PRODUCTS[0]
const p2 = DEMO_PRODUCTS[7]
const p3 = DEMO_PRODUCTS[1]
const p4 = DEMO_PRODUCTS[9]

/**
 * Sample demo orders strictly labeled as placeholder data for Stage 7 UI preview.
 */
export const SAMPLE_DEMO_ORDERS: CustomerOrder[] = [
  {
    orderId: 'SVC-SAMPLE-1048',
    isDemoOrder: true,
    isSampleData: true,
    createdAt: '2026-12-06T11:30:00Z',
    status: 'Shipped',
    customer: {
      fullName: 'Aarav Sakharkar (Demo)',
      email: 'customer.demo@sakharkarvisioncare.example',
      phone: '+91 98200 11223',
    },
    shippingAddress: {
      houseFlat: '402, Lotus Courtyard',
      streetArea: 'Bhandarkar Road, Deccan',
      city: 'Pune',
      state: 'Maharashtra',
      pincode: '411004',
    },
    paymentMethod: 'upi',
    upiHandle: 'demo@upi',
    paymentStatusNote: 'Sample demo order record for UI preview; not a real transaction.',
    items: [
      {
        productId: p1.id,
        slug: p1.slug,
        name: p1.name,
        category: p1.category,
        variantName: p1.variants[0].name,
        variantHex: p1.variants[0].hex,
        unitPriceInr: getEffectivePrice(p1),
        quantity: 1,
        lineTotalInr: getEffectivePrice(p1),
        image: p1.images[0],
      },
      {
        productId: p2.id,
        slug: p2.slug,
        name: p2.name,
        category: p2.category,
        variantName: p2.variants[0].name,
        variantHex: p2.variants[0].hex,
        unitPriceInr: getEffectivePrice(p2),
        quantity: 1,
        lineTotalInr: getEffectivePrice(p2),
        image: p2.images[0],
      },
    ],
    pricing: {
      subtotalInr: getEffectivePrice(p1) + getEffectivePrice(p2),
      discountInr: 0,
      shippingInr: 0,
      finalTotalInr: getEffectivePrice(p1) + getEffectivePrice(p2),
      appliedCouponCode: null,
    },
    timeline: [
      {
        status: 'Pending',
        timestamp: '2026-12-06T11:30:00Z',
        note: 'Sample order preview received',
      },
      {
        status: 'Confirmed',
        timestamp: '2026-12-06T12:15:00Z',
        note: 'Sample confirmation logged',
      },
      {
        status: 'Processing',
        timestamp: '2026-12-07T09:00:00Z',
        note: 'Sample order preparation stage',
      },
      {
        status: 'Shipped',
        timestamp: '2026-12-08T15:40:00Z',
        note: 'Sample dispatch milestone active',
      },
    ],
  },
  {
    orderId: 'SVC-SAMPLE-1042',
    isDemoOrder: true,
    isSampleData: true,
    createdAt: '2026-11-24T14:20:00Z',
    status: 'Delivered',
    customer: {
      fullName: 'Aarav Sakharkar (Demo)',
      email: 'customer.demo@sakharkarvisioncare.example',
      phone: '+91 98200 11223',
    },
    shippingAddress: {
      houseFlat: 'Suite 14, Heritage Enclave',
      streetArea: 'MG Road, Camp',
      city: 'Pune',
      state: 'Maharashtra',
      pincode: '411001',
    },
    paymentMethod: 'cod',
    paymentStatusNote: 'Sample demo order record for UI preview; not a real transaction.',
    items: [
      {
        productId: p3.id,
        slug: p3.slug,
        name: p3.name,
        category: p3.category,
        variantName: p3.variants[0].name,
        variantHex: p3.variants[0].hex,
        unitPriceInr: getEffectivePrice(p3),
        quantity: 1,
        lineTotalInr: getEffectivePrice(p3),
        image: p3.images[0],
      },
    ],
    pricing: {
      subtotalInr: getEffectivePrice(p3),
      discountInr: 300,
      shippingInr: 0,
      finalTotalInr: getEffectivePrice(p3) - 300,
      appliedCouponCode: 'WELCOME300',
    },
    timeline: [
      { status: 'Pending', timestamp: '2026-11-24T14:20:00Z', note: 'Sample order logged' },
      { status: 'Confirmed', timestamp: '2026-11-24T15:00:00Z', note: 'Sample order confirmed' },
      { status: 'Processing', timestamp: '2026-11-25T10:15:00Z', note: 'Sample preparation' },
      { status: 'Shipped', timestamp: '2026-11-26T16:00:00Z', note: 'Sample dispatch' },
      { status: 'Delivered', timestamp: '2026-11-28T11:45:00Z', note: 'Sample delivery complete' },
    ],
  },
  {
    orderId: 'SVC-SAMPLE-1039',
    isDemoOrder: true,
    isSampleData: true,
    createdAt: '2026-11-12T09:10:00Z',
    status: 'Cancelled',
    customer: {
      fullName: 'Aarav Sakharkar (Demo)',
      email: 'customer.demo@sakharkarvisioncare.example',
      phone: '+91 98200 11223',
    },
    shippingAddress: {
      houseFlat: '402, Lotus Courtyard',
      streetArea: 'Bhandarkar Road, Deccan',
      city: 'Pune',
      state: 'Maharashtra',
      pincode: '411004',
    },
    paymentMethod: 'card',
    paymentStatusNote: 'Sample cancelled demo order preview; no payment was charged.',
    items: [
      {
        productId: p4.id,
        slug: p4.slug,
        name: p4.name,
        category: p4.category,
        variantName: p4.variants[0].name,
        variantHex: p4.variants[0].hex,
        unitPriceInr: getEffectivePrice(p4),
        quantity: 1,
        lineTotalInr: getEffectivePrice(p4),
        image: p4.images[0],
      },
    ],
    pricing: {
      subtotalInr: getEffectivePrice(p4),
      discountInr: 0,
      shippingInr: 0,
      finalTotalInr: getEffectivePrice(p4),
      appliedCouponCode: null,
    },
    timeline: [
      { status: 'Pending', timestamp: '2026-11-12T09:10:00Z', note: 'Sample order logged' },
      { status: 'Cancelled', timestamp: '2026-11-12T10:05:00Z', note: 'Sample cancellation preview' },
    ],
  },
]
