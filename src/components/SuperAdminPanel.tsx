import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import {
  adminListActivityLogs,
  adminListAllRestaurants,
  adminUpdateRestaurantStatus,
} from '../services/firestoreService';
import { ActivityLog, Restaurant, SAAS_PLANS } from '../types/menuverse';
import { useAuth } from './AuthContext';

interface SuperAdminPanelProps {
  onNavigate: (to: string) => void;
}

export const SuperAdminPanel: React.FC<SuperAdminPanelProps> = ({ onNavigate }) => {
  const { user, isAdmin, authReady, signInWithGoogle } = useAuth();
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'restaurants' | 'plans' | 'logs'>('restaurants');

  useEffect(() => {
    if (!authReady || !isAdmin) {
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const [allRest, allLogs] = await Promise.all([
          adminListAllRestaurants(),
          adminListActivityLogs(),
        ]);
        setRestaurants(allRest);
        setLogs(allLogs);
      } finally {
        setLoading(false);
      }
    })();
  }, [authReady, isAdmin]);

  const metrics = useMemo(() => {
    const activeSubs = restaurants.filter((r) => r.subscriptionStatus === 'active');
    const trialCount = restaurants.filter((r) => r.subscriptionStatus === 'trial').length;
    const mrr = activeSubs.reduce(
      (sum, r) => sum + SAAS_PLANS[r.planId].priceMonthlyInr,
      0
    );
    return {
      total: restaurants.length,
      activeSubs: activeSubs.length,
      trialCount,
      mrr,
    };
  }, [restaurants]);

  const toggleStatus = async (r: Restaurant) => {
    const next = r.status === 'active' ? 'suspended' : 'active';
    await adminUpdateRestaurantStatus(r.id, next);
    setRestaurants((prev) => prev.map((x) => (x.id === r.id ? { ...x, status: next } : x)));
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 text-sm text-zinc-500">
        Verifying permissions...
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 px-6">
        <div className="max-w-md rounded-xl border border-zinc-200 bg-white p-8 text-center">
          <ShieldCheck className="mx-auto h-8 w-8 text-zinc-400" />
          <h1 className="mt-4 font-display text-2xl font-semibold text-zinc-900">
            Super Admin Access Required
          </h1>
          <p className="mt-2 text-sm text-zinc-600">
            Sign in with the verified administrator account to access platform governance.
          </p>
          {!user && (
            <button
              onClick={() => signInWithGoogle()}
              className="mt-6 w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white cursor-pointer"
            >
              Sign in with Google
            </button>
          )}
          <button
            onClick={() => onNavigate('/')}
            className="mt-4 text-xs font-medium text-zinc-500 hover:text-zinc-900 cursor-pointer"
          >
            Back to MENUVERSE
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-4">
            <button
              onClick={() => onNavigate('/')}
              className="inline-flex items-center gap-1.5 text-sm text-zinc-600 hover:text-zinc-900 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              Exit
            </button>
            <h1 className="font-display text-lg font-semibold text-zinc-900">
              MENUVERSE Platform Admin
            </h1>
          </div>
          <p className="text-xs text-zinc-500">{user.email}</p>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8 space-y-8">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <div className="rounded-xl border border-zinc-200 bg-white p-5">
            <p className="text-xs text-zinc-500">Total Restaurants</p>
            <p className="mt-2 font-display text-3xl font-semibold text-zinc-900 tabular-nums">
              {metrics.total}
            </p>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-white p-5">
            <p className="text-xs text-zinc-500">Active Subscriptions</p>
            <p className="mt-2 font-display text-3xl font-semibold text-zinc-900 tabular-nums">
              {metrics.activeSubs}
            </p>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-white p-5">
            <p className="text-xs text-zinc-500">Trial Accounts</p>
            <p className="mt-2 font-display text-3xl font-semibold text-zinc-900 tabular-nums">
              {metrics.trialCount}
            </p>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-white p-5">
            <p className="text-xs text-zinc-500">Recorded Plan MRR</p>
            <p className="mt-2 font-display text-3xl font-semibold text-zinc-900 tabular-nums">
              ₹{metrics.mrr.toLocaleString('en-IN')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-zinc-200/70 p-1 w-fit">
          {(
            [
              ['restaurants', 'Restaurants'],
              ['plans', 'Subscription Plans'],
              ['logs', 'Activity Logs'],
            ] as const
          ).map(([id, lbl]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`rounded-md px-3.5 py-2 text-xs font-medium cursor-pointer ${
                tab === id ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        {loading ? (
          <p className="text-sm text-zinc-500">Loading platform records...</p>
        ) : tab === 'restaurants' ? (
          <div className="rounded-xl border border-zinc-200 bg-white overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-xs text-zinc-500">
                <tr>
                  <th className="px-6 py-3 font-medium">Restaurant</th>
                  <th className="px-6 py-3 font-medium">Slug</th>
                  <th className="px-6 py-3 font-medium">Plan</th>
                  <th className="px-6 py-3 font-medium">Billing</th>
                  <th className="px-6 py-3 font-medium">Account</th>
                  <th className="px-6 py-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {restaurants.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-10 text-center text-zinc-500">
                      No real restaurants registered yet.
                    </td>
                  </tr>
                ) : (
                  restaurants.map((r) => (
                    <tr key={r.id} className="hover:bg-zinc-50">
                      <td className="px-6 py-3 font-medium text-zinc-900">{r.name}</td>
                      <td className="px-6 py-3 font-mono text-xs text-zinc-600">/r/{r.slug}</td>
                      <td className="px-6 py-3 capitalize text-zinc-700">{r.planId}</td>
                      <td className="px-6 py-3 capitalize text-zinc-600">
                        {r.subscriptionStatus}
                      </td>
                      <td className="px-6 py-3">
                        <span
                          className={`text-xs font-medium ${
                            r.status === 'active' ? 'text-emerald-700' : 'text-red-600'
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-right">
                        <button
                          onClick={() => toggleStatus(r)}
                          className="text-xs font-medium text-teal-700 hover:text-teal-800 cursor-pointer"
                        >
                          {r.status === 'active' ? 'Suspend' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : tab === 'plans' ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {Object.values(SAAS_PLANS).map((p) => (
              <div key={p.id} className="rounded-xl border border-zinc-200 bg-white p-6">
                <h3 className="font-display text-xl font-semibold text-zinc-900">{p.name}</h3>
                <p className="mt-2 font-display text-2xl font-bold tabular-nums text-zinc-900">
                  ₹{p.priceMonthlyInr.toLocaleString('en-IN')}/mo
                </p>
                <p className="mt-2 text-xs text-zinc-500">
                  Subscribers on plan:{' '}
                  <strong className="tabular-nums">
                    {restaurants.filter((r) => r.planId === p.id).length}
                  </strong>
                </p>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-zinc-200 bg-white divide-y divide-zinc-100">
            {logs.length === 0 ? (
              <p className="p-8 text-center text-sm text-zinc-500">No activity logs yet.</p>
            ) : (
              logs.map((log) => (
                <div key={log.id} className="flex flex-wrap items-center justify-between gap-4 px-6 py-3 text-sm">
                  <div>
                    <p className="font-medium text-zinc-900">{log.summary}</p>
                    <p className="text-xs text-zinc-500">
                      {log.action} · {log.actorRole}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-zinc-500 tabular-nums">
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </main>
    </div>
  );
};
