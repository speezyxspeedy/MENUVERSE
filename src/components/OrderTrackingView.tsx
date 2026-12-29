import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Clock } from 'lucide-react';
import { formatMoney } from '../lib/pricing';
import {
  getRestaurantBySlug,
  subscribeSingleOrder,
} from '../services/firestoreService';
import {
  ORDER_STATUS_FLOW,
  ORDER_STATUS_LABELS,
  OrderRecord,
  Restaurant,
} from '../types/menuverse';

interface OrderTrackingViewProps {
  slug: string;
  orderId: string;
  onNavigate: (to: string) => void;
  demoOrders?: OrderRecord[];
  demoRestaurant?: Restaurant;
}

export const OrderTrackingView: React.FC<OrderTrackingViewProps> = ({
  slug,
  orderId,
  onNavigate,
  demoOrders,
  demoRestaurant,
}) => {
  const isDemo = slug === 'cafe-bliss';
  const [restaurant, setRestaurant] = useState<Restaurant | null>(
    isDemo ? demoRestaurant || null : null
  );
  const [order, setOrder] = useState<OrderRecord | null>(
    isDemo ? demoOrders?.find((o) => o.id === orderId) || null : null
  );
  const [loading, setLoading] = useState(!isDemo);

  useEffect(() => {
    if (isDemo) {
      setOrder(demoOrders?.find((o) => o.id === orderId) || null);
      setLoading(false);
      return;
    }

    let unsub: (() => void) | undefined;
    (async () => {
      const rest = await getRestaurantBySlug(slug);
      if (!rest) {
        setLoading(false);
        return;
      }
      setRestaurant(rest);
      unsub = subscribeSingleOrder(rest.id, orderId, (nextOrder) => {
        setOrder(nextOrder);
        setLoading(false);
      });
    })();

    return () => {
      if (unsub) unsub();
    };
  }, [slug, orderId, isDemo, demoOrders]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 text-sm text-zinc-500">
        Loading order status...
      </div>
    );
  }

  if (!order || !restaurant) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 px-6">
        <div className="max-w-md rounded-xl border border-zinc-200 bg-white p-8 text-center">
          <h1 className="font-display text-2xl font-semibold text-zinc-900">
            Order not found
          </h1>
          <p className="mt-2 text-sm text-zinc-600">
            Check your tracking link or return to the restaurant menu.
          </p>
          <button
            onClick={() => onNavigate(`/r/${slug}`)}
            className="mt-6 rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white cursor-pointer"
          >
            Back to Menu
          </button>
        </div>
      </div>
    );
  }

  const currentIdx = ORDER_STATUS_FLOW.indexOf(order.status);

  return (
    <div className="min-h-screen bg-zinc-50 px-4 py-10">
      <div className="mx-auto max-w-2xl">
        <button
          onClick={() => onNavigate(`/r/${slug}`)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 hover:text-zinc-900 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to {restaurant.name}
        </button>

        <div className="mt-6 rounded-xl border border-zinc-200 bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-200 pb-5">
            <div>
              <p className="text-xs text-zinc-500">
                {restaurant.name}
                {order.tableNumber ? ` · Table ${order.tableNumber}` : ''}
                {isDemo ? ' · Demo Order' : ''}
              </p>
              <h1 className="mt-1 font-display text-3xl font-bold text-zinc-900 tabular-nums">
                Order {order.orderNumber}
              </h1>
            </div>
            <div className="text-right">
              <p className="text-xs text-zinc-500">Status</p>
              <p className="mt-0.5 text-sm font-semibold text-teal-700">
                {ORDER_STATUS_LABELS[order.status]}
              </p>
            </div>
          </div>

          {/* Progress Steps */}
          {order.status === 'cancelled' ? (
            <div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              This order was cancelled. Please speak with restaurant staff if you have any
              questions.
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-5 gap-2">
              {ORDER_STATUS_FLOW.map((step, idx) => {
                const done = idx <= currentIdx;
                return (
                  <div key={step} className="text-center">
                    <div
                      className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold ${
                        done ? 'bg-teal-700 text-white' : 'bg-zinc-100 text-zinc-400'
                      }`}
                    >
                      {done ? <CheckCircle2 className="h-4 w-4" /> : idx + 1}
                    </div>
                    <p
                      className={`mt-2 text-[11px] font-medium ${
                        done ? 'text-zinc-900' : 'text-zinc-400'
                      }`}
                    >
                      {ORDER_STATUS_LABELS[step]}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {/* Receipt */}
          <div className="mt-8 border-t border-zinc-200 pt-6">
            <h2 className="text-sm font-semibold text-zinc-900">Order Summary</h2>
            <div className="mt-3 divide-y divide-zinc-100">
              {order.items.map((item, idx) => (
                <div key={`${item.itemId}-${idx}`} className="flex justify-between gap-4 py-3 text-sm">
                  <div>
                    <p className="font-medium text-zinc-900">
                      {item.quantity} × {item.name}
                    </p>
                    {(item.variantName || item.addons.length > 0) && (
                      <p className="mt-0.5 text-xs text-zinc-500">
                        {[item.variantName, ...item.addons.map((a) => a.name)]
                          .filter(Boolean)
                          .join(', ')}
                      </p>
                    )}
                  </div>
                  <span className="font-medium text-zinc-900 tabular-nums">
                    {formatMoney(item.lineTotal, restaurant.currency)}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-4 space-y-1.5 border-t border-zinc-200 pt-4 text-sm tabular-nums">
              <div className="flex justify-between text-zinc-600">
                <span>Subtotal</span>
                <span>{formatMoney(order.subtotal, restaurant.currency)}</span>
              </div>
              {order.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount ({order.couponCode})</span>
                  <span>-{formatMoney(order.discountAmount, restaurant.currency)}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 text-base font-semibold text-zinc-900">
                <span>Total</span>
                <span>{formatMoney(order.total, restaurant.currency)}</span>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-4 text-xs text-zinc-500">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" />
                Placed {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
              <span className="font-medium text-zinc-700">
                Payment: {order.paymentMethod === 'cash' ? 'Cash on Table' : 'Pay at Counter'} ·{' '}
                {order.paymentStatus === 'paid' ? 'Paid' : 'Unpaid'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
