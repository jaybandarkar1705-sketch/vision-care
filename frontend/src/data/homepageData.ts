import aboutAtelierImg from '../assets/eyewear/about-atelier.jpg'
import catEyeglassesImg from '../assets/eyewear/cat-eyeglasses.jpg'
import catSunglassesImg from '../assets/eyewear/cat-sunglasses.jpg'
import gallery01Img from '../assets/eyewear/gallery/gallery-01-editorial-reading.jpg'
import gallery02Img from '../assets/eyewear/gallery/gallery-02-gold-teal-sun.jpg'
import gallery03Img from '../assets/eyewear/gallery/gallery-03-optical-boutique-wall.jpg'
import gallery04Img from '../assets/eyewear/gallery/gallery-04-evening-optical.jpg'
import gallery05Img from '../assets/eyewear/gallery/gallery-05-crystal-sun.jpg'
import gallery06Img from '../assets/eyewear/gallery/gallery-06-crystal-optical-portrait.jpg'
import gallery07Img from '../assets/eyewear/gallery/gallery-07-tortoise-bridge-sun.jpg'
import gallery08Img from '../assets/eyewear/gallery/gallery-08-noir-acetate-sun.jpg'
import gallery09Img from '../assets/eyewear/gallery/gallery-09-monochrome-round-sun.jpg'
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
import type { GalleryFrameItem } from '../components/home/PictureRailGallery'
import type { OrbitSlide } from '../components/ui/orbit-slider'

export interface CategoryShowcaseItem {
  id: string
  name: string
  description: string
  imageSrc: string
  imageAlt: string
  targetHref: string
}

export interface DemoProductItem {
  id: string
  name: string
  category: 'Eyeglasses' | 'Sunglasses' | 'Premium Frames'
  priceInr: number
  discountPriceInr?: number
  ratingLabel: string
  imageSrc: string
  imageAlt: string
  swatches: string[]
}

export interface DemoTestimonialItem {
  id: string
  quote: string
  author: string
  context: string
}

export const HERO_ORBIT_SLIDES: OrbitSlide[] = [
  {
    src: heroBlackOpticalImg,
    alt: 'Classic black acetate optical eyeglasses resting on dark slate and travertine stone',
    title: 'Optical Classics',
    caption: 'Everyday elegance in sculpted matte black acetate.',
    tags: ['Eyeglasses', 'Classic Black', 'Acetate'],
  },
  {
    src: heroClearOpticalImg,
    alt: 'Minimal transparent crystal optical frames with brushed metal hinges on warm limestone',
    title: 'Modern Vision',
    caption: 'Minimal frames, timeless style for daily clarity.',
    tags: ['Eyeglasses', 'Transparent', 'Minimal'],
  },
  {
    src: catSunglassesImg,
    alt: 'Premium black designer sunglasses resting on sunlit travertine stone',
    title: 'Sun Essentials',
    caption: 'Style under the sun with clean architectural contours.',
    tags: ['Sunglasses', 'Obsidian', 'Sunwear'],
  },
  {
    src: heroTortoiseSunglassesImg,
    alt: 'Modern warm brown tortoiseshell sunglasses with amber lenses on travertine marble',
    title: 'Urban Shades',
    caption: 'Bold looks, refined details in rich tortoiseshell.',
    tags: ['Sunglasses', 'Tortoiseshell', 'Amber'],
  },
  {
    src: prodRoundTitaniumImg,
    alt: 'Luxury brushed gold-metal round optical frames on warm ivory studio pedestal',
    title: 'Premium Collection',
    caption: 'Crafted for distinction in lightweight gold-metal tones.',
    tags: ['Premium', 'Gold Metal', 'Refined'],
  },
  {
    src: galleryTitaniumOakImg,
    alt: 'Elegant designer charcoal and gold optical frames presented on natural oak and linen',
    title: 'Timeless Frames',
    caption: 'Elegance in every detail, balanced from bridge to temple.',
    tags: ['Premium', 'Designer', 'Atelier'],
  },
]

export const GALLERY_WALL_ITEMS: GalleryFrameItem[] = [
  {
    id: 'gw-01-editorial-reading',
    title: 'Noir Reading Study',
    category: 'Eyeglasses',
    caption:
      'Lifestyle portrait capturing structured black round optical frames during quiet afternoon reading.',
    imageSrc: gallery01Img,
    imageAlt: 'Man wearing classic round black eyeglasses reading a hardcover book',
    finish: 'black',
    aspect: 'portrait',
    wireDropPx: 22,
    depthLayer: 'mid',
    initialTiltDeg: -0.7,
    swingAmplitudeDeg: 0.55,
    swingDurationSec: 7.4,
    swingDelaySec: 0,
  },
  {
    id: 'gw-02-gold-teal-sun',
    title: 'Verdant Gold Round',
    category: 'Sunglasses',
    caption:
      'Slim brushed gold rims paired with deep teal-tinted round lenses resting on polished white marble.',
    imageSrc: gallery02Img,
    imageAlt: 'Round gold-metal sunglasses with dark teal lenses on white marble',
    finish: 'oak',
    aspect: 'square',
    wireDropPx: 58,
    depthLayer: 'front',
    initialTiltDeg: 0.65,
    swingAmplitudeDeg: 0.6,
    swingDurationSec: 8.1,
    swingDelaySec: 0.5,
  },
  {
    id: 'gw-03-optical-wall',
    title: 'Atelier Optical Display',
    category: 'Premium Frames',
    caption:
      'Architectural gallery display showcasing contemporary optical frames casting crisp wall silhouettes.',
    imageSrc: gallery03Img,
    imageAlt: 'Curated optical store wall lined with contemporary eyeglasses casting shadows',
    finish: 'white',
    aspect: 'portrait',
    wireDropPx: 16,
    depthLayer: 'back',
    initialTiltDeg: -0.45,
    swingAmplitudeDeg: 0.5,
    swingDurationSec: 6.9,
    swingDelaySec: 0.9,
  },
  {
    id: 'gw-04-evening-optical',
    title: 'Classic Reading Pair',
    category: 'Eyeglasses',
    caption:
      'Balanced keyhole-bridge dark optical frames captured in a relaxed evening study setting.',
    imageSrc: gallery04Img,
    imageAlt: 'Dark optical eyeglasses resting on an open book beside a ceramic cup',
    finish: 'black',
    aspect: 'landscape',
    wireDropPx: 46,
    depthLayer: 'mid',
    initialTiltDeg: 0.55,
    swingAmplitudeDeg: 0.65,
    swingDurationSec: 8.4,
    swingDelaySec: 0.3,
  },
  {
    id: 'gw-05-crystal-sun',
    title: 'Crystal Horizon Sun',
    category: 'Sunglasses',
    caption:
      'Translucent crystal-clear round acetate sunglasses with warm amber lenses overlooking coastal light.',
    imageSrc: gallery05Img,
    imageAlt: 'Transparent round sunglasses with amber tinted lenses overlooking the sea',
    finish: 'white',
    aspect: 'landscape',
    wireDropPx: 32,
    depthLayer: 'front',
    initialTiltDeg: -0.6,
    swingAmplitudeDeg: 0.55,
    swingDurationSec: 7.7,
    swingDelaySec: 0.7,
  },
  {
    id: 'gw-06-crystal-optical',
    title: 'Clear Cat-Eye Optical',
    category: 'Eyeglasses',
    caption:
      'Soft translucent optical frames worn in natural studio daylight, illustrating light airy proportions.',
    imageSrc: gallery06Img,
    imageAlt: 'Woman wearing clear optical eyeglasses studying at a sunlit desk',
    finish: 'oak',
    aspect: 'portrait',
    wireDropPx: 18,
    depthLayer: 'mid',
    initialTiltDeg: 0.75,
    swingAmplitudeDeg: 0.6,
    swingDurationSec: 8.0,
    swingDelaySec: 1.1,
  },
  {
    id: 'gw-07-tortoise-bridge',
    title: 'Double-Bridge Tortoise',
    category: 'Premium Frames',
    caption:
      'Close-up product study of sculpted metal and tortoiseshell double-bridge sunglasses on sunlit sand.',
    imageSrc: gallery07Img,
    imageAlt: 'Metal and tortoiseshell double-bridge sunglasses resting on natural sand',
    finish: 'black',
    aspect: 'landscape',
    wireDropPx: 62,
    depthLayer: 'front',
    initialTiltDeg: -0.5,
    swingAmplitudeDeg: 0.7,
    swingDurationSec: 7.2,
    swingDelaySec: 0.2,
  },
  {
    id: 'gw-08-noir-acetate',
    title: 'Sculpted Noir Wayfarer',
    category: 'Sunglasses',
    caption:
      'Crisp rectangular jet-black sunglasses detailed with subtle gold temple pins on textured stone.',
    imageSrc: gallery08Img,
    imageAlt: 'Classic black rectangular sunglasses with subtle gold temple pins',
    finish: 'white',
    aspect: 'square',
    wireDropPx: 26,
    depthLayer: 'back',
    initialTiltDeg: 0.5,
    swingAmplitudeDeg: 0.5,
    swingDurationSec: 8.5,
    swingDelaySec: 0.8,
  },
  {
    id: 'gw-09-monochrome-sun',
    title: 'Fine-Art Round Metal',
    category: 'Premium Frames',
    caption:
      'High-contrast editorial monochrome study highlighting slim metallic circular rims and nose bridge.',
    imageSrc: gallery09Img,
    imageAlt: 'Black and white editorial portrait wearing slim round metal sunglasses',
    finish: 'white',
    aspect: 'portrait',
    wireDropPx: 20,
    depthLayer: 'front',
    initialTiltDeg: -0.65,
    swingAmplitudeDeg: 0.6,
    swingDurationSec: 7.6,
    swingDelaySec: 0.4,
  },
  {
    id: 'gw-10-sunwear-rack',
    title: 'Gallery Sunwear Rack',
    category: 'Sunglasses',
    caption:
      'Curated assortment of sculpted dark acetate and gradient-tint sunglasses on a minimalist display column.',
    imageSrc: gallery10Img,
    imageAlt: 'Close-up view of sculpted designer sunglasses on a vertical optical display',
    finish: 'oak',
    aspect: 'landscape',
    wireDropPx: 52,
    depthLayer: 'mid',
    initialTiltDeg: 0.6,
    swingAmplitudeDeg: 0.65,
    swingDurationSec: 8.3,
    swingDelaySec: 1.0,
  },
  {
    id: 'gw-11-gunmetal-optical',
    title: 'Gunmetal Semi-Rimless',
    category: 'Eyeglasses',
    caption:
      'Minimalist semi-rimless gunmetal reading frames paired alongside a textured pebbled leather case.',
    imageSrc: gallery11Img,
    imageAlt: 'Gunmetal semi-rimless reading glasses resting atop a black leather eyewear case',
    finish: 'black',
    aspect: 'landscape',
    wireDropPx: 18,
    depthLayer: 'back',
    initialTiltDeg: -0.45,
    swingAmplitudeDeg: 0.55,
    swingDurationSec: 7.8,
    swingDelaySec: 0.6,
  },
  {
    id: 'gw-12-golden-aviator',
    title: 'Sunlit Metal Aviator',
    category: 'Sunglasses',
    caption:
      'Lightweight brushed-metal aviator sunglasses lifted against warm golden-hour ambient light.',
    imageSrc: gallery12Img,
    imageAlt: 'Hand holding brushed gold-metal aviator sunglasses in golden afternoon sunlight',
    finish: 'oak',
    aspect: 'landscape',
    wireDropPx: 44,
    depthLayer: 'front',
    initialTiltDeg: 0.7,
    swingAmplitudeDeg: 0.6,
    swingDurationSec: 7.1,
    swingDelaySec: 0.9,
  },
  {
    id: 'gw-13-coastal-wayfarer',
    title: 'Coastal Classic Sun',
    category: 'Sunglasses',
    caption:
      'Timeless matte black wayfarer frames photographed outdoors across sunlit coastal dunes.',
    imageSrc: gallery13Img,
    imageAlt: 'Classic black wayfarer sunglasses resting on sunlit coastal sand',
    finish: 'black',
    aspect: 'landscape',
    wireDropPx: 26,
    depthLayer: 'mid',
    initialTiltDeg: -0.55,
    swingAmplitudeDeg: 0.55,
    swingDurationSec: 7.5,
    swingDelaySec: 0.4,
  },
  {
    id: 'gw-14-cafe-crystal-sun',
    title: 'Atelier Cafe Optical',
    category: 'Premium Frames',
    caption:
      'Sculpted round crystal-acetate sun frames resting beside an open book in a minimalist cafe.',
    imageSrc: gallery14Img,
    imageAlt: 'Round crystal-acetate tinted sunglasses resting on a book at a cafe table',
    finish: 'white',
    aspect: 'landscape',
    wireDropPx: 54,
    depthLayer: 'front',
    initialTiltDeg: 0.5,
    swingAmplitudeDeg: 0.6,
    swingDurationSec: 8.2,
    swingDelaySec: 1.1,
  },
]

export const FEATURED_CATEGORIES: CategoryShowcaseItem[] = [
  {
    id: 'eyeglasses',
    name: 'Eyeglasses',
    description:
      'Clean daily silhouettes crafted in balanced proportions for crisp visual comfort from morning to evening.',
    imageSrc: catEyeglassesImg,
    imageAlt: 'Three curated optical eyeglass frames displayed on an ivory stone ledge',
    targetHref: '/eyeglasses',
  },
  {
    id: 'sunglasses',
    name: 'Sunglasses',
    description:
      'Sculpted sun frames pairing timeless profiles with comfortable tinting for bright outdoor hours.',
    imageSrc: catSunglassesImg,
    imageAlt: 'Two sculptural luxury sunglasses resting on sunlit sandstone',
    targetHref: '/sunglasses',
  },
  {
    id: 'premium-glasses',
    name: 'Premium Glasses',
    description:
      'Signature minimalist designs featuring titanium, carbon, and gold-finished construction crafted for distinction.',
    imageSrc: galleryTitaniumOakImg,
    imageAlt: 'Signature brushed gold and charcoal optical frames on an oak display tray',
    targetHref: '/premium-glasses',
  },
]

export const FEATURED_PRODUCTS: DemoProductItem[] = [
  {
    id: 'demo-aurelia-navy',
    name: 'Aurelia Navy Optical (Demo)',
    category: 'Eyeglasses',
    priceInr: 4490,
    discountPriceInr: 3690,
    ratingLabel: 'Demo 4.8',
    imageSrc: galleryOpticalStoneImg,
    imageAlt: 'Aurelia Navy Optical demo frame on travertine stone',
    swatches: ['#101B2D', '#C6A46A', '#242B33'],
  },
  {
    id: 'demo-kairo-titanium',
    name: 'Kairo Round Titanium (Demo)',
    category: 'Premium Frames',
    priceInr: 5990,
    discountPriceInr: 4990,
    ratingLabel: 'Demo 4.9',
    imageSrc: prodRoundTitaniumImg,
    imageAlt: 'Kairo Round Titanium studio demo eyeglasses on ivory surface',
    swatches: ['#C6A46A', '#242B33', '#2D8C87'],
  },
  {
    id: 'demo-verona-sun',
    name: 'Verona Deep Navy Sun (Demo)',
    category: 'Sunglasses',
    priceInr: 4790,
    ratingLabel: 'Demo 4.7',
    imageSrc: prodNavySunglassesImg,
    imageAlt: 'Verona Deep Navy Sun studio demo sunglasses on ivory surface',
    swatches: ['#101B2D', '#2D8C87'],
  },
  {
    id: 'demo-solstice-havana',
    name: 'Solstice Havana Sun (Demo)',
    category: 'Sunglasses',
    priceInr: 5290,
    discountPriceInr: 4490,
    ratingLabel: 'Demo 4.8',
    imageSrc: gallerySunglassesSunImg,
    imageAlt: 'Solstice Havana Sun demo sunglasses on travertine stone',
    swatches: ['#6B4423', '#242B33', '#C6A46A'],
  },
]

export const ABOUT_SECTION_IMAGE = {
  src: aboutAtelierImg,
  alt: 'Sakharkar Vision Care sunlit modern eyewear gallery interior with oak shelves and ivory walls',
}

export const DEMO_TESTIMONIALS: DemoTestimonialItem[] = [
  {
    id: 'demo-review-1',
    quote:
      'Placeholder impression highlighting frame comfort, clear presentation, and thoughtful fitting assistance.',
    author: 'Sample Patron A. (Demo)',
    context: 'Demo Eyeglasses Preview',
  },
  {
    id: 'demo-review-2',
    quote:
      'Placeholder impression praising the calm studio curation and easy comparison between classic and contemporary shapes.',
    author: 'Sample Patron R. (Demo)',
    context: 'Demo Sunglasses Preview',
  },
  {
    id: 'demo-review-3',
    quote:
      'Placeholder impression noting balanced weight, refined finishes, and attentive service throughout selection.',
    author: 'Sample Patron M. (Demo)',
    context: 'Demo Premium Frames Preview',
  },
]
