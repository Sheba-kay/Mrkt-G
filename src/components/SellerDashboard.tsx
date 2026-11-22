import React, { useState } from 'react';
import {
  LayoutDashboard,
  PlusCircle,
  Eye,
  Heart,
  MessageCircle,
  ShieldCheck,
  CheckCircle,
  PauseCircle,
  PlayCircle,
  Trash2,
  Edit2,
  Award,
  Sparkles,
  TrendingUp,
  Star
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { SmartImage } from './ui/SmartImage';
import { Avatar } from './ui/Avatar';
import { SellerVerificationBadge } from './ui/VerificationBadge';
import { formatCurrency, formatAge, formatRelativeTime } from '../utils/formatters';

export const SellerDashboard: React.FC = () => {
  const {
    currentUser,
    listings,
    conversations,
    reviews,
    setActiveTab,
    openCattleDetail,
    openChat,
    markAsSold,
    togglePauseListing,
    deleteListing,
    setEditingListingId,
    setIsVerificationOpen,
    dataSource,
    currency
  } = useMarketplace();

  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'sold' | 'paused'>('all');

  // Filter listings belonging to this seller (or all for demo seller mode)
  const myListings = (listings || []).filter(l => l.sellerId === currentUser.id || l.seller?.id === currentUser.id);

  const activeCount = myListings.filter(l => l.status === 'active').length;
  const soldCount = myListings.filter(l => l.status === 'sold').length;
  const pausedCount = myListings.filter(l => l.status === 'paused').length;
  const totalViews = myListings.reduce((acc, l) => acc + (l.views || 0), 0);
  const totalInquiries = myListings.reduce((acc, l) => acc + (l.inquiriesCount || 0), 0);

  const filteredListings = myListings.filter(l => {
    if (filterStatus === 'active') return l.status === 'active';
    if (filterStatus === 'sold') return l.status === 'sold';
    if (filterStatus === 'paused') return l.status === 'paused';
    return true;
  });

  const sellerReviews = (reviews || []).filter(r => r.sellerId === currentUser.id);

  return (
    <div className="max-w-7xl mx-auto py-8 px-4 space-y-8 text-stone-200">
      {/* Top Banner / Farmer Identity */}
      <div className="bg-gradient-to-r from-stone-900 via-stone-900 to-stone-950 border border-stone-800 rounded-3xl p-6 sm:p-8 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <Avatar src={currentUser.avatar} name={currentUser.name} className="w-16 h-16 sm:w-20 sm:h-20 border-2 border-amber-500 shadow-xl text-xl" />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-black text-white">{currentUser.name}</h1>
              <SellerVerificationBadge level={currentUser.verificationLevel} size="md" />
            </div>
            {(currentUser.verificationLevel ?? 0) < 2 && dataSource === 'database' && (
              <button
                onClick={() => setIsVerificationOpen(true)}
                className="mt-2 text-xs font-bold text-emerald-300 hover:text-emerald-200 underline underline-offset-2"
              >
                {currentUser.verificationStatus === 'pending' ? 'ID verification under review – see status' : 'Get verified'}
              </button>
            )}
            {currentUser.farmName && <p className="text-xs text-amber-400 font-semibold mt-0.5">{currentUser.farmName}</p>}
            <p className="text-xs text-stone-400 mt-1">{currentUser.location} • Member since {currentUser.memberSince}</p>
          </div>
        </div>

        <button
          onClick={() => setActiveTab('sell')}
          className="bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-black px-6 py-3 rounded-2xl text-sm flex items-center gap-2 shadow-xl shadow-amber-900/30 transition transform hover:-translate-y-0.5"
        >
          <PlusCircle className="w-5 h-5 stroke-[2.5]" />
          <span>Post New Cattle</span>
        </button>
      </div>

      {/* KPI Overview Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-stone-900 border border-stone-800 rounded-2xl p-4 sm:p-5 shadow">
          <div className="flex items-center justify-between text-stone-400 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Active Cattle</span>
            <span className="text-amber-400 text-lg font-serif"></span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-white">{activeCount}</div>
          <span className="text-[11px] text-stone-400 mt-1 block">In the market</span>
        </div>

        <div className="bg-stone-900 border border-stone-800 rounded-2xl p-4 sm:p-5 shadow">
          <div className="flex items-center justify-between text-stone-400 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Sold</span>
            <Award className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-400">{soldCount}</div>
          <span className="text-[11px] text-stone-400 mt-1 block">Deals finalized</span>
        </div>

        <div className="bg-stone-900 border border-stone-800 rounded-2xl p-4 sm:p-5 shadow">
          <div className="flex items-center justify-between text-stone-400 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Total Views</span>
            <Eye className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-cyan-400">{totalViews}</div>
          <span className="text-[11px] text-stone-400 mt-1 block">Buyer impressions</span>
        </div>

        <div className="bg-stone-900 border border-stone-800 rounded-2xl p-4 sm:p-5 shadow">
          <div className="flex items-center justify-between text-stone-400 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Inquiries</span>
            <MessageCircle className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-amber-400">{totalInquiries}</div>
          <span className="text-[11px] text-stone-400 mt-1 block">Buyer chat bids</span>
        </div>
      </div>

      {/* Main Section: My Listings Management */}
      <div className="bg-stone-900 border border-stone-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-stone-800">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <LayoutDashboard className="w-5 h-5 text-amber-400" />
              My Livestock Listings
            </h2>
            <p className="text-xs text-stone-400 mt-0.5">Manage pricing, availability status, and buyer engagement</p>
          </div>

          {/* Status Tabs */}
          <div className="flex items-center gap-1 bg-stone-950 p-1 rounded-xl border border-stone-800 text-xs">
            <button
              onClick={() => setFilterStatus('all')}
              className={`px-3 py-1.5 rounded-lg font-bold transition ${filterStatus === 'all' ? 'bg-amber-500 text-stone-950' : 'text-stone-400 hover:text-white'}`}
            >
              All ({myListings.length})
            </button>
            <button
              onClick={() => setFilterStatus('active')}
              className={`px-3 py-1.5 rounded-lg font-bold transition ${filterStatus === 'active' ? 'bg-amber-500 text-stone-950' : 'text-stone-400 hover:text-white'}`}
            >
              Active ({activeCount})
            </button>
            <button
              onClick={() => setFilterStatus('sold')}
              className={`px-3 py-1.5 rounded-lg font-bold transition ${filterStatus === 'sold' ? 'bg-amber-500 text-stone-950' : 'text-stone-400 hover:text-white'}`}
            >
              Sold ({soldCount})
            </button>
            <button
              onClick={() => setFilterStatus('paused')}
              className={`px-3 py-1.5 rounded-lg font-bold transition ${filterStatus === 'paused' ? 'bg-amber-500 text-stone-950' : 'text-stone-400 hover:text-white'}`}
            >
              Paused ({pausedCount})
            </button>
          </div>
        </div>

        {/* Listings Table / Cards */}
        {filteredListings.length === 0 ? (
          <div className="text-center py-12 space-y-3">
            <p className="text-sm font-bold text-stone-300">No cattle found in this status tab</p>
            <button
              onClick={() => setActiveTab('sell')}
              className="bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold px-4 py-2 rounded-xl text-xs"
            >
              Post a New Cattle Listing
            </button>
          </div>
        ) : (
          <div className="divide-y divide-stone-800">
            {filteredListings.map((c) => (
              <div
                key={c.id}
                className="py-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 hover:bg-stone-950/40 p-3 rounded-2xl transition"
              >
                <div
                  onClick={() => openCattleDetail(c.id)}
                  className="flex items-center gap-4 cursor-pointer group flex-1 min-w-0"
                >
                  <SmartImage src={c.photos?.[0]} alt={c.title} width={64} tone="dark" wrapperClassName="w-16 h-16 rounded-2xl border border-stone-800 group-hover:border-amber-500/60" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-[10px] font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                        {c.type}
                      </span>
                      <span className="text-[11px] text-stone-300 font-medium">{c.breed}</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        c.status === 'active'
                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                          : c.status === 'sold'
                          ? 'bg-rose-950 text-rose-300 border border-rose-800'
                          : 'bg-stone-800 text-stone-400'
                      }`}>
                        {c.status.toUpperCase()}
                      </span>
                    </div>

                    <h3 className="text-sm font-bold text-stone-100 truncate group-hover:text-amber-400">
                      {c.title}
                    </h3>
                    <p className="text-xs text-stone-400 mt-0.5">
                      {c.district} • {c.weightKg}kg • {formatAge(c.ageYears, c.ageMonths)}
                    </p>
                  </div>
                </div>

                {/* Metrics */}
                <div className="flex items-center gap-4 text-xs text-stone-400 flex-shrink-0">
                  <div className="text-center">
                    <span className="text-[10px] text-stone-500 block">Views</span>
                    <span className="font-bold text-stone-200">{c.views}</span>
                  </div>
                  <div className="text-center">
                    <span className="text-[10px] text-stone-500 block">Favs</span>
                    <span className="font-bold text-rose-400">{c.favoritesCount}</span>
                  </div>
                  <div className="text-center">
                    <span className="text-[10px] text-stone-500 block">Inquiries</span>
                    <span className="font-bold text-amber-400">{c.inquiriesCount}</span>
                  </div>
                </div>

                {/* Price */}
                <div className="text-right flex-shrink-0">
                  <div className="text-base font-black text-amber-400">
                    {formatCurrency(c.price, currency)}
                  </div>
                  <span className="text-[10px] text-stone-400 block font-medium">
                    {c.negotiable ? 'Negotiable' : 'Fixed'}
                  </span>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-2 flex-shrink-0">
                  {c.status !== 'sold' ? (
                    <button
                      onClick={() => markAsSold(c.id)}
                      className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-1.5 rounded-xl text-xs transition"
                    >
                      Mark Sold
                    </button>
                  ) : (
                    <span className="text-xs text-emerald-400 font-bold px-2 py-1 bg-emerald-950/60 rounded-lg">
                      ✓ Sold
                    </span>
                  )}

                  <button
                    onClick={() => setEditingListingId(c.id)}
                    title="Edit listing"
                    aria-label={`Edit ${c.title}`}
                    className="px-3 py-1.5 rounded-xl bg-stone-800 text-stone-200 hover:text-white hover:bg-stone-700 transition text-xs font-bold flex items-center gap-1.5"
                  >
                    <Edit2 className="w-3.5 h-3.5" /> Edit
                  </button>

                  <button
                    onClick={() => togglePauseListing(c.id)}
                    title={c.status === 'paused' ? 'Resume listing' : 'Pause listing'}
                    className="p-2 rounded-xl bg-stone-800 text-stone-300 hover:text-white transition"
                  >
                    {c.status === 'paused' ? <PlayCircle className="w-4 h-4 text-emerald-400" /> : <PauseCircle className="w-4 h-4" />}
                  </button>

                  <button
                    onClick={() => deleteListing(c.id)}
                    title="Delete listing"
                    className="p-2 rounded-xl bg-stone-800 text-stone-400 hover:text-rose-400 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Customer Reviews for this seller */}
      <div className="bg-stone-900 border border-stone-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-4">
        <h2 className="text-base font-bold text-white uppercase tracking-wider flex items-center gap-2">
          <Star className="w-5 h-5 text-amber-400" />
          Buyer Ratings & Reviews ({sellerReviews.length})
        </h2>

        {sellerReviews.length === 0 ? (
          <p className="text-xs text-stone-400 py-4">No reviews recorded yet for completed livestock deals.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {sellerReviews.map((rev) => (
              <div key={rev.id} className="p-4 rounded-2xl bg-stone-950 border border-stone-800 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-stone-100">{rev.reviewerName}</span>
                  <div className="flex text-amber-400">
                    {Array.from({ length: rev.rating }).map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 text-amber-400" />
                    ))}
                  </div>
                </div>
                <p className="text-stone-300 italic">"{rev.comment}"</p>
                <div className="text-[10px] text-emerald-400 font-semibold pt-1">
                  ✓ Deal on {rev.cattleTitle}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
