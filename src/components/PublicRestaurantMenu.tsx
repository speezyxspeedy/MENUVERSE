import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  MapPin,
  Minus,
  Phone,
  Plus,
  Search,
  ShoppingBag,
  Star,
  X,
} from 'lucide-react';
import {
  DEMO_CATEGORIES,
  DEMO_COUPONS,
  DEMO_MENU_ITEMS,
  DEMO_RESTAURANT,
  DEMO_REVIEWS,
  IMG_HERO,
} from '../data/demoCafeBliss';
import {
  calculateOrderItems,
  formatMoney,
  getEffectiveItemPrice,
  isRestaurantOpenNow,
  validateAndApplyCoupon,
} from '../lib/pricing';
import {
  getRestaurantBySlug,
  incrementDishView,
  listCategories,
  listCoupons,
  listMenuItems,
  listReviews,
  makeId,
  placeCustomerOrder,
  recordQrScan,
  submitReview,
} from '../services/firestoreService';
import {
  CartSelection,
  CouponRecord,
  MenuCategory,
  MenuItem,
  OrderRecord,
  PaymentMethod,
  Restaurant,
  RestaurantTheme,
  ReviewRecord,
} from '../types/menuverse';
import { SafeImage } from './SafeImage';

interface PublicRestaurantMenuProps {
  slug: string;
  search: URLSearchParams;
  onNavigate: (to: string) => void;
  demoState?: {
    restaurant: Restaurant;
    categories: MenuCategory[];
    menuItems: MenuItem[];
    coupons: CouponRecord[];
    reviews: ReviewRecord[];
    onPlaceDemoOrder: (order: OrderRecord) => void;
    onAddDemoReview: (review: ReviewRecord) => void;
  };
}

function getThemeClasses(theme: RestaurantTheme) {
  switch (theme) {
    case 'dark':
      return {
        page: 'bg-[#0A0A0C] text-zinc-100',
        surface: 'bg-[#141417] border-zinc-800',
        subtle: 'text-zinc-400',
        headingFont: 'var(--font-display)',
        divider: 'border-zinc-800',
        input: 'bg-[#141417] border-zinc-700 text-zinc-100 placeholder:text-zinc-500',
        modal: 'bg-[#141417] text-zinc-100 border-zinc-800',
      };
    case 'cafe':
      return {
        page: 'bg-[#F7F4EF] text-[#29211C]',
        surface: 'bg-white border-[#E5DDD3]',
        subtle: 'text-[#6B5D52]',
        headingFont: 'var(--font-serif-cafe)',
        divider: 'border-[#E5DDD3]',
        input: 'bg-white border-[#D9CFC3] text-[#29211C] placeholder:text-[#8E7F73]',
        modal: 'bg-[#FAF8F4] text-[#29211C] border-[#E5DDD3]',
      };
    case 'classic':
      return {
        page: 'bg-[#FAF8F4] text-[#1F1B18]',
        surface: 'bg-white border-[#DDD6CB]',
        subtle: 'text-[#635A52]',
        headingFont: 'var(--font-serif-classic)',
        divider: 'border-[#DDD6CB]',
        input: 'bg-white border-[#CFC6B8] text-[#1F1B18] placeholder:text-[#8C8177]',
        modal: 'bg-[#FAF8F4] text-[#1F1B18] border-[#DDD6CB]',
      };
    case 'fine_dining':
      return {
        page: 'bg-[#111214] text-[#F5F2EB]',
        surface: 'bg-[#181A1E] border-[#2C2F36]',
        subtle: 'text-[#B5AEA0]',
        headingFont: 'var(--font-serif-classic)',
        divider: 'border-[#2C2F36]',
        input: 'bg-[#181A1E] border-[#3A3E47] text-[#F5F2EB] placeholder:text-[#7D786E]',
        modal: 'bg-[#181A1E] text-[#F5F2EB] border-[#2C2F36]',
      };
    default:
      return {
        page: 'bg-white text-zinc-900',
        surface: 'bg-white border-zinc-200',
        subtle: 'text-zinc-500',
        headingFont: 'var(--font-display)',
        divider: 'border-zinc-200',
        input: 'bg-white border-zinc-300 text-zinc-900 placeholder:text-zinc-400',
        modal: 'bg-white text-zinc-900 border-zinc-200',
      };
  }
}

export const PublicRestaurantMenu: React.FC<PublicRestaurantMenuProps> = ({
  slug,
  search,
  onNavigate,
  demoState,
}) => {
  const isDemo = slug === 'cafe-bliss';
  const queryTable = search.get('table') || '';
  const queryCategory = search.get('category') || 'all';
  const queryPromo = search.get('promo') || '';
  const queryTheme = search.get('theme') as RestaurantTheme | null;

  const [loading, setLoading] = useState(!isDemo);
  const [notFound, setNotFound] = useState(false);
  const [restaurant, setRestaurant] = useState<Restaurant | null>(
    isDemo ? demoState?.restaurant || DEMO_RESTAURANT : null
  );
  const [categories, setCategories] = useState<MenuCategory[]>(
    isDemo ? demoState?.categories || DEMO_CATEGORIES : []
  );
  const [menuItems, setMenuItems] = useState<MenuItem[]>(
    isDemo ? demoState?.menuItems || DEMO_MENU_ITEMS : []
  );
  const [coupons, setCoupons] = useState<CouponRecord[]>(
    isDemo ? demoState?.coupons || DEMO_COUPONS : []
  );
  const [reviews, setReviews] = useState<ReviewRecord[]>(
    isDemo ? demoState?.reviews || DEMO_REVIEWS : []
  );

  const [activeCategory, setActiveCategory] = useState<string>(queryCategory);
  const [searchQuery, setSearchQuery] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [selectedDish, setSelectedDish] = useState<MenuItem | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState<string | undefined>();
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [modalQty, setModalQty] = useState(1);
  const [modalNotes, setModalNotes] = useState('');

  const [cart, setCart] = useState<CartSelection[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [tableNumber, setTableNumber] = useState(queryTable);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pay_at_counter');
  const [couponInput, setCouponInput] = useState(queryPromo);
  const [appliedCouponCode, setAppliedCouponCode] = useState('');
  const [couponFeedback, setCouponFeedback] = useState<string | null>(null);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);

  const [reviewName, setReviewName] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitted, setReviewSubmitted] = useState(false);

  useEffect(() => {
    if (isDemo) {
      setRestaurant(demoState?.restaurant || DEMO_RESTAURANT);
      setCategories(demoState?.categories || DEMO_CATEGORIES);
      setMenuItems(demoState?.menuItems || DEMO_MENU_ITEMS);
      setCoupons(demoState?.coupons || DEMO_COUPONS);
      setReviews(demoState?.reviews || DEMO_REVIEWS);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setNotFound(false);

    (async () => {
      try {
        const rest = await getRestaurantBySlug(slug);
        if (!rest || !rest.published || rest.status !== 'active') {
          if (!cancelled) {
            setNotFound(true);
            setLoading(false);
          }
          return;
        }
        const [cats, items, cpns, revs] = await Promise.all([
          listCategories(rest.id),
          listMenuItems(rest.id),
          listCoupons(rest.id),
          listReviews(rest.id),
        ]);
        if (cancelled) return;
        setRestaurant(rest);
        setCategories(cats.filter((c) => c.enabled));
        setMenuItems(items);
        setCoupons(cpns);
        setReviews(revs);
        setLoading(false);

        // Privacy-conscious aggregate scan record
        recordQrScan({
          restaurantId: rest.id,
          type: queryTable ? 'table' : queryCategory !== 'all' ? 'category' : queryPromo ? 'promo' : 'restaurant',
          tableNumber: queryTable || undefined,
        });
      } catch {
        if (!cancelled) {
          setNotFound(true);
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [slug, isDemo, demoState, queryTable, queryCategory, queryPromo]);

  const effectiveTheme: RestaurantTheme =
    (queryTheme && ['minimal', 'dark', 'cafe', 'classic', 'fine_dining'].includes(queryTheme)
      ? queryTheme
      : restaurant?.theme) || 'minimal';
  const tc = getThemeClasses(effectiveTheme);
  const accentColor =
    effectiveTheme === 'fine_dining'
      ? '#C6A46C'
      : restaurant?.brandColor || '#0F766E';

  const visibleCategories = useMemo(
    () => categories.filter((c) => c.enabled).sort((a, b) => a.sortOrder - b.sortOrder),
    [categories]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (activeCategory !== 'all' && item.categoryId !== activeCategory) return false;
      if (vegOnly && !item.isVeg) return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !(item.description || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [menuItems, activeCategory, vegOnly, searchQuery]);

  const cartSummary = useMemo(() => {
    const calc = calculateOrderItems(cart, menuItems);
    const couponCheck = appliedCouponCode
      ? validateAndApplyCoupon({
          code: appliedCouponCode,
          coupons,
          items: calc.items,
          subtotal: calc.subtotal,
        })
      : { valid: false, discountAmount: 0 };
    const discountAmount = couponCheck.valid ? couponCheck.discountAmount : 0;
    const total = Math.max(0, Math.round((calc.subtotal - discountAmount) * 100) / 100);
    const count = cart.reduce((sum, s) => sum + s.quantity, 0);
    return { ...calc, discountAmount, total, count, couponValid: couponCheck.valid };
  }, [cart, menuItems, coupons, appliedCouponCode]);

  const openDishModal = (dish: MenuItem) => {
    setSelectedDish(dish);
    setSelectedVariantId(dish.variants[0]?.id);
    setSelectedAddonIds([]);
    setModalQty(1);
    setModalNotes('');
    if (!isDemo && restaurant) {
      incrementDishView(restaurant.id, dish.id);
    }
  };

  const addSelectedDishToCart = () => {
    if (!selectedDish || !selectedDish.available) return;
    setCart((prev) => {
      const matchIdx = prev.findIndex(
        (p) =>
          p.itemId === selectedDish.id &&
          p.variantId === selectedVariantId &&
          p.addonIds.join(',') === [...selectedAddonIds].sort().join(',') &&
          (p.notes || '') === modalNotes.trim()
      );
      if (matchIdx >= 0) {
        return prev.map((p, idx) =>
          idx === matchIdx ? { ...p, quantity: Math.min(50, p.quantity + modalQty) } : p
        );
      }
      return [
        ...prev,
        {
          itemId: selectedDish.id,
          variantId: selectedVariantId,
          addonIds: [...selectedAddonIds].sort(),
          quantity: modalQty,
          notes: modalNotes.trim(),
        },
      ];
    });
    setSelectedDish(null);
  };

  const quickAddDish = (dish: MenuItem) => {
    if (dish.variants.length > 0 || dish.addons.length > 0) {
      openDishModal(dish);
      return;
    }
    setCart((prev) => {
      const matchIdx = prev.findIndex(
        (p) => p.itemId === dish.id && !p.variantId && p.addonIds.length === 0 && !p.notes
      );
      if (matchIdx >= 0) {
        return prev.map((p, idx) =>
          idx === matchIdx ? { ...p, quantity: Math.min(50, p.quantity + 1) } : p
        );
      }
      return [...prev, { itemId: dish.id, addonIds: [], quantity: 1 }];
    });
  };

  const updateCartQty = (idx: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((c, i) => (i === idx ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  };

  const applyCoupon = () => {
    setCouponFeedback(null);
    const check = validateAndApplyCoupon({
      code: couponInput,
      coupons,
      items: cartSummary.items,
      subtotal: cartSummary.subtotal,
    });
    if (!check.valid) {
      setAppliedCouponCode('');
      setCouponFeedback(check.reason || 'Coupon could not be applied.');
      return;
    }
    setAppliedCouponCode(check.coupon!.code);
    setCouponFeedback(`Applied ${check.coupon!.code} — saved ${formatMoney(check.discountAmount, restaurant?.currency)}`);
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restaurant || cartSummary.items.length === 0) return;
    setOrderError(null);
    setSubmittingOrder(true);
    try {
      if (isDemo) {
        const order: OrderRecord = {
          id: makeId('demo_ord'),
          restaurantId: restaurant.id,
          orderNumber: `MV-${3000 + Math.floor(Math.random() * 6999)}`,
          tableNumber: tableNumber.trim() || undefined,
          customerName: customerName.trim() || undefined,
          customerPhone: customerPhone.trim() || undefined,
          items: cartSummary.items,
          subtotal: cartSummary.subtotal,
          discountAmount: cartSummary.discountAmount,
          total: cartSummary.total,
          couponCode: cartSummary.couponValid ? appliedCouponCode : undefined,
          specialInstructions: specialInstructions.trim() || undefined,
          paymentMethod,
          paymentStatus: 'unpaid',
          status: 'new',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        demoState?.onPlaceDemoOrder(order);
        setCart([]);
        setCartOpen(false);
        onNavigate(`/r/cafe-bliss/order/${order.id}`);
        return;
      }

      const order = await placeCustomerOrder({
        restaurantId: restaurant.id,
        selections: cart,
        tableNumber: tableNumber || undefined,
        customerName: customerName || undefined,
        customerPhone: customerPhone || undefined,
        couponCode: cartSummary.couponValid ? appliedCouponCode : undefined,
        specialInstructions: specialInstructions || undefined,
        paymentMethod,
      });
      setCart([]);
      setCartOpen(false);
      onNavigate(`/r/${restaurant.slug}/order/${order.id}`);
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restaurant || !reviewComment.trim()) return;
    if (isDemo) {
      const next: ReviewRecord = {
        id: makeId('rev'),
        restaurantId: restaurant.id,
        customerName: reviewName.trim() || 'Guest (Demo)',
        rating: reviewRating,
        comment: reviewComment.trim(),
        createdAt: new Date().toISOString(),
      };
      setReviews((prev) => [next, ...prev]);
      demoState?.onAddDemoReview(next);
    } else {
      const created = await submitReview(restaurant.id, {
        customerName: reviewName.trim() || 'Guest',
        rating: reviewRating,
        comment: reviewComment.trim(),
      });
      setReviews((prev) => [created, ...prev]);
    }
    setReviewName('');
    setReviewComment('');
    setReviewRating(5);
    setReviewSubmitted(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 text-sm text-zinc-500">
        Loading digital menu...
      </div>
    );
  }

  if (notFound || !restaurant) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 px-6">
        <div className="max-w-md rounded-xl border border-zinc-200 bg-white p-8 text-center">
          <h1 className="font-display text-2xl font-semibold text-zinc-900">
            Restaurant not found
          </h1>
          <p className="mt-2 text-sm text-zinc-600">
            This digital menu is unpublished or does not exist.
          </p>
          <button
            onClick={() => onNavigate('/')}
            className="mt-6 rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white cursor-pointer"
          >
            Back to MENUVERSE
          </button>
        </div>
      </div>
    );
  }

  const openNow = isRestaurantOpenNow(restaurant.openingTime, restaurant.closingTime);

  return (
    <div className={`min-h-screen pb-24 ${tc.page}`}>
      {/* Slim Demo / Navigation Banner */}
      <div className={`border-b ${tc.divider} px-4 py-2.5`}>
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 text-xs">
          <button
            onClick={() => onNavigate('/')}
            className={`inline-flex items-center gap-1.5 font-medium hover:opacity-100 opacity-80 whitespace-nowrap shrink-0 cursor-pointer`}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            MENUVERSE
          </button>
          <div className="flex items-center gap-3 truncate">
            {isDemo && <span className={tc.subtle}>Isolated demo menu</span>}
            {tableNumber && (
              <span className="font-medium tabular-nums" style={{ color: accentColor }}>
                Table {tableNumber}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Restaurant Cover & Info */}
      <div className="mx-auto max-w-4xl px-4 pt-4">
        <div className="relative h-52 overflow-hidden rounded-xl sm:h-64">
          <SafeImage
            src={restaurant.coverUrl || IMG_HERO}
            alt={restaurant.name}
            className="h-full w-full object-cover"
            fallbackLabel={restaurant.name}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-5 text-white">
            <p className="text-xs font-medium text-zinc-200">
              {restaurant.businessType} · {openNow ? 'Open now' : 'Closed now'}
              {restaurant.openingTime && restaurant.closingTime
                ? ` · ${restaurant.openingTime}–${restaurant.closingTime}`
                : ''}
            </p>
            <h1
              className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl"
              style={{ fontFamily: tc.headingFont }}
            >
              {restaurant.name}
            </h1>
          </div>
        </div>

        <div className={`mt-4 flex flex-col gap-2 border-b pb-5 text-xs sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6 ${tc.divider} ${tc.subtle}`}>
          {restaurant.description && (
            <p className="w-full text-sm leading-relaxed opacity-90">{restaurant.description}</p>
          )}
          {restaurant.address && (
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              {restaurant.address}
            </span>
          )}
          {restaurant.phone && (
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Phone className="h-3.5 w-3.5 shrink-0" />
              {restaurant.phone}
            </span>
          )}
        </div>

        {/* Active Promo Note */}
        {coupons.some((c) => c.active) && (
          <div className={`mt-4 border-b pb-4 text-xs ${tc.divider}`}>
            <span className="font-medium">Available offers: </span>
            {coupons
              .filter((c) => c.active)
              .slice(0, 3)
              .map((c, idx) => (
                <React.Fragment key={c.id}>
                  {idx > 0 && <span className="mx-2 opacity-40">·</span>}
                  <button
                    onClick={() => {
                      setCouponInput(c.code);
                      setCartOpen(true);
                    }}
                    className="font-mono font-medium underline underline-offset-4 cursor-pointer"
                    style={{ color: accentColor }}
                  >
                    {c.code}
                  </button>
                </React.Fragment>
              ))}
          </div>
        )}

        {/* Search & Filters */}
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-50" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search dishes, ingredients, drinks..."
              className={`w-full rounded-lg border py-2.5 pl-9 pr-3 text-sm outline-none focus:ring-2 ${tc.input}`}
            />
          </div>
          <button
            onClick={() => setVegOnly((v) => !v)}
            className={`rounded-lg border px-4 py-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              vegOnly
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : `${tc.surface} hover:opacity-90`
            }`}
          >
            {vegOnly ? 'Showing Veg Only' : 'Veg Only'}
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
          <button
            onClick={() => setActiveCategory('all')}
            className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeCategory === 'all' ? 'text-white' : `${tc.surface} border opacity-80`
            }`}
            style={activeCategory === 'all' ? { backgroundColor: accentColor } : undefined}
          >
            All ({menuItems.length})
          </button>
          {visibleCategories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeCategory === cat.id ? 'text-white' : `${tc.surface} border opacity-80`
              }`}
              style={activeCategory === cat.id ? { backgroundColor: accentColor } : undefined}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Dish Grid */}
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {filteredItems.length === 0 ? (
            <div className={`col-span-full rounded-xl border p-10 text-center ${tc.surface}`}>
              <p className="text-sm font-medium">No dishes match your filter.</p>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setVegOnly(false);
                  setActiveCategory('all');
                }}
                className="mt-3 text-xs font-medium underline cursor-pointer"
                style={{ color: accentColor }}
              >
                Reset filters
              </button>
            </div>
          ) : (
            filteredItems.map((dish) => {
              const effPrice = getEffectiveItemPrice(dish);
              const hasDiscount = effPrice < dish.price;
              return (
                <div
                  key={dish.id}
                  onClick={() => openDishModal(dish)}
                  className={`flex cursor-pointer gap-4 rounded-xl border p-3.5 transition-transform hover:-translate-y-0.5 ${tc.surface} ${
                    !dish.available ? 'opacity-60' : ''
                  }`}
                >
                  <div className="h-24 w-24 shrink-0 overflow-hidden rounded-lg bg-zinc-100">
                    <SafeImage
                      src={dish.imageUrl}
                      alt={dish.name}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <p className={`text-xs ${tc.subtle}`}>
                      {dish.isVeg ? 'Veg' : 'Non-veg'}
                      {dish.isBestseller ? ' · Bestseller' : ''}
                      {` · ${dish.prepTimeMins} min`}
                    </p>
                    <h3 className="mt-0.5 truncate text-sm font-semibold">{dish.name}</h3>
                    <p className={`mt-1 line-clamp-2 text-xs leading-relaxed ${tc.subtle}`}>
                      {dish.description}
                    </p>
                    <div className="mt-auto flex items-center justify-between pt-2">
                      <div className="flex items-baseline gap-2 tabular-nums">
                        <span className="text-sm font-semibold">
                          {formatMoney(effPrice, restaurant.currency)}
                        </span>
                        {hasDiscount && (
                          <span className={`text-xs line-through ${tc.subtle}`}>
                            {formatMoney(dish.price, restaurant.currency)}
                          </span>
                        )}
                      </div>
                      <button
                        disabled={!dish.available}
                        onClick={(e) => {
                          e.stopPropagation();
                          quickAddDish(dish);
                        }}
                        className="rounded-md px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50 cursor-pointer"
                        style={{ backgroundColor: dish.available ? accentColor : '#71717A' }}
                      >
                        {dish.available
                          ? dish.variants.length > 0 || dish.addons.length > 0
                            ? 'Customize'
                            : 'Add'
                          : 'Sold out'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Reviews & Feedback */}
        <section className={`mt-12 border-t pt-8 ${tc.divider}`}>
          <h2
            className="text-xl font-semibold"
            style={{ fontFamily: tc.headingFont }}
          >
            Guest Feedback
          </h2>

          <form onSubmit={handleReviewSubmit} className={`mt-4 rounded-xl border p-5 ${tc.surface}`}>
            <p className="text-sm font-medium">Share your experience</p>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={reviewName}
                onChange={(e) => setReviewName(e.target.value)}
                placeholder="Your name (optional)"
                className={`rounded-lg border px-3 py-2 text-sm outline-none ${tc.input}`}
              />
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setReviewRating(star)}
                    className="p-1 cursor-pointer"
                    aria-label={`Rate ${star} stars`}
                  >
                    <Star
                      className={`h-5 w-5 ${
                        star <= reviewRating
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-zinc-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
            <textarea
              rows={2}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Tell us what you enjoyed..."
              required
              className={`mt-3 w-full rounded-lg border px-3 py-2 text-sm outline-none ${tc.input}`}
            />
            <div className="mt-3 flex items-center gap-3">
              <button
                type="submit"
                className="rounded-lg px-4 py-2 text-xs font-medium text-white cursor-pointer"
                style={{ backgroundColor: accentColor }}
              >
                Submit Feedback
              </button>
              {reviewSubmitted && (
                <span className="text-xs text-emerald-600">Thank you for your feedback.</span>
              )}
            </div>
          </form>

          {reviews.length > 0 && (
            <div className="mt-6 space-y-3">
              {reviews.slice(0, 6).map((rev) => (
                <div key={rev.id} className={`rounded-lg border p-4 ${tc.surface}`}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold">{rev.customerName}</span>
                    <span className="tabular-nums text-amber-500">
                      {rev.rating} / 5
                    </span>
                  </div>
                  <p className={`mt-1.5 text-sm leading-relaxed ${tc.subtle}`}>{rev.comment}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Floating Cart Bar (compact <= 15% mobile height) */}
      {cartSummary.count > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200/20 bg-zinc-950/95 px-4 py-3 text-white backdrop-blur-sm">
          <button
            onClick={() => setCartOpen(true)}
            className="mx-auto flex max-w-4xl items-center justify-between gap-4 w-full cursor-pointer"
          >
            <span className="inline-flex items-center gap-2 text-sm font-medium tabular-nums">
              <ShoppingBag className="h-4 w-4" />
              {cartSummary.count} {cartSummary.count === 1 ? 'item' : 'items'}
              {tableNumber ? ` · Table ${tableNumber}` : ''}
            </span>
            <span className="text-sm font-semibold tabular-nums">
              View Cart · {formatMoney(cartSummary.total, restaurant.currency)}
            </span>
          </button>
        </div>
      )}

      {/* Dish Customization Modal */}
      {selectedDish && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4">
          <div className={`w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-t-2xl border p-6 sm:rounded-2xl ${tc.modal}`}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className={`text-xs ${tc.subtle}`}>
                  {selectedDish.isVeg ? 'Veg' : 'Non-veg'} · {selectedDish.prepTimeMins} min
                </p>
                <h2 className="mt-1 text-xl font-semibold" style={{ fontFamily: tc.headingFont }}>
                  {selectedDish.name}
                </h2>
              </div>
              <button
                onClick={() => setSelectedDish(null)}
                className="rounded-lg p-1.5 hover:bg-black/10 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 aspect-[16/9] overflow-hidden rounded-xl">
              <SafeImage
                src={selectedDish.imageUrl}
                alt={selectedDish.name}
                className="h-full w-full object-cover"
              />
            </div>

            <p className={`mt-3 text-sm leading-relaxed ${tc.subtle}`}>
              {selectedDish.description}
            </p>

            {selectedDish.variants.length > 0 && (
              <div className="mt-5">
                <p className="text-xs font-semibold">Choose option</p>
                <div className="mt-2 space-y-2">
                  {selectedDish.variants.map((v) => (
                    <label
                      key={v.id}
                      className={`flex cursor-pointer items-center justify-between rounded-lg border px-3.5 py-2.5 text-sm ${tc.divider}`}
                    >
                      <span className="flex items-center gap-2.5">
                        <input
                          type="radio"
                          name="variant"
                          checked={selectedVariantId === v.id}
                          onChange={() => setSelectedVariantId(v.id)}
                        />
                        {v.name}
                      </span>
                      <span className={`text-xs tabular-nums ${tc.subtle}`}>
                        {v.priceDelta === 0
                          ? 'Included'
                          : `${v.priceDelta > 0 ? '+' : ''}${formatMoney(
                              v.priceDelta,
                              restaurant.currency
                            )}`}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {selectedDish.addons.length > 0 && (
              <div className="mt-5">
                <p className="text-xs font-semibold">Add-ons & toppings</p>
                <div className="mt-2 space-y-2">
                  {selectedDish.addons.map((a) => {
                    const checked = selectedAddonIds.includes(a.id);
                    return (
                      <label
                        key={a.id}
                        className={`flex cursor-pointer items-center justify-between rounded-lg border px-3.5 py-2.5 text-sm ${tc.divider}`}
                      >
                        <span className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedAddonIds((prev) =>
                                checked ? prev.filter((x) => x !== a.id) : [...prev, a.id]
                              )
                            }
                          />
                          {a.name}
                        </span>
                        <span className={`text-xs tabular-nums ${tc.subtle}`}>
                          +{formatMoney(a.price, restaurant.currency)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="mt-5">
              <label className="text-xs font-semibold">Special note</label>
              <input
                type="text"
                value={modalNotes}
                onChange={(e) => setModalNotes(e.target.value)}
                placeholder="e.g., Less spicy, no onions"
                className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-sm outline-none ${tc.input}`}
              />
            </div>

            <div className="mt-6 flex items-center gap-3">
              <div className={`flex items-center rounded-lg border ${tc.divider}`}>
                <button
                  onClick={() => setModalQty((q) => Math.max(1, q - 1))}
                  className="p-2.5 cursor-pointer"
                  aria-label="Decrease quantity"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-8 text-center text-sm font-semibold tabular-nums">
                  {modalQty}
                </span>
                <button
                  onClick={() => setModalQty((q) => Math.min(20, q + 1))}
                  className="p-2.5 cursor-pointer"
                  aria-label="Increase quantity"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
              <button
                disabled={!selectedDish.available}
                onClick={addSelectedDishToCart}
                className="flex-1 rounded-lg px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50 cursor-pointer"
                style={{ backgroundColor: accentColor }}
              >
                {selectedDish.available ? 'Add to Order' : 'Currently Unavailable'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cart & Checkout Slide-over */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60">
          <div className={`flex h-full w-full max-w-md flex-col border-l ${tc.modal}`}>
            <div className={`flex items-center justify-between border-b px-5 py-4 ${tc.divider}`}>
              <h2 className="text-lg font-semibold" style={{ fontFamily: tc.headingFont }}>
                Your Order
              </h2>
              <button
                onClick={() => setCartOpen(false)}
                className="rounded-lg p-1.5 hover:bg-black/10 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handlePlaceOrder} className="flex flex-1 flex-col overflow-y-auto p-5">
              {cartSummary.items.length === 0 ? (
                <p className={`py-12 text-center text-sm ${tc.subtle}`}>
                  Your cart is empty. Add a dish from the menu to begin.
                </p>
              ) : (
                <>
                  <div className={`divide-y border-b pb-4 ${tc.divider}`}>
                    {cartSummary.items.map((item, idx) => (
                      <div key={`${item.itemId}-${idx}`} className="flex items-start justify-between gap-3 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium">{item.name}</p>
                          {(item.variantName || item.addons.length > 0) && (
                            <p className={`mt-0.5 text-xs ${tc.subtle}`}>
                              {[item.variantName, ...item.addons.map((a) => a.name)]
                                .filter(Boolean)
                                .join(', ')}
                            </p>
                          )}
                          {item.notes && (
                            <p className={`mt-0.5 text-xs italic ${tc.subtle}`}>{item.notes}</p>
                          )}
                          <p className="mt-1 text-xs font-semibold tabular-nums">
                            {formatMoney(item.lineTotal, restaurant.currency)}
                          </p>
                        </div>
                        <div className={`flex items-center rounded-md border ${tc.divider}`}>
                          <button
                            type="button"
                            onClick={() => updateCartQty(idx, -1)}
                            className="p-1.5 cursor-pointer"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-6 text-center text-xs font-semibold tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(idx, 1)}
                            className="p-1.5 cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Coupon Box */}
                  <div className="mt-4">
                    <label className="text-xs font-semibold">Coupon Code</label>
                    <div className="mt-1.5 flex gap-2">
                      <input
                        type="text"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                        placeholder="e.g., BLISS15"
                        className={`flex-1 rounded-lg border px-3 py-2 text-xs font-mono uppercase outline-none ${tc.input}`}
                      />
                      <button
                        type="button"
                        onClick={applyCoupon}
                        className={`rounded-lg border px-4 py-2 text-xs font-medium cursor-pointer ${tc.divider}`}
                      >
                        Apply
                      </button>
                    </div>
                    {couponFeedback && (
                      <p className="mt-1.5 text-xs opacity-80">{couponFeedback}</p>
                    )}
                  </div>

                  {/* Guest Info */}
                  <div className="mt-5 grid grid-cols-1 gap-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-medium">Table Number</label>
                        <input
                          type="text"
                          value={tableNumber}
                          onChange={(e) => setTableNumber(e.target.value)}
                          placeholder="e.g., T-03"
                          className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm outline-none ${tc.input}`}
                        />
                      </div>
                      <div>
                        <label className="text-xs font-medium">Your Name (optional)</label>
                        <input
                          type="text"
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder="Guest"
                          className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm outline-none ${tc.input}`}
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-medium">Phone (optional)</label>
                      <input
                        type="tel"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="+91 98..."
                        className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm outline-none ${tc.input}`}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium">Kitchen Instructions</label>
                      <input
                        type="text"
                        value={specialInstructions}
                        onChange={(e) => setSpecialInstructions(e.target.value)}
                        placeholder="Serve starters first, extra napkins..."
                        className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm outline-none ${tc.input}`}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium">Payment Method</label>
                      <div className="mt-1.5 grid grid-cols-2 gap-2">
                        {(
                          [
                            ['pay_at_counter', 'Pay at Counter'],
                            ['cash', 'Cash on Table'],
                          ] as const
                        ).map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => setPaymentMethod(id)}
                            className={`rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer ${
                              paymentMethod === id
                                ? 'border-teal-600 bg-teal-600 text-white'
                                : tc.divider
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      <p className={`mt-1.5 text-[11px] ${tc.subtle}`}>
                        Orders stay marked Unpaid until settled at the restaurant. Online
                        payments are coming in a future update.
                      </p>
                    </div>
                  </div>

                  {/* Totals */}
                  <div className={`mt-5 space-y-1.5 border-t pt-4 text-sm tabular-nums ${tc.divider}`}>
                    <div className="flex justify-between">
                      <span className={tc.subtle}>Subtotal</span>
                      <span>{formatMoney(cartSummary.subtotal, restaurant.currency)}</span>
                    </div>
                    {cartSummary.discountAmount > 0 && (
                      <div className="flex justify-between text-emerald-600">
                        <span>Discount ({appliedCouponCode})</span>
                        <span>-{formatMoney(cartSummary.discountAmount, restaurant.currency)}</span>
                      </div>
                    )}
                    <div className="flex justify-between pt-2 text-base font-semibold">
                      <span>Total Due</span>
                      <span>{formatMoney(cartSummary.total, restaurant.currency)}</span>
                    </div>
                  </div>

                  {orderError && (
                    <p className="mt-3 text-xs text-red-600">{orderError}</p>
                  )}

                  <button
                    type="submit"
                    disabled={submittingOrder}
                    className="mt-5 w-full rounded-lg px-4 py-3 text-sm font-medium text-white disabled:opacity-60 cursor-pointer"
                    style={{ backgroundColor: accentColor }}
                  >
                    {submittingOrder ? 'Placing Order...' : 'Confirm Guest Order'}
                  </button>
                  <p className={`mt-2 flex items-center justify-center gap-1.5 text-[11px] ${tc.subtle}`}>
                    <Clock className="h-3 w-3" />
                    No registration required · Live order tracking included
                  </p>
                </>
              )}
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
