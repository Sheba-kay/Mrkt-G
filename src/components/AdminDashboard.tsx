import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';

import {
  ShieldAlert,
  ShieldCheck,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Users,
  Eye,
  Trash2,
  Lock,
  Star,
  Activity,
  Database,
  Download
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { SmartImage } from './ui/SmartImage';
import { formatCurrency, formatRelativeTime } from '../utils/formatters';
import { reportsApi } from '../api/reportsApi';
import { AdminUsersPanel } from './AdminUsersPanel';
import { AdminVerificationPanel } from './AdminVerificationPanel';
import type { AdminStats } from '../types';

const DbSchemaModal = lazy(() => import('./DbSchemaModal').then(m => ({ default: m.DbSchemaModal })));

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export const AdminDashboard: React.FC = () => {
  const {
    reports,
    dismissReport,
    removeListingForReport,
    listings,
    deleteListing,
    openCattleDetail,
    currency,
    dataSource
  } = useMarketplace();

  const [activeTab, setActiveTab] = useState<'reports' | 'listings' | 'verifications' | 'users'>('reports');
  const [isDbModalOpen, setIsDbModalOpen] = useState(false);

  const pendingReports = (reports || []).filter(r => r.status === 'pending');
  const resolvedReports = (reports || [])
    .filter(r => r.status === 'resolved' || r.status === 'dismissed')
    .sort((a, b) => new Date(b.resolvedAt || b.createdAt).getTime() - new Date(a.resolvedAt || a.createdAt).getTime());

  // Listing & report figures come from live (database-loaded) state so they
  // update instantly after moderation actions.
  const activeListings = listings.filter(c => c.status === 'active');
  const activeDistricts = new Set(activeListings.map(c => c.district)).size;
  const closedLast30Days = resolvedReports.filter(
    r => r.resolvedAt && Date.now() - new Date(r.resolvedAt).getTime() <= THIRTY_DAYS_MS
  ).length;

  // Seller figures need the users table, so they come from the server.
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [statsError, setStatsError] = useState(false);
  const [statsVersion, setStatsVersion] = useState(0);
  const refreshStats = () => setStatsVersion(v => v + 1);
  useEffect(() => {
    if (dataSource !== 'database') return;
    let cancelled = false;
    reportsApi.adminStats()
      .then(s => { if (!cancelled) { setStats(s); setStatsError(false); } })
      .catch(() => { if (!cancelled) setStatsError(true); });
    return () => { cancelled = true; };
  }, [dataSource, statsVersion]);

  // Offline fallback: derive seller figures from the sellers seen on listings.
  const offlineSellers = useMemo(() => {
    const sellers = new Map(listings.map(c => [c.seller.id, c.seller]));
    const all = [...sellers.values()];
    return {
      verifiedSellers: all.filter(s => s.verificationStatus === 'verified').length,
      totalSellers: all.length,
      pendingVerifications: all.filter(s => s.verificationStatus === 'pending').length
    };
  }, [listings]);
  const sellerStats = stats ?? (dataSource === 'offline' ? offlineSellers : null);

  return (
    <div className="max-w-7xl mx-auto py-8 px-4 space-y-8 text-stone-200">
      {/* Admin Banner */}
      <div className="bg-gradient-to-r from-rose-950/70 via-stone-900 to-stone-900 border border-rose-900/50 rounded-3xl p-6 sm:p-8 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-3xl bg-rose-500/20 text-rose-400 border border-rose-500/40 flex items-center justify-center">
            <Lock className="w-8 h-8" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black text-white">Marketplace Administration</h1>
              <span className="bg-rose-950 text-rose-300 text-xs font-bold px-2.5 py-0.5 rounded-full border border-rose-800">
                Super Admin
              </span>
            </div>
            <p className="text-xs text-stone-400 mt-1">
              Livestock disease surveillance, fraud protection, seller verification & dispute moderation
            </p>
          </div>
        </div>

        <button
          onClick={() => setIsDbModalOpen(true)}
          className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-2.5 rounded-2xl text-xs flex items-center gap-2 shadow-lg transition border border-emerald-400/30"
        >
          <Database className="w-4 h-4 text-emerald-200" />
          <span>PostgreSQL Schema & SQL Export</span>
        </button>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-stone-900 border border-stone-800 rounded-2xl p-4 sm:p-5 shadow">
          <div className="flex items-center justify-between text-stone-400 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Total Listings</span>
            <span className="text-amber-400 text-lg">🐂</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-white">{listings.length}</div>
          <span className="text-[11px] text-emerald-400 mt-1 block">
            {activeListings.length} active across {activeDistricts} district{activeDistricts === 1 ? '' : 's'}
          </span>
        </div>

        <div className="bg-stone-900 border border-stone-800 rounded-2xl p-4 sm:p-5 shadow">
          <div className="flex items-center justify-between text-stone-400 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Reports Pending</span>
            <ShieldAlert className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-rose-400">{pendingReports.length}</div>
          <span className="text-[11px] text-stone-400 mt-1 block">Require moderator review</span>
        </div>

        <div className="bg-stone-900 border border-stone-800 rounded-2xl p-4 sm:p-5 shadow">
          <div className="flex items-center justify-between text-stone-400 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Verified Sellers</span>
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-400">
            {sellerStats ? sellerStats.verifiedSellers : statsError ? '—' : '…'}
          </div>
          <span className="text-[11px] text-stone-400 mt-1 block">
            {sellerStats
              ? `of ${sellerStats.totalSellers} sellers · ${sellerStats.pendingVerifications} pending review`
              : statsError ? 'Could not load seller figures' : 'Loading…'}
          </span>
        </div>

        <div className="bg-stone-900 border border-stone-800 rounded-2xl p-4 sm:p-5 shadow">
          <div className="flex items-center justify-between text-stone-400 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Reports Closed</span>
            <Activity className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-cyan-400">{closedLast30Days}</div>
          <span className="text-[11px] text-stone-400 mt-1 block">Resolved or dismissed in the last 30 days</span>
        </div>
      </div>

      {/* Main Admin Tab Section */}
      <div className="bg-stone-900 border border-stone-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-6">
        <div className="flex items-center gap-2 flex-wrap border-b border-stone-800 pb-4">
          <button
            onClick={() => setActiveTab('reports')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              activeTab === 'reports'
                ? 'bg-rose-600 text-white'
                : 'bg-stone-950 text-stone-400 hover:text-white border border-stone-800'
            }`}
          >
            Dispute & Safety Reports ({pendingReports.length})
          </button>
          <button
            onClick={() => setActiveTab('listings')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              activeTab === 'listings'
                ? 'bg-amber-500 text-stone-950'
                : 'bg-stone-950 text-stone-400 hover:text-white border border-stone-800'
            }`}
          >
            All Live Listings Overseer ({listings.length})
          </button>
          <button
            onClick={() => setActiveTab('verifications')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              activeTab === 'verifications'
                ? 'bg-sky-600 text-white'
                : 'bg-stone-950 text-stone-400 hover:text-white border border-stone-800'
            }`}
          >
            Seller Verifications{stats && stats.pendingVerifications > 0 ? ` (${stats.pendingVerifications})` : ''}
          </button>
          <button
            onClick={() => setActiveTab('users')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              activeTab === 'users'
                ? 'bg-emerald-600 text-white'
                : 'bg-stone-950 text-stone-400 hover:text-white border border-stone-800'
            }`}
          >
            User Accounts
          </button>
        </div>

        {/* Tab: Account management */}
        {activeTab === 'users' && <AdminUsersPanel />}
        {activeTab === 'verifications' && <AdminVerificationPanel onChanged={refreshStats} />}

        {/* Tab 1: Moderation Reports */}
        {activeTab === 'reports' && (
          <div className="space-y-4">
            {pendingReports.length === 0 ? (
              <div className="text-center py-10 space-y-2">
                <CheckCircle className="w-10 h-10 text-emerald-400 mx-auto" />
                <p className="text-sm font-bold text-white">All reports clear</p>
                <p className="text-xs text-stone-500">No unresolved user flags or suspicious cattle ads.</p>
              </div>
            ) : (
              pendingReports.map((rep) => (
                <div
                  key={rep.id}
                  className="p-5 rounded-2xl bg-stone-950 border border-stone-800 space-y-3 text-xs"
                >
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="bg-rose-950 text-rose-300 font-bold px-2 py-0.5 rounded text-[10px] border border-rose-800">
                        {rep.reason}
                      </span>
                      <span className="font-bold text-white">{rep.sellerName}</span>
                      {rep.cattleTitle && (
                        <span className="text-stone-400">({rep.cattleTitle})</span>
                      )}
                    </div>
                    <span className="text-stone-500 text-[11px]">{formatRelativeTime(rep.createdAt)}</span>
                  </div>

                  <p className="text-stone-300 leading-relaxed bg-stone-900/60 p-3 rounded-xl border border-stone-800">
                    "{rep.details}"
                  </p>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-800/80">
                    {rep.cattleId && (
                      <button
                        onClick={() => openCattleDetail(rep.cattleId!)}
                        className="bg-stone-800 hover:bg-stone-700 text-stone-200 px-3 py-1.5 rounded-lg text-xs"
                      >
                        Inspect Cattle Ad
                      </button>
                    )}

                    <button
                      onClick={() => dismissReport(rep.id)}
                      className="bg-stone-800 hover:bg-stone-700 text-stone-300 px-3 py-1.5 rounded-lg text-xs"
                    >
                      Dismiss Report
                    </button>

                    <button
                      onClick={() => {
                        const target = rep.cattleTitle ? `"${rep.cattleTitle}"` : 'this report';
                        if (!window.confirm(`Remove ${target} and warn ${rep.sellerName}? This cannot be undone.`)) return;
                        removeListingForReport(rep.id);
                      }}
                      className="bg-rose-600 hover:bg-rose-500 text-white font-bold px-3 py-1.5 rounded-lg text-xs flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" /> Remove Cattle & Warn Seller
                    </button>
                  </div>
                </div>
              ))
            )}

            {resolvedReports.length > 0 && (
              <div className="pt-4 space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">Recently closed</h3>
                {resolvedReports.slice(0, 10).map(rep => (
                  <div
                    key={rep.id}
                    className="p-3 rounded-xl bg-stone-950/60 border border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`shrink-0 font-bold px-2 py-0.5 rounded text-[10px] border ${
                          rep.status === 'dismissed'
                            ? 'bg-stone-800 text-stone-300 border-stone-700'
                            : 'bg-emerald-950 text-emerald-300 border-emerald-800'
                        }`}
                      >
                        {rep.actionTaken === 'listing_removed' ? 'Listing removed' : rep.status === 'dismissed' ? 'Dismissed' : 'Resolved'}
                      </span>
                      <span className="text-stone-300 truncate">
                        {rep.reason} — {rep.sellerName}{rep.cattleTitle ? ` (${rep.cattleTitle})` : ''}
                      </span>
                    </div>
                    <span className="text-stone-500 text-[11px] shrink-0">
                      {formatRelativeTime(rep.resolvedAt || rep.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: All Listings Overseer */}
        {activeTab === 'listings' && (
          <div className="space-y-3">
            {listings.map((c) => (
              <div
                key={c.id}
                className="p-4 rounded-2xl bg-stone-950 border border-stone-800 flex items-center justify-between gap-4 text-xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <SmartImage src={c.photos?.[0]} alt={c.title} width={48} tone="dark" wrapperClassName="w-12 h-12 rounded-xl" />
                  <div className="min-w-0">
                    <h4 className="font-bold text-white truncate">{c.title}</h4>
                    <p className="text-stone-400 text-[11px]">{c.district} • {c.seller.name}</p>
                  </div>
                </div>

                <div className="font-black text-amber-400">
                  {formatCurrency(c.price, currency)}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => openCattleDetail(c.id)}
                    className="bg-stone-800 hover:bg-stone-700 text-stone-200 px-3 py-1.5 rounded-lg text-xs"
                  >
                    View
                  </button>
                  <button
                    onClick={() => {
                      if (window.confirm(`Permanently delete "${c.title}"? This cannot be undone.`)) deleteListing(c.id);
                    }}
                    className="bg-rose-950 hover:bg-rose-900 text-rose-300 px-3 py-1.5 rounded-lg text-xs border border-rose-800"
                  >
                    Force Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Database Schema & SQL Export Modal */}
      {isDbModalOpen && (
        <Suspense fallback={null}>
          <DbSchemaModal isOpen onClose={() => setIsDbModalOpen(false)} />
        </Suspense>
      )}
    </div>
  );
};
