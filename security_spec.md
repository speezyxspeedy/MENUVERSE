# MENUVERSE Security Specification

## Data Invariants
1. **Tenant Isolation**: Every restaurant-owned document (`categories`, `menuItems`, `tables`, `qrCodes`, `qrScans`, `orders`, `coupons`, `reviews`, `payments`) is scoped strictly under `/restaurants/{restaurantId}` and checks `isRestaurantOwner(restaurantId)` or `isAdmin()` for writes and private reads.
2. **PII Isolation**: User email addresses and account roles live strictly in `/users/{userId}` with owner/admin-only read access. Restaurant orders allow direct single-document `get` by unguessable order ID for guest tracking, while `list` is restricted to the restaurant owner and Super Admin.
3. **No Self-Assigned Privileges**: `/users/{userId}` creation requires `role == 'owner'`, and updates forbid non-admins from changing `role`. Super Admin privileges check verified email (`request.auth.token.email_verified == true`).
4. **Order Financial Integrity**: New orders must start with `status == 'new'`, `paymentStatus == 'unpaid'`, `discountAmount <= subtotal`, and `total` matching `subtotal - discountAmount` within `0.05` rounding tolerance. Totals, subtotal, discount, and order number are immutable after creation.
5. **Terminal State Locking**: Orders reaching `completed` or `cancelled` cannot be modified by non-admin accounts.
6. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps must match Firestore server `request.time`.
7. **URL & Input Safety**: QR target paths must match `^/r/[a-zA-Z0-9_\-/=?&]+$`, and image/logo URLs reject `javascript:` / `data:` schemes.
8. **Coupon Guarding**: Percentage discounts are capped at `100`, guest redemption only increments `usedCount` by `1` while `active == true`, `usedCount < usageLimit`, and `expiresAt > request.time`.

## Red Team Adversarial Cases Blocked
1. Guest attempting to create an order with `paymentStatus: "paid"`.
2. Guest attempting to create an order with `total: 0` when `subtotal: 500` and `discountAmount: 0`.
3. Owner A attempting to read or mutate Owner B's `/restaurants/{otherId}/orders`.
4. User attempting to self-assign `role: "super_admin"` on `/users/{uid}`.
5. Spoofed unverified admin email (`email_verified: false`).
6. Shadow field injection (`isVerified: true`) on any collection create/update.
7. Oversized document ID (`> 128` chars) or invalid regex characters.
8. Modifying a `completed` or `cancelled` order back to `preparing`.
9. Injecting `javascript:` scheme into QR `targetPath` or menu item `imageUrl`.
10. Over-redeeming an expired or exhausted coupon (`usedCount >= usageLimit`).
11. Unauthenticated scraping of `/orders`, `/users`, `/qrScans`, or `/activityLogs` via `list`.
12. Creating a menu item with `discountedPrice > price` or negative price.
