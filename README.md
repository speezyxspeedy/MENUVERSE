# MENUVERSE — Multi-Tenant Restaurant Digitalization SaaS

**Tagline:** Scan. Explore. Order.

MENUVERSE is a multi-tenant digital restaurant platform where restaurant owners launch branded digital websites, manage customizable menus, design and print permanent QR codes, track tables, receive real-time customer orders, run coupon offers, and review analytics derived from actual database records.

## Database & Runtime Architecture Note

This project runs on **React 19 + Vite 8 + TypeScript + Tailwind CSS v4** backed by **Firebase Authentication (Google Sign-In)** and **Firebase Firestore (Enterprise Edition)** with hardened multi-tenant security rules (`firestore.rules`) and real-time `onSnapshot` listeners. (The environment switched to Firebase Firestore because Cloud SQL instance quota was reached on the project.)

## Key Features

- **Public Marketing Landing Page**: Live interactive 5-theme preview, How It Works, asymmetric capabilities showcase, published restaurants showcase, SaaS pricing (`Basic ₹299/mo`, `Professional ₹699/mo`, `Business ₹1,499/mo`), clearly labelled sample testimonials, and FAQ.
- **Isolated Demo Mode (`Cafe Bliss`)**:
  - Public menu: `/r/cafe-bliss` (supports `?table=T-03`, `?category=...`, `?promo=BLISS15`, `?theme=...`)
  - Demo owner console: `/demo/dashboard`
  - Includes 5 categories, 20 dishes with studio food photography, 8 tables, 10 QR codes, sample orders, coupons, analytics, and clearly labelled sample reviews — completely isolated from real accounts.
- **7-Step Restaurant Onboarding Wizard (`/onboarding`)**: Name & unique slug availability check, visuals, contact/hours, brand color & theme picker, starter menu, live QR preview, and atomic publish transaction.
- **Restaurant Owner Dashboard (`/dashboard`)**:
  - **Overview**: Real KPI cards, completed revenue trend chart, order status distribution, recent orders, quick actions.
  - **Live Orders**: Real-time order queue (`New` → `Accepted` → `Preparing` → `Ready` → `Completed` / `Cancelled`) with terminal state protection. Orders remain `Unpaid` until collected at counter/table.
  - **Menu Builder**: Category CRUD/reorder/visibility, dish CRUD with discounted pricing, veg/non-veg, prep times, availability toggles, dynamic size variants, add-ons/toppings, and subscription item limits.
  - **QR Code Studio**: Customize Restaurant, Table, Category, and Promo QR codes (colors, eye style, frame, CTA text, center monogram), download **PNG**, **SVG**, and multi-card print-ready A4 **PDF sheets** (`jsPDF`), plus aggregate scan tracking.
  - **Tables Management**: Indoor, Outdoor, VIP, Takeaway tables with availability status and active order links.
  - **Offers & Coupons**: Percentage or fixed discounts, minimum order value, expiry dates, usage limits, and category/item scoping.
  - **Analytics**: Separated metrics for scans, unique sessions, placed orders, completed orders, and recorded revenue, Recharts charts, dish rankings, table activity, and CSV export.
  - **Settings & Billing**: Live 5-theme switcher, brand color, publish toggle, and plan management using a clearly labelled **simulated payment mode**.
- **Super Admin Console (`/admin`)**: Protected platform overview, real MRR from subscription records, restaurant suspend/activate controls, plan breakdown, and activity audit logs.

## Security Safeguards

- Hardened `firestore.rules` enforcing default-deny, strict schema blueprints (`hasAll`/`hasOnly`), tenant isolation (`isRestaurantOwner`), verified email checks for Super Admin, server timestamps (`request.time`), order arithmetic verification (`total == subtotal - discountAmount`), terminal state locking, URL scheme sanitization, and private PII isolation.
- Security rules lint cleanly with `@firebase/eslint-plugin-security-rules`.

## Commands

```bash
# Run unit tests (pricing, coupons, QR URLs, status locks, limits, routing)
npx tsx --test src/lib/pricing.test.ts

# Lint Firestore security rules
npx eslint firestore.rules

# Production build
npm run build
```

## Securing Secrets & Publishing to GitHub

- `firebase-applet-config.json`, `.env*` (except `.env.example`), `*service-account*.json`, `*.pem`, `*.key`, and Firebase debug logs are listed in `.gitignore` so they are never committed.
- For clean GitHub clones or CI deployments, copy `firebase-applet-config.example.json` to `firebase-applet-config.json` (kept local) or supply `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_DATABASE_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, and `VITE_FIREBASE_OAUTH_CLIENT_ID` as deployment environment variables.
- Note that Firebase web API keys identify your Firebase project in the browser; actual data protection is enforced by `firestore.rules` and API key restrictions. If `firebase-applet-config.json` was previously pushed to a public GitHub repository:
  1. Open **Google Cloud Console → APIs & Services → Credentials**, rotate the flagged API key, and add **HTTP referrer restrictions** (your app domain only) plus **API restrictions** (Identity Toolkit, Firestore, Token Service).
  2. Remove the file from existing Git history if it was already committed (`git rm --cached firebase-applet-config.json` or clean history with `git filter-repo` before force-pushing).
  3. Confirm GitHub Secret Scanning shows no remaining alerts.

## Notes for Production Review

Review and further test `firestore.rules` in the Firebase Emulator Suite before opening the platform broadly to public traffic. Online payment processing (e.g., Razorpay) is intentionally left as a modular future integration; all billing upgrades currently record `simulated_paid` entries only.
