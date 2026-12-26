export interface WatchVariant {
  id: string;
  name: string;
  strapType: string;
  dialColor: string;
  caseFinish: string;
  swatchHex: string;
  priceNpr: number;
  inStock: boolean;
  imageIndex: number;
}

export interface WatchSpecification {
  label: string;
  value: string;
}

export interface WatchProduct {
  id: string;
  sku: string;
  name: string;
  subtitle: string;
  shortDescription: string;
  fullDescription: string;
  priceNpr: number;
  isSampleListing: boolean;
  inStock: boolean;
  active?: boolean;
  isFeatured?: boolean;
  videoUrl?: string;
  updatedAtMs?: number;
  badgeText?: string;
  images: {
    src: string;
    alt: string;
    caption: string;
  }[];
  variants: WatchVariant[];
  specifications: WatchSpecification[];
  warrantyNote: string;
  deliveryNote: string;
}

export interface CustomerReview {
  id: string;
  customerName: string;
  city: string;
  rating: number;
  comment: string;
  verifiedDate: string;
  productName?: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export type PolicyKey = 'privacy' | 'terms' | 'returns' | 'delivery';

export interface PolicyDocument {
  key: PolicyKey;
  title: string;
  lastUpdated: string;
  sections: {
    heading: string;
    body: string;
  }[];
}

const runtimeEnv =
  (typeof import.meta !== 'undefined' &&
    (import.meta as { env?: Record<string, string | undefined> }).env) ||
  {};

/**
 * SINGLE SOURCE OF TRUTH FOR ALL EDITABLE STORE PLACEHOLDERS
 * Replace every bracketed placeholder below before launching ads.
 */
export const storeConfig = {
  storeName: runtimeEnv.VITE_STORE_NAME?.trim() || 'Luxury Watch',
  tagline: 'Curated Timepieces · Nepal',
  hero: {
    headline: 'Discover Your Perfect Timepiece.',
    supportingText: 'Style, sophistication and confidence in every second.',
    primaryCta: 'Shop Now',
    secondaryCta: 'Explore Collection',
    image: '/src/assets/images/hero_luxury_watch_1798108272806.jpg',
    imageAlt: 'Minimalist brushed stainless steel watch with matte black dial and black leather strap resting on dark stone',
  },
  contact: {
    /**
     * Format for working WhatsApp link: digits only with country code.
     */
    whatsappNumber: runtimeEnv.VITE_WHATSAPP_NUMBER?.trim() || '9779717947443',
    displayPhone: runtimeEnv.VITE_WHATSAPP_NUMBER?.trim() || '+977 9717947443',
    email: '[STORE EMAIL]',
    facebookUrl: 'https://www.facebook.com/profile.php?id=61575347198142',
    instagramUrl: 'https://www.instagram.com/luxurywacthzone/',
    serviceArea: 'Nepal Only',
  },
  tracking: {
    /**
     * Add your numeric Meta Pixel ID in Netlify environment variables as VITE_META_PIXEL_ID
     * or directly here as a string (e.g. '123456789012345'). Leave empty until ready.
     */
    metaPixelId: runtimeEnv.VITE_META_PIXEL_ID?.trim() || '2415870979175630',
  },
  orderBackend: {
    /**
     * Leave empty to use built-in Netlify Forms ("cod-order").
     * Optionally set VITE_ORDER_ENDPOINT (e.g. Formspree or Google Apps Script webhook).
     */
    customEndpoint: runtimeEnv.VITE_ORDER_ENDPOINT?.trim() || '',
    netlifyFormName: 'cod-order',
  },
  delivery: {
    currency: 'NPR',
    insideValleyFeeNpr: 100,
    outsideValleyFeeNpr: 150,
    insideValleyLabel: 'Kathmandu Valley (editable fee)',
    outsideValleyLabel: 'Outside Kathmandu Valley (editable fee)',
    estimatedDaysNote:
      'Delivery timeframes are confirmed by phone or WhatsApp before dispatch. Available within Nepal only.',
  },
  /**
   * Initially includes one featured watch with editable sample details.
   * Replace name, SKU, description, priceNpr, specifications, warrantyNote, and images
   * with verified details of the exact watch you are selling before publishing ads.
   */
  featuredWatches: [
    {
      id: 'WATCH-SAMPLE-001',
      sku: 'SKU-REPLACE-001',
      name: 'Sample Classic Minimalist 40',
      subtitle: 'Editable Product Listing',
      shortDescription:
        'Clean minimalist watch placeholder listing. Replace with your actual model title, strap material, and verified details before running ads.',
      fullDescription:
        'This sample product entry is structured to showcase your watch cleanly with large studio photography, selectable strap options, clear NPR pricing, and direct Cash on Delivery ordering across Nepal. Replace this paragraph with verified details describing your exact timepiece, dial finish, movement, and what is included in the box.',
      priceNpr: 4500,
      isSampleListing: true,
      inStock: true,
      active: true,
      isFeatured: true,
      videoUrl: '',
      badgeText: 'Sample Listing',
      images: [
        {
          src: '/src/assets/images/watch_featured_front_1798108273016.jpg',
          alt: 'Minimalist brushed silver wristwatch with matte charcoal dial and black leather strap',
          caption: 'Front studio view — replace with your actual product photo',
        },
        {
          src: '/src/assets/images/watch_featured_macro_1798108274779.jpg',
          alt: 'Macro close-up of brushed stainless steel watch case, crown, and dark dial',
          caption: 'Case and crown detail — replace with your actual close-up photo',
        },
        {
          src: '/src/assets/images/watch_featured_strap_1798108273813.jpg',
          alt: 'Watch case presented beside black leather and charcoal steel mesh strap options',
          caption: 'Strap options overview — replace with available variations',
        },
        {
          src: '/src/assets/images/watch_featured_wrist_1798108275330.jpg',
          alt: 'Minimalist dark-dial watch worn on wrist alongside a dark charcoal coat cuff',
          caption: 'On-wrist proportion reference — replace with your lifestyle photo',
        },
      ],
      variants: [
        {
          id: 'var-black-leather',
          name: 'Matte Black / Leather Strap',
          strapType: 'Replace with strap material',
          dialColor: 'Matte Charcoal',
          caseFinish: 'Brushed Silver',
          swatchHex: '#1F1F1D',
          priceNpr: 4500,
          inStock: true,
          imageIndex: 0,
        },
        {
          id: 'var-charcoal-mesh',
          name: 'Matte Black / Steel Mesh',
          strapType: 'Replace with strap material',
          dialColor: 'Matte Charcoal',
          caseFinish: 'Brushed Steel',
          swatchHex: '#595A5E',
          priceNpr: 4800,
          inStock: true,
          imageIndex: 2,
        },
      ],
      specifications: [
        { label: 'Model / Reference', value: 'Replace with model number' },
        { label: 'Movement Type', value: 'Replace with movement (e.g. Quartz / Automatic)' },
        { label: 'Case Diameter', value: 'Replace with case size in mm' },
        { label: 'Case Material', value: 'Replace with verified case material' },
        { label: 'Glass / Crystal', value: 'Replace with glass type' },
        { label: 'Water Resistance', value: 'Replace with verified rating (if applicable)' },
        { label: 'Strap Width', value: 'Replace with strap width & material' },
        { label: 'Box Contents', value: 'Replace with what ships inside the box' },
      ],
      warrantyNote:
        'Warranty details are not listed yet. Add your confirmed supplier or store warranty terms here before publishing.',
      deliveryNote:
        'Cash on Delivery available for confirmed orders within Nepal. Delivery charges and dispatch timelines are shared during order confirmation.',
    },
  ] as WatchProduct[],
  whyChooseUs: [
    {
      index: '01',
      title: 'Genuine Product Commitment',
      description:
        'Every timepiece listing should reflect accurate specifications and photos of the exact watch dispatched to your door.',
    },
    {
      index: '02',
      title: 'Cash on Delivery Availability',
      description:
        'Place your order online without advance payment and pay in cash when your parcel arrives inside Nepal.',
    },
    {
      index: '03',
      title: 'Secure Order Handling',
      description:
        'Every submitted order is reviewed and confirmed directly with you by phone or WhatsApp before courier dispatch.',
    },
    {
      index: '04',
      title: 'Responsive Customer Support',
      description:
        'Reach our team directly via WhatsApp for sizing details, strap availability, delivery questions, or order updates.',
    },
    {
      index: '05',
      title: 'Delivery Across Nepal',
      description:
        'We accept delivery addresses across Nepal only, covering Kathmandu Valley and major districts nationwide.',
    },
  ],
  /**
   * Intentionally empty until real customer feedback is collected.
   * Do NOT add fake testimonials. Add real verified entries using the CustomerReview structure.
   */
  customerReviews: [] as CustomerReview[],
  faqs: [
    {
      id: 'faq-cod',
      question: 'Is Cash on Delivery available?',
      answer:
        'Yes, Cash on Delivery (COD) is supported for eligible orders within Nepal. Exact availability and delivery charges for your district are confirmed before we dispatch your parcel.',
    },
    {
      id: 'faq-order',
      question: 'How can I place an order?',
      answer:
        'Click "Buy Now" on any watch, select your preferred variation and quantity, fill in your Nepal delivery details, and press "Confirm Order". You can also message us directly on WhatsApp with your selected watch details.',
    },
    {
      id: 'faq-delivery',
      question: 'How long does delivery take?',
      answer:
        'Delivery times depend on your city or district in Nepal and courier schedules. Edit this answer with your confirmed Valley and outside-Valley dispatch estimates once finalized with your courier partner.',
    },
    {
      id: 'faq-warranty',
      question: 'Is there a warranty?',
      answer:
        'Warranty coverage varies by product and has not been finalized for this sample listing yet. Please update this policy with your verified store or supplier warranty duration before launching ads.',
    },
    {
      id: 'faq-return',
      question: 'Can I return or exchange a product?',
      answer:
        'Return and exchange eligibility is subject to the confirmed store policy you publish here. Before accepting paid orders, specify conditions for unused items, defect reporting window, and return shipping costs.',
    },
  ] as FaqItem[],
  policies: {
    privacy: {
      key: 'privacy',
      title: 'Privacy Policy',
      lastUpdated: 'Editable Template — Update Before Launch',
      sections: [
        {
          heading: 'Information We Collect',
          body: 'When you submit a Cash on Delivery order, we collect your name, phone number, delivery address, city or district in Nepal, selected watch variation, and any optional order note.',
        },
        {
          heading: 'How Information Is Used',
          body: 'Your details are used solely to verify your order, coordinate courier delivery within Nepal, and respond to support requests. If Meta Pixel is enabled, standard event metrics help measure advertising performance.',
        },
        {
          heading: 'Data Handling & Updates',
          body: 'Update this document with your official store contact email, retention timeline, and third-party courier/analytics partners before launching public campaigns.',
        },
      ],
    },
    terms: {
      key: 'terms',
      title: 'Terms and Conditions',
      lastUpdated: 'Editable Template — Update Before Launch',
      sections: [
        {
          heading: 'Orders & Verification',
          body: 'All prices are listed in Nepalese Rupees (NPR). Submitting an order form sends an order request; orders are finalized once availability and delivery details are confirmed with you.',
        },
        {
          heading: 'Service Area',
          body: 'Delivery is offered exclusively within Nepal. Orders with international addresses, including India, are not accepted.',
        },
        {
          heading: 'Product Information',
          body: 'Before launch, replace all placeholder product specifications, prices, and imagery with verified details matching the exact item supplied.',
        },
      ],
    },
    returns: {
      key: 'returns',
      title: 'Return and Refund Policy',
      lastUpdated: 'Editable Template — Update Before Launch',
      sections: [
        {
          heading: 'Before Confirming Your Policy',
          body: 'This section is an editable placeholder. Do not promise unconditional refunds or replacements until your supplier terms and courier inspection rules are confirmed.',
        },
        {
          heading: 'Recommended Details to Specify',
          body: 'Clearly state the timeframe for reporting transit damage or manufacturing defects, required packaging condition, unboxing verification policy (if any), and who covers return courier charges.',
        },
        {
          heading: 'How to Request Assistance',
          body: 'Customers should contact the official WhatsApp number or store contact email listed in the footer with their order reference.',
        },
      ],
    },
    delivery: {
      key: 'delivery',
      title: 'Delivery Information',
      lastUpdated: 'Editable Template — Update Before Launch',
      sections: [
        {
          heading: 'Delivery Coverage',
          body: 'Orders are delivered strictly within Nepal across Kathmandu Valley and serviceable outside-Valley districts. We do not ship to India or outside Nepal.',
        },
        {
          heading: 'Delivery Fees & Timing',
          body: 'Editable sample delivery fees are shown in the checkout summary based on Kathmandu Valley versus outside Valley. Update both rates and estimated transit days in storeConfig.ts to match your courier agreement.',
        },
        {
          heading: 'Cash on Delivery Process',
          body: 'Please keep your phone reachable after placing an order so our team and courier rider can confirm your exact delivery drop-off point.',
        },
      ],
    },
  } as Record<PolicyKey, PolicyDocument>,
};

export const KATHMANDU_VALLEY_DISTRICTS = ['Kathmandu', 'Lalitpur', 'Bhaktapur'] as const;

export const NEPAL_DISTRICTS = [
  'Kathmandu',
  'Lalitpur',
  'Bhaktapur',
  'Kaski (Pokhara)',
  'Chitwan (Bharatpur)',
  'Morang (Biratnagar)',
  'Sunsari (Dharan / Itahari)',
  'Parsa (Birgunj)',
  'Rupandehi (Butwal / Bhairahawa)',
  'Makwanpur (Hetauda)',
  'Dhanusha (Janakpur)',
  'Banke (Nepalgunj)',
  'Kailali (Dhangadhi)',
  'Jhapa',
  'Bara',
  'Rautahat',
  'Sarlahi',
  'Mahottari',
  'Siraha',
  'Saptari',
  'Kavrepalanchok',
  'Dhading',
  'Nuwakot',
  'Sindhupalchok',
  'Gorkha',
  'Lamjung',
  'Tanahun',
  'Syangja',
  'Palpa',
  'Nawalpur',
  'Parasi',
  'Kapilvastu',
  'Dang',
  'Bardiya',
  'Surkhet',
  'Kanchanpur',
  'Ilam',
  'Udayapur',
  'Sindhuli',
  'Dolakha',
  'Ramechhap',
  'Other Nepal District',
] as const;
