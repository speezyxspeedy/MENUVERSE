/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './components/AuthContext';
import { AuthModal } from './components/AuthModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { OnboardingWizard } from './components/OnboardingWizard';
import { OrderTrackingView } from './components/OrderTrackingView';
import { PublicRestaurantMenu } from './components/PublicRestaurantMenu';
import { RestaurantDashboard } from './components/RestaurantDashboard';
import { SuperAdminPanel } from './components/SuperAdminPanel';
import {
  DEMO_CATEGORIES,
  DEMO_COUPONS,
  DEMO_MENU_ITEMS,
  DEMO_ORDERS,
  DEMO_PAYMENTS,
  DEMO_QR_CODES,
  DEMO_RESTAURANT,
  DEMO_REVIEWS,
  DEMO_SCANS,
  DEMO_TABLES,
} from './data/demoCafeBliss';
import { useSpaRouter } from './lib/router';
import { listOwnerRestaurants } from './services/firestoreService';
import { Restaurant } from './types/menuverse';

function MenuverseAppShell() {
  const { user, authReady } = useAuth();
  const { route, navigate } = useSpaRouter();
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Real Owner Restaurants
  const [ownerRestaurants, setOwnerRestaurants] = useState<Restaurant[]>([]);
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string | undefined>();

  // Isolated Demo State (Cafe Bliss) — never touches real restaurant accounts
  const [demoRestaurant, setDemoRestaurant] = useState(DEMO_RESTAURANT);
  const [demoCategories, setDemoCategories] = useState(DEMO_CATEGORIES);
  const [demoMenuItems, setDemoMenuItems] = useState(DEMO_MENU_ITEMS);
  const [demoTables, setDemoTables] = useState(DEMO_TABLES);
  const [demoQrCodes, setDemoQrCodes] = useState(DEMO_QR_CODES);
  const [demoOrders, setDemoOrders] = useState(DEMO_ORDERS);
  const [demoCoupons, setDemoCoupons] = useState(DEMO_COUPONS);
  const [demoReviews, setDemoReviews] = useState(DEMO_REVIEWS);
  const [demoPayments, setDemoPayments] = useState(DEMO_PAYMENTS);

  useEffect(() => {
    if (!authReady || !user) {
      setOwnerRestaurants([]);
      setSelectedRestaurantId(undefined);
      return;
    }
    listOwnerRestaurants(user.uid)
      .then((rows) => {
        setOwnerRestaurants(rows);
        if (rows.length > 0) {
          setSelectedRestaurantId((prev) => prev || rows[0].id);
        }
      })
      .catch(() => setOwnerRestaurants([]));
  }, [authReady, user]);

  const tabParam = route.search.get('tab') as
    | 'overview'
    | 'orders'
    | 'menu'
    | 'qr'
    | 'tables'
    | 'offers'
    | 'analytics'
    | 'settings'
    | null;

  return (
    <>
      {route.view === 'landing' && (
        <LandingPage
          onNavigate={navigate}
          onOpenAuth={() => setAuthModalOpen(true)}
        />
      )}

      {route.view === 'public_menu' && route.slug && (
        <PublicRestaurantMenu
          slug={route.slug}
          search={route.search}
          onNavigate={navigate}
          demoState={
            route.slug === 'cafe-bliss'
              ? {
                  restaurant: demoRestaurant,
                  categories: demoCategories,
                  menuItems: demoMenuItems,
                  coupons: demoCoupons,
                  reviews: demoReviews,
                  onPlaceDemoOrder: (ord) => setDemoOrders((prev) => [ord, ...prev]),
                  onAddDemoReview: (rev) => setDemoReviews((prev) => [rev, ...prev]),
                }
              : undefined
          }
        />
      )}

      {route.view === 'order_tracking' && route.slug && route.orderId && (
        <OrderTrackingView
          slug={route.slug}
          orderId={route.orderId}
          onNavigate={navigate}
          demoRestaurant={route.slug === 'cafe-bliss' ? demoRestaurant : undefined}
          demoOrders={route.slug === 'cafe-bliss' ? demoOrders : undefined}
        />
      )}

      {route.view === 'onboarding' && (
        <OnboardingWizard
          onNavigate={navigate}
          onCreated={(rest) => {
            setOwnerRestaurants((prev) => [rest, ...prev]);
            setSelectedRestaurantId(rest.id);
          }}
        />
      )}

      {route.view === 'dashboard' &&
        (user ? (
          <RestaurantDashboard
            mode="real"
            initialTab={tabParam || 'overview'}
            restaurants={ownerRestaurants}
            selectedRestaurantId={selectedRestaurantId}
            onSelectRestaurant={setSelectedRestaurantId}
            onNavigate={navigate}
          />
        ) : (
          <LandingPage
            onNavigate={navigate}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        ))}

      {route.view === 'demo_dashboard' && (
        <RestaurantDashboard
          mode="demo"
          initialTab={tabParam || 'overview'}
          onNavigate={navigate}
          demoData={{
            restaurant: demoRestaurant,
            setRestaurant: setDemoRestaurant,
            categories: demoCategories,
            setCategories: setDemoCategories,
            menuItems: demoMenuItems,
            setMenuItems: setDemoMenuItems,
            tables: demoTables,
            setTables: setDemoTables,
            qrCodes: demoQrCodes,
            setQrCodes: setDemoQrCodes,
            orders: demoOrders,
            setOrders: setDemoOrders,
            coupons: demoCoupons,
            setCoupons: setDemoCoupons,
            scans: DEMO_SCANS,
            payments: demoPayments,
            setPayments: setDemoPayments,
          }}
        />
      )}

      {route.view === 'admin' && <SuperAdminPanel onNavigate={navigate} />}

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={() => navigate('/dashboard')}
        onExploreDemo={() => navigate('/demo/dashboard')}
      />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <MenuverseAppShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
