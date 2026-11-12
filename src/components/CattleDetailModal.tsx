import React, { useEffect, useState } from 'react';
import {
  X,
  Heart,
  Scale,
  MessageCircle,
  Phone,
  ShieldCheck,
  Star,
  MapPin,
  Sparkles,
  Share2,
  Flag,
  CheckCircle2,
  Calendar,
  Activity,
  Award,
  Video,
  ChevronRight,
  Eye
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { SmartImage } from './ui/SmartImage';
import { Avatar } from './ui/Avatar';
import { toast } from './ui/Toaster';
import { formatCurrency, formatAge, formatRelativeTime } from '../utils/formatters';

export const CattleDetailModal: React.FC = () => {
  const {
    selectedCattleId,
    closeCattleDetail,
    listings,
    favorites,
    toggleFavorite,
    comparedCattleIds,
    toggleCompare,
    startConversationWithSeller,
    openSellerProfile,
    openReportModal,
    openCattleDetail,
    openEstimatorForCattle,
    currency
  } = useMarketplace();

  const [activeMediaIndex, setActiveMediaIndex] = useState<number>(0);
  const [showPhone, setShowPhone] = useState<boolean>(false);
  const [isVideoActive, setIsVideoActive] = useState<boolean>(false);

  useEffect(() => {
    setActiveMediaIndex(0);
    setShowPhone(false);
    setIsVideoActive(false);
  }, [selectedCattleId]);

  // Left/right arrow keys browse photos.
  const photoCount = listings.find(c => c.id === selectedCattleId)?.photos.length ?? 0;
  useEffect(() => {
    if (!selectedCattleId || photoCount < 2) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest('input, textarea, select')) return;
      if (e.key === 'ArrowRight') setActiveMediaIndex(i => (i + 1) % photoCount);
      if (e.key === 'ArrowLeft') setActiveMediaIndex(i => (i - 1 + photoCount) % photoCount);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedCattleId, photoCount]);

  if (!selectedCattleId) return null;

  const cattle = listings.find(c => c.id === selectedCattleId);
  if (!cattle) return null;

  const isFavorited = favorites.includes(cattle.id);
  const isCompared = comparedCattleIds.includes(cattle.id);

  const similarCattle = listings
    .filter(c => c.id !== cattle.id && (c.breed === cattle.breed || c.type === cattle.type))
    .slice(0, 3);

  const handleShare = async () => {
    const url = `${window.location.origin}${window.location.pathname}?listing=${encodeURIComponent(cattle.id)}`;
    const text = `${cattle.title} — ${cattle.breed} ${cattle.type} in ${cattle.district}`;
    try {
      // Phones: native share sheet (WhatsApp, SMS…). Desktop: copy the link.
      if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
        await navigator.share({ title: cattle.title, text, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast.success('Link copied. Paste it in WhatsApp, SMS or email.');
    } catch (err) {
      if ((err as DOMException)?.name !== 'AbortError') toast.error('Could not share this link.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 md:p-6 overflow-y-auto animate-in fade-in">
      <div className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-5xl max-h-[96dvh] sm:max-h-[92vh] flex flex-col shadow-2xl overflow-hidden text-stone-200">
        {/* Top Sticky Header */}
        <div className="px-4 sm:px-5 py-3 border-b border-stone-800 flex items-center justify-between bg-stone-950/80 flex-shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-bold text-amber-400 bg-amber-500/10 px-2 sm:px-2.5 py-1 rounded-lg border border-amber-500/20 whitespace-nowrap">
              {cattle.type}
            </span>
            <span className="text-xs text-stone-400 hidden sm:inline truncate">
              Ref #{cattle.id.replace(/-/g, '').slice(0, 8).toUpperCase()}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
            <button
              onClick={handleShare}
              title="Share listing"
              aria-label="Share listing"
              className="p-1.5 sm:p-2 rounded-xl bg-stone-800 text-stone-300 hover:text-white transition"
            >
              <Share2 className="w-4 h-4" />
            </button>

            <button
              onClick={() => toggleCompare(cattle.id)}
              title={isCompared ? "Remove from comparison" : "Compare"}
              aria-label={isCompared ? 'Remove from comparison' : 'Add to comparison'}
              aria-pressed={isCompared}
              className={`p-1.5 sm:p-2 rounded-xl transition ${
                isCompared ? 'bg-amber-500 text-stone-950' : 'bg-stone-800 text-stone-300 hover:text-white'
              }`}
            >
              <Scale className="w-4 h-4" />
            </button>

            <button
              onClick={() => toggleFavorite(cattle.id)}
              title={isFavorited ? 'Remove from favourites' : 'Save favourite'}
              aria-label={isFavorited ? 'Remove from favourites' : 'Save to favourites'}
              aria-pressed={isFavorited}
              className={`p-1.5 sm:p-2 rounded-xl transition ${
                isFavorited ? 'bg-rose-500 text-white' : 'bg-stone-800 text-stone-300 hover:text-rose-400'
              }`}
            >
              <Heart className="w-4 h-4 text-current" />
            </button>

            <button
              onClick={closeCattleDetail}
              aria-label="Close"
              title="Close (Esc)"
              className="p-1.5 sm:p-2 rounded-xl bg-stone-800 text-stone-400 hover:text-white transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-8 space-y-6 sm:space-y-8 overscroll-contain">
          {/* Top Section: Media Gallery & Hero Specs */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Gallery Column (7 cols) */}
            <div className="lg:col-span-7 space-y-3">
              <div className="relative aspect-[4/3] rounded-3xl overflow-hidden bg-stone-950 border border-stone-800">
                {isVideoActive && cattle.videoUrl ? (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-stone-950 p-6 text-center">
                    <Video className="w-12 h-12 text-amber-400 mb-2" />
                    <p className="text-sm font-bold text-white mb-1">Livestock Video Inspection</p>
                    <p className="text-xs text-stone-400 mb-4 max-w-sm">
                      Streaming verified video recording of the animal in pasture.
                    </p>
                    <a
                      href={cattle.videoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold px-4 py-2 rounded-xl text-xs"
                    >
                      Open Video Stream
                    </a>
                  </div>
                ) : (
                  <>
                    <SmartImage
                      key={activeMediaIndex}
                      src={cattle.photos?.[activeMediaIndex] || cattle.photos?.[0]}
                      alt={`${cattle.title} — photo ${activeMediaIndex + 1}`}
                      loading="eager"
                      width={720}
                      tone="dark"
                      wrapperClassName="absolute inset-0"
                    />
                    {cattle.photos.length > 1 && (
                      <>
                        <button
                          onClick={() => setActiveMediaIndex(i => (i - 1 + cattle.photos.length) % cattle.photos.length)}
                          aria-label="Previous photo"
                          className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-stone-950/70 text-white text-lg flex items-center justify-center hover:bg-stone-950 transition"
                        >
                          ‹
                        </button>
                        <button
                          onClick={() => setActiveMediaIndex(i => (i + 1) % cattle.photos.length)}
                          aria-label="Next photo"
                          className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-stone-950/70 text-white text-lg flex items-center justify-center hover:bg-stone-950 transition"
                        >
                          ›
                        </button>
                        <span className="absolute bottom-3 right-3 bg-stone-950/75 text-white text-[11px] font-semibold px-2 py-0.5 rounded-md">
                          {activeMediaIndex + 1} / {cattle.photos.length}
                        </span>
                      </>
                    )}
                  </>
                )}

                {cattle.featured && (
                  <span className="absolute top-3 left-3 bg-amber-500 text-stone-950 text-xs font-black px-3 py-1 rounded-full shadow flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-stone-950" /> Featured Pedigree
                  </span>
                )}

                {cattle.status === 'sold' && (
                  <div className="absolute inset-0 bg-stone-950/75 backdrop-blur-[2px] flex items-center justify-center">
                    <span className="bg-rose-600 text-white font-black px-6 py-2 rounded-2xl text-lg tracking-widest uppercase shadow-2xl">
                      Sold Out
                    </span>
                  </div>
                )}
              </div>

              {/* Thumbnails row */}
              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {(cattle.photos || []).map((p, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      setIsVideoActive(false);
                      setActiveMediaIndex(i);
                    }}
                    aria-label={`Show photo ${i + 1}`}
                    aria-current={!isVideoActive && activeMediaIndex === i}
                    className={`w-20 h-16 rounded-xl overflow-hidden border-2 flex-shrink-0 transition ${
                      !isVideoActive && activeMediaIndex === i
                        ? 'border-amber-500 ring-2 ring-amber-500/40'
                        : 'border-stone-800 opacity-70 hover:opacity-100'
                    }`}
                  >
                    <SmartImage src={p} alt={`Photo ${i + 1}`} width={80} tone="dark" wrapperClassName="w-full h-full" />
                  </button>
                ))}

                {cattle.videoUrl && (
                  <button
                    onClick={() => setIsVideoActive(true)}
                    className={`w-20 h-16 rounded-xl overflow-hidden border-2 flex-shrink-0 flex flex-col items-center justify-center bg-stone-950 text-xs font-bold transition ${
                      isVideoActive
                        ? 'border-amber-500 text-amber-400'
                        : 'border-stone-800 text-stone-400 hover:text-white'
                    }`}
                  >
                    <Video className="w-5 h-5 mb-1" />
                    <span>Video</span>
                  </button>
                )}
              </div>
            </div>

            {/* Price & Summary Column (5 cols) */}
            <div className="lg:col-span-5 flex flex-col justify-between space-y-6">
              <div>
                <div className="flex items-center gap-2 text-xs text-stone-400 mb-2">
                  <span className="font-semibold text-stone-300">{cattle.breed}</span>
                  <span>•</span>
                  <span className="flex items-center gap-1 text-amber-400">
                    <MapPin className="w-3.5 h-3.5" />
                    {cattle.subcounty ? `${cattle.subcounty}, ` : ''}{cattle.district}
                  </span>
                </div>

                <h1 className="text-xl sm:text-2xl font-black text-white leading-snug">
                  {cattle.title}
                </h1>

                {/* Price Box */}
                <div className="mt-4 bg-stone-950 p-5 rounded-3xl border border-stone-800 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-stone-400 uppercase font-bold tracking-wider block">
                      Price
                    </span>
                    <div className="text-2xl sm:text-3xl font-black text-amber-400">
                      {formatCurrency(cattle.price, currency)}
                    </div>
                    <span className="text-xs text-stone-400 block mt-0.5">
                      {currency === 'UGX' ? `~${formatCurrency(cattle.price, 'USD')}` : `~${formatCurrency(cattle.price, 'UGX')}`}
                    </span>
                  </div>

                  <span className={`text-xs font-bold px-3 py-1 rounded-full ${
                    cattle.negotiable
                      ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                      : 'bg-stone-800 text-stone-400'
                  }`}>
                    {cattle.negotiable ? 'Negotiable' : 'Fixed Price'}
                  </span>
                </div>

                {/* Quick 4 Stats Grid */}
                <div className="grid grid-cols-2 gap-2 mt-4 text-xs">
                  <div className="bg-stone-950/70 p-3 rounded-2xl border border-stone-800">
                    <span className="text-stone-500 text-[10px] block">Age</span>
                    <span className="font-bold text-stone-100">{formatAge(cattle.ageYears, cattle.ageMonths)}</span>
                  </div>
                  <div className="bg-stone-950/70 p-3 rounded-2xl border border-stone-800">
                    <span className="text-stone-500 text-[10px] block">Weight</span>
                    <span className="font-bold text-emerald-400">{cattle.weightKg} kg</span>
                  </div>
                  <div className="bg-stone-950/70 p-3 rounded-2xl border border-stone-800">
                    <span className="text-stone-500 text-[10px] block">Sex</span>
                    <span className="font-bold text-stone-100">{cattle.sex}</span>
                  </div>
                  <div className="bg-stone-950/70 p-3 rounded-2xl border border-stone-800">
                    <span className="text-stone-500 text-[10px] block">Horns</span>
                    <span className="font-bold text-stone-100">{cattle.horns}</span>
                  </div>
                </div>

                {/* AI Weight & Valuation Shortcut */}
                <button
                  onClick={() => openEstimatorForCattle(cattle.id)}
                  className="w-full mt-3 bg-gradient-to-r from-amber-500/20 to-amber-600/10 hover:from-amber-500/30 hover:to-amber-600/20 border border-amber-500/40 text-amber-300 font-bold p-3 rounded-2xl text-xs flex items-center justify-between transition group"
                >
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-400 group-hover:rotate-12 transition" />
                    <span>Run AI Weight & Conformation Estimation</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-amber-400 group-hover:translate-x-1 transition" />
                </button>
              </div>

              {/* Action Buttons: Chat, Offer, Call */}
              <div className="space-y-2.5 pt-4 border-t border-stone-800">
                <button
                  onClick={() => {
                    closeCattleDetail();
                    startConversationWithSeller(cattle.id);
                  }}
                  className="w-full bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white font-black py-3.5 px-4 rounded-2xl text-sm flex items-center justify-center gap-2 shadow-xl shadow-emerald-950 transition transform hover:scale-[1.01]"
                >
                  <MessageCircle className="w-5 h-5 stroke-[2.5]" />
                  <span>Chat & Make Offer to Seller</span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setShowPhone(!showPhone)}
                    className="bg-stone-800 hover:bg-stone-700 text-stone-100 font-bold py-2.5 px-3 rounded-xl text-xs flex items-center justify-center gap-1.5 transition border border-stone-700"
                  >
                    <Phone className="w-4 h-4 text-emerald-400" />
                    <span>{showPhone ? cattle.seller.phone : 'Show Phone'}</span>
                  </button>

                  <button
                    onClick={() => {
                      toggleCompare(cattle.id);
                    }}
                    className={`font-bold py-2.5 px-3 rounded-xl text-xs flex items-center justify-center gap-1.5 transition border ${
                      isCompared
                        ? 'bg-amber-500 text-stone-950 border-amber-400'
                        : 'bg-stone-800 text-stone-200 border-stone-700 hover:bg-stone-700'
                    }`}
                  >
                    <Scale className="w-4 h-4" />
                    <span>{isCompared ? 'In Compare' : 'Add to Compare'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Structured Cattle Information */}
          <div className="bg-stone-950 rounded-3xl p-6 border border-stone-800 space-y-4">
            <h2 className="text-base font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-400" />
              Comprehensive Cattle Information
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs">
              <div className="p-3 bg-stone-900 rounded-xl border border-stone-800/80">
                <span className="text-stone-500 block text-[10px]">Breed & Origin</span>
                <span className="font-bold text-stone-200 text-sm">{cattle.breed}</span>
              </div>

              <div className="p-3 bg-stone-900 rounded-xl border border-stone-800/80">
                <span className="text-stone-500 block text-[10px]">Cattle Category</span>
                <span className="font-bold text-stone-200 text-sm">{cattle.type}</span>
              </div>

              <div className="p-3 bg-stone-900 rounded-xl border border-stone-800/80">
                <span className="text-stone-500 block text-[10px]">Primary Purpose</span>
                <span className="font-bold text-stone-200 text-sm">{cattle.purpose}</span>
              </div>

              {cattle.dailyMilkYieldLiters && (
                <div className="p-3 bg-stone-900 rounded-xl border border-stone-800/80">
                  <span className="text-stone-500 block text-[10px]">Daily Milk Yield</span>
                  <span className="font-bold text-cyan-400 text-sm">🥛 {cattle.dailyMilkYieldLiters} L / day</span>
                </div>
              )}

              {cattle.pregnancyStatus && (
                <div className="p-3 bg-stone-900 rounded-xl border border-stone-800/80">
                  <span className="text-stone-500 block text-[10px]">Pregnancy / Breeding Status</span>
                  <span className="font-bold text-emerald-400 text-sm">{cattle.pregnancyStatus}</span>
                </div>
              )}

              {cattle.calvingHistory && (
                <div className="p-3 bg-stone-900 rounded-xl border border-stone-800/80">
                  <span className="text-stone-500 block text-[10px]">Calving History</span>
                  <span className="font-bold text-stone-200 text-sm">{cattle.calvingHistory}</span>
                </div>
              )}

              {cattle.breedingStatus && (
                <div className="p-3 bg-stone-900 rounded-xl border border-stone-800/80">
                  <span className="text-stone-500 block text-[10px]">Breeding Records</span>
                  <span className="font-bold text-amber-400 text-sm">{cattle.breedingStatus}</span>
                </div>
              )}

              <div className="p-3 bg-stone-900 rounded-xl border border-stone-800/80 sm:col-span-2">
                <span className="text-stone-500 block text-[10px]">Health & Clinical Examination</span>
                <span className="font-medium text-stone-200">{cattle.healthStatus}</span>
              </div>

              <div className="p-3 bg-stone-900 rounded-xl border border-stone-800/80 sm:col-span-2">
                <span className="text-stone-500 block text-[10px]">Vaccination Passports</span>
                <span className="font-medium text-stone-200">{cattle.vaccinationStatus}</span>
              </div>
            </div>
          </div>

          {/* Section 3: Description */}
          <div className="space-y-2">
            <h2 className="text-base font-bold text-white uppercase tracking-wider">
              Seller's Description
            </h2>
            <div className="bg-stone-950 p-5 rounded-3xl border border-stone-800 text-xs text-stone-300 leading-relaxed">
              {cattle.description}
            </div>
          </div>

          {/* Section 4: Seller Profile Card */}
          <div className="bg-gradient-to-br from-stone-950 to-stone-900 p-6 rounded-3xl border border-stone-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              <Avatar src={cattle.seller.avatar} name={cattle.seller.name} className="w-16 h-16 text-lg border-2 border-amber-500/50 shadow-lg" />
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-white text-base">{cattle.seller.name}</h3>
                  {cattle.seller.verificationStatus === 'verified' && (
                    <span className="bg-emerald-950 text-emerald-400 text-[10px] font-black px-2 py-0.5 rounded-full border border-emerald-800 flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3" /> Verified Seller
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 text-xs text-stone-400 mt-1">
                  <span className="flex items-center gap-1 text-amber-400 font-bold">
                    <Star className="w-3.5 h-3.5 text-amber-400" />
                    {cattle.seller.rating} ({cattle.seller.reviewCount} Reviews)
                  </span>
                  <span>•</span>
                  <span>Member since {cattle.seller.memberSince}</span>
                  <span>•</span>
                  <span>{cattle.seller.activeListingsCount} Active Listings</span>
                </div>
                <p className="text-xs text-stone-400 mt-2 line-clamp-1 max-w-lg">
                  {cattle.seller.bio}
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                closeCattleDetail();
                openSellerProfile(cattle.seller.id);
              }}
              className="bg-stone-800 hover:bg-stone-700 text-stone-200 font-bold px-4 py-2.5 rounded-xl text-xs transition border border-stone-700 flex items-center gap-1.5 flex-shrink-0"
            >
              <span>View Seller Profile</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Section 5: Report Listing */}
          <div className="flex items-center justify-between pt-4 border-t border-stone-800/80 text-xs text-stone-500">
            <span>Posted {formatRelativeTime(cattle.createdAt)} • {cattle.views} Views</span>
            <button
              onClick={() => openReportModal({
                sellerId: cattle.seller.id,
                sellerName: cattle.seller.name,
                cattleId: cattle.id,
                cattleTitle: cattle.title
              })}
              className="text-stone-400 hover:text-rose-400 flex items-center gap-1 transition"
            >
              <Flag className="w-3.5 h-3.5" />
              <span>Report this listing</span>
            </button>
          </div>

          {/* Section 6: Similar Cattle */}
          {similarCattle.length > 0 && (
            <div className="space-y-3 pt-4 border-t border-stone-800">
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                Similar Cattle You May Like
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {similarCattle.map(sc => (
                  <div
                    key={sc.id}
                    onClick={() => openCattleDetail(sc.id)}
                    className="bg-stone-950 p-3 rounded-2xl border border-stone-800 hover:border-amber-500/50 cursor-pointer transition flex items-center gap-3 group"
                  >
                    <SmartImage src={sc.photos[0]} alt={sc.title} width={64} tone="dark" wrapperClassName="w-16 h-14 rounded-xl flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <h4 className="text-xs font-bold text-stone-200 truncate group-hover:text-amber-400">
                        {sc.title}
                      </h4>
                      <p className="text-[11px] text-stone-400">{sc.district}</p>
                      <p className="text-xs font-black text-amber-400 mt-0.5">
                        {formatCurrency(sc.price, currency)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
