import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildQrTargetPath,
  calculateOrderItems,
  canAddMenuItemUnderPlan,
  canTransitionOrderStatus,
  isSafeImageUrl,
  slugifyRestaurantName,
  validateAndApplyCoupon,
} from './pricing.ts';
import { parseLocation } from './router.ts';
import { CouponRecord, MenuItem } from '../types/menuverse.ts';

const sampleMenu: MenuItem[] = [
  {
    id: 'm1',
    restaurantId: 'r1',
    categoryId: 'c-mains',
    name: 'Truffle Pasta',
    price: 500,
    discountedPrice: 450,
    isVeg: true,
    isBestseller: true,
    isFeatured: true,
    available: true,
    prepTimeMins: 15,
    variants: [{ id: 'v-lg', name: 'Large', priceDelta: 150 }],
    addons: [{ id: 'a-ch', name: 'Extra Cheese', price: 50 }],
    views: 10,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'm2',
    restaurantId: 'r1',
    categoryId: 'c-drinks',
    name: 'Sold Out Drink',
    price: 200,
    isVeg: true,
    isBestseller: false,
    isFeatured: false,
    available: false,
    prepTimeMins: 5,
    variants: [],
    addons: [],
    views: 2,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

const futureIso = new Date(Date.now() + 86400_000 * 5).toISOString();
const pastIso = new Date(Date.now() - 86400_000).toISOString();

const coupons: CouponRecord[] = [
  {
    id: 'c1',
    restaurantId: 'r1',
    code: 'SAVE20',
    discountType: 'percent',
    discountValue: 20,
    minOrderValue: 400,
    maxDiscount: 200,
    scope: 'all',
    usageLimit: 10,
    usedCount: 2,
    expiresAt: futureIso,
    active: true,
    createdAt: pastIso,
    updatedAt: pastIso,
  },
  {
    id: 'c2',
    restaurantId: 'r1',
    code: 'EXPIRED10',
    discountType: 'fixed',
    discountValue: 100,
    minOrderValue: 100,
    scope: 'all',
    usageLimit: 10,
    usedCount: 0,
    expiresAt: pastIso,
    active: true,
    createdAt: pastIso,
    updatedAt: pastIso,
  },
  {
    id: 'c3',
    restaurantId: 'r1',
    code: 'MAXEDOUT',
    discountType: 'fixed',
    discountValue: 50,
    minOrderValue: 100,
    scope: 'all',
    usageLimit: 5,
    usedCount: 5,
    expiresAt: futureIso,
    active: true,
    createdAt: pastIso,
    updatedAt: pastIso,
  },
  {
    id: 'c4',
    restaurantId: 'r1',
    code: 'MAINS100',
    discountType: 'fixed',
    discountValue: 100,
    minOrderValue: 300,
    scope: 'category',
    targetId: 'c-mains',
    usageLimit: 50,
    usedCount: 0,
    expiresAt: futureIso,
    active: true,
    createdAt: pastIso,
    updatedAt: pastIso,
  },
];

test('slugifyRestaurantName produces URL-safe lowercase slugs', () => {
  assert.equal(slugifyRestaurantName('Cafe Bliss & Bakery!'), 'cafe-bliss-bakery');
  assert.equal(slugifyRestaurantName('  Harbor   House  '), 'harbor-house');
});

test('buildQrTargetPath generates permanent URLs for all 4 QR types', () => {
  assert.equal(buildQrTargetPath({ slug: 'cafe-bliss', type: 'restaurant' }), '/r/cafe-bliss');
  assert.equal(
    buildQrTargetPath({ slug: 'cafe-bliss', type: 'table', tableNumber: 'T-03' }),
    '/r/cafe-bliss?table=T-03'
  );
  assert.equal(
    buildQrTargetPath({ slug: 'cafe-bliss', type: 'category', categoryId: 'cat-mains' }),
    '/r/cafe-bliss?category=cat-mains'
  );
  assert.equal(
    buildQrTargetPath({ slug: 'cafe-bliss', type: 'promo', promoCode: 'BLISS15' }),
    '/r/cafe-bliss?promo=BLISS15'
  );
});

test('calculateOrderItems computes canonical discounted price, variants, add-ons, and skips unavailable items', () => {
  const result = calculateOrderItems(
    [
      { itemId: 'm1', variantId: 'v-lg', addonIds: ['a-ch'], quantity: 2 },
      { itemId: 'm2', addonIds: [], quantity: 3 },
    ],
    sampleMenu
  );
  assert.equal(result.items.length, 1);
  // (450 discounted + 150 large + 50 cheese) * 2 = 1300
  assert.equal(result.subtotal, 1300);
});

test('validateAndApplyCoupon enforces caps, expiry, usage limits, and category scope', () => {
  const { items, subtotal } = calculateOrderItems(
    [{ itemId: 'm1', variantId: 'v-lg', addonIds: ['a-ch'], quantity: 2 }],
    sampleMenu
  );

  // 20% of 1300 = 260, capped at maxDiscount 200
  const ok = validateAndApplyCoupon({ code: 'save20', coupons, items, subtotal });
  assert.equal(ok.valid, true);
  assert.equal(ok.discountAmount, 200);

  const expired = validateAndApplyCoupon({ code: 'EXPIRED10', coupons, items, subtotal });
  assert.equal(expired.valid, false);

  const maxed = validateAndApplyCoupon({ code: 'MAXEDOUT', coupons, items, subtotal });
  assert.equal(maxed.valid, false);

  const scoped = validateAndApplyCoupon({ code: 'MAINS100', coupons, items, subtotal });
  assert.equal(scoped.valid, true);
  assert.equal(scoped.discountAmount, 100);
});

test('canTransitionOrderStatus locks terminal completed and cancelled states', () => {
  assert.equal(canTransitionOrderStatus('new', 'accepted'), true);
  assert.equal(canTransitionOrderStatus('preparing', 'ready'), true);
  assert.equal(canTransitionOrderStatus('ready', 'completed'), true);
  assert.equal(canTransitionOrderStatus('completed', 'preparing'), false);
  assert.equal(canTransitionOrderStatus('cancelled', 'new'), false);
});

test('canAddMenuItemUnderPlan enforces Basic 50-item cap', () => {
  assert.equal(canAddMenuItemUnderPlan('basic', 49), true);
  assert.equal(canAddMenuItemUnderPlan('basic', 50), false);
  assert.equal(canAddMenuItemUnderPlan('professional', 250), true);
});

test('isSafeImageUrl blocks javascript: and data: schemes', () => {
  assert.equal(isSafeImageUrl('https://example.com/photo.jpg'), true);
  assert.equal(isSafeImageUrl('/src/assets/images/hero.jpg'), true);
  assert.equal(isSafeImageUrl('javascript:alert(1)'), false);
  assert.equal(isSafeImageUrl('data:text/html,<script>alert(1)</script>'), false);
});

test('parseLocation routes public menus, order tracking, demo, onboarding, and admin', () => {
  assert.equal(parseLocation('/r/cafe-bliss', '?table=T-03').view, 'public_menu');
  assert.equal(parseLocation('/r/cafe-bliss/order/ord_123', '').view, 'order_tracking');
  assert.equal(parseLocation('/demo/dashboard', '').view, 'demo_dashboard');
  assert.equal(parseLocation('/onboarding', '').view, 'onboarding');
  assert.equal(parseLocation('/admin', '').view, 'admin');
});
