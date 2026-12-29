import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  ClipboardList,
  CreditCard,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Plus,
  QrCode,
  Tag,
  Trash2,
  Users,
  Utensils,
} from 'lucide-react';
import { formatMoney } from '../lib/pricing';
import {
  deleteCategory,
  deleteCoupon,
  deleteMenuItem,
  deleteQrCode,
  deleteTable,
  listCategories,
  listCoupons,
  listMenuItems,
  listPayments,
  listQrCodes,
  listQrScans,
  listTables,
  makeId,
  saveCategory,
  saveCoupon,
  saveMenuItem,
  saveQrCode,
  saveTable,
  simulatePlanUpgrade,
  subscribeRestaurantOrders,
  updateOrderStatus,
  updateRestaurant,
} from '../services/firestoreService';
import {
  CouponRecord,
  DiscountType,
  MenuCategory,
  MenuItem,
  ORDER_STATUS_LABELS,
  OrderRecord,
  OrderStatus,
  PaymentRecord,
  PlanId,
  QrCodeRecord,
  QrScanEvent,
  Restaurant,
  RestaurantTable,
  RestaurantTheme,
  SAAS_PLANS,
  TableStatus,
  TableType,
  THEME_OPTIONS,
} from '../types/menuverse';
import { AnalyticsPanel } from './AnalyticsPanel';
import { useAuth } from './AuthContext';
import { MenuBuilderPanel } from './MenuBuilderPanel';
import { QrStudioPanel } from './QrStudioPanel';

type DashTab =
  | 'overview'
  | 'orders'
  | 'menu'
  | 'qr'
  | 'tables'
  | 'offers'
  | 'analytics'
  | 'settings';

interface DemoContextData {
  restaurant: Restaurant;
  setRestaurant: React.Dispatch<React.SetStateAction<Restaurant>>;
  categories: MenuCategory[];
  setCategories: React.Dispatch<React.SetStateAction<MenuCategory[]>>;
  menuItems: MenuItem[];
  setMenuItems: React.Dispatch<React.SetStateAction<MenuItem[]>>;
  tables: RestaurantTable[];
  setTables: React.Dispatch<React.SetStateAction<RestaurantTable[]>>;
  qrCodes: QrCodeRecord[];
  setQrCodes: React.Dispatch<React.SetStateAction<QrCodeRecord[]>>;
  orders: OrderRecord[];
  setOrders: React.Dispatch<React.SetStateAction<OrderRecord[]>>;
  coupons: CouponRecord[];
  setCoupons: React.Dispatch<React.SetStateAction<CouponRecord[]>>;
  scans: QrScanEvent[];
  payments: PaymentRecord[];
  setPayments: React.Dispatch<React.SetStateAction<PaymentRecord[]>>;
}

interface RestaurantDashboardProps {
  mode: 'real' | 'demo';
  initialTab?: DashTab;
  restaurants?: Restaurant[];
  selectedRestaurantId?: string;
  onSelectRestaurant?: (id: string) => void;
  onNavigate: (to: string) => void;
  demoData?: DemoContextData;
}

export const RestaurantDashboard: React.FC<RestaurantDashboardProps> = ({
  mode,
  initialTab = 'overview',
  restaurants = [],
  selectedRestaurantId,
  onSelectRestaurant,
  onNavigate,
  demoData,
}) => {
  const { user, logout, isAdmin } = useAuth();
  const isDemo = mode === 'demo';
  const [tab, setTab] = useState<DashTab>(initialTab);
  const [loading, setLoading] = useState(!isDemo);

  const [realRestaurant, setRealRestaurant] = useState<Restaurant | null>(null);
  const [categories, setCategories] = useState<MenuCategory[]>(demoData?.categories || []);
  const [menuItems, setMenuItems] = useState<MenuItem[]>(demoData?.menuItems || []);
  const [tables, setTables] = useState<RestaurantTable[]>(demoData?.tables || []);
  const [qrCodes, setQrCodes] = useState<QrCodeRecord[]>(demoData?.qrCodes || []);
  const [orders, setOrders] = useState<OrderRecord[]>(demoData?.orders || []);
  const [coupons, setCoupons] = useState<CouponRecord[]>(demoData?.coupons || []);
  const [scans, setScans] = useState<QrScanEvent[]>(demoData?.scans || []);
  const [payments, setPayments] = useState<PaymentRecord[]>(demoData?.payments || []);

  // Table creation form
  const [tblNum, setTblNum] = useState('');
  const [tblLabel, setTblLabel] = useState('');
  const [tblCap, setTblCap] = useState('4');
  const [tblType, setTblType] = useState<TableType>('indoor');

  // Coupon creation form
  const [cpnCode, setCpnCode] = useState('');
  const [cpnDesc, setCpnDesc] = useState('');
  const [cpnType, setCpnType] = useState<DiscountType>('percent');
  const [cpnValue, setCpnValue] = useState('15');
  const [cpnMin, setCpnMin] = useState('300');
  const [cpnLimit, setCpnLimit] = useState('100');
  const [cpnDays, setCpnDays] = useState('30');

  // Order filter
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all');
  const [settingsSaved, setSettingsSaved] = useState(false);

  const activeRestaurant = isDemo ? demoData!.restaurant : realRestaurant;
  const activeCategories = isDemo ? demoData!.categories : categories;
  const activeItems = isDemo ? demoData!.menuItems : menuItems;
  const activeTables = isDemo ? demoData!.tables : tables;
  const activeQrs = isDemo ? demoData!.qrCodes : qrCodes;
  const activeOrders = isDemo ? demoData!.orders : orders;
  const activeCoupons = isDemo ? demoData!.coupons : coupons;
  const activeScans = isDemo ? demoData!.scans : scans;
  const activePayments = isDemo ? demoData!.payments : payments;

  useEffect(() => {
    if (isDemo) {
      setLoading(false);
      return;
    }
    const rest =
      restaurants.find((r) => r.id === selectedRestaurantId) || restaurants[0] || null;
    setRealRestaurant(rest);
    if (!rest) {
      setLoading(false);
      return;
    }

    setLoading(true);
    let unsubOrders: (() => void) | undefined;

    (async () => {
      try {
        const [cats, items, tbls, qrs, cpns, scns, pays] = await Promise.all([
          listCategories(rest.id),
          listMenuItems(rest.id),
          listTables(rest.id),
          listQrCodes(rest.id),
          listCoupons(rest.id),
          listQrScans(rest.id),
          listPayments(rest.id),
        ]);
        setCategories(cats);
        setMenuItems(items);
        setTables(tbls);
        setQrCodes(qrs);
        setCoupons(cpns);
        setScans(scns);
        setPayments(pays);
        unsubOrders = subscribeRestaurantOrders(rest.id, (rows) => setOrders(rows));
      } finally {
        setLoading(false);
      }
    })();

    return () => {
      if (unsubOrders) unsubOrders();
    };
  }, [isDemo, restaurants, selectedRestaurantId]);

  const overviewMetrics = useMemo(() => {
    const todayStr = new Date().toDateString();
    const todayCompleted = activeOrders.filter(
      (o) => o.status === 'completed' && new Date(o.createdAt).toDateString() === todayStr
    );
    const completedAll = activeOrders.filter((o) => o.status === 'completed');
    const todayRevenue = todayCompleted.reduce((sum, o) => sum + o.total, 0);
    const totalRevenue = completedAll.reduce((sum, o) => sum + o.total, 0);
    const avgOrder = completedAll.length > 0 ? totalRevenue / completedAll.length : 0;
    const activeTableCount = activeTables.filter((t) => t.status === 'occupied').length;
    const totalViews = activeItems.reduce((sum, i) => sum + i.views, 0);

    const statusBuckets: Record<OrderStatus, number> = {
      new: 0,
      accepted: 0,
      preparing: 0,
      ready: 0,
      completed: 0,
      cancelled: 0,
    };
    const dailyMap = new Map<string, number>();
    for (const o of activeOrders) {
      statusBuckets[o.status] += 1;
      if (o.status === 'completed') {
        const day = new Date(o.createdAt).toLocaleDateString('en-IN', {
          month: 'short',
          day: 'numeric',
        });
        dailyMap.set(day, (dailyMap.get(day) || 0) + o.total);
      }
    }

    return {
      totalOrders: activeOrders.length,
      todayRevenue,
      totalViews,
      avgOrder,
      activeTables: activeTableCount,
      statusBuckets,
      revenueChart: Array.from(dailyMap.entries()).map(([day, revenue]) => ({ day, revenue })),
    };
  }, [activeOrders, activeTables, activeItems]);

  // CRUD Handlers (transparently support Demo vs Real Firestore)
  const handleSaveCategory = async (
    cat: Omit<MenuCategory, 'id' | 'restaurantId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    if (!activeRestaurant) return;
    if (isDemo && demoData) {
      if (existingId) {
        demoData.setCategories((prev) =>
          prev.map((c) => (c.id === existingId ? { ...c, ...cat } : c))
        );
      } else {
        demoData.setCategories((prev) => [
          ...prev,
          {
            ...cat,
            id: makeId('cat'),
            restaurantId: activeRestaurant.id,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        ]);
      }
      return;
    }
    const saved = await saveCategory(activeRestaurant.id, cat, existingId);
    setCategories((prev) =>
      existingId ? prev.map((c) => (c.id === existingId ? saved : c)) : [...prev, saved]
    );
  };

  const handleDeleteCategory = async (id: string) => {
    if (!activeRestaurant) return;
    if (isDemo && demoData) {
      demoData.setCategories((prev) => prev.filter((c) => c.id !== id));
      return;
    }
    await deleteCategory(activeRestaurant.id, id);
    setCategories((prev) => prev.filter((c) => c.id !== id));
  };

  const handleSaveItem = async (
    item: Omit<MenuItem, 'id' | 'restaurantId' | 'views' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    if (!activeRestaurant) return;
    if (isDemo && demoData) {
      if (existingId) {
        demoData.setMenuItems((prev) =>
          prev.map((i) => (i.id === existingId ? { ...i, ...item } : i))
        );
      } else {
        demoData.setMenuItems((prev) => [
          {
            ...item,
            id: makeId('item'),
            restaurantId: activeRestaurant.id,
            views: 0,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
          ...prev,
        ]);
      }
      return;
    }
    const saved = await saveMenuItem(activeRestaurant.id, item, existingId);
    setMenuItems((prev) =>
      existingId
        ? prev.map((i) => (i.id === existingId ? { ...saved, views: i.views } : i))
        : [saved, ...prev]
    );
  };

  const handleDeleteItem = async (id: string) => {
    if (!activeRestaurant) return;
    if (isDemo && demoData) {
      demoData.setMenuItems((prev) => prev.filter((i) => i.id !== id));
      return;
    }
    await deleteMenuItem(activeRestaurant.id, id);
    setMenuItems((prev) => prev.filter((i) => i.id !== id));
  };

  const handleSaveQr = async (
    qr: Omit<QrCodeRecord, 'id' | 'restaurantId' | 'scanCount' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!activeRestaurant) return;
    if (isDemo && demoData) {
      demoData.setQrCodes((prev) => [
        {
          ...qr,
          id: makeId('qr'),
          restaurantId: activeRestaurant.id,
          scanCount: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      return;
    }
    const saved = await saveQrCode(activeRestaurant.id, qr);
    setQrCodes((prev) => [saved, ...prev]);
  };

  const handleDeleteQr = async (id: string) => {
    if (!activeRestaurant) return;
    if (isDemo && demoData) {
      demoData.setQrCodes((prev) => prev.filter((q) => q.id !== id));
      return;
    }
    await deleteQrCode(activeRestaurant.id, id);
    setQrCodes((prev) => prev.filter((q) => q.id !== id));
  };

  const handleAddTable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRestaurant || !tblNum.trim()) return;
    const payload = {
      number: tblNum.trim().toUpperCase(),
      label: tblLabel.trim(),
      capacity: Math.max(1, Number(tblCap) || 4),
      tableType: tblType,
      status: 'available' as TableStatus,
    };
    if (isDemo && demoData) {
      demoData.setTables((prev) => [
        ...prev,
        {
          ...payload,
          id: makeId('tbl'),
          restaurantId: activeRestaurant.id,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ]);
    } else {
      const saved = await saveTable(activeRestaurant.id, payload);
      setTables((prev) => [...prev, saved]);
    }
    setTblNum('');
    setTblLabel('');
  };

  const handleUpdateTableStatus = async (tbl: RestaurantTable, status: TableStatus) => {
    if (!activeRestaurant) return;
    if (isDemo && demoData) {
      demoData.setTables((prev) =>
        prev.map((t) => (t.id === tbl.id ? { ...t, status } : t))
      );
      return;
    }
    const saved = await saveTable(
      activeRestaurant.id,
      {
        number: tbl.number,
        label: tbl.label,
        capacity: tbl.capacity,
        tableType: tbl.tableType,
        status,
      },
      tbl.id
    );
    setTables((prev) => prev.map((t) => (t.id === tbl.id ? saved : t)));
  };

  const handleDeleteTable = async (id: string) => {
    if (!activeRestaurant) return;
    if (isDemo && demoData) {
      demoData.setTables((prev) => prev.filter((t) => t.id !== id));
      return;
    }
    await deleteTable(activeRestaurant.id, id);
    setTables((prev) => prev.filter((t) => t.id !== id));
  };

  const handleOrderStatus = async (order: OrderRecord, status: OrderStatus, markPaid?: boolean) => {
    if (!activeRestaurant) return;
    const payStatus = markPaid ? 'paid' : order.paymentStatus;
    if (isDemo && demoData) {
      demoData.setOrders((prev) =>
        prev.map((o) =>
          o.id === order.id
            ? { ...o, status, paymentStatus: payStatus, updatedAt: new Date().toISOString() }
            : o
        )
      );
      return;
    }
    await updateOrderStatus(activeRestaurant.id, order.id, status, markPaid ? 'paid' : undefined);
  };

  const handleAddCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRestaurant || !cpnCode.trim()) return;
    const exp = new Date();
    exp.setDate(exp.getDate() + Math.max(1, Number(cpnDays) || 30));
    const payload = {
      code: cpnCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, ''),
      description: cpnDesc.trim(),
      discountType: cpnType,
      discountValue: Math.max(1, Number(cpnValue) || 10),
      minOrderValue: Math.max(0, Number(cpnMin) || 0),
      scope: 'all' as const,
      usageLimit: Math.max(1, Number(cpnLimit) || 100),
      expiresAt: exp.toISOString(),
      active: true,
    };
    if (isDemo && demoData) {
      demoData.setCoupons((prev) => [
        {
          ...payload,
          id: makeId('cpn'),
          restaurantId: activeRestaurant.id,
          usedCount: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        ...prev,
      ]);
    } else {
      const saved = await saveCoupon(activeRestaurant.id, payload);
      setCoupons((prev) => [saved, ...prev]);
    }
    setCpnCode('');
    setCpnDesc('');
  };

  const handleDeleteCoupon = async (id: string) => {
    if (!activeRestaurant) return;
    if (isDemo && demoData) {
      demoData.setCoupons((prev) => prev.filter((c) => c.id !== id));
      return;
    }
    await deleteCoupon(activeRestaurant.id, id);
    setCoupons((prev) => prev.filter((c) => c.id !== id));
  };

  const handleUpdateTheme = async (theme: RestaurantTheme) => {
    if (!activeRestaurant) return;
    if (isDemo && demoData) {
      demoData.setRestaurant((prev) => ({ ...prev, theme }));
      setSettingsSaved(true);
      setTimeout(() => setSettingsSaved(false), 1800);
      return;
    }
    await updateRestaurant(activeRestaurant.id, { theme });
    setRealRestaurant((prev) => (prev ? { ...prev, theme } : prev));
    setSettingsSaved(true);
    setTimeout(() => setSettingsSaved(false), 1800);
  };

  const handleUpdateBrandPatch = async (patch: Partial<Restaurant>) => {
    if (!activeRestaurant) return;
    if (isDemo && demoData) {
      demoData.setRestaurant((prev) => ({ ...prev, ...patch }));
      setSettingsSaved(true);
      setTimeout(() => setSettingsSaved(false), 1800);
      return;
    }
    await updateRestaurant(activeRestaurant.id, patch);
    setRealRestaurant((prev) => (prev ? { ...prev, ...patch } : prev));
    setSettingsSaved(true);
    setTimeout(() => setSettingsSaved(false), 1800);
  };

  const handlePlanSwitch = async (planId: PlanId) => {
    if (!activeRestaurant) return;
    if (isDemo && demoData) {
      demoData.setRestaurant((prev) => ({
        ...prev,
        planId,
        subscriptionStatus: 'active',
      }));
      demoData.setPayments((prev) => [
        {
          id: makeId('pay'),
          restaurantId: activeRestaurant.id,
          ownerId: 'demo-owner',
          planId,
          amount: SAAS_PLANS[planId].priceMonthlyInr,
          currency: 'INR',
          status: 'simulated_paid',
          reference: `SIM-DEMO-${Date.now().toString(36).toUpperCase()}`,
          note: 'Simulated demo upgrade — no real charge',
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      return;
    }
    const payment = await simulatePlanUpgrade(activeRestaurant.id, planId);
    setRealRestaurant((prev) =>
      prev ? { ...prev, planId, subscriptionStatus: 'active' } : prev
    );
    setPayments((prev) => [payment, ...prev]);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 text-sm text-zinc-500">
        Loading workspace...
      </div>
    );
  }

  if (!activeRestaurant) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 px-6">
        <div className="max-w-md w-full rounded-xl border border-zinc-200 bg-white p-8 text-center">
          <h1 className="font-display text-2xl font-semibold text-zinc-900">
            Create your first restaurant
          </h1>
          <p className="mt-2 text-sm text-zinc-600">
            Set up your branded website, menu categories, and custom table QR codes in a few
            guided steps.
          </p>
          <button
            onClick={() => onNavigate('/onboarding')}
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-teal-800 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Launch Onboarding Wizard
          </button>
          <button
            onClick={() => onNavigate('/demo/dashboard')}
            className="mt-4 block w-full text-xs font-medium text-zinc-500 hover:text-zinc-900 cursor-pointer"
          >
            Or explore the Cafe Bliss demo console
          </button>
        </div>
      </div>
    );
  }

  const navItems: { id: DashTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'orders', label: 'Orders', icon: <ClipboardList className="h-4 w-4" /> },
    { id: 'menu', label: 'Menu Builder', icon: <Utensils className="h-4 w-4" /> },
    { id: 'qr', label: 'QR Studio', icon: <QrCode className="h-4 w-4" /> },
    { id: 'tables', label: 'Tables', icon: <Users className="h-4 w-4" /> },
    { id: 'offers', label: 'Offers', icon: <Tag className="h-4 w-4" /> },
    { id: 'analytics', label: 'Analytics', icon: <BarChart3 className="h-4 w-4" /> },
    { id: 'settings', label: 'Settings & Billing', icon: <CreditCard className="h-4 w-4" /> },
  ];

  const filteredOrders =
    orderStatusFilter === 'all'
      ? activeOrders
      : activeOrders.filter((o) => o.status === orderStatusFilter);

  return (
    <div className="min-h-screen flex bg-zinc-50 text-zinc-900">
      {/* Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-zinc-200 bg-white">
        <div className="border-b border-zinc-200 px-5 py-5">
          <button
            onClick={() => onNavigate('/')}
            className="font-display text-base font-bold tracking-tight text-zinc-900 cursor-pointer"
          >
            MENUVERSE
          </button>
          <p className="mt-1 truncate text-xs text-zinc-500">
            {isDemo ? 'Demo Workspace (Isolated)' : activeRestaurant.name}
          </p>
        </div>

        {!isDemo && restaurants.length > 1 && onSelectRestaurant && (
          <div className="border-b border-zinc-200 px-4 py-3">
            <select
              value={activeRestaurant.id}
              onChange={(e) => onSelectRestaurant(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs outline-none"
            >
              {restaurants.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                tab === item.id
                  ? 'bg-teal-50 text-teal-800'
                  : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
              }`}
            >
              {item.icon}
              {item.label}
              {item.id === 'orders' && overviewMetrics.statusBuckets.new > 0 && (
                <span className="ml-auto font-mono text-xs font-semibold text-teal-700 tabular-nums">
                  {overviewMetrics.statusBuckets.new}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="border-t border-zinc-200 p-4 space-y-2 text-xs">
          <button
            onClick={() => onNavigate(`/r/${activeRestaurant.slug}`)}
            className="flex w-full items-center justify-between rounded-lg border border-zinc-200 px-3 py-2 font-medium text-zinc-700 hover:bg-zinc-50 cursor-pointer"
          >
            Open Live Menu
            <ExternalLink className="h-3.5 w-3.5" />
          </button>
          {!isDemo && (
            <button
              onClick={() => onNavigate('/onboarding')}
              className="flex w-full items-center gap-1.5 px-3 py-1.5 font-medium text-zinc-600 hover:text-zinc-900 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              New Restaurant
            </button>
          )}
          {isAdmin && (
            <button
              onClick={() => onNavigate('/admin')}
              className="block w-full px-3 py-1.5 text-left font-medium text-teal-700 hover:text-teal-800 cursor-pointer"
            >
              Super Admin Console
            </button>
          )}
          {user && (
            <button
              onClick={async () => {
                await logout();
                onNavigate('/');
              }}
              className="flex w-full items-center gap-1.5 px-3 py-1.5 font-medium text-zinc-500 hover:text-zinc-900 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="flex items-center justify-between gap-4 border-b border-zinc-200 bg-white px-6 py-4">
          <div className="min-w-0">
            <p className="truncate text-xs text-zinc-500">
              {isDemo ? 'Cafe Bliss · Isolated Demo Console' : `${activeRestaurant.name} · /r/${activeRestaurant.slug}`}
            </p>
            <h1 className="font-display text-lg font-semibold text-zinc-900">
              {navItems.find((n) => n.id === tab)?.label}
            </h1>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => onNavigate(`/r/${activeRestaurant.slug}`)}
              className="rounded-lg border border-zinc-300 px-3.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              View Public Menu
            </button>
          </div>
        </header>

        {/* Mobile Tabs */}
        <div className="flex lg:hidden gap-1 overflow-x-auto border-b border-zinc-200 bg-white px-4 py-2">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                tab === item.id ? 'bg-teal-700 text-white' : 'text-zinc-600'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <main className="mx-auto w-full max-w-6xl flex-1 p-6">
          {tab === 'overview' && (
            <div className="space-y-8">
              <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
                {[
                  { label: 'Total Orders', value: overviewMetrics.totalOrders.toString() },
                  {
                    label: "Today's Revenue",
                    value: formatMoney(overviewMetrics.todayRevenue, activeRestaurant.currency),
                  },
                  { label: 'Menu Views', value: overviewMetrics.totalViews.toLocaleString() },
                  {
                    label: 'Avg Order Value',
                    value: formatMoney(overviewMetrics.avgOrder, activeRestaurant.currency),
                  },
                  {
                    label: 'Active Tables',
                    value: `${overviewMetrics.activeTables} / ${activeTables.length}`,
                  },
                ].map((kpi) => (
                  <div key={kpi.label} className="rounded-xl border border-zinc-200 bg-white p-5">
                    <p className="text-xs text-zinc-500">{kpi.label}</p>
                    <p className="mt-2 font-display text-2xl font-semibold text-zinc-900 tabular-nums">
                      {kpi.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="rounded-xl border border-zinc-200 bg-white p-6 lg:col-span-8">
                  <h3 className="font-display text-base font-semibold text-zinc-900">
                    Recorded Revenue Trend
                  </h3>
                  {overviewMetrics.revenueChart.length === 0 ? (
                    <p className="py-16 text-center text-sm text-zinc-500">
                      Complete orders to populate your revenue chart.
                    </p>
                  ) : (
                    <div className="mt-4 h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={overviewMetrics.revenueChart}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E4E4E7" />
                          <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#71717A' }} />
                          <YAxis tick={{ fontSize: 12, fill: '#71717A' }} />
                          <Tooltip />
                          <Bar dataKey="revenue" fill="#0F766E" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-zinc-200 bg-white p-6 lg:col-span-4">
                  <h3 className="font-display text-base font-semibold text-zinc-900">
                    Order Status Distribution
                  </h3>
                  <div className="mt-4 divide-y divide-zinc-100 text-sm">
                    {(Object.keys(overviewMetrics.statusBuckets) as OrderStatus[]).map((st) => (
                      <div key={st} className="flex justify-between py-2.5">
                        <span className="text-zinc-600">{ORDER_STATUS_LABELS[st]}</span>
                        <span className="font-semibold text-zinc-900 tabular-nums">
                          {overviewMetrics.statusBuckets[st]}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div className="rounded-xl border border-zinc-200 bg-white p-6">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-base font-semibold text-zinc-900">
                      Recent Orders
                    </h3>
                    <button
                      onClick={() => setTab('orders')}
                      className="text-xs font-medium text-teal-700 cursor-pointer"
                    >
                      Manage All
                    </button>
                  </div>
                  <div className="mt-4 divide-y divide-zinc-100 text-sm">
                    {activeOrders.length === 0 ? (
                      <p className="py-6 text-zinc-500">No orders placed yet.</p>
                    ) : (
                      activeOrders.slice(0, 5).map((o) => (
                        <div key={o.id} className="flex items-center justify-between py-3 gap-2">
                          <div>
                            <p className="font-medium text-zinc-900 tabular-nums">
                              {o.orderNumber}
                              {o.tableNumber ? ` · ${o.tableNumber}` : ''}
                            </p>
                            <p className="text-xs text-zinc-500">
                              {ORDER_STATUS_LABELS[o.status]} · {o.items.length} items
                            </p>
                          </div>
                          <span className="font-semibold text-zinc-900 tabular-nums">
                            {formatMoney(o.total, activeRestaurant.currency)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-zinc-200 bg-white p-6">
                  <h3 className="font-display text-base font-semibold text-zinc-900">
                    Quick Actions
                  </h3>
                  <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                    <button
                      onClick={() => setTab('menu')}
                      className="rounded-lg border border-zinc-200 p-4 text-left hover:bg-zinc-50 cursor-pointer"
                    >
                      <p className="font-semibold text-zinc-900">Add Dishes</p>
                      <p className="mt-1 text-xs text-zinc-500">Edit prices & add-ons</p>
                    </button>
                    <button
                      onClick={() => setTab('qr')}
                      className="rounded-lg border border-zinc-200 p-4 text-left hover:bg-zinc-50 cursor-pointer"
                    >
                      <p className="font-semibold text-zinc-900">QR Studio</p>
                      <p className="mt-1 text-xs text-zinc-500">Download printable PDF</p>
                    </button>
                    <button
                      onClick={() => setTab('tables')}
                      className="rounded-lg border border-zinc-200 p-4 text-left hover:bg-zinc-50 cursor-pointer"
                    >
                      <p className="font-semibold text-zinc-900">Manage Tables</p>
                      <p className="mt-1 text-xs text-zinc-500">Track seat availability</p>
                    </button>
                    <button
                      onClick={() => setTab('offers')}
                      className="rounded-lg border border-zinc-200 p-4 text-left hover:bg-zinc-50 cursor-pointer"
                    >
                      <p className="font-semibold text-zinc-900">Create Coupon</p>
                      <p className="mt-1 text-xs text-zinc-500">Run promo codes</p>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'orders' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-1 rounded-lg bg-zinc-200/70 p-1 w-fit">
                {(['all', 'new', 'accepted', 'preparing', 'ready', 'completed', 'cancelled'] as const).map(
                  (st) => (
                    <button
                      key={st}
                      onClick={() => setOrderStatusFilter(st)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize cursor-pointer ${
                        orderStatusFilter === st
                          ? 'bg-white text-zinc-900 shadow-sm'
                          : 'text-zinc-600'
                      }`}
                    >
                      {st}
                    </button>
                  )
                )}
              </div>

              {filteredOrders.length === 0 ? (
                <div className="rounded-xl border border-zinc-200 bg-white p-12 text-center text-sm text-zinc-500">
                  No orders in this status bucket yet. Place a test order from your public menu.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {filteredOrders.map((o) => {
                    const isTerminal = o.status === 'completed' || o.status === 'cancelled';
                    return (
                      <div
                        key={o.id}
                        className="flex flex-col rounded-xl border border-zinc-200 bg-white p-5"
                      >
                        <div className="flex items-start justify-between gap-2 border-b border-zinc-100 pb-3">
                          <div>
                            <p className="font-display text-lg font-semibold text-zinc-900 tabular-nums">
                              {o.orderNumber}
                              {o.tableNumber ? ` · ${o.tableNumber}` : ''}
                            </p>
                            <p className="text-xs text-zinc-500">
                              {o.customerName || 'Guest'} ·{' '}
                              {new Date(o.createdAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-xs font-semibold text-teal-700">
                              {ORDER_STATUS_LABELS[o.status]}
                            </p>
                            <p className="text-xs text-zinc-500">
                              {o.paymentStatus === 'paid' ? 'Paid' : 'Unpaid'}
                            </p>
                          </div>
                        </div>

                        <div className="my-3 space-y-1.5 text-sm">
                          {o.items.map((li, i) => (
                            <div key={i} className="flex justify-between gap-2">
                              <span className="text-zinc-700">
                                {li.quantity} × {li.name}
                                {li.variantName ? ` (${li.variantName})` : ''}
                              </span>
                              <span className="tabular-nums text-zinc-900">
                                {formatMoney(li.lineTotal, activeRestaurant.currency)}
                              </span>
                            </div>
                          ))}
                        </div>

                        {o.specialInstructions && (
                          <p className="mb-3 text-xs italic text-zinc-500">
                            Note: {o.specialInstructions}
                          </p>
                        )}

                        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-3">
                          <span className="font-display text-base font-semibold text-zinc-900 tabular-nums">
                            {formatMoney(o.total, activeRestaurant.currency)}
                          </span>
                          <div className="flex flex-wrap gap-2">
                            {!isTerminal && o.status === 'new' && (
                              <button
                                onClick={() => handleOrderStatus(o, 'accepted')}
                                className="rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
                              >
                                Accept
                              </button>
                            )}
                            {!isTerminal && (o.status === 'new' || o.status === 'accepted') && (
                              <button
                                onClick={() => handleOrderStatus(o, 'preparing')}
                                className="rounded-md bg-amber-600 px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
                              >
                                Preparing
                              </button>
                            )}
                            {!isTerminal && o.status === 'preparing' && (
                              <button
                                onClick={() => handleOrderStatus(o, 'ready')}
                                className="rounded-md bg-teal-700 px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
                              >
                                Mark Ready
                              </button>
                            )}
                            {!isTerminal && (
                              <button
                                onClick={() => handleOrderStatus(o, 'completed', true)}
                                className="rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
                              >
                                Complete & Paid
                              </button>
                            )}
                            {!isTerminal && (
                              <button
                                onClick={() => handleOrderStatus(o, 'cancelled')}
                                className="rounded-md border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-600 hover:text-red-600 cursor-pointer"
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'menu' && (
            <MenuBuilderPanel
              restaurant={activeRestaurant}
              categories={activeCategories}
              menuItems={activeItems}
              onSaveCategory={handleSaveCategory}
              onDeleteCategory={handleDeleteCategory}
              onSaveItem={handleSaveItem}
              onDeleteItem={handleDeleteItem}
              onNavigate={onNavigate}
            />
          )}

          {tab === 'qr' && (
            <QrStudioPanel
              restaurant={activeRestaurant}
              categories={activeCategories}
              tables={activeTables}
              qrCodes={activeQrs}
              onSaveQr={handleSaveQr}
              onDeleteQr={handleDeleteQr}
              onNavigate={onNavigate}
            />
          )}

          {tab === 'tables' && (
            <div className="space-y-6">
              <form
                onSubmit={handleAddTable}
                className="grid grid-cols-1 gap-3 rounded-xl border border-zinc-200 bg-white p-5 sm:grid-cols-5"
              >
                <input
                  type="text"
                  required
                  value={tblNum}
                  onChange={(e) => setTblNum(e.target.value)}
                  placeholder="Table # (T-09)"
                  className="rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none"
                />
                <input
                  type="text"
                  value={tblLabel}
                  onChange={(e) => setTblLabel(e.target.value)}
                  placeholder="Zone label"
                  className="rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none"
                />
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={tblCap}
                  onChange={(e) => setTblCap(e.target.value)}
                  className="rounded-lg border border-zinc-300 px-3 py-2 text-sm tabular-nums outline-none"
                />
                <select
                  value={tblType}
                  onChange={(e) => setTblType(e.target.value as TableType)}
                  className="rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none"
                >
                  <option value="indoor">Indoor</option>
                  <option value="outdoor">Outdoor</option>
                  <option value="vip">VIP</option>
                  <option value="takeaway">Takeaway</option>
                </select>
                <button
                  type="submit"
                  className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 cursor-pointer"
                >
                  Add Table
                </button>
              </form>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {activeTables.map((t) => {
                  const activeOrder = activeOrders.find(
                    (o) =>
                      o.tableNumber === t.number &&
                      o.status !== 'completed' &&
                      o.status !== 'cancelled'
                  );
                  return (
                    <div
                      key={t.id}
                      className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5"
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="font-display text-xl font-semibold text-zinc-900 tabular-nums">
                            {t.number}
                          </p>
                          <p className="text-xs text-zinc-500 capitalize">
                            {t.label || t.tableType} · {t.capacity} seats
                          </p>
                        </div>
                        <button
                          onClick={() => handleDeleteTable(t.id)}
                          className="p-1 text-zinc-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="mt-4">
                        <select
                          value={t.status}
                          onChange={(e) =>
                            handleUpdateTableStatus(t, e.target.value as TableStatus)
                          }
                          className="w-full rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs font-medium outline-none"
                        >
                          <option value="available">Available</option>
                          <option value="occupied">Occupied</option>
                          <option value="reserved">Reserved</option>
                        </select>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3 text-xs">
                        <span className="text-zinc-500">
                          {activeOrder ? `Active: ${activeOrder.orderNumber}` : 'No active order'}
                        </span>
                        <button
                          onClick={() => onNavigate(`/r/${activeRestaurant.slug}?table=${t.number}`)}
                          className="font-medium text-teal-700 cursor-pointer"
                        >
                          Open QR
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'offers' && (
            <div className="space-y-6">
              <form
                onSubmit={handleAddCoupon}
                className="rounded-xl border border-zinc-200 bg-white p-6 space-y-4"
              >
                <h3 className="font-display text-base font-semibold text-zinc-900">
                  Create Coupon Offer
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    required
                    value={cpnCode}
                    onChange={(e) => setCpnCode(e.target.value.toUpperCase())}
                    placeholder="Code (e.g., SAVE20)"
                    className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-mono uppercase outline-none"
                  />
                  <input
                    type="text"
                    value={cpnDesc}
                    onChange={(e) => setCpnDesc(e.target.value)}
                    placeholder="Offer description"
                    className="rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none sm:col-span-2"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  <select
                    value={cpnType}
                    onChange={(e) => setCpnType(e.target.value as DiscountType)}
                    className="rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none"
                  >
                    <option value="percent">Percent (%)</option>
                    <option value="fixed">Fixed Amount</option>
                  </select>
                  <input
                    type="number"
                    min="1"
                    value={cpnValue}
                    onChange={(e) => setCpnValue(e.target.value)}
                    placeholder="Value"
                    className="rounded-lg border border-zinc-300 px-3 py-2 text-sm tabular-nums outline-none"
                  />
                  <input
                    type="number"
                    min="0"
                    value={cpnMin}
                    onChange={(e) => setCpnMin(e.target.value)}
                    placeholder="Min order"
                    className="rounded-lg border border-zinc-300 px-3 py-2 text-sm tabular-nums outline-none"
                  />
                  <input
                    type="number"
                    min="1"
                    value={cpnLimit}
                    onChange={(e) => setCpnLimit(e.target.value)}
                    placeholder="Max uses"
                    className="rounded-lg border border-zinc-300 px-3 py-2 text-sm tabular-nums outline-none"
                  />
                  <input
                    type="number"
                    min="1"
                    value={cpnDays}
                    onChange={(e) => setCpnDays(e.target.value)}
                    placeholder="Valid days"
                    className="rounded-lg border border-zinc-300 px-3 py-2 text-sm tabular-nums outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-lg bg-teal-700 px-5 py-2 text-xs font-medium text-white hover:bg-teal-800 cursor-pointer"
                >
                  Save Offer
                </button>
              </form>

              <div className="rounded-xl border border-zinc-200 bg-white divide-y divide-zinc-100">
                {activeCoupons.length === 0 ? (
                  <p className="p-8 text-center text-sm text-zinc-500">No coupons created yet.</p>
                ) : (
                  activeCoupons.map((c) => (
                    <div key={c.id} className="flex flex-wrap items-center justify-between gap-4 p-5">
                      <div>
                        <p className="font-mono text-sm font-semibold text-zinc-900">
                          {c.code}{' '}
                          <span className="ml-2 font-sans text-xs font-normal text-zinc-500">
                            {c.discountType === 'percent'
                              ? `${c.discountValue}% off`
                              : `${formatMoney(c.discountValue, activeRestaurant.currency)} off`}{' '}
                            · Min {formatMoney(c.minOrderValue, activeRestaurant.currency)}
                          </span>
                        </p>
                        <p className="mt-0.5 text-xs text-zinc-500">
                          {c.usedCount} / {c.usageLimit} used · Expires{' '}
                          {new Date(c.expiresAt).toLocaleDateString()}
                        </p>
                      </div>
                      <button
                        onClick={() => handleDeleteCoupon(c.id)}
                        className="text-xs font-medium text-red-600 hover:text-red-700 cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'analytics' && (
            <AnalyticsPanel
              restaurant={activeRestaurant}
              categories={activeCategories}
              menuItems={activeItems}
              orders={activeOrders}
              scans={activeScans}
            />
          )}

          {tab === 'settings' && (
            <div className="space-y-8">
              <div className="rounded-xl border border-zinc-200 bg-white p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-lg font-semibold text-zinc-900">
                    Website Branding & Theme
                  </h3>
                  {settingsSaved && (
                    <span className="text-xs font-medium text-emerald-700">Saved</span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-6">
                  <label className="flex items-center gap-3 text-sm text-zinc-700">
                    Brand Color
                    <input
                      type="color"
                      value={activeRestaurant.brandColor}
                      onChange={(e) => handleUpdateBrandPatch({ brandColor: e.target.value })}
                      className="h-9 w-12 cursor-pointer rounded border border-zinc-300"
                    />
                  </label>
                  <label className="flex items-center gap-2 text-sm text-zinc-700">
                    <input
                      type="checkbox"
                      checked={activeRestaurant.published}
                      onChange={(e) => handleUpdateBrandPatch({ published: e.target.checked })}
                    />
                    Public menu published
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {THEME_OPTIONS.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => handleUpdateTheme(t.id)}
                      className={`flex items-start gap-3 rounded-xl border p-4 text-left cursor-pointer ${
                        activeRestaurant.theme === t.id
                          ? 'border-teal-700 bg-teal-50/40'
                          : 'border-zinc-200'
                      }`}
                    >
                      <div
                        className="mt-0.5 h-8 w-8 shrink-0 rounded border border-zinc-300"
                        style={{ backgroundColor: t.swatchBg }}
                      />
                      <div>
                        <p className="text-sm font-semibold text-zinc-900">{t.name}</p>
                        <p className="mt-0.5 text-xs text-zinc-500">{t.description}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Subscription & Billing */}
              <div className="rounded-xl border border-zinc-200 bg-white p-6 space-y-5">
                <div>
                  <h3 className="font-display text-lg font-semibold text-zinc-900">
                    Subscription & Billing
                  </h3>
                  <p className="mt-1 text-xs text-zinc-500">
                    Simulated payment mode enabled for development. No real charges are made.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  {Object.values(SAAS_PLANS).map((plan) => {
                    const current = activeRestaurant.planId === plan.id;
                    return (
                      <div
                        key={plan.id}
                        className={`rounded-xl border p-5 ${
                          current ? 'border-teal-700 bg-teal-50/30' : 'border-zinc-200'
                        }`}
                      >
                        <h4 className="font-display text-lg font-semibold text-zinc-900">
                          {plan.name}
                        </h4>
                        <p className="mt-1 font-display text-2xl font-bold tabular-nums text-zinc-900">
                          ₹{plan.priceMonthlyInr.toLocaleString('en-IN')}/mo
                        </p>
                        <p className="mt-2 text-xs text-zinc-500">{plan.audience}</p>
                        <button
                          disabled={current}
                          onClick={() => handlePlanSwitch(plan.id)}
                          className={`mt-4 w-full rounded-lg px-3 py-2 text-xs font-medium cursor-pointer ${
                            current
                              ? 'bg-zinc-200 text-zinc-600 cursor-default'
                              : 'bg-zinc-900 text-white hover:bg-zinc-800'
                          }`}
                        >
                          {current ? 'Current Plan' : `Simulate Switch to ${plan.name}`}
                        </button>
                      </div>
                    );
                  })}
                </div>

                <div className="border-t border-zinc-200 pt-4">
                  <h4 className="text-sm font-semibold text-zinc-900">Billing History</h4>
                  <div className="mt-3 divide-y divide-zinc-100 text-sm">
                    {activePayments.length === 0 ? (
                      <p className="py-4 text-xs text-zinc-500">No billing records yet.</p>
                    ) : (
                      activePayments.map((pay) => (
                        <div key={pay.id} className="flex flex-wrap justify-between gap-2 py-2.5">
                          <div>
                            <p className="font-medium text-zinc-900 capitalize">
                              {pay.planId} plan · <span className="font-mono text-xs">{pay.reference}</span>
                            </p>
                            <p className="text-xs text-zinc-500">
                              Simulated payment · {new Date(pay.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                          <span className="font-semibold text-zinc-900 tabular-nums">
                            {formatMoney(pay.amount, pay.currency)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
