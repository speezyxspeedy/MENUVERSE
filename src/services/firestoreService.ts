import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  SUPER_ADMIN_EMAIL,
} from '../firebase';
import {
  calculateOrderItems,
  generateOrderNumber,
  validateAndApplyCoupon,
} from '../lib/pricing';
import {
  ActivityLog,
  CartSelection,
  CouponRecord,
  MenuCategory,
  MenuItem,
  OrderRecord,
  OrderStatus,
  PaymentMethod,
  PaymentRecord,
  PaymentStatus,
  PlanId,
  QrCodeRecord,
  QrScanEvent,
  QrType,
  Restaurant,
  RestaurantStatus,
  RestaurantTable,
  ReviewRecord,
  SAAS_PLANS,
  UserProfile,
} from '../types/menuverse';

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (val instanceof Date) {
    return val.toISOString();
  }
  if (typeof val === 'string') {
    return val;
  }
  return new Date().toISOString();
}

function normalizeDoc<T>(id: string, raw: Record<string, unknown>): T {
  const out: Record<string, unknown> = { ...raw, id };
  if ('createdAt' in out) out.createdAt = tsToIso(out.createdAt);
  if ('updatedAt' in out) out.updatedAt = tsToIso(out.updatedAt);
  if ('expiresAt' in out) out.expiresAt = tsToIso(out.expiresAt);
  return out as T;
}

export function makeId(prefix = 'id'): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 14) + Date.now().toString(36);
  return `${prefix}_${rand}`;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) clean[k] = v;
  }
  return clean as Partial<T>;
}

// ------------------------------------------------------------------
// User Profiles & Activity Logs
// ------------------------------------------------------------------
export async function syncUserProfile(): Promise<UserProfile | null> {
  const user = auth.currentUser;
  if (!user) return null;
  const userRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(userRef);
    const isAdminEmail =
      user.emailVerified && user.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
    if (!snap.exists()) {
      const payload = {
        uid: user.uid,
        displayName: (user.displayName || user.email?.split('@')[0] || 'Restaurant Owner').slice(
          0,
          120
        ),
        email: (user.email || 'unknown@menuverse.local').slice(0, 160),
        role: 'owner' as const,
        photoURL: user.photoURL || '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(userRef, payload);
      return {
        ...payload,
        role: isAdminEmail ? 'super_admin' : 'owner',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }
    const existing = normalizeDoc<UserProfile>(snap.id, snap.data());
    return {
      ...existing,
      role: isAdminEmail ? 'super_admin' : existing.role,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function logActivity(params: {
  action: string;
  targetType: string;
  targetId?: string;
  restaurantId?: string;
  summary: string;
  asAdmin?: boolean;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const logId = makeId('log');
  try {
    await setDoc(
      doc(db, 'activityLogs', logId),
      stripUndefined({
        actorId: user.uid,
        actorRole: params.asAdmin ? 'super_admin' : 'owner',
        action: params.action.slice(0, 80),
        targetType: params.targetType.slice(0, 40),
        targetId: params.targetId?.slice(0, 128),
        restaurantId: params.restaurantId?.slice(0, 128),
        summary: params.summary.slice(0, 240),
        createdAt: serverTimestamp(),
      })
    );
  } catch (error) {
    console.warn('Activity log skipped:', error);
  }
}

// ------------------------------------------------------------------
// Slugs & Restaurants
// ------------------------------------------------------------------
export async function checkSlugAvailable(slug: string): Promise<boolean> {
  if (slug === 'cafe-bliss') return false;
  try {
    const snap = await getDoc(doc(db, 'slugs', slug));
    return !snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `slugs/${slug}`);
  }
}

export async function getRestaurantBySlug(slug: string): Promise<Restaurant | null> {
  try {
    const slugSnap = await getDoc(doc(db, 'slugs', slug));
    if (!slugSnap.exists()) return null;
    const restaurantId = slugSnap.data().restaurantId as string;
    const restSnap = await getDoc(doc(db, 'restaurants', restaurantId));
    if (!restSnap.exists()) return null;
    return normalizeDoc<Restaurant>(restSnap.id, restSnap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `slugs/${slug}`);
  }
}

export async function listOwnerRestaurants(ownerId: string): Promise<Restaurant[]> {
  try {
    const q = query(
      collection(db, 'restaurants'),
      where('ownerId', '==', ownerId),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => normalizeDoc<Restaurant>(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'restaurants');
  }
}

export async function listPublishedRestaurants(): Promise<Restaurant[]> {
  try {
    const q = query(
      collection(db, 'restaurants'),
      where('published', '==', true),
      where('status', '==', 'active'),
      limit(12)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => normalizeDoc<Restaurant>(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'restaurants');
  }
}

export async function createRestaurantAtomic(
  data: Omit<Restaurant, 'id' | 'ownerId' | 'status' | 'isDemo' | 'createdAt' | 'updatedAt'>
): Promise<Restaurant> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in first.');
  if (data.slug === 'cafe-bliss') {
    throw new Error('The slug "cafe-bliss" is reserved for the demo restaurant.');
  }

  const restaurantId = makeId('rest');
  const restRef = doc(db, 'restaurants', restaurantId);
  const slugRef = doc(db, 'slugs', data.slug);

  try {
    await runTransaction(db, async (tx) => {
      const existingSlug = await tx.get(slugRef);
      if (existingSlug.exists()) {
        throw new Error('This restaurant URL slug is already taken. Try another name.');
      }

      tx.set(slugRef, {
        slug: data.slug,
        restaurantId,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
      });

      tx.set(
        restRef,
        stripUndefined({
          id: restaurantId,
          ownerId: user.uid,
          name: data.name.slice(0, 100),
          slug: data.slug,
          businessType: data.businessType.slice(0, 60),
          description: (data.description || '').slice(0, 500),
          logoUrl: (data.logoUrl || '').slice(0, 600),
          coverUrl: (data.coverUrl || '').slice(0, 600),
          address: (data.address || '').slice(0, 240),
          phone: (data.phone || '').slice(0, 32),
          openingTime: (data.openingTime || '08:30').slice(0, 16),
          closingTime: (data.closingTime || '22:30').slice(0, 16),
          brandColor: data.brandColor,
          theme: data.theme,
          currency: data.currency,
          published: data.published,
          status: 'active',
          planId: data.planId,
          subscriptionStatus: data.subscriptionStatus,
          isDemo: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    });

    await logActivity({
      action: 'restaurant.created',
      targetType: 'restaurant',
      targetId: restaurantId,
      restaurantId,
      summary: `Created restaurant "${data.name}" (/${data.slug})`,
    });

    return {
      ...data,
      id: restaurantId,
      ownerId: user.uid,
      status: 'active',
      isDemo: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    if (error instanceof Error && error.message.includes('already taken')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, `restaurants/${restaurantId}`);
  }
}

export async function updateRestaurant(
  restaurantId: string,
  patch: Partial<Restaurant>
): Promise<void> {
  try {
    const allowed: Record<string, unknown> = {};
    const keys: (keyof Restaurant)[] = [
      'name',
      'businessType',
      'description',
      'logoUrl',
      'coverUrl',
      'address',
      'phone',
      'openingTime',
      'closingTime',
      'brandColor',
      'theme',
      'currency',
      'published',
      'planId',
      'subscriptionStatus',
    ];
    for (const k of keys) {
      if (k in patch && patch[k] !== undefined) allowed[k] = patch[k];
    }
    await updateDoc(doc(db, 'restaurants', restaurantId), {
      ...allowed,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `restaurants/${restaurantId}`);
  }
}

// ------------------------------------------------------------------
// Categories & Menu Items
// ------------------------------------------------------------------
export async function listCategories(restaurantId: string): Promise<MenuCategory[]> {
  try {
    const q = query(
      collection(db, 'restaurants', restaurantId, 'categories'),
      orderBy('sortOrder', 'asc'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => normalizeDoc<MenuCategory>(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `restaurants/${restaurantId}/categories`);
  }
}

export async function saveCategory(
  restaurantId: string,
  cat: Omit<MenuCategory, 'id' | 'restaurantId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<MenuCategory> {
  const id = existingId || makeId('cat');
  const ref = doc(db, 'restaurants', restaurantId, 'categories', id);
  try {
    if (existingId) {
      await updateDoc(ref, {
        name: cat.name.slice(0, 80),
        description: (cat.description || '').slice(0, 240),
        sortOrder: cat.sortOrder,
        enabled: cat.enabled,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        restaurantId,
        name: cat.name.slice(0, 80),
        description: (cat.description || '').slice(0, 240),
        sortOrder: cat.sortOrder,
        enabled: cat.enabled,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return {
      ...cat,
      id,
      restaurantId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, ref.path);
  }
}

export async function deleteCategory(restaurantId: string, categoryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'restaurants', restaurantId, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `restaurants/${restaurantId}/categories/${categoryId}`
    );
  }
}

export async function listMenuItems(restaurantId: string): Promise<MenuItem[]> {
  try {
    const q = query(collection(db, 'restaurants', restaurantId, 'menuItems'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => normalizeDoc<MenuItem>(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `restaurants/${restaurantId}/menuItems`);
  }
}

export async function saveMenuItem(
  restaurantId: string,
  item: Omit<MenuItem, 'id' | 'restaurantId' | 'views' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<MenuItem> {
  const id = existingId || makeId('item');
  const ref = doc(db, 'restaurants', restaurantId, 'menuItems', id);
  const payload = stripUndefined({
    categoryId: item.categoryId,
    name: item.name.slice(0, 120),
    description: (item.description || '').slice(0, 400),
    price: item.price,
    discountedPrice:
      typeof item.discountedPrice === 'number' && item.discountedPrice >= 0
        ? item.discountedPrice
        : undefined,
    imageUrl: (item.imageUrl || '').slice(0, 600),
    isVeg: item.isVeg,
    isBestseller: item.isBestseller,
    isFeatured: item.isFeatured,
    available: item.available,
    prepTimeMins: item.prepTimeMins,
    variants: item.variants.slice(0, 12),
    addons: item.addons.slice(0, 15),
    updatedAt: serverTimestamp(),
  });
  try {
    if (existingId) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        restaurantId,
        ...payload,
        views: 0,
        createdAt: serverTimestamp(),
      });
    }
    return {
      ...item,
      id,
      restaurantId,
      views: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, ref.path);
  }
}

export async function deleteMenuItem(restaurantId: string, itemId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'restaurants', restaurantId, 'menuItems', itemId));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `restaurants/${restaurantId}/menuItems/${itemId}`
    );
  }
}

export async function incrementDishView(restaurantId: string, itemId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'restaurants', restaurantId, 'menuItems', itemId), {
      views: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking view telemetry
  }
}

// ------------------------------------------------------------------
// Tables & QR Codes
// ------------------------------------------------------------------
export async function listTables(restaurantId: string): Promise<RestaurantTable[]> {
  try {
    const q = query(collection(db, 'restaurants', restaurantId, 'tables'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => normalizeDoc<RestaurantTable>(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `restaurants/${restaurantId}/tables`);
  }
}

export async function saveTable(
  restaurantId: string,
  table: Omit<RestaurantTable, 'id' | 'restaurantId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<RestaurantTable> {
  const id = existingId || makeId('tbl');
  const ref = doc(db, 'restaurants', restaurantId, 'tables', id);
  const payload = {
    number: table.number.slice(0, 24),
    label: (table.label || '').slice(0, 80),
    capacity: table.capacity,
    tableType: table.tableType,
    status: table.status,
    updatedAt: serverTimestamp(),
  };
  try {
    if (existingId) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        restaurantId,
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return {
      ...table,
      id,
      restaurantId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, ref.path);
  }
}

export async function deleteTable(restaurantId: string, tableId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'restaurants', restaurantId, 'tables', tableId));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `restaurants/${restaurantId}/tables/${tableId}`
    );
  }
}

export async function listQrCodes(restaurantId: string): Promise<QrCodeRecord[]> {
  try {
    const q = query(collection(db, 'restaurants', restaurantId, 'qrCodes'), limit(120));
    const snap = await getDocs(q);
    return snap.docs.map((d) => normalizeDoc<QrCodeRecord>(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `restaurants/${restaurantId}/qrCodes`);
  }
}

export async function saveQrCode(
  restaurantId: string,
  qr: Omit<QrCodeRecord, 'id' | 'restaurantId' | 'scanCount' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<QrCodeRecord> {
  const id = existingId || makeId('qr');
  const ref = doc(db, 'restaurants', restaurantId, 'qrCodes', id);
  const payload = stripUndefined({
    type: qr.type,
    label: qr.label.slice(0, 80),
    targetPath: qr.targetPath.slice(0, 260),
    tableId: qr.tableId,
    categoryId: qr.categoryId,
    fgColor: qr.fgColor,
    bgColor: qr.bgColor,
    eyeStyle: qr.eyeStyle,
    frameStyle: qr.frameStyle,
    ctaText: qr.ctaText.slice(0, 60),
    showLogo: qr.showLogo,
    active: qr.active,
    updatedAt: serverTimestamp(),
  });
  try {
    if (existingId) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        restaurantId,
        ...payload,
        scanCount: 0,
        createdAt: serverTimestamp(),
      });
    }
    return {
      ...qr,
      id,
      restaurantId,
      scanCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, ref.path);
  }
}

export async function deleteQrCode(restaurantId: string, qrId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'restaurants', restaurantId, 'qrCodes', qrId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `restaurants/${restaurantId}/qrCodes/${qrId}`);
  }
}

export async function recordQrScan(params: {
  restaurantId: string;
  qrId?: string;
  tableNumber?: string;
  type: QrType;
}): Promise<void> {
  const sessionKey = `sess_${Math.random().toString(36).slice(2, 12)}`;
  const scanId = makeId('scan');
  try {
    const batch = writeBatch(db);
    batch.set(
      doc(db, 'restaurants', params.restaurantId, 'qrScans', scanId),
      stripUndefined({
        restaurantId: params.restaurantId,
        qrId: params.qrId,
        tableNumber: params.tableNumber?.slice(0, 24),
        type: params.type,
        sessionKey,
        createdAt: serverTimestamp(),
      })
    );
    if (params.qrId) {
      batch.update(doc(db, 'restaurants', params.restaurantId, 'qrCodes', params.qrId), {
        scanCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch {
    // Aggregate scan event should never block customer menu browsing
  }
}

export async function listQrScans(restaurantId: string): Promise<QrScanEvent[]> {
  try {
    const q = query(
      collection(db, 'restaurants', restaurantId, 'qrScans'),
      orderBy('createdAt', 'desc'),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => normalizeDoc<QrScanEvent>(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `restaurants/${restaurantId}/qrScans`);
  }
}

// ------------------------------------------------------------------
// Orders (Canonical Server-Verified Calculation & Live Sync)
// ------------------------------------------------------------------
export async function placeCustomerOrder(params: {
  restaurantId: string;
  selections: CartSelection[];
  tableNumber?: string;
  customerName?: string;
  customerPhone?: string;
  couponCode?: string;
  specialInstructions?: string;
  paymentMethod: PaymentMethod;
}): Promise<OrderRecord> {
  const orderId = makeId('ord');
  const orderNumber = generateOrderNumber();

  // Fetch authoritative menu prices & active coupons from Firestore
  const [menuItems, coupons] = await Promise.all([
    listMenuItems(params.restaurantId),
    listCoupons(params.restaurantId),
  ]);

  const { items, subtotal } = calculateOrderItems(params.selections, menuItems);
  if (items.length === 0 || subtotal <= 0) {
    throw new Error('Your cart has no available items to order.');
  }

  let discountAmount = 0;
  let appliedCouponId: string | undefined;
  let appliedCouponCode: string | undefined;

  if (params.couponCode?.trim()) {
    const check = validateAndApplyCoupon({
      code: params.couponCode,
      coupons,
      items,
      subtotal,
    });
    if (!check.valid) {
      throw new Error(check.reason || 'Invalid coupon code.');
    }
    discountAmount = check.discountAmount;
    appliedCouponId = check.coupon?.id;
    appliedCouponCode = check.coupon?.code;
  }

  const total = Math.max(0, Math.round((subtotal - discountAmount) * 100) / 100);
  const orderRef = doc(db, 'restaurants', params.restaurantId, 'orders', orderId);

  try {
    await runTransaction(db, async (tx) => {
      if (appliedCouponId) {
        const cpnRef = doc(db, 'restaurants', params.restaurantId, 'coupons', appliedCouponId);
        const cpnSnap = await tx.get(cpnRef);
        if (!cpnSnap.exists()) throw new Error('Coupon is no longer available.');
        const cData = cpnSnap.data();
        if (!cData.active || cData.usedCount >= cData.usageLimit) {
          throw new Error('Coupon limit has been reached.');
        }
        tx.update(cpnRef, {
          usedCount: increment(1),
          updatedAt: serverTimestamp(),
        });
      }

      tx.set(
        orderRef,
        stripUndefined({
          restaurantId: params.restaurantId,
          orderNumber,
          tableNumber: params.tableNumber?.trim().slice(0, 24) || undefined,
          customerName: params.customerName?.trim().slice(0, 80) || undefined,
          customerPhone: params.customerPhone?.trim().slice(0, 24) || undefined,
          items,
          subtotal,
          discountAmount,
          total,
          couponCode: appliedCouponCode,
          specialInstructions: params.specialInstructions?.trim().slice(0, 300) || undefined,
          paymentMethod: params.paymentMethod,
          paymentStatus: 'unpaid',
          status: 'new',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    });

    return {
      id: orderId,
      restaurantId: params.restaurantId,
      orderNumber,
      tableNumber: params.tableNumber?.trim() || undefined,
      customerName: params.customerName?.trim() || undefined,
      customerPhone: params.customerPhone?.trim() || undefined,
      items,
      subtotal,
      discountAmount,
      total,
      couponCode: appliedCouponCode,
      specialInstructions: params.specialInstructions?.trim() || undefined,
      paymentMethod: params.paymentMethod,
      paymentStatus: 'unpaid',
      status: 'new',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, orderRef.path);
  }
}

export function subscribeRestaurantOrders(
  restaurantId: string,
  onData: (orders: OrderRecord[]) => void,
  onError?: (err: unknown) => void
) {
  const path = `restaurants/${restaurantId}/orders`;
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => normalizeDoc<OrderRecord>(d.id, d.data())));
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeSingleOrder(
  restaurantId: string,
  orderId: string,
  onData: (order: OrderRecord | null) => void
) {
  const path = `restaurants/${restaurantId}/orders/${orderId}`;
  return onSnapshot(
    doc(db, path),
    (snap) => {
      onData(snap.exists() ? normalizeDoc<OrderRecord>(snap.id, snap.data()) : null);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function updateOrderStatus(
  restaurantId: string,
  orderId: string,
  status: OrderStatus,
  paymentStatus?: PaymentStatus
): Promise<void> {
  const path = `restaurants/${restaurantId}/orders/${orderId}`;
  try {
    const patch: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };
    if (paymentStatus) patch.paymentStatus = paymentStatus;
    await updateDoc(doc(db, path), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ------------------------------------------------------------------
// Coupons & Reviews
// ------------------------------------------------------------------
export async function listCoupons(restaurantId: string): Promise<CouponRecord[]> {
  try {
    const q = query(collection(db, 'restaurants', restaurantId, 'coupons'), limit(80));
    const snap = await getDocs(q);
    return snap.docs.map((d) => normalizeDoc<CouponRecord>(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `restaurants/${restaurantId}/coupons`);
  }
}

export async function saveCoupon(
  restaurantId: string,
  coupon: Omit<CouponRecord, 'id' | 'restaurantId' | 'usedCount' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<CouponRecord> {
  const id = existingId || makeId('cpn');
  const ref = doc(db, 'restaurants', restaurantId, 'coupons', id);
  const expDate =
    coupon.expiresAt instanceof Date ? coupon.expiresAt : new Date(coupon.expiresAt);
  const payload = stripUndefined({
    code: coupon.code.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32),
    description: (coupon.description || '').slice(0, 180),
    discountType: coupon.discountType,
    discountValue: coupon.discountValue,
    minOrderValue: coupon.minOrderValue,
    maxDiscount:
      typeof coupon.maxDiscount === 'number' && coupon.maxDiscount > 0
        ? coupon.maxDiscount
        : undefined,
    scope: coupon.scope,
    targetId: coupon.targetId || undefined,
    usageLimit: coupon.usageLimit,
    expiresAt: Timestamp.fromDate(expDate),
    active: coupon.active,
    updatedAt: serverTimestamp(),
  });
  try {
    if (existingId) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        restaurantId,
        ...payload,
        usedCount: 0,
        createdAt: serverTimestamp(),
      });
    }
    return {
      ...coupon,
      id,
      restaurantId,
      code: String(payload.code),
      usedCount: 0,
      expiresAt: expDate.toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, ref.path);
  }
}

export async function deleteCoupon(restaurantId: string, couponId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'restaurants', restaurantId, 'coupons', couponId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `restaurants/${restaurantId}/coupons/${couponId}`);
  }
}

export async function listReviews(restaurantId: string): Promise<ReviewRecord[]> {
  try {
    const q = query(
      collection(db, 'restaurants', restaurantId, 'reviews'),
      orderBy('createdAt', 'desc'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => normalizeDoc<ReviewRecord>(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `restaurants/${restaurantId}/reviews`);
  }
}

export async function submitReview(
  restaurantId: string,
  review: { customerName: string; rating: number; comment: string }
): Promise<ReviewRecord> {
  const id = makeId('rev');
  const ref = doc(db, 'restaurants', restaurantId, 'reviews', id);
  try {
    await setDoc(ref, {
      restaurantId,
      customerName: review.customerName.trim().slice(0, 80) || 'Guest',
      rating: Math.max(1, Math.min(5, Math.round(review.rating))),
      comment: review.comment.trim().slice(0, 400),
      createdAt: serverTimestamp(),
    });
    return {
      id,
      restaurantId,
      ...review,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, ref.path);
  }
}

// ------------------------------------------------------------------
// Billing & Simulated Plan Upgrades
// ------------------------------------------------------------------
export async function listPayments(restaurantId: string): Promise<PaymentRecord[]> {
  try {
    const q = query(
      collection(db, 'restaurants', restaurantId, 'payments'),
      orderBy('createdAt', 'desc'),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => normalizeDoc<PaymentRecord>(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `restaurants/${restaurantId}/payments`);
  }
}

export async function simulatePlanUpgrade(
  restaurantId: string,
  planId: PlanId
): Promise<PaymentRecord> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required.');
  const plan = SAAS_PLANS[planId];
  const paymentId = makeId('pay');
  const reference = `SIM-${Date.now().toString(36).toUpperCase()}`;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'restaurants', restaurantId), {
      planId,
      subscriptionStatus: 'active',
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'restaurants', restaurantId, 'payments', paymentId), {
      restaurantId,
      ownerId: user.uid,
      planId,
      amount: plan.priceMonthlyInr,
      currency: 'INR',
      status: 'simulated_paid',
      reference,
      note: 'Simulated development transaction — no real charge performed',
      createdAt: serverTimestamp(),
    });
    await batch.commit();

    await logActivity({
      action: 'subscription.updated',
      targetType: 'restaurant',
      targetId: restaurantId,
      restaurantId,
      summary: `Switched plan to ${plan.name} (simulated payment ${reference})`,
    });

    return {
      id: paymentId,
      restaurantId,
      ownerId: user.uid,
      planId,
      amount: plan.priceMonthlyInr,
      currency: 'INR',
      status: 'simulated_paid',
      reference,
      note: 'Simulated development transaction — no real charge performed',
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `restaurants/${restaurantId}/payments`);
  }
}

// ------------------------------------------------------------------
// Super Admin Platform Operations
// ------------------------------------------------------------------
export async function adminListAllRestaurants(): Promise<Restaurant[]> {
  try {
    const q = query(collection(db, 'restaurants'), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => normalizeDoc<Restaurant>(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'restaurants');
  }
}

export async function adminUpdateRestaurantStatus(
  restaurantId: string,
  status: RestaurantStatus
): Promise<void> {
  try {
    await updateDoc(doc(db, 'restaurants', restaurantId), {
      status,
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      action: `restaurant.${status}`,
      targetType: 'restaurant',
      targetId: restaurantId,
      restaurantId,
      summary: `Admin set restaurant status to ${status}`,
      asAdmin: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `restaurants/${restaurantId}`);
  }
}

export async function adminListActivityLogs(): Promise<ActivityLog[]> {
  try {
    const q = query(
      collection(db, 'activityLogs'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => normalizeDoc<ActivityLog>(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'activityLogs');
  }
}
