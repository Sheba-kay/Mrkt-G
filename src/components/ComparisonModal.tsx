import React from 'react';
import {
  X,
  Scale,
  ShieldCheck,
  Star,
  MessageCircle,
  Eye,
  Check,
  Minus,
  Sparkles,
  ArrowRight
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { formatCurrency, formatAge } from '../utils/formatters';

export const ComparisonModal: React.FC = () => {
  const {
    isComparisonModalOpen,
    setIsComparisonModalOpen,
    comparedCattleIds,
    listings,
    removeCompare,
    clearCompare,
    openCattleDetail,
    startConversationWithSeller,
    currency
  } = useMarketplace();

  if (!isComparisonModalOpen) return null;

  const comparedCattle = (listings || []).filter(c => (comparedCattleIds || []).includes(c.id));

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 md:p-6 overflow-y-auto animate-in fade-in">
      <div className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-6xl max-h-[96dvh] sm:max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-6 border-b border-stone-800 flex items-center justify-between bg-stone-950/60 flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 flex-shrink-0">
              <Scale className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-xl font-bold text-white flex items-center gap-2 flex-wrap">
                <span className="truncate">Cattle Comparison Matrix</span>
                <span className="text-xs bg-amber-500/20 text-amber-300 font-semibold px-2 py-0.5 rounded-full border border-amber-500/30 whitespace-nowrap">
                  {comparedCattle.length} Selected
                </span>
              </h2>
              <p className="text-xs text-stone-400 truncate hidden sm:block">
                Side-by-side analysis of genetics, physical traits, pricing, and health records
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
            {comparedCattle.length > 0 && (
              <button
                onClick={clearCompare}
                className="text-xs text-stone-400 hover:text-rose-400 px-2.5 sm:px-3 py-1.5 rounded-lg border border-stone-800 hover:border-rose-800/60 transition whitespace-nowrap"
              >
                Clear All
              </button>
            )}
            <button
              onClick={() => setIsComparisonModalOpen(false)}
              className="p-1.5 sm:p-2 text-stone-400 hover:text-white rounded-xl bg-stone-800 hover:bg-stone-700 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        {comparedCattle.length === 0 ? (
          <div className="p-8 sm:p-12 text-center text-stone-400 space-y-4">
            <Scale className="w-12 h-12 text-stone-600 mx-auto" />
            <p className="text-base font-semibold text-stone-300">No cattle selected for comparison</p>
            <p className="text-xs max-w-md mx-auto text-stone-500">
              Browse cattle listings and click the ⚖️ Compare button on any card to compare up to 4 animals side-by-side.
            </p>
            <button
              onClick={() => setIsComparisonModalOpen(false)}
              className="bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold px-5 py-2.5 rounded-xl text-sm transition"
            >
              Browse Cattle Now
            </button>
          </div>
        ) : (
          <div className="flex-1 overflow-x-auto overflow-y-auto p-3 sm:p-6 overscroll-contain">
            <table className="w-full text-left text-xs border-collapse min-w-[700px]">
              <thead>
                <tr>
                  <th className="p-3 bg-stone-950/80 rounded-tl-xl text-stone-400 font-bold uppercase tracking-wider w-40 border-b border-stone-800">
                    Attribute
                  </th>
                  {comparedCattle.map(c => (
                    <th
                      key={c.id}
                      className="p-3 bg-stone-950/80 border-b border-stone-800 min-w-[200px] align-top relative"
                    >
                      <div className="flex flex-col gap-2">
                        <div className="relative aspect-video rounded-xl overflow-hidden bg-stone-900">
                          <img
                            src={c.photos[0]}
                            alt={c.title}
                            className="w-full h-full object-cover"
                          />
                          <button
                            onClick={() => removeCompare(c.id)}
                            className="absolute top-1.5 right-1.5 p-1 rounded-full bg-stone-950/80 text-stone-400 hover:text-rose-400"
                            title="Remove"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <h4 className="font-bold text-stone-100 line-clamp-1">{c.title}</h4>
                        <div className="text-base font-black text-amber-400">
                          {formatCurrency(c.price, currency)}
                        </div>
                        <div className="flex items-center gap-1.5 mt-1">
                          <button
                            onClick={() => {
                              setIsComparisonModalOpen(false);
                              openCattleDetail(c.id);
                            }}
                            className="flex-1 bg-stone-800 hover:bg-stone-700 text-stone-200 py-1.5 px-2 rounded-lg font-bold text-center text-[11px] transition"
                          >
                            View Details
                          </button>
                          <button
                            onClick={() => {
                              setIsComparisonModalOpen(false);
                              startConversationWithSeller(c.id);
                            }}
                            className="bg-emerald-600 hover:bg-emerald-500 text-white p-1.5 rounded-lg transition"
                            title="Chat"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-800 text-stone-300">
                {/* Breed */}
                <tr className="hover:bg-stone-800/30 transition">
                  <td className="p-3 font-bold text-stone-400 bg-stone-950/40">Breed</td>
                  {comparedCattle.map(c => (
                    <td key={c.id} className="p-3 font-semibold text-stone-100">
                      {c.breed}
                    </td>
                  ))}
                </tr>

                {/* Category / Type */}
                <tr className="hover:bg-stone-800/30 transition">
                  <td className="p-3 font-bold text-stone-400 bg-stone-950/40">Category / Type</td>
                  {comparedCattle.map(c => (
                    <td key={c.id} className="p-3">
                      <span className="bg-amber-500/10 text-amber-400 font-bold px-2 py-0.5 rounded border border-amber-500/20">
                        {c.type}
                      </span>
                    </td>
                  ))}
                </tr>

                {/* Sex */}
                <tr className="hover:bg-stone-800/30 transition">
                  <td className="p-3 font-bold text-stone-400 bg-stone-950/40">Sex</td>
                  {comparedCattle.map(c => (
                    <td key={c.id} className="p-3 font-medium">
                      {c.sex}
                    </td>
                  ))}
                </tr>

                {/* Age */}
                <tr className="hover:bg-stone-800/30 transition">
                  <td className="p-3 font-bold text-stone-400 bg-stone-950/40">Age</td>
                  {comparedCattle.map(c => (
                    <td key={c.id} className="p-3 font-medium">
                      {formatAge(c.ageYears, c.ageMonths)}
                    </td>
                  ))}
                </tr>

                {/* Weight (kg) */}
                <tr className="hover:bg-stone-800/30 transition">
                  <td className="p-3 font-bold text-stone-400 bg-stone-950/40">Weight</td>
                  {comparedCattle.map(c => (
                    <td key={c.id} className="p-3 font-semibold text-emerald-400">
                      {c.weightKg} kg (~{Math.round(c.weightKg * 2.20462)} lbs)
                    </td>
                  ))}
                </tr>

                {/* Price / Negotiability */}
                <tr className="hover:bg-stone-800/30 transition">
                  <td className="p-3 font-bold text-stone-400 bg-stone-950/40">Price Terms</td>
                  {comparedCattle.map(c => (
                    <td key={c.id} className="p-3">
                      <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                        c.negotiable ? 'bg-emerald-950 text-emerald-300 border border-emerald-800' : 'bg-stone-800 text-stone-400'
                      }`}>
                        {c.negotiable ? 'Price Negotiable' : 'Fixed Price'}
                      </span>
                    </td>
                  ))}
                </tr>

                {/* Location */}
                <tr className="hover:bg-stone-800/30 transition">
                  <td className="p-3 font-bold text-stone-400 bg-stone-950/40">Location</td>
                  {comparedCattle.map(c => (
                    <td key={c.id} className="p-3 font-medium">
                      📍 {c.district}{c.subcounty ? `, ${c.subcounty}` : ''}
                    </td>
                  ))}
                </tr>

                {/* Purpose */}
                <tr className="hover:bg-stone-800/30 transition">
                  <td className="p-3 font-bold text-stone-400 bg-stone-950/40">Primary Purpose</td>
                  {comparedCattle.map(c => (
                    <td key={c.id} className="p-3 font-medium">
                      {c.purpose}
                    </td>
                  ))}
                </tr>

                {/* Horns */}
                <tr className="hover:bg-stone-800/30 transition">
                  <td className="p-3 font-bold text-stone-400 bg-stone-950/40">Horns</td>
                  {comparedCattle.map(c => (
                    <td key={c.id} className="p-3">
                      {c.horns}
                    </td>
                  ))}
                </tr>

                {/* Reproduction / Breeding */}
                <tr className="hover:bg-stone-800/30 transition">
                  <td className="p-3 font-bold text-stone-400 bg-stone-950/40">Reproduction / Status</td>
                  {comparedCattle.map(c => (
                    <td key={c.id} className="p-3">
                      {c.pregnancyStatus || c.breedingStatus || c.calvingHistory || 'Standard'}
                    </td>
                  ))}
                </tr>

                {/* Milk Yield */}
                <tr className="hover:bg-stone-800/30 transition">
                  <td className="p-3 font-bold text-stone-400 bg-stone-950/40">Milk Yield</td>
                  {comparedCattle.map(c => (
                    <td key={c.id} className="p-3">
                      {c.dailyMilkYieldLiters ? (
                        <span className="font-bold text-cyan-400">🥛 {c.dailyMilkYieldLiters} L/day</span>
                      ) : (
                        <span className="text-stone-500">N/A (Beef/Stud)</span>
                      )}
                    </td>
                  ))}
                </tr>

                {/* Vaccination & Health */}
                <tr className="hover:bg-stone-800/30 transition">
                  <td className="p-3 font-bold text-stone-400 bg-stone-950/40">Vaccinations</td>
                  {comparedCattle.map(c => (
                    <td key={c.id} className="p-3 text-[11px] text-stone-300">
                      {c.vaccinationStatus}
                    </td>
                  ))}
                </tr>

                {/* Seller & Rating */}
                <tr className="hover:bg-stone-800/30 transition">
                  <td className="p-3 font-bold text-stone-400 bg-stone-950/40">Seller Trust</td>
                  {comparedCattle.map(c => (
                    <td key={c.id} className="p-3">
                      <div className="flex items-center gap-1 font-bold text-stone-200">
                        <span>{c.seller.name}</span>
                        {c.seller.verificationStatus === 'verified' && (
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                        )}
                      </div>
                      <div className="flex items-center gap-1 text-amber-400 font-bold mt-0.5">
                        <Star className="w-3.5 h-3.5 text-amber-400" />
                        <span>{c.seller.rating} ({c.seller.reviewCount} reviews)</span>
                      </div>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
