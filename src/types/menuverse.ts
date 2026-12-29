export type UserRole = 'owner' | 'super_admin';

export type RestaurantTheme = 'minimal' | 'dark' | 'cafe' | 'classic' | 'fine_dining';

export type CurrencyCode = 'INR' | 'USD';

export type PlanId = 'basic' | 'professional' | 'business';

export type SubscriptionStatus = 'trial' | 'active' | 'cancelled';

export type RestaurantStatus = 'active' | 'suspended';

export type TableType = 'indoor' | 'outdoor' | 'vip' | 'takeaway';

export type TableStatus = 'available' | 'occupied' | 'reserved';

export type QrType = 'restaurant' | 'table' | 'category' | 'promo';

export type QrEyeStyle = 'square' | 'rounded';

export type QrFrameStyle = 'none' | 'card' | 'banner';

export type OrderStatus = 'new' | 'accepted' | 'preparing' | 'ready' | 'completed' | 'cancelled';

export type PaymentMethod = 'cash' | 'pay_at_counter';

export type PaymentStatus = 'unpaid' | 'paid';

export type DiscountType = 'percent' | 'fixed';

export type CouponScope = 'all' | 'category' | 'item';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  photoURL?: string;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface Restaurant {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  businessType: string;
  description?: string;
  logoUrl?: string;
  coverUrl?: string;
  address?: string;
  phone?: string;
  openingTime?: string;
  closingTime?: string;
  brandColor: string;
  theme: RestaurantTheme;
  currency: CurrencyCode;
  published: boolean;
  status: RestaurantStatus;
  planId: PlanId;
  subscriptionStatus: SubscriptionStatus;
  isDemo: boolean;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface MenuCategory {
  id: string;
  restaurantId: string;
  name: string;
  description?: string;
  sortOrder: number;
  enabled: boolean;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface ItemVariant {
  id: string;
  name: string;
  priceDelta: number;
}

export interface ItemAddon {
  id: string;
  name: string;
  price: number;
}

export interface MenuItem {
  id: string;
  restaurantId: string;
  categoryId: string;
  name: string;
  description?: string;
  price: number;
  discountedPrice?: number;
  imageUrl?: string;
  isVeg: boolean;
  isBestseller: boolean;
  isFeatured: boolean;
  available: boolean;
  prepTimeMins: number;
  variants: ItemVariant[];
  addons: ItemAddon[];
  views: number;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface RestaurantTable {
  id: string;
  restaurantId: string;
  number: string;
  label?: string;
  capacity: number;
  tableType: TableType;
  status: TableStatus;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface QrCodeRecord {
  id: string;
  restaurantId: string;
  type: QrType;
  label: string;
  targetPath: string;
  tableId?: string;
  categoryId?: string;
  fgColor: string;
  bgColor: string;
  eyeStyle: QrEyeStyle;
  frameStyle: QrFrameStyle;
  ctaText: string;
  showLogo: boolean;
  active: boolean;
  scanCount: number;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface QrScanEvent {
  id: string;
  restaurantId: string;
  qrId?: string;
  tableNumber?: string;
  type: QrType;
  sessionKey: string;
  createdAt: Date | string;
}

export interface CartSelection {
  itemId: string;
  variantId?: string;
  addonIds: string[];
  quantity: number;
  notes?: string;
}

export interface OrderItemSnapshot {
  itemId: string;
  categoryId: string;
  name: string;
  unitPrice: number;
  variantName?: string;
  variantDelta: number;
  addons: { name: string; price: number }[];
  quantity: number;
  lineTotal: number;
  notes?: string;
}

export interface OrderRecord {
  id: string;
  restaurantId: string;
  orderNumber: string;
  tableNumber?: string;
  customerName?: string;
  customerPhone?: string;
  items: OrderItemSnapshot[];
  subtotal: number;
  discountAmount: number;
  total: number;
  couponCode?: string;
  specialInstructions?: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface CouponRecord {
  id: string;
  restaurantId: string;
  code: string;
  description?: string;
  discountType: DiscountType;
  discountValue: number;
  minOrderValue: number;
  maxDiscount?: number;
  scope: CouponScope;
  targetId?: string;
  usageLimit: number;
  usedCount: number;
  expiresAt: Date | string;
  active: boolean;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface ReviewRecord {
  id: string;
  restaurantId: string;
  customerName: string;
  rating: number;
  comment: string;
  createdAt: Date | string;
}

export interface PaymentRecord {
  id: string;
  restaurantId: string;
  ownerId: string;
  planId: PlanId;
  amount: number;
  currency: CurrencyCode;
  status: 'simulated_paid' | 'pending' | 'failed';
  reference: string;
  note?: string;
  createdAt: Date | string;
}

export interface ActivityLog {
  id: string;
  actorId: string;
  actorRole: UserRole;
  action: string;
  targetType: string;
  targetId?: string;
  restaurantId?: string;
  summary: string;
  createdAt: Date | string;
}

export interface PlanDefinition {
  id: PlanId;
  name: string;
  audience: string;
  priceMonthlyInr: number;
  maxMenuItems: number;
  tableQrEnabled: boolean;
  ordersEnabled: boolean;
  offersEnabled: boolean;
  analyticsEnabled: boolean;
  multiBranchEnabled: boolean;
  features: string[];
}

export const SAAS_PLANS: Record<PlanId, PlanDefinition> = {
  basic: {
    id: 'basic',
    name: 'Basic',
    audience: 'For cafes and quick-service stalls launching their first QR menu',
    priceMonthlyInr: 299,
    maxMenuItems: 50,
    tableQrEnabled: false,
    ordersEnabled: false,
    offersEnabled: false,
    analyticsEnabled: false,
    multiBranchEnabled: false,
    features: [
      'Digital menu website with 5 themes',
      'Custom restaurant QR code studio',
      'Up to 50 menu items',
      'Basic branding and opening hours',
    ],
  },
  professional: {
    id: 'professional',
    name: 'Professional',
    audience: 'For busy dining rooms accepting live table orders',
    priceMonthlyInr: 699,
    maxMenuItems: 10000,
    tableQrEnabled: true,
    ordersEnabled: true,
    offersEnabled: true,
    analyticsEnabled: true,
    multiBranchEnabled: false,
    features: [
      'Unlimited menu items and categories',
      'Table-wise QR codes and printable sheets',
      'Live order management board',
      'Coupons, offers, and CSV analytics',
    ],
  },
  business: {
    id: 'business',
    name: 'Business',
    audience: 'For growing restaurant groups and multi-floor venues',
    priceMonthlyInr: 1499,
    maxMenuItems: 10000,
    tableQrEnabled: true,
    ordersEnabled: true,
    offersEnabled: true,
    analyticsEnabled: true,
    multiBranchEnabled: true,
    features: [
      'Everything in Professional',
      'Advanced dish and table reports',
      'Multiple branch readiness',
      'Priority onboarding and advanced branding',
    ],
  },
};

export const THEME_OPTIONS: {
  id: RestaurantTheme;
  name: string;
  description: string;
  swatchBg: string;
  swatchInk: string;
  swatchAccent: string;
}[] = [
  {
    id: 'minimal',
    name: 'Modern Minimal',
    description: 'Crisp alabaster canvas with architectural hairlines',
    swatchBg: '#FFFFFF',
    swatchInk: '#0F172A',
    swatchAccent: '#0F766E',
  },
  {
    id: 'dark',
    name: 'Premium Dark',
    description: 'Deep obsidian surface built for lounges and evening dining',
    swatchBg: '#0D0E11',
    swatchInk: '#F4F4F5',
    swatchAccent: '#10B981',
  },
  {
    id: 'cafe',
    name: 'Cafe Style',
    description: 'Warm linen paper with espresso typography for specialty cafes',
    swatchBg: '#F6F3EE',
    swatchInk: '#29211C',
    swatchAccent: '#5C4033',
  },
  {
    id: 'classic',
    name: 'Classic Restaurant',
    description: 'Traditional parchment layout with refined serif headings',
    swatchBg: '#FAF8F4',
    swatchInk: '#1F1B18',
    swatchAccent: '#7F1D1D',
  },
  {
    id: 'fine_dining',
    name: 'Elegant Fine Dining',
    description: 'Midnight charcoal canvas accented with brushed champagne',
    swatchBg: '#111214',
    swatchInk: '#F5F2EB',
    swatchAccent: '#C6A46C',
  },
];

export const ORDER_STATUS_FLOW: OrderStatus[] = [
  'new',
  'accepted',
  'preparing',
  'ready',
  'completed',
];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  new: 'New',
  accepted: 'Accepted',
  preparing: 'Preparing',
  ready: 'Ready',
  completed: 'Completed',
  cancelled: 'Cancelled',
};
