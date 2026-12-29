import React, { useEffect, useState } from 'react';
import { ArrowRight, Check, ChevronDown, QrCode } from 'lucide-react';
import {
  DEMO_MENU_ITEMS,
  DEMO_RESTAURANT,
  IMG_HERO,
} from '../data/demoCafeBliss';
import { formatMoney } from '../lib/pricing';
import { listPublishedRestaurants } from '../services/firestoreService';
import {
  Restaurant,
  RestaurantTheme,
  SAAS_PLANS,
  THEME_OPTIONS,
} from '../types/menuverse';
import { useAuth } from './AuthContext';
import { SafeImage } from './SafeImage';

interface LandingPageProps {
  onNavigate: (to: string) => void;
  onOpenAuth: () => void;
}

const FAQS = [
  {
    q: 'Do customers need to download an app or create an account?',
    a: 'No. Guests scan your table QR code and land straight on your mobile-ready menu in their browser. They can browse, customize dishes, apply offers, place guest orders, and track preparation status without signing up.',
  },
  {
    q: 'If I change prices or switch themes, do I have to reprint my QR codes?',
    a: 'Never. MENUVERSE encodes permanent restaurant URLs (for example /r/cafe-bliss?table=T-03) inside your QR codes. Menu updates, sold-out toggles, new offers, and theme switches appear immediately without reprinting.',
  },
  {
    q: 'How are online payments handled right now?',
    a: 'Customer orders support Cash and Pay at Counter by default so unpaid orders are never falsely marked as paid. Subscription upgrades inside the owner console run in a clearly labelled simulated payment mode during development.',
  },
  {
    q: 'Is each restaurant’s menu, order history, and analytics kept separate?',
    a: 'Yes. Every restaurant account owns an isolated workspace scoped strictly by restaurant ID and enforced through security rules. The Cafe Bliss demo workspace is also completely isolated from real accounts.',
  },
];

const SAMPLE_TESTIMONIALS = [
  {
    quote:
      'Printing separate table QR sheets cut our peak-hour order taking time in half. Waiters now focus on welcoming guests instead of copying handwritten slips.',
    author: 'Ritu Deshmukh (Sample)',
    role: 'Founder, Roast & Rye',
    outcome: '42% faster table turn during weekend brunch',
  },
  {
    quote:
      'We switch between a daylight cafe menu and our evening lounge look without touching a single dish description or losing our table QR analytics.',
    author: 'Vikramjit Gill (Sample)',
    role: 'Managing Partner, Copper House Bistro',
    outcome: 'Zero reprinting costs across 18 seasonal updates',
  },
  {
    quote:
      'Having the kitchen order desk update in real time alongside coupon validation stopped discount mistakes at the counter on day one.',
    author: 'Devika Menon (Sample)',
    role: 'Operations Lead, Grain & Crumb',
    outcome: '100% consistent order totals on every ticket',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate, onOpenAuth }) => {
  const { user, isAdmin } = useAuth();
  const [previewTheme, setPreviewTheme] = useState<RestaurantTheme>('cafe');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [liveRestaurants, setLiveRestaurants] = useState<Restaurant[]>([]);

  useEffect(() => {
    listPublishedRestaurants()
      .then((rows) => setLiveRestaurants(rows))
      .catch(() => setLiveRestaurants([]));
  }, []);

  const previewDishes = DEMO_MENU_ITEMS.filter((d) => d.isFeatured).slice(0, 3);
  const themeMeta = THEME_OPTIONS.find((t) => t.id === previewTheme) || THEME_OPTIONS[0];
  const isDarkTheme = previewTheme === 'dark' || previewTheme === 'fine_dining';

  const handlePrimaryStart = () => {
    if (user) {
      onNavigate('/dashboard');
    } else {
      onOpenAuth();
    }
  };

  return (
    <div className="min-h-screen bg-white text-zinc-900">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="font-display text-lg font-bold tracking-tight text-zinc-900 whitespace-nowrap shrink-0"
          >
            MENUVERSE
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-600">
            <a
              href="#features"
              className="hover:text-zinc-900 transition-colors whitespace-nowrap shrink-0"
            >
              Features
            </a>
            <a
              href="#showcase"
              className="hover:text-zinc-900 transition-colors whitespace-nowrap shrink-0"
            >
              Showcase
            </a>
            <a
              href="#pricing"
              className="hover:text-zinc-900 transition-colors whitespace-nowrap shrink-0"
            >
              Pricing
            </a>
            <button
              onClick={() => onNavigate('/r/cafe-bliss')}
              className="hover:text-zinc-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Demo
            </button>
            <a
              href="#faq"
              className="hover:text-zinc-900 transition-colors whitespace-nowrap shrink-0"
            >
              FAQ
            </a>
          </nav>

          <button
            onClick={handlePrimaryStart}
            className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {user ? 'Open Dashboard' : 'Get Started'}
          </button>
        </div>
      </header>

      {/* Hero Split */}
      <section className="mx-auto max-w-7xl px-6 pt-12 pb-16 lg:pt-16 lg:pb-20">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-stretch">
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-sm font-medium text-teal-700">Scan. Explore. Order.</p>
            <h1 className="mt-4 font-display text-[clamp(2.4rem,4.5vw,3.9rem)] font-bold leading-[1.06] tracking-tight text-zinc-900 text-balance">
              Every table deserves a faster digital menu.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-zinc-600">
              Launch a branded restaurant website, print custom table QR codes, take live
              dine-in orders, and track dish performance from one clean workspace without
              hiring a developer.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-5">
              <button
                onClick={handlePrimaryStart}
                className="inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-6 py-3 text-sm font-medium text-white hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Create Your Digital Restaurant
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={() => onNavigate('/r/cafe-bliss')}
                className="text-sm font-medium text-zinc-700 underline underline-offset-4 hover:text-zinc-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Explore Cafe Bliss Demo
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[320px] overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100">
              <SafeImage
                src={IMG_HERO}
                alt="Sunlit modern specialty cafe dining table with menu card"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-6 text-white">
                <p className="text-xs font-medium text-zinc-200">
                  Demo workspace · /r/cafe-bliss
                </p>
                <p className="mt-1 font-display text-lg font-semibold">
                  Cafe Bliss runs 5 categories, 20 dishes, and 8 table QR codes.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Full-width 4-column summary strip below hero */}
        <div className="mt-12 grid grid-cols-2 gap-6 border-t border-b border-zinc-200 py-6 md:grid-cols-4">
          <div>
            <p className="font-display text-2xl font-semibold text-zinc-900 tabular-nums">5</p>
            <p className="mt-1 text-sm text-zinc-600">Switchable menu themes</p>
          </div>
          <div>
            <p className="font-display text-2xl font-semibold text-zinc-900 tabular-nums">4</p>
            <p className="mt-1 text-sm text-zinc-600">Permanent QR code types</p>
          </div>
          <div>
            <p className="font-display text-2xl font-semibold text-zinc-900 tabular-nums">Live</p>
            <p className="mt-1 text-sm text-zinc-600">Kitchen order updates</p>
          </div>
          <div>
            <p className="font-display text-2xl font-semibold text-zinc-900 tabular-nums">
              ₹299/mo
            </p>
            <p className="mt-1 text-sm text-zinc-600">Starting Basic plan</p>
          </div>
        </div>
      </section>

      {/* Live Menu Theme Preview */}
      <section className="border-y border-zinc-200 bg-zinc-50 py-16">
        <div className="mx-auto max-w-7xl px-6">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <h2 className="font-display text-3xl font-semibold tracking-tight text-zinc-900 text-balance">
                Preview your customer menu in five distinct themes
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-600">
                Switch visual direction anytime without re-entering categories, variants,
                add-ons, or food photography.
              </p>
            </div>
            <button
              onClick={() => onNavigate(`/r/cafe-bliss?theme=${previewTheme}`)}
              className="inline-flex items-center gap-2 text-sm font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Full Cafe Bliss Menu
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-1 rounded-lg bg-zinc-200/70 p-1 w-fit">
            {THEME_OPTIONS.map((t) => (
              <button
                key={t.id}
                onClick={() => setPreviewTheme(t.id)}
                className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  previewTheme === t.id
                    ? 'bg-white text-zinc-900 shadow-sm'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {t.name}
              </button>
            ))}
          </div>

          <div
            className="mt-6 overflow-hidden rounded-xl border border-zinc-200 transition-colors"
            style={{
              backgroundColor: themeMeta.swatchBg,
              color: themeMeta.swatchInk,
            }}
          >
            <div className="flex flex-col justify-between gap-4 border-b border-current/10 px-6 py-5 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs opacity-70">
                  Demo preview · {themeMeta.name} · Table T-03
                </p>
                <h3
                  className="mt-1 text-2xl font-semibold"
                  style={{
                    fontFamily:
                      previewTheme === 'cafe'
                        ? 'var(--font-serif-cafe)'
                        : previewTheme === 'classic' || previewTheme === 'fine_dining'
                        ? 'var(--font-serif-classic)'
                        : 'var(--font-display)',
                  }}
                >
                  {DEMO_RESTAURANT.name}
                </h3>
              </div>
              <span
                className="text-xs font-medium tabular-nums"
                style={{ color: themeMeta.swatchAccent }}
              >
                Open · 08:00 – 23:00
              </span>
            </div>

            <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-3">
              {previewDishes.map((dish) => (
                <div
                  key={dish.id}
                  className={`flex flex-col overflow-hidden rounded-lg border ${
                    isDarkTheme ? 'border-white/10 bg-white/5' : 'border-zinc-200 bg-white/70'
                  }`}
                >
                  <div className="aspect-[4/3] w-full overflow-hidden">
                    <SafeImage
                      src={dish.imageUrl}
                      alt={dish.name}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex flex-1 flex-col p-4">
                    <p className="text-xs opacity-65">
                      {dish.isVeg ? 'Veg' : 'Non-veg'} · {dish.prepTimeMins} min
                    </p>
                    <h4 className="mt-1 text-base font-semibold leading-snug">{dish.name}</h4>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed opacity-75">
                      {dish.description}
                    </p>
                    <div className="mt-auto flex items-center justify-between pt-4">
                      <span className="text-sm font-semibold tabular-nums">
                        {formatMoney(dish.price, 'INR')}
                      </span>
                      <button
                        onClick={() => onNavigate('/r/cafe-bliss')}
                        className="text-xs font-medium underline underline-offset-4 cursor-pointer"
                        style={{ color: themeMeta.swatchAccent }}
                      >
                        Customize & order
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="mx-auto max-w-7xl px-6 py-20">
        <div className="max-w-2xl">
          <h2 className="font-display text-3xl font-semibold tracking-tight text-zinc-900">
            From printed binder to live QR ordering in four steps
          </h2>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-8 border-t border-zinc-200 pt-10 md:grid-cols-2 lg:grid-cols-4">
          {[
            {
              idx: '01.',
              title: 'Create your restaurant',
              body: 'Reserve your unique slug like menuverse.in/r/your-cafe, configure hours, and pick a theme.',
            },
            {
              idx: '02.',
              title: 'Build your menu',
              body: 'Organize categories, add dish photography, dietary tags, sizes, toppings, and instant availability.',
            },
            {
              idx: '03.',
              title: 'Print custom QRs',
              body: 'Style QR codes with brand colors and logos, then download PNG, SVG, or print-ready A4 table sheets.',
            },
            {
              idx: '04.',
              title: 'Receive live orders',
              body: 'Guests scan, customize, and submit orders straight to your real-time kitchen desk with coupon checks.',
            },
          ].map((step) => (
            <div key={step.idx}>
              <p className="font-mono text-sm font-medium text-teal-700 tabular-nums">
                {step.idx}
              </p>
              <h3 className="mt-3 font-display text-lg font-semibold text-zinc-900">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">{step.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Asymmetric Capabilities Bento */}
      <section id="features" className="border-t border-zinc-200 bg-zinc-50 py-20">
        <div className="mx-auto max-w-7xl px-6">
          <h2 className="font-display text-3xl font-semibold tracking-tight text-zinc-900 text-balance">
            Built for daily service, not just static PDFs
          </h2>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="rounded-xl border border-zinc-200 bg-white p-7 md:col-span-2">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="font-display text-xl font-semibold text-zinc-900">
                    Custom QR Code Studio
                  </h3>
                  <p className="mt-2 max-w-lg text-sm leading-relaxed text-zinc-600">
                    Generate Restaurant, Table, Category, and Promotional QR codes with custom
                    foreground colors, corner styles, framed call-to-action cards, center
                    monograms, and aggregate scan tracking. Export single PNG/SVG assets or
                    printable multi-table PDF sheets.
                  </p>
                </div>
                <QrCode className="h-8 w-8 shrink-0 text-teal-700 stroke-[1.5]" />
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  onClick={() => onNavigate('/demo/dashboard?tab=qr')}
                  className="text-sm font-medium text-teal-700 underline underline-offset-4 hover:text-teal-800 cursor-pointer"
                >
                  Try the QR Studio in Demo Mode
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white p-7">
              <h3 className="font-display text-xl font-semibold text-zinc-900">
                Live Kitchen Order Desk
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                Move orders cleanly from New to Accepted, Preparing, Ready, and Completed.
                Guest tracking updates automatically without page reloads.
              </p>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white p-7">
              <h3 className="font-display text-xl font-semibold text-zinc-900">
                Coupons & Canonical Totals
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                Configure percentage or fixed discounts scoped to all orders, categories, or
                dishes with minimum spend, expiry dates, and redemption limits.
              </p>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white p-7 md:col-span-2">
              <h3 className="font-display text-xl font-semibold text-zinc-900">
                Analytics Derived from Real Records
              </h3>
              <p className="mt-2 max-w-lg text-sm leading-relaxed text-zinc-600">
                Separate menu views, QR scans, placed orders, completed orders, and recorded
                revenue so owners always see accurate numbers. Export CSV reports for
                weekly reviews.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Showcase */}
      <section id="showcase" className="mx-auto max-w-7xl px-6 py-20">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-zinc-900">
              Explore live restaurant experiences
            </h2>
            <p className="mt-2 text-sm text-zinc-600">
              Tour the isolated Cafe Bliss demo as a guest or inside the owner console.
            </p>
          </div>
          <button
            onClick={() => onNavigate('/demo/dashboard')}
            className="text-sm font-medium text-teal-700 underline underline-offset-4 hover:text-teal-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Open Demo Owner Console
          </button>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          <div className="flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white">
            <div className="aspect-[16/10] overflow-hidden">
              <SafeImage
                src={IMG_HERO}
                alt="Cafe Bliss interior"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="flex flex-1 flex-col p-6">
              <p className="text-xs text-zinc-500">Demo Restaurant · Bengaluru</p>
              <h3 className="mt-1 font-display text-xl font-semibold text-zinc-900">
                Cafe Bliss
              </h3>
              <p className="mt-2 text-sm text-zinc-600">
                5 categories, 20 dishes with sizes & toppings, 8 tables, and sample orders.
              </p>
              <div className="mt-auto flex items-center gap-4 pt-5">
                <button
                  onClick={() => onNavigate('/r/cafe-bliss')}
                  className="text-sm font-medium text-teal-700 hover:text-teal-800 cursor-pointer"
                >
                  Open Menu
                </button>
                <span className="text-zinc-300" aria-hidden="true">
                  ·
                </span>
                <button
                  onClick={() => onNavigate('/r/cafe-bliss?table=T-03')}
                  className="text-sm font-medium text-zinc-700 hover:text-zinc-950 cursor-pointer"
                >
                  Simulate Table T-03 QR
                </button>
              </div>
            </div>
          </div>

          {liveRestaurants.slice(0, 2).map((rest) => (
            <div
              key={rest.id}
              className="flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white"
            >
              <div className="aspect-[16/10] overflow-hidden bg-zinc-100">
                <SafeImage
                  src={rest.coverUrl || IMG_HERO}
                  alt={rest.name}
                  className="h-full w-full object-cover"
                  fallbackLabel={rest.name}
                />
              </div>
              <div className="flex flex-1 flex-col p-6">
                <p className="text-xs text-zinc-500">
                  {rest.businessType} · /r/{rest.slug}
                </p>
                <h3 className="mt-1 font-display text-xl font-semibold text-zinc-900">
                  {rest.name}
                </h3>
                <p className="mt-2 line-clamp-2 text-sm text-zinc-600">
                  {rest.description || 'Published digital menu powered by MENUVERSE.'}
                </p>
                <div className="mt-auto pt-5">
                  <button
                    onClick={() => onNavigate(`/r/${rest.slug}`)}
                    className="text-sm font-medium text-teal-700 hover:text-teal-800 cursor-pointer"
                  >
                    Visit Menu
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="border-t border-zinc-200 bg-zinc-950 py-20 text-zinc-100">
        <div className="mx-auto max-w-7xl px-6">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-semibold tracking-tight text-white">
              Simple monthly plans for every stage of dining service
            </h2>
            <p className="mt-2 text-sm text-zinc-400">
              Start on a free trial inside your workspace. Simulated billing mode is active
              during development.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
            {Object.values(SAAS_PLANS).map((plan) => {
              const highlighted = plan.id === 'professional';
              return (
                <div
                  key={plan.id}
                  className={`flex flex-col rounded-xl border p-7 ${
                    highlighted
                      ? 'border-teal-500 bg-zinc-900'
                      : 'border-zinc-800 bg-zinc-900/50'
                  }`}
                >
                  <p className="text-xs font-medium text-zinc-400">{plan.audience}</p>
                  <h3 className="mt-2 font-display text-2xl font-semibold text-white">
                    {plan.name}
                  </h3>
                  <p className="mt-4 font-display text-4xl font-bold text-white tabular-nums">
                    ₹{plan.priceMonthlyInr.toLocaleString('en-IN')}
                    <span className="ml-1 text-sm font-normal text-zinc-400">/month</span>
                  </p>
                  <ul className="mt-6 space-y-3 border-t border-zinc-800 pt-6 text-sm text-zinc-300">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-teal-400" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                  <button
                    onClick={handlePrimaryStart}
                    className={`mt-8 w-full rounded-lg px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                      highlighted
                        ? 'bg-teal-600 text-white hover:bg-teal-500'
                        : 'border border-zinc-700 text-zinc-100 hover:bg-zinc-800'
                    }`}
                  >
                    Start with {plan.name}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Sample Testimonials */}
      <section className="mx-auto max-w-7xl px-6 py-20">
        <p className="text-xs font-medium text-zinc-500">Sample customer feedback</p>
        <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-zinc-900">
          Built with real hospitality workflows in mind
        </h2>
        <div className="mt-10 grid grid-cols-1 gap-8 border-t border-zinc-200 pt-10 md:grid-cols-3">
          {SAMPLE_TESTIMONIALS.map((t) => (
            <div key={t.author} className="flex flex-col">
              <p className="text-sm leading-relaxed text-zinc-700">“{t.quote}”</p>
              <div className="mt-auto pt-5">
                <p className="text-sm font-semibold text-zinc-900">{t.author}</p>
                <p className="text-xs text-zinc-500">{t.role}</p>
                <p className="mt-2 text-xs font-medium text-teal-700">{t.outcome}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="border-t border-zinc-200 bg-zinc-50 py-20">
        <div className="mx-auto max-w-3xl px-6">
          <h2 className="font-display text-3xl font-semibold tracking-tight text-zinc-900">
            Frequently asked questions
          </h2>
          <div className="mt-8 divide-y divide-zinc-200 border-t border-b border-zinc-200">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="py-5">
                  <button
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 text-left text-base font-medium text-zinc-900 cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-zinc-500 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-3 text-sm leading-relaxed text-zinc-600">{item.a}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="mx-auto max-w-7xl px-6 py-20 text-center">
        <h2 className="mx-auto max-w-2xl font-display text-4xl font-semibold tracking-tight text-zinc-900 text-balance">
          Create your digital restaurant today
        </h2>
        <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-zinc-600">
          Reserve your custom restaurant link, publish your first QR menu, and begin
          receiving live table orders without waiting on developers.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <button
            onClick={handlePrimaryStart}
            className="rounded-lg bg-teal-700 px-6 py-3 text-sm font-medium text-white hover:bg-teal-800 transition-colors cursor-pointer"
          >
            Create Your Digital Restaurant
          </button>
          <button
            onClick={() => onNavigate('/demo/dashboard')}
            className="rounded-lg border border-zinc-300 px-6 py-3 text-sm font-medium text-zinc-800 hover:bg-zinc-50 transition-colors cursor-pointer"
          >
            Explore Demo Console
          </button>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-6 py-10 text-sm text-zinc-500 sm:flex-row sm:items-center">
          <div>
            <p className="font-display font-semibold text-zinc-900">MENUVERSE</p>
            <p className="mt-1 text-xs">Scan. Explore. Order. Multi-tenant restaurant SaaS.</p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs font-medium">
            <button
              onClick={() => onNavigate('/r/cafe-bliss')}
              className="hover:text-zinc-900 cursor-pointer"
            >
              Demo Menu
            </button>
            <button
              onClick={() => onNavigate('/demo/dashboard')}
              className="hover:text-zinc-900 cursor-pointer"
            >
              Demo Console
            </button>
            <button
              onClick={() => (user ? onNavigate('/dashboard') : onOpenAuth())}
              className="hover:text-zinc-900 cursor-pointer"
            >
              Owner Login
            </button>
            {isAdmin && (
              <button
                onClick={() => onNavigate('/admin')}
                className="text-teal-700 hover:text-teal-800 cursor-pointer"
              >
                Super Admin
              </button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
};
