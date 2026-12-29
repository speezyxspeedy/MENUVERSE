import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import {
  IMG_BRUNCH,
  IMG_COFFEE,
  IMG_HERO,
  IMG_PASTA,
} from '../data/demoCafeBliss';
import {
  buildFullQrUrl,
  buildQrTargetPath,
  slugifyRestaurantName,
  slugSchema,
} from '../lib/pricing';
import {
  checkSlugAvailable,
  createRestaurantAtomic,
  saveCategory,
  saveMenuItem,
  saveQrCode,
} from '../services/firestoreService';
import { CurrencyCode, Restaurant, RestaurantTheme, THEME_OPTIONS } from '../types/menuverse';
import { useAuth } from './AuthContext';
import { QrCodeRenderer } from './QrCodeRenderer';

interface OnboardingWizardProps {
  onNavigate: (to: string) => void;
  onCreated: (restaurant: Restaurant) => void;
}

const BUSINESS_TYPES = [
  'Specialty Cafe & Bistro',
  'Casual Dining Restaurant',
  'Fine Dining',
  'Bakery & Dessert Bar',
  'Quick Service / Cloud Kitchen',
  'Lounge & Cocktail Bar',
];

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  onNavigate,
  onCreated,
}) => {
  const { user, signInWithGoogle } = useAuth();
  const [step, setStep] = useState(1);

  // Step 1
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [businessType, setBusinessType] = useState(BUSINESS_TYPES[0]);
  const [slugStatus, setSlugStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const [slugError, setSlugError] = useState('');

  // Step 2
  const [logoUrl, setLogoUrl] = useState('');
  const [coverUrl, setCoverUrl] = useState(IMG_HERO);

  // Step 3
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [openingTime, setOpeningTime] = useState('08:30');
  const [closingTime, setClosingTime] = useState('22:30');
  const [currency, setCurrency] = useState<CurrencyCode>('INR');

  // Step 4
  const [brandColor, setBrandColor] = useState('#0F766E');
  const [theme, setTheme] = useState<RestaurantTheme>('minimal');

  // Step 5
  const [firstCategoryName, setFirstCategoryName] = useState('Signature Plates');
  const [firstDishName, setFirstDishName] = useState('House Special Bowl');
  const [firstDishPrice, setFirstDishPrice] = useState('340');
  const [firstDishVeg, setFirstDishVeg] = useState(true);

  // Step 6
  const [qrCta, setQrCta] = useState('Scan to Explore Our Menu');
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 px-6">
        <div className="max-w-md w-full rounded-xl border border-zinc-200 bg-white p-8 text-center">
          <h1 className="font-display text-2xl font-semibold text-zinc-900">
            Sign in to create your restaurant
          </h1>
          <p className="mt-2 text-sm text-zinc-600">
            Your restaurant data stays strictly isolated under your verified account.
          </p>
          <button
            onClick={() => signInWithGoogle()}
            className="mt-6 w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800 cursor-pointer"
          >
            Continue with Google
          </button>
          <button
            onClick={() => onNavigate('/')}
            className="mt-4 text-xs font-medium text-zinc-500 hover:text-zinc-900 cursor-pointer"
          >
            Return Home
          </button>
        </div>
      </div>
    );
  }

  const handleNameChange = (val: string) => {
    setName(val);
    const nextSlug = slugifyRestaurantName(val);
    setSlug(nextSlug);
    setSlugStatus('idle');
    setSlugError('');
  };

  const verifySlug = async () => {
    const parsed = slugSchema.safeParse(slug);
    if (!parsed.success) {
      setSlugError(parsed.error.issues[0].message);
      setSlugStatus('idle');
      return false;
    }
    setSlugError('');
    setSlugStatus('checking');
    const ok = await checkSlugAvailable(slug);
    setSlugStatus(ok ? 'available' : 'taken');
    if (!ok) setSlugError('This slug is already reserved. Please choose another.');
    return ok;
  };

  const handleNext = async () => {
    if (step === 1) {
      if (name.trim().length < 2) {
        setSlugError('Enter your restaurant name first.');
        return;
      }
      const ok = await verifySlug();
      if (!ok) return;
    }
    setStep((s) => Math.min(7, s + 1));
  };

  const handlePublish = async () => {
    setPublishError(null);
    setPublishing(true);
    try {
      const rest = await createRestaurantAtomic({
        name: name.trim(),
        slug: slug.trim(),
        businessType,
        description: `${businessType} powered by MENUVERSE.`,
        logoUrl: logoUrl.trim(),
        coverUrl: coverUrl.trim(),
        address: address.trim(),
        phone: phone.trim(),
        openingTime,
        closingTime,
        brandColor,
        theme,
        currency,
        published: true,
        planId: 'basic',
        subscriptionStatus: 'trial',
      });

      const cat = await saveCategory(rest.id, {
        name: firstCategoryName.trim() || 'Menu Highlights',
        description: 'Our featured dishes',
        sortOrder: 0,
        enabled: true,
      });

      if (firstDishName.trim()) {
        await saveMenuItem(rest.id, {
          categoryId: cat.id,
          name: firstDishName.trim(),
          description: 'Prepared fresh to order.',
          price: Math.max(0, Number(firstDishPrice) || 250),
          imageUrl: IMG_PASTA,
          isVeg: firstDishVeg,
          isBestseller: true,
          isFeatured: true,
          available: true,
          prepTimeMins: 15,
          variants: [],
          addons: [],
        });
      }

      await saveQrCode(rest.id, {
        type: 'restaurant',
        label: 'Main Menu QR',
        targetPath: buildQrTargetPath({ slug: rest.slug, type: 'restaurant' }),
        fgColor: brandColor,
        bgColor: '#FFFFFF',
        eyeStyle: 'rounded',
        frameStyle: 'card',
        ctaText: qrCta || 'Scan to Explore Menu',
        showLogo: true,
        active: true,
      });

      onCreated(rest);
      onNavigate('/dashboard');
    } catch (err) {
      setPublishError(err instanceof Error ? err.message : 'Could not publish restaurant.');
    } finally {
      setPublishing(false);
    }
  };

  const stepLabels = [
    'Name & Slug',
    'Visuals',
    'Contact & Hours',
    'Theme',
    'Starter Menu',
    'First QR',
    'Publish',
  ];

  const qrPreviewUrl = buildFullQrUrl(
    buildQrTargetPath({ slug: slug || 'your-restaurant', type: 'restaurant' })
  );

  return (
    <div className="min-h-screen bg-zinc-50 px-6 py-10">
      <div className="mx-auto max-w-3xl">
        <div className="flex items-center justify-between">
          <button
            onClick={() => onNavigate('/dashboard')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 hover:text-zinc-900 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
          <p className="text-xs font-medium text-zinc-500 tabular-nums">
            Step {step} of 7 · {stepLabels[step - 1]}
          </p>
        </div>

        {/* Progress Bar */}
        <div className="mt-4 grid grid-cols-7 gap-1.5">
          {stepLabels.map((lbl, idx) => (
            <div
              key={lbl}
              className={`h-1.5 rounded-full ${
                idx + 1 <= step ? 'bg-teal-700' : 'bg-zinc-200'
              }`}
            />
          ))}
        </div>

        <div className="mt-6 rounded-xl border border-zinc-200 bg-white p-8">
          {step === 1 && (
            <div>
              <h1 className="font-display text-2xl font-semibold text-zinc-900">
                Name your restaurant
              </h1>
              <p className="mt-1 text-sm text-zinc-600">
                We will reserve a unique permanent link for your digital menu and QR codes.
              </p>

              <div className="mt-6 space-y-4">
                <div>
                  <label className="text-xs font-medium text-zinc-700">Restaurant Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="e.g., Harbor Coffee House"
                    className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm outline-none focus:border-teal-600"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-zinc-700">Business Type</label>
                  <select
                    value={businessType}
                    onChange={(e) => setBusinessType(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm outline-none focus:border-teal-600"
                  >
                    {BUSINESS_TYPES.map((bt) => (
                      <option key={bt} value={bt}>
                        {bt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-zinc-700">Public URL Slug</label>
                  <div className="mt-1.5 flex items-center gap-2">
                    <span className="text-sm text-zinc-500">menuverse.in/r/</span>
                    <input
                      type="text"
                      value={slug}
                      onChange={(e) => {
                        setSlug(slugifyRestaurantName(e.target.value));
                        setSlugStatus('idle');
                        setSlugError('');
                      }}
                      className="flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-sm font-mono outline-none focus:border-teal-600"
                    />
                    <button
                      type="button"
                      onClick={verifySlug}
                      className="rounded-lg border border-zinc-300 px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 cursor-pointer"
                    >
                      Check
                    </button>
                  </div>
                  {slugStatus === 'available' && (
                    <p className="mt-1.5 text-xs text-emerald-700">
                      Slug is available and ready to reserve.
                    </p>
                  )}
                  {slugError && <p className="mt-1.5 text-xs text-red-600">{slugError}</p>}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div>
              <h1 className="font-display text-2xl font-semibold text-zinc-900">
                Logo and cover photography
              </h1>
              <p className="mt-1 text-sm text-zinc-600">
                Paste an HTTPS image link or pick one of our curated hospitality backdrops.
              </p>

              <div className="mt-6 space-y-4">
                <div>
                  <label className="text-xs font-medium text-zinc-700">Cover Image URL</label>
                  <input
                    type="text"
                    value={coverUrl}
                    onChange={(e) => setCoverUrl(e.target.value)}
                    placeholder="https://..."
                    className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm outline-none"
                  />
                  <div className="mt-3 grid grid-cols-3 gap-3">
                    {[IMG_HERO, IMG_COFFEE, IMG_BRUNCH].map((img) => (
                      <button
                        key={img}
                        type="button"
                        onClick={() => setCoverUrl(img)}
                        className={`overflow-hidden rounded-lg border-2 cursor-pointer ${
                          coverUrl === img ? 'border-teal-700' : 'border-transparent'
                        }`}
                      >
                        <img src={img} alt="Cover option" className="h-20 w-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="text-xs font-medium text-zinc-700">Logo URL (optional)</label>
                  <input
                    type="text"
                    value={logoUrl}
                    onChange={(e) => setLogoUrl(e.target.value)}
                    placeholder="https://..."
                    className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div>
              <h1 className="font-display text-2xl font-semibold text-zinc-900">
                Location, contact, and opening hours
              </h1>
              <div className="mt-6 space-y-4">
                <div>
                  <label className="text-xs font-medium text-zinc-700">Address</label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Street, area, city"
                    className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm outline-none"
                  />
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-medium text-zinc-700">Contact Number</label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98..."
                      className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-zinc-700">Currency</label>
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                      className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm outline-none"
                    >
                      <option value="INR">INR (₹)</option>
                      <option value="USD">USD ($)</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-medium text-zinc-700">Opening Time</label>
                    <input
                      type="time"
                      value={openingTime}
                      onChange={(e) => setOpeningTime(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-zinc-700">Closing Time</label>
                    <input
                      type="time"
                      value={closingTime}
                      onChange={(e) => setClosingTime(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div>
              <h1 className="font-display text-2xl font-semibold text-zinc-900">
                Choose your brand color and menu theme
              </h1>
              <div className="mt-6 flex items-center gap-4">
                <label className="text-xs font-medium text-zinc-700">Brand Accent Color</label>
                <input
                  type="color"
                  value={brandColor}
                  onChange={(e) => setBrandColor(e.target.value)}
                  className="h-9 w-14 cursor-pointer rounded border border-zinc-300"
                />
                <span className="font-mono text-xs text-zinc-600">{brandColor}</span>
              </div>
              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {THEME_OPTIONS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTheme(t.id)}
                    className={`flex items-start gap-3 rounded-xl border p-4 text-left cursor-pointer ${
                      theme === t.id ? 'border-teal-700 bg-teal-50/40' : 'border-zinc-200'
                    }`}
                  >
                    <div
                      className="mt-0.5 h-8 w-8 shrink-0 rounded-md border border-zinc-300"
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
          )}

          {step === 5 && (
            <div>
              <h1 className="font-display text-2xl font-semibold text-zinc-900">
                Add your first category and dish
              </h1>
              <p className="mt-1 text-sm text-zinc-600">
                You can expand your full menu with customizations inside the dashboard.
              </p>
              <div className="mt-6 space-y-4">
                <div>
                  <label className="text-xs font-medium text-zinc-700">Category Name</label>
                  <input
                    type="text"
                    value={firstCategoryName}
                    onChange={(e) => setFirstCategoryName(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm outline-none"
                  />
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-medium text-zinc-700">Starter Dish Name</label>
                    <input
                      type="text"
                      value={firstDishName}
                      onChange={(e) => setFirstDishName(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-zinc-700">Price ({currency})</label>
                    <input
                      type="number"
                      value={firstDishPrice}
                      onChange={(e) => setFirstDishPrice(e.target.value)}
                      min="0"
                      className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm outline-none tabular-nums"
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-sm text-zinc-700">
                  <input
                    type="checkbox"
                    checked={firstDishVeg}
                    onChange={(e) => setFirstDishVeg(e.target.checked)}
                  />
                  Vegetarian dish
                </label>
              </div>
            </div>
          )}

          {step === 6 && (
            <div className="flex flex-col items-center text-center">
              <h1 className="font-display text-2xl font-semibold text-zinc-900">
                Preview your first QR code
              </h1>
              <p className="mt-1 text-sm text-zinc-600">
                Permanent URL: <span className="font-mono">/r/{slug}</span>
              </p>
              <div className="mt-6">
                <QrCodeRenderer
                  value={qrPreviewUrl}
                  size={180}
                  fgColor={brandColor}
                  bgColor="#FFFFFF"
                  eyeStyle="rounded"
                  frameStyle="card"
                  ctaText={qrCta}
                  restaurantName={name || 'Your Restaurant'}
                />
              </div>
              <input
                type="text"
                value={qrCta}
                onChange={(e) => setQrCta(e.target.value)}
                className="mt-5 w-full max-w-xs rounded-lg border border-zinc-300 px-3 py-2 text-center text-sm outline-none"
                placeholder="Call-to-action text"
              />
            </div>
          )}

          {step === 7 && (
            <div>
              <h1 className="font-display text-2xl font-semibold text-zinc-900">
                Ready to publish {name}
              </h1>
              <div className="mt-5 divide-y divide-zinc-200 rounded-xl border border-zinc-200 text-sm">
                <div className="flex justify-between p-4">
                  <span className="text-zinc-500">Public Link</span>
                  <span className="font-mono text-zinc-900">/r/{slug}</span>
                </div>
                <div className="flex justify-between p-4">
                  <span className="text-zinc-500">Business Type</span>
                  <span className="text-zinc-900">{businessType}</span>
                </div>
                <div className="flex justify-between p-4">
                  <span className="text-zinc-500">Theme</span>
                  <span className="text-zinc-900">
                    {THEME_OPTIONS.find((t) => t.id === theme)?.name}
                  </span>
                </div>
                <div className="flex justify-between p-4">
                  <span className="text-zinc-500">Hours</span>
                  <span className="tabular-nums text-zinc-900">
                    {openingTime} – {closingTime}
                  </span>
                </div>
                <div className="flex justify-between p-4">
                  <span className="text-zinc-500">Starter Plan</span>
                  <span className="text-zinc-900">Basic (Trial)</span>
                </div>
              </div>
              {publishError && (
                <p className="mt-4 text-sm text-red-600">{publishError}</p>
              )}
            </div>
          )}

          {/* Footer Controls */}
          <div className="mt-8 flex items-center justify-between border-t border-zinc-200 pt-6">
            <button
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              disabled={step === 1}
              className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 disabled:opacity-40 cursor-pointer"
            >
              Previous
            </button>
            {step < 7 ? (
              <button
                onClick={handleNext}
                className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2 text-sm font-medium text-white hover:bg-teal-800 cursor-pointer"
              >
                Continue
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                onClick={handlePublish}
                disabled={publishing}
                className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-6 py-2.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
              >
                <Check className="h-4 w-4" />
                {publishing ? 'Publishing...' : 'Publish Restaurant'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
