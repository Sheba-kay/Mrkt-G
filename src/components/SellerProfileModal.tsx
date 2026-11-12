import React, { useState } from 'react';
import {
  X,
  ShieldCheck,
  Star,
  MapPin,
  Phone,
  Mail,
  Award,
  CheckCircle2,
  Calendar,
  MessageCircle
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { MOCK_USERS } from '../data/mockData';
import { CattleCard } from './CattleCard';
import { formatRelativeTime } from '../utils/formatters';

export const SellerProfileModal: React.FC = () => {
  const {
    selectedSellerId,
    closeSellerProfile,
    listings,
    reviews,
    startConversationWithSeller,
    currency
  } = useMarketplace();

  const [activeTab, setActiveTab] = useState<'active' | 'sold' | 'reviews'>('active');

  if (!selectedSellerId) return null;

  // Lookup seller in mock users or listing's seller object
  const seller = Object.values(MOCK_USERS).find(u => u.id === selectedSellerId) ||
    listings.find(l => l.seller.id === selectedSellerId)?.seller;

  if (!seller) return null;

  const sellerActiveListings = (listings || []).filter(l => (l.sellerId === seller.id || l.seller?.id === seller.id) && l.status !== 'sold');
  const sellerSoldListings = (listings || []).filter(l => (l.sellerId === seller.id || l.seller?.id === seller.id) && l.status === 'sold');
  const sellerReviews = (reviews || []).filter(r => r.sellerId === seller.id);

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 md:p-6 overflow-y-auto animate-in fade-in">
      <div className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden text-stone-200">
        {/* Top Header */}
        <div className="p-4 sm:p-6 border-b border-stone-800 flex items-center justify-between bg-stone-950/80">
          <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
            Seller & Pastoralist Dossier
          </span>
          <button
            onClick={closeSellerProfile}
            className="p-2 rounded-xl bg-stone-800 text-stone-400 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Profile Bio Bar */}
        <div className="p-6 bg-gradient-to-r from-stone-950 via-stone-900 to-stone-950 border-b border-stone-800">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              <img
                src={seller.avatar}
                alt={seller.name}
                className="w-20 h-20 rounded-3xl object-cover border-2 border-amber-500 shadow-xl"
              />
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-xl font-bold text-white">{seller.name}</h2>
                  {seller.verificationStatus === 'verified' && (
                    <span className="bg-emerald-950 text-emerald-300 text-xs font-bold px-2.5 py-0.5 rounded-full border border-emerald-800 flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                      Verified Rancher
                    </span>
                  )}
                </div>

                <p className="text-xs text-amber-400 font-semibold mt-0.5">{seller.farmName || 'Cattle Farm & Kraal'}</p>

                <div className="flex items-center gap-4 text-xs text-stone-400 mt-2 flex-wrap">
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-amber-500" />
                    {seller.location}
                  </span>
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    Member since {seller.memberSince}
                  </span>
                  <span className="flex items-center gap-1 text-amber-400 font-bold">
                    <Star className="w-3.5 h-3.5 text-amber-400" />
                    {seller.reviewCount > 0 || sellerReviews.length > 0 ? Number(seller.rating).toFixed(1) : 'New'} ({Math.max(sellerReviews.length, seller.reviewCount)} Reviews)
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Stats Block */}
            <div className="grid grid-cols-2 gap-2 bg-stone-950/80 p-3 rounded-2xl border border-stone-800 text-center text-xs">
              <div className="px-3">
                <span className="text-[10px] text-stone-500 uppercase font-bold block">Active Cattle</span>
                <span className="text-lg font-black text-amber-400">{sellerActiveListings.length || seller.activeListingsCount}</span>
              </div>
              <div className="px-3 border-l border-stone-800">
                <span className="text-[10px] text-stone-500 uppercase font-bold block">Deals Completed</span>
                <span className="text-lg font-black text-emerald-400">{seller.soldListingsCount + sellerSoldListings.length}</span>
              </div>
            </div>
          </div>

          <p className="text-xs text-stone-300 mt-4 leading-relaxed bg-stone-950/40 p-3 rounded-xl border border-stone-800/60">
            {seller.bio || 'Experienced commercial cattle breeder and certified pastoralist providing disease-free livestock with veterinary inspection certificates.'}
          </p>
        </div>

        {/* Tabs Bar */}
        <div className="flex border-b border-stone-800 bg-stone-950 px-6">
          <button
            onClick={() => setActiveTab('active')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition ${
              activeTab === 'active'
                ? 'border-amber-500 text-amber-400'
                : 'border-transparent text-stone-400 hover:text-white'
            }`}
          >
            Active Cattle ({sellerActiveListings.length})
          </button>
          <button
            onClick={() => setActiveTab('sold')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition ${
              activeTab === 'sold'
                ? 'border-amber-500 text-amber-400'
                : 'border-transparent text-stone-400 hover:text-white'
            }`}
          >
            Sold Livestock History ({sellerSoldListings.length})
          </button>
          <button
            onClick={() => setActiveTab('reviews')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition ${
              activeTab === 'reviews'
                ? 'border-amber-500 text-amber-400'
                : 'border-transparent text-stone-400 hover:text-white'
            }`}
          >
            Buyer Reviews ({sellerReviews.length})
          </button>
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === 'active' && (
            <div>
              {sellerActiveListings.length === 0 ? (
                <p className="text-xs text-stone-400 text-center py-10">No active cattle currently listed by this seller.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {sellerActiveListings.map(c => (
                    <CattleCard key={c.id} cattle={c} />
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'sold' && (
            <div>
              {sellerSoldListings.length === 0 ? (
                <div className="text-center py-10 text-stone-400">
                  <Award className="w-10 h-10 mx-auto text-stone-600 mb-2" />
                  <p className="text-xs">Past sold livestock records archived in kraal ledger.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {sellerSoldListings.map(c => (
                    <CattleCard key={c.id} cattle={c} />
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'reviews' && (
            <div className="space-y-3">
              {sellerReviews.length === 0 ? (
                <p className="text-xs text-stone-400 text-center py-10">No customer reviews yet.</p>
              ) : (
                sellerReviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="p-4 rounded-2xl bg-stone-950 border border-stone-800 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <img
                          src={rev.reviewerAvatar}
                          alt={rev.reviewerName}
                          className="w-8 h-8 rounded-full object-cover border border-stone-700"
                        />
                        <div>
                          <span className="font-bold text-white block">{rev.reviewerName}</span>
                          <span className="text-[10px] text-stone-400">{rev.reviewerRole}</span>
                        </div>
                      </div>

                      <div className="flex items-center text-amber-400">
                        {Array.from({ length: rev.rating }).map((_, i) => (
                          <Star key={i} className="w-3.5 h-3.5 text-amber-400" />
                        ))}
                      </div>
                    </div>

                    <p className="text-stone-300 leading-relaxed italic">"{rev.comment}"</p>

                    <div className="flex items-center justify-between pt-2 border-t border-stone-800/60 text-[10px] text-stone-500">
                      <span className="text-emerald-400 font-semibold">✓ Verified Deal ({rev.cattleTitle})</span>
                      <span>{rev.date}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
