import catEyeglassesImg from '../assets/eyewear/cat-eyeglasses.jpg'
import catSunglassesImg from '../assets/eyewear/cat-sunglasses.jpg'
import gallery02Img from '../assets/eyewear/gallery/gallery-02-gold-teal-sun.jpg'
import gallery03Img from '../assets/eyewear/gallery/gallery-03-optical-boutique-wall.jpg'
import gallery04Img from '../assets/eyewear/gallery/gallery-04-evening-optical.jpg'
import gallery05Img from '../assets/eyewear/gallery/gallery-05-crystal-sun.jpg'
import gallery06Img from '../assets/eyewear/gallery/gallery-06-crystal-optical-portrait.jpg'
import gallery07Img from '../assets/eyewear/gallery/gallery-07-tortoise-bridge-sun.jpg'
import gallery08Img from '../assets/eyewear/gallery/gallery-08-noir-acetate-sun.jpg'
import gallery10Img from '../assets/eyewear/gallery/gallery-10-sunwear-rack.jpg'
import gallery11Img from '../assets/eyewear/gallery/gallery-11-gunmetal-semirimless.jpg'
import gallery12Img from '../assets/eyewear/gallery/gallery-12-golden-aviator.jpg'
import gallery13Img from '../assets/eyewear/gallery/gallery-13-coastal-wayfarer.jpg'
import gallery14Img from '../assets/eyewear/gallery/gallery-14-cafe-crystal-sun.jpg'
import galleryOpticalStoneImg from '../assets/eyewear/gallery-optical-stone.jpg'
import gallerySunglassesSunImg from '../assets/eyewear/gallery-sunglasses-sun.jpg'
import galleryTitaniumOakImg from '../assets/eyewear/gallery-titanium-oak.jpg'
import heroBlackOpticalImg from '../assets/eyewear/hero-black-optical.jpg'
import heroClearOpticalImg from '../assets/eyewear/hero-clear-optical.jpg'
import heroTortoiseSunglassesImg from '../assets/eyewear/hero-tortoise-sunglasses.jpg'
import prodNavySunglassesImg from '../assets/eyewear/prod-navy-sunglasses.jpg'
import prodRoundTitaniumImg from '../assets/eyewear/prod-round-titanium.jpg'
import type { Product } from '../types/product'

/**
 * Clearly labeled replaceable demo inventory structured for future Flask + MongoDB API integration.
 * No medical or optical claims are invented.
 */
export const DEMO_PRODUCTS: Product[] = [
  {
    id: 'svc-demo-001',
    slug: 'aurelia-matte-navy-optical',
    name: 'Aurelia Matte Navy Optical',
    category: 'eyeglasses',
    collectionTag: 'premium-frames',
    frameType: 'full-rim',
    priceInr: 4490,
    discountPriceInr: 3690,
    inStock: true,
    stockCount: 14,
    isNewArrival: true,
    createdAt: '2026-12-01T10:00:00Z',
    isDemo: true,
    shortDescription: 'Balanced full-rim optical silhouette in matte navy with brushed gold accents.',
    description:
      'Replaceable demo listing for Sakharkar Vision Care. Showcases a classic rounded-square optical silhouette finished in matte deep navy with subtle warm gold bridge accents.',
    images: [galleryOpticalStoneImg, catEyeglassesImg, galleryTitaniumOakImg],
    alt: 'Aurelia Matte Navy Optical demo frame resting on travertine stone',
    variants: [
      { name: 'Deep Navy', hex: '#101B2D' },
      { name: 'Muted Gold', hex: '#C6A46A' },
      { name: 'Charcoal', hex: '#242B33' },
    ],
  },
  {
    id: 'svc-demo-002',
    slug: 'kairo-brushed-gold-round',
    name: 'Kairo Brushed Gold Round',
    category: 'eyeglasses',
    collectionTag: 'premium-frames',
    frameType: 'round',
    priceInr: 5990,
    discountPriceInr: 4990,
    inStock: true,
    stockCount: 9,
    isNewArrival: true,
    createdAt: '2026-12-04T10:00:00Z',
    isDemo: true,
    shortDescription: 'Slender circular optical frame in brushed gold and charcoal accents.',
    description:
      'Replaceable demo listing highlighting a slender round optical profile paired with clean metallic temples. Full technical specifications will populate after client inventory confirmation.',
    images: [prodRoundTitaniumImg, galleryTitaniumOakImg, catEyeglassesImg],
    alt: 'Kairo Brushed Gold Round demo eyeglasses on warm ivory studio pedestal',
    variants: [
      { name: 'Brushed Gold', hex: '#C6A46A' },
      { name: 'Charcoal Slate', hex: '#242B33' },
      { name: 'Teal Accent', hex: '#2D8C87' },
    ],
  },
  {
    id: 'svc-demo-003',
    slug: 'atelier-classic-black-optical',
    name: 'Atelier Classic Black Optical',
    category: 'eyeglasses',
    collectionTag: 'classic',
    frameType: 'full-rim',
    priceInr: 3490,
    inStock: true,
    stockCount: 18,
    isNewArrival: false,
    createdAt: '2026-11-18T10:00:00Z',
    isDemo: true,
    shortDescription: 'Everyday architectural black full-rim optical frame with contoured bridge.',
    description:
      'Replaceable demo listing representing a timeless matte black everyday optical frame designed for clean structure and balanced proportions.',
    images: [heroBlackOpticalImg, gallery04Img, catEyeglassesImg],
    alt: 'Atelier Classic Black Optical demo frame on dark slate and travertine stone',
    variants: [
      { name: 'Matte Black', hex: '#242B33' },
      { name: 'Deep Navy', hex: '#101B2D' },
    ],
  },
  {
    id: 'svc-demo-004',
    slug: 'lumina-crystal-minimal-optical',
    name: 'Lumina Crystal Clear Optical',
    category: 'eyeglasses',
    collectionTag: 'minimal',
    frameType: 'square',
    priceInr: 3890,
    discountPriceInr: 3290,
    inStock: true,
    stockCount: 11,
    isNewArrival: true,
    createdAt: '2026-12-06T10:00:00Z',
    isDemo: true,
    shortDescription: 'Transparent crystal-clear frame with delicate metallic temple hinges.',
    description:
      'Replaceable demo listing for a minimal translucent frame silhouette offering an understated, airy aesthetic for daily wear.',
    images: [heroClearOpticalImg, gallery06Img, catEyeglassesImg],
    alt: 'Lumina Crystal Clear Optical demo frame resting on sunlit limestone',
    variants: [
      { name: 'Crystal Clear', hex: '#EAE6DD' },
      { name: 'Soft Gold Hinge', hex: '#C6A46A' },
    ],
  },
  {
    id: 'svc-demo-005',
    slug: 'meridian-gunmetal-semirimless',
    name: 'Meridian Gunmetal Semi-Rimless',
    category: 'eyeglasses',
    collectionTag: 'minimal',
    frameType: 'semi-rimless',
    priceInr: 4190,
    inStock: true,
    stockCount: 7,
    isNewArrival: false,
    createdAt: '2026-11-10T10:00:00Z',
    isDemo: true,
    shortDescription: 'Minimalist semi-rimless rectangular profile in muted charcoal finish.',
    description:
      'Replaceable demo listing illustrating a streamlined semi-rimless optical style for patrons preferring light visual framing.',
    images: [gallery11Img, gallery03Img, prodRoundTitaniumImg],
    alt: 'Meridian Gunmetal Semi-Rimless demo reading glasses beside dark pebbled case',
    variants: [
      { name: 'Gunmetal Charcoal', hex: '#242B33' },
      { name: 'Muted Silver', hex: '#9BA3AE' },
    ],
  },
  {
    id: 'svc-demo-006',
    slug: 'solis-oak-atelier-optical',
    name: 'Solis Oak-Edit Optical',
    category: 'eyeglasses',
    collectionTag: 'premium-frames',
    frameType: 'round',
    priceInr: 5490,
    inStock: false,
    stockCount: 0,
    isNewArrival: false,
    createdAt: '2026-11-02T10:00:00Z',
    isDemo: true,
    shortDescription: 'Two-tone metallic and charcoal rounded silhouette from our demo gallery.',
    description:
      'Replaceable demo listing showcasing a refined two-tone round optical profile. Currently marked out of stock in demo data to demonstrate availability filtering.',
    images: [galleryTitaniumOakImg, galleryOpticalStoneImg, catEyeglassesImg],
    alt: 'Solis Oak-Edit Optical demo frame resting on a natural oak tray',
    variants: [
      { name: 'Charcoal & Gold', hex: '#C6A46A' },
      { name: 'Deep Navy', hex: '#101B2D' },
    ],
  },
  {
    id: 'svc-demo-007',
    slug: 'verona-deep-navy-sunglasses',
    name: 'Verona Deep Navy Sunwear',
    category: 'sunglasses',
    collectionTag: 'classic',
    frameType: 'square',
    priceInr: 4790,
    inStock: true,
    stockCount: 12,
    isNewArrival: true,
    createdAt: '2026-12-03T10:00:00Z',
    isDemo: true,
    shortDescription: 'Sculpted deep-navy sunwear paired with dark teal-tinted lenses.',
    description:
      'Replaceable demo listing for classic rectangular sunglasses featuring deep navy frames and muted dark tinted lenses.',
    images: [prodNavySunglassesImg, catSunglassesImg, gallery08Img],
    alt: 'Verona Deep Navy Sunwear studio demo sunglasses on ivory surface',
    variants: [
      { name: 'Deep Navy', hex: '#101B2D' },
      { name: 'Teal Tint', hex: '#2D8C87' },
    ],
  },
  {
    id: 'svc-demo-008',
    slug: 'solstice-havana-tortoise-sun',
    name: 'Solstice Havana Tortoise Sun',
    category: 'sunglasses',
    collectionTag: 'premium-frames',
    frameType: 'square',
    priceInr: 5290,
    discountPriceInr: 4490,
    inStock: true,
    stockCount: 10,
    isNewArrival: true,
    createdAt: '2026-12-07T10:00:00Z',
    isDemo: true,
    shortDescription: 'Warm dark Havana patterned frame with muted tinted lenses.',
    description:
      'Replaceable demo listing highlighting classic tortoiseshell sunwear styling with structured temple arms.',
    images: [gallerySunglassesSunImg, heroTortoiseSunglassesImg, catSunglassesImg],
    alt: 'Solstice Havana Tortoise Sun demo sunglasses resting on sunlit travertine',
    variants: [
      { name: 'Dark Havana', hex: '#6B4423' },
      { name: 'Charcoal', hex: '#242B33' },
      { name: 'Gold Trim', hex: '#C6A46A' },
    ],
  },
  {
    id: 'svc-demo-009',
    slug: 'urban-amber-tortoise-sun',
    name: 'Urban Amber Tortoise Sun',
    category: 'sunglasses',
    collectionTag: 'classic',
    frameType: 'square',
    priceInr: 4590,
    inStock: true,
    stockCount: 15,
    isNewArrival: false,
    createdAt: '2026-11-22T10:00:00Z',
    isDemo: true,
    shortDescription: 'Rich amber-brown patterned sunglasses with warm golden temple accents.',
    description:
      'Replaceable demo listing combining structured square sunwear geometry with warm amber tones.',
    images: [heroTortoiseSunglassesImg, gallery07Img, gallery10Img],
    alt: 'Urban Amber Tortoise Sun demo sunglasses on travertine stone',
    variants: [
      { name: 'Amber Tortoise', hex: '#7D4E24' },
      { name: 'Muted Gold', hex: '#C6A46A' },
    ],
  },
  {
    id: 'svc-demo-010',
    slug: 'verdant-gold-round-sun',
    name: 'Verdant Gold Round Sun',
    category: 'sunglasses',
    collectionTag: 'premium-frames',
    frameType: 'round',
    priceInr: 6290,
    discountPriceInr: 5490,
    inStock: true,
    stockCount: 6,
    isNewArrival: true,
    createdAt: '2026-12-08T10:00:00Z',
    isDemo: true,
    shortDescription: 'Slim brushed gold circular sun frame with deep teal lenses.',
    description:
      'Replaceable demo listing pairing a delicate circular gold-toned metal rim with rich deep-teal sun lenses.',
    images: [gallery02Img, gallery12Img, gallery07Img],
    alt: 'Verdant Gold Round Sun demo sunglasses with teal lenses on marble',
    variants: [
      { name: 'Gold & Teal', hex: '#C6A46A' },
      { name: 'Teal Lens', hex: '#2D8C87' },
    ],
  },
  {
    id: 'svc-demo-011',
    slug: 'horizon-crystal-round-sun',
    name: 'Horizon Crystal Round Sun',
    category: 'sunglasses',
    collectionTag: 'minimal',
    frameType: 'round',
    priceInr: 3190,
    inStock: true,
    stockCount: 16,
    isNewArrival: false,
    createdAt: '2026-11-15T10:00:00Z',
    isDemo: true,
    shortDescription: 'Translucent round frame matched with warm sun-tinted lenses.',
    description:
      'Replaceable demo listing illustrating transparent rounded sunwear suited for bright coastal and daytime outings.',
    images: [gallery05Img, gallery14Img, gallery13Img],
    alt: 'Horizon Crystal Round Sun demo sunglasses overlooking coastal horizon',
    variants: [
      { name: 'Crystal Amber', hex: '#E3D9C6' },
      { name: 'Sandstone Gold', hex: '#C6A46A' },
    ],
  },
  {
    id: 'svc-demo-012',
    slug: 'obsidian-coastal-aviator-sun',
    name: 'Obsidian Sculpted Sunwear',
    category: 'sunglasses',
    collectionTag: 'classic',
    frameType: 'aviator',
    priceInr: 4990,
    inStock: false,
    stockCount: 0,
    isNewArrival: false,
    createdAt: '2026-11-05T10:00:00Z',
    isDemo: true,
    shortDescription: 'Bold obsidian dark sunwear profile paired with warm metallic highlights.',
    description:
      'Replaceable demo listing marked out of stock in demo catalog so availability filters can be verified across sunglasses.',
    images: [catSunglassesImg, gallery08Img, gallery12Img],
    alt: 'Obsidian Sculpted Sunwear demo sunglasses on warm sandstone',
    variants: [
      { name: 'Obsidian Black', hex: '#242B33' },
      { name: 'Gold Metal', hex: '#C6A46A' },
    ],
  },
]

export const FRAME_TYPE_LABELS: Record<Product['frameType'], string> = {
  'full-rim': 'Full-Rim',
  'semi-rimless': 'Semi-Rimless',
  round: 'Round',
  square: 'Square',
  aviator: 'Aviator',
}

export const COLLECTION_TAG_LABELS: Record<Product['collectionTag'], string> = {
  classic: 'Classic',
  minimal: 'Minimal',
  'premium-frames': 'Premium Frames',
}

export { formatInr, getEffectivePrice } from '../utils/productPricing'
