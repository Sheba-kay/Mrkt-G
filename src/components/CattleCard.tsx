import React from 'react';
import {
  Heart,
  Scale,
  MapPin,
  ShieldCheck,
  Star,
  MessageCircle,
  Sparkles,
  ChevronRight
} from 'lucide-react';
import { CattleListing } from '../types';
import { useMarketplace } from '../context/MarketplaceContext';
import { formatCurrency, formatAge } from '../utils/formatters';
import { SmartImage } from './ui/SmartImage';
import { Avatar } from './ui/Avatar';

const photoCount = (n: number) => `${n} ${n === 1 ? 'Photo' : 'Photos'}`;

interface CattleCardProps {
  cattle: CattleListing;
  viewMode?: 'grid' | 'list';
}

export const CattleCard: React.FC<CattleCardProps> = ({ cattle, viewMode = 'grid' }) => {
  const {
    favorites,
    toggleFavorite,
    comparedCattleIds,
    toggleCompare,
    openCattleDetail,
    startConversationWithSeller,
    openSellerProfile,
    currency
  } = useMarketplace();

  const isFavorited = favorites.includes(cattle.id);
  const isCompared = comparedCattleIds.includes(cattle.id);

  if (viewMode === 'list') {
    return (
      <div className="bg-white border border-stone-200/90 hover:border-emerald-600/60 rounded-2xl p-4 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col md:flex-row gap-5 group">
        {/* Photo Container */}
        <div
          onClick={() => openCattleDetail(cattle.id)}
          className="relative w-full md:w-60 h-48 md:h-auto rounded-xl overflow-hidden cursor-pointer flex-shrink-0 bg-stone-100 border border-stone-200"
        >
          <SmartImage
            src={cattle.photos[0]}
            alt={cattle.title}
            width={360}
            wrapperClassName="absolute inset-0"
            className="group-hover:scale-105 transition-transform duration-500"
          />
          {cattle.featured && (
            <span className="absolute top-2.5 left-2.5 bg-amber-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 shadow-xs">
              <Sparkles className="w-3 h-3 text-amber-100" /> Featured
            </span>
          )}
          {cattle.status === 'sold' && (
            <div className="absolute inset-0 bg-stone-950/70 backdrop-blur-[2px] flex items-center justify-center">
              <span className="bg-rose-700 text-white font-bold px-3.5 py-1 rounded-full text-xs tracking-wider uppercase shadow-xs">
                Sold / Transferred
              </span>
            </div>
          )}
          <span className="absolute bottom-2.5 right-2.5 bg-stone-900/80 text-white text-[10px] font-medium px-2 py-0.5 rounded-md backdrop-blur-xs">
            {photoCount(cattle.photos?.length || 0)}
          </span>
        </div>

        {/* Content Info */}
        <div className="flex-1 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5 mb-1 flex-wrap text-xs">
                  <span className="font-medium text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 text-[11px]">
                    {cattle.type}
                  </span>
                  <span className="text-stone-700 bg-stone-100 px-2 py-0.5 rounded-full border border-stone-200 font-normal text-[11px]">
                    {cattle.breed}
                  </span>
                  {cattle.horns && (
                    <span className="text-stone-500 text-[11px] font-light">
                      • {cattle.horns}
                    </span>
                  )}
                </div>

                <h3
                  onClick={() => openCattleDetail(cattle.id)}
                  className="font-semibold text-stone-900 text-sm group-hover:text-emerald-800 cursor-pointer transition line-clamp-1"
                >
                  {cattle.title}
                </h3>
              </div>

              {/* Action buttons */}
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <button
                  onClick={() => toggleCompare(cattle.id)}
                  title={isCompared ? "Remove from comparison" : "Add to comparison"}
                  className={`p-1.5 rounded-lg transition text-xs border ${
                    isCompared
                      ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                      : 'bg-stone-100 text-stone-600 hover:text-stone-900 border-stone-200 hover:bg-stone-200'
                  }`}
                >
                  <Scale className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => toggleFavorite(cattle.id)}
                  title={isFavorited ? "Remove from favorites" : "Save favorite"}
                  className={`p-1.5 rounded-lg transition border ${
                    isFavorited
                      ? 'bg-rose-50 text-rose-600 border-rose-200 shadow-xs'
                      : 'bg-stone-100 text-stone-600 hover:text-rose-600 border-stone-200 hover:bg-stone-200'
                  }`}
                >
                  <Heart className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Specs matrix */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2.5 text-xs text-stone-700 bg-stone-50 p-2.5 rounded-xl border border-stone-200/80">
              <div>
                <span className="text-stone-400 text-[10px] uppercase font-medium tracking-wider block">Age</span>
                <span className="font-medium text-stone-900 text-xs">{formatAge(cattle.ageYears, cattle.ageMonths)}</span>
              </div>
              <div>
                <span className="text-stone-400 text-[10px] uppercase font-medium tracking-wider block">Sex</span>
                <span className="font-medium text-stone-900 text-xs">{cattle.sex}</span>
              </div>
              <div>
                <span className="text-stone-400 text-[10px] uppercase font-medium tracking-wider block">Weight</span>
                <span className="font-medium text-emerald-800 text-xs">{cattle.weightKg} kg</span>
              </div>
              <div>
                <span className="text-stone-400 text-[10px] uppercase font-medium tracking-wider block">Purpose</span>
                <span className="font-medium text-stone-900 text-xs">{cattle.purpose}</span>
              </div>
            </div>

            {cattle.pregnancyStatus && cattle.pregnancyStatus !== 'N/A' && (
              <p className="text-xs text-emerald-700 font-normal mt-2 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 bg-emerald-600 rounded-full"></span>
                <span>{cattle.pregnancyStatus}</span>
              </p>
            )}

            <p className="text-xs text-stone-600 font-light mt-1.5 line-clamp-2">
              {cattle.description}
            </p>
          </div>

          {/* Bottom Bar: Location, Seller, Price, CTA */}
          <div className="mt-3 pt-2.5 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1 text-xs text-stone-500 font-light">
                <MapPin className="w-3.5 h-3.5 text-amber-600" />
                <span>{cattle.subcounty ? `${cattle.subcounty}, ` : ''}{cattle.district}</span>
              </div>

              <button
                onClick={() => openSellerProfile(cattle.seller.id)}
                className="flex items-center gap-1.5 text-xs text-stone-700 hover:text-emerald-800 transition"
              >
                <Avatar src={cattle.seller.avatar} name={cattle.seller.name} className="w-5 h-5 text-[8px]" />
                <span className="font-normal truncate max-w-[120px] text-xs">{cattle.seller.name}</span>
                {cattle.seller.verificationStatus === 'verified' && (
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                )}
                <div className="flex items-center text-amber-600 text-xs font-medium ml-1">
                  <Star className="w-3.5 h-3.5 text-amber-500" />
                  <span>{cattle.seller.rating}</span>
                </div>
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="text-right">
                <div className="font-semibold text-sm text-stone-900">
                  {formatCurrency(cattle.price, currency)}
                </div>
                <span className="text-[9px] text-stone-400 block uppercase font-light">
                  {cattle.negotiable ? 'Negotiable' : 'Fixed Price'}
                </span>
              </div>

              <button
                onClick={() => startConversationWithSeller(cattle.id)}
                className="bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-medium px-3 py-1.5 rounded-lg flex items-center gap-1 transition shadow-xs"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Chat</span>
              </button>

              <button
                onClick={() => openCattleDetail(cattle.id)}
                className="bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-200 text-xs font-medium px-2.5 py-1.5 rounded-lg flex items-center gap-1 transition"
              >
                <span>Details</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Grid View Mode
  return (
    <div className="bg-white border border-stone-200/90 hover:border-emerald-600/60 rounded-2xl overflow-hidden shadow-xs hover:shadow-md transition-all duration-200 flex flex-col group">
      {/* Top Image Container */}
      <div className="relative aspect-[4/3] bg-stone-100 overflow-hidden cursor-pointer">
        <button
          type="button"
          onClick={() => openCattleDetail(cattle.id)}
          aria-label={`View ${cattle.title}`}
          className="absolute inset-0 focus:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-emerald-500/60"
        >
          <SmartImage
            src={cattle.photos[0]}
            alt={cattle.title}
            width={360}
            wrapperClassName="absolute inset-0"
            className="group-hover:scale-105 transition-transform duration-500"
          />
        </button>

        {/* Top Badges */}
        <div className="pointer-events-none absolute top-3 left-3 flex flex-col gap-1.5 z-10">
          <span className="bg-white/90 backdrop-blur-md text-emerald-900 text-xs font-semibold px-2.5 py-0.5 rounded-full border border-emerald-100 shadow-xs">
            {cattle.type}
          </span>
          {cattle.featured && (
            <span className="bg-amber-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 shadow-xs">
              <Sparkles className="w-3 h-3 text-amber-100" /> Featured
            </span>
          )}
        </div>

        {/* Favorite & Compare Top Right */}
        <div className="absolute top-3 right-3 flex items-center gap-1.5 z-10">
          <button
            onClick={(e) => {
              e.stopPropagation();
              toggleCompare(cattle.id);
            }}
            title={isCompared ? "Remove from comparison" : "Compare"}
            aria-label={isCompared ? 'Remove from comparison' : 'Add to comparison'}
            aria-pressed={isCompared}
            className={`p-2 rounded-full backdrop-blur-md transition border ${
              isCompared
                ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                : 'bg-white/80 text-stone-700 hover:text-stone-900 border-white/60 hover:bg-white'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              toggleFavorite(cattle.id);
            }}
            title={isFavorited ? "Remove from favorites" : "Save favorite"}
            aria-label={isFavorited ? 'Remove from favourites' : 'Save to favourites'}
            aria-pressed={isFavorited}
            className={`p-2 rounded-full backdrop-blur-md transition border ${
              isFavorited
                ? 'bg-rose-500 text-white border-rose-500 shadow-xs'
                : 'bg-white/80 text-stone-700 hover:text-rose-600 border-white/60 hover:bg-white'
            }`}
          >
            <Heart className="w-3.5 h-3.5 text-current" />
          </button>
        </div>

        {/* Sold Overlay */}
        {cattle.status === 'sold' && (
          <div className="pointer-events-none absolute inset-0 bg-stone-950/70 backdrop-blur-[2px] flex items-center justify-center z-20">
            <span className="bg-rose-700 text-white font-bold px-3.5 py-1 rounded-full text-xs tracking-wider uppercase shadow-xs">
              Sold / Transferred
            </span>
          </div>
        )}

        {/* Bottom overlay: Location & Photos count */}
        <div className="pointer-events-none absolute bottom-0 inset-x-0 bg-gradient-to-t from-stone-950/80 via-stone-950/40 to-transparent p-3 flex items-center justify-between text-xs text-white">
          <span className="flex items-center gap-1 truncate text-xs font-medium drop-shadow-xs">
            <MapPin className="w-3.5 h-3.5 text-amber-300" />
            {cattle.district}
          </span>
          <span className="text-[10px] bg-stone-900/80 px-2 py-0.5 rounded-md backdrop-blur-xs text-stone-200">
            {photoCount(cattle.photos?.length || 0)}
          </span>
        </div>
      </div>

      {/* Body Info */}
      <div className="p-3.5 flex-1 flex flex-col justify-between">
        <div>
          {/* Breed & Purpose */}
          <div className="flex items-center justify-between text-[11px] text-stone-500 mb-1 font-light">
            <span className="text-stone-800 font-medium truncate">{cattle.breed}</span>
            <span className="text-emerald-800 font-medium">{cattle.purpose}</span>
          </div>

          {/* Title */}
          <h3
            onClick={() => openCattleDetail(cattle.id)}
            className="font-semibold text-stone-900 text-sm hover:text-emerald-800 cursor-pointer transition line-clamp-1"
          >
            {cattle.title}
          </h3>

          {/* Key Specs pills */}
          <div className="flex items-center gap-1.5 mt-2 text-xs text-stone-700 flex-wrap">
            <span className="bg-stone-100 px-2 py-0.5 rounded-md border border-stone-200 text-[11px] font-light">
              {formatAge(cattle.ageYears, cattle.ageMonths)}
            </span>
            <span className="bg-stone-100 px-2 py-0.5 rounded-md border border-stone-200 text-[11px] font-light">
              {cattle.sex}
            </span>
            <span className="bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded-md border border-emerald-200 text-[11px] font-medium">
              {cattle.weightKg} kg
            </span>
          </div>

          {cattle.dailyMilkYieldLiters && (
            <span className="inline-block mt-1.5 text-[11px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
              🥛 {cattle.dailyMilkYieldLiters} L/Day Yield
            </span>
          )}

          {cattle.pregnancyStatus && cattle.pregnancyStatus !== 'N/A' && (
            <span className="inline-block mt-1 text-[11px] font-medium text-amber-900 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
              ✓ {cattle.pregnancyStatus}
            </span>
          )}
        </div>

        {/* Footer: Price & Seller */}
        <div className="mt-3 pt-2.5 border-t border-stone-100">
          <div className="flex items-baseline justify-between mb-2">
            <div>
              <span className="text-[9px] text-stone-400 uppercase font-light tracking-wider block">Price</span>
              <span className="text-sm font-semibold text-stone-900">
                {formatCurrency(cattle.price, currency)}
              </span>
            </div>
            <span className={`text-[9px] font-medium px-2 py-0.5 rounded-full ${
              cattle.negotiable
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-stone-100 text-stone-600 border border-stone-200'
            }`}>
              {cattle.negotiable ? 'Negotiable' : 'Fixed'}
            </span>
          </div>

          {/* Seller snippet & quick CTA */}
          <div className="flex items-center justify-between gap-1.5">
            <button
              onClick={() => openSellerProfile(cattle.seller.id)}
              className="flex items-center gap-1.5 text-left text-xs text-stone-700 hover:text-emerald-800 transition truncate"
            >
              <Avatar src={cattle.seller.avatar} name={cattle.seller.name} className="w-5 h-5 text-[8px]" />
              <span className="truncate text-xs font-light text-stone-700 max-w-[110px]" title={cattle.seller.name}>{cattle.seller.name}</span>
              {cattle.seller.verificationStatus === 'verified' && (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
              )}
            </button>

            <div className="flex items-center gap-1">
              <button
                onClick={() => startConversationWithSeller(cattle.id)}
                className="bg-emerald-800 hover:bg-emerald-700 text-white p-1.5 rounded-lg transition shadow-xs"
                title="Chat with Seller"
                aria-label={`Chat with ${cattle.seller.name}`}
              >
                <MessageCircle className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => openCattleDetail(cattle.id)}
                className="bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-200 text-xs font-medium px-2.5 py-1 rounded-lg transition"
              >
                View
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};


