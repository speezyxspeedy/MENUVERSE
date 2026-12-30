import { z } from 'zod';
import {
  CartSelection,
  CouponRecord,
  CurrencyCode,
  MenuItem,
  OrderItemSnapshot,
  OrderStatus,
  PlanId,
  SAAS_PLANS,
} from '../types/menuverse';

export const slugSchema = z
  .string()
  .trim()
  .min(2, 'Slug must be at least 2 characters')
  .max(80, 'Slug must be 80 characters or fewer')
  .regex(/^[a-z0-9-]+$/, 'Use lowercase letters, numbers, and hyphens only');

export const restaurantProfileSchema = z.object({
  name: z.string().trim().min(2, 'Restaurant name is required').max(100),
  slug: slugSchema,
  businessType: z.string().trim().min(2).max(60),
  description: z.string().trim().max(500).optional().default(''),
  logoUrl: z.string().trim().max(600).optional().default(''),
  coverUrl: z.string().trim().max(600).optional().default(''),
  address: z.string().trim().max(240).optional().default(''),
  phone: z.string().trim().max(32).optional().default(''),
  openingTime: z.string().trim().max(16).optional().default('08:30'),
  closingTime: z.string().trim().max(16).optional().default('22:30'),
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a valid hex color'),
  theme: z.enum(['minimal', 'dark', 'cafe', 'classic', 'fine_dining']),
  currency: z.enum(['INR', 'USD']).default('INR'),
});

export const menuItemSchema = z.object({
  name: z.string().trim().min(1, 'Dish name is required').max(120),
  categoryId: z.string().trim().min(1, 'Select a category'),
  description: z.string().trim().max(400).optional().default(''),
  price: z.number().min(0, 'Price cannot be negative').max(100000),
  discountedPrice: z.number().min(0).max(100000).optional(),
  imageUrl: z.string().trim().max(600).optional().default(''),
  isVeg: z.boolean(),
  isBestseller: z.boolean(),
  isFeatured: z.boolean(),
  available: z.boolean(),
  prepTimeMins: z.number().min(0).max(240),
});

export function isSafeImageUrl(url?: string): boolean {
  if (!url) return false;
  return url.startsWith('https://') || url.startsWith('/src/assets/');
}

export function slugifyRestaurantName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 70);
}

export function formatMoney(amount: number, currency: CurrencyCode = 'INR'): string {
  const symbol = currency === 'USD' ? '$' : '₹';
  const rounded = Math.round(amount * 100) / 100;
  return `${symbol}${rounded.toLocaleString(currency === 'USD' ? 'en-US' : 'en-IN', {
    minimumFractionDigits: Number.isInteger(rounded) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function buildQrTargetPath(params: {
  slug: string;
  type: 'restaurant' | 'table' | 'category' | 'promo';
  tableNumber?: string;
  categoryId?: string;
  promoCode?: string;
}): string {
  const base = `/r/${params.slug}`;
  const sp = new URLSearchParams();
  if (params.type === 'table' && params.tableNumber) {
    sp.set('table', params.tableNumber);
  } else if (params.type === 'category' && params.categoryId) {
    sp.set('category', params.categoryId);
  } else if (params.type === 'promo') {
    sp.set('promo', params.promoCode || 'OFFERS');
  }
  const qs = sp.toString();
  return qs ? `${base}?${qs}` : base;
}

export function buildFullQrUrl(targetPath: string, origin?: string): string {
  const resolvedOrigin =
    origin || (typeof window !== 'undefined' ? window.location.origin : 'https://menuverse.in');
  return `${resolvedOrigin}${targetPath}`;
}

export function getEffectiveItemPrice(item: MenuItem): number {
  if (
    typeof item.discountedPrice === 'number' &&
    item.discountedPrice >= 0 &&
    item.discountedPrice < item.price
  ) {
    return item.discountedPrice;
  }
  return item.price;
}

/**
 * Calculates canonical order line totals strictly from authoritative menu records.
 * Never trusts client-provided item prices or line totals.
 */
export function calculateOrderItems(
  selections: CartSelection[],
  canonicalMenu: MenuItem[]
): { items: OrderItemSnapshot[]; subtotal: number } {
  const itemMap = new Map(canonicalMenu.map((m) => [m.id, m]));
  const snapshots: OrderItemSnapshot[] = [];
  let subtotal = 0;

  for (const sel of selections) {
    const dish = itemMap.get(sel.itemId);
    if (!dish || !dish.available || sel.quantity <= 0) continue;

    const qty = Math.min(Math.floor(sel.quantity), 50);
    const basePrice = getEffectiveItemPrice(dish);
    const variant = sel.variantId
      ? dish.variants.find((v) => v.id === sel.variantId)
      : undefined;
    const variantDelta = variant ? variant.priceDelta : 0;

    const chosenAddons = sel.addonIds
      .map((aid) => dish.addons.find((a) => a.id === aid))
      .filter((a): a is NonNullable<typeof a> => Boolean(a));
    const addonsTotal = chosenAddons.reduce((sum, a) => sum + a.price, 0);

    const lineTotal = Math.round((basePrice + variantDelta + addonsTotal) * qty * 100) / 100;
    subtotal += lineTotal;

    snapshots.push({
      itemId: dish.id,
      categoryId: dish.categoryId,
      name: dish.name,
      unitPrice: basePrice,
      ...(variant ? { variantName: variant.name } : {}),
      variantDelta,
      addons: chosenAddons.map((a) => ({ name: a.name, price: a.price })),
      quantity: qty,
      lineTotal,
      ...(sel.notes?.trim() ? { notes: sel.notes.trim().slice(0, 120) } : {}),
    });
  }

  return {
    items: snapshots,
    subtotal: Math.round(subtotal * 100) / 100,
  };
}

export function validateAndApplyCoupon(params: {
  code: string;
  coupons: CouponRecord[];
  items: OrderItemSnapshot[];
  subtotal: number;
  now?: Date;
}): { valid: boolean; discountAmount: number; coupon?: CouponRecord; reason?: string } {
  const normalized = params.code.trim().toUpperCase();
  if (!normalized) {
    return { valid: false, discountAmount: 0, reason: 'Enter a coupon code' };
  }

  const coupon = params.coupons.find((c) => c.code.toUpperCase() === normalized);
  if (!coupon) {
    return { valid: false, discountAmount: 0, reason: 'Coupon code not found' };
  }
  if (!coupon.active) {
    return { valid: false, discountAmount: 0, reason: 'This offer is currently inactive' };
  }
  const now = params.now || new Date();
  const expiry = coupon.expiresAt instanceof Date ? coupon.expiresAt : new Date(coupon.expiresAt);
  if (expiry.getTime() <= now.getTime()) {
    return { valid: false, discountAmount: 0, reason: 'This coupon has expired' };
  }
  if (coupon.usedCount >= coupon.usageLimit) {
    return { valid: false, discountAmount: 0, reason: 'This coupon has reached its usage limit' };
  }
  if (params.subtotal < coupon.minOrderValue) {
    return {
      valid: false,
      discountAmount: 0,
      reason: `Minimum order of ${formatMoney(coupon.minOrderValue)} required`,
    };
  }

  let eligibleTotal = params.subtotal;
  if (coupon.scope === 'category' && coupon.targetId) {
    eligibleTotal = params.items
      .filter((i) => i.categoryId === coupon.targetId)
      .reduce((sum, i) => sum + i.lineTotal, 0);
    if (eligibleTotal <= 0) {
      return { valid: false, discountAmount: 0, reason: 'Coupon does not apply to items in your cart' };
    }
  } else if (coupon.scope === 'item' && coupon.targetId) {
    eligibleTotal = params.items
      .filter((i) => i.itemId === coupon.targetId)
      .reduce((sum, i) => sum + i.lineTotal, 0);
    if (eligibleTotal <= 0) {
      return { valid: false, discountAmount: 0, reason: 'Add the qualifying dish to use this offer' };
    }
  }

  let rawDiscount =
    coupon.discountType === 'percent'
      ? (eligibleTotal * Math.min(coupon.discountValue, 100)) / 100
      : coupon.discountValue;

  if (typeof coupon.maxDiscount === 'number' && coupon.maxDiscount > 0) {
    rawDiscount = Math.min(rawDiscount, coupon.maxDiscount);
  }

  const discountAmount = Math.round(Math.min(rawDiscount, params.subtotal) * 100) / 100;
  return { valid: true, discountAmount, coupon };
}

export function canTransitionOrderStatus(from: OrderStatus, to: OrderStatus): boolean {
  if (from === 'completed' || from === 'cancelled') return false;
  if (from === to) return false;
  const allowed: Record<OrderStatus, OrderStatus[]> = {
    new: ['accepted', 'preparing', 'cancelled'],
    accepted: ['preparing', 'ready', 'cancelled'],
    preparing: ['ready', 'completed', 'cancelled'],
    ready: ['completed', 'cancelled'],
    completed: [],
    cancelled: [],
  };
  return allowed[from].includes(to);
}

export function canAddMenuItemUnderPlan(planId: PlanId, currentItemCount: number): boolean {
  const plan = SAAS_PLANS[planId];
  return currentItemCount < plan.maxMenuItems;
}

export function isRestaurantOpenNow(openingTime?: string, closingTime?: string, now = new Date()): boolean {
  if (!openingTime || !closingTime) return true;
  const [oh, om] = openingTime.split(':').map(Number);
  const [ch, cm] = closingTime.split(':').map(Number);
  if ([oh, om, ch, cm].some((n) => Number.isNaN(n))) return true;
  const currentMins = now.getHours() * 60 + now.getMinutes();
  const openMins = oh * 60 + om;
  const closeMins = ch * 60 + cm;
  if (closeMins >= openMins) {
    return currentMins >= openMins && currentMins <= closeMins;
  }
  return currentMins >= openMins || currentMins <= closeMins;
}

export function generateOrderNumber(): string {
  const num = 1000 + Math.floor(Math.random() * 9000);
  return `MV-${num}`;
}

export function exportRowsToCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escapeCell = (value: string | number): string => {
    let str = String(value ?? '');
    if (typeof value === 'string' && /^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
