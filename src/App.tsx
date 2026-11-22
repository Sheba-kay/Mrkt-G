import React, { useState, lazy, Suspense } from 'react';
import { MarketplaceProvider, useMarketplace, unreadFor } from './context/MarketplaceContext';
import { Header } from './components/Header';
import { MobileNav } from './components/MobileNav';
import { FilterSidebar } from './components/FilterSidebar';
import { CattleCard } from './components/CattleCard';
import { ComparisonBar } from './components/ComparisonBar';
import { ComparisonModal } from './components/ComparisonModal';
import { CattleDetailModal } from './components/CattleDetailModal';
import { ChatModal } from './components/ChatModal';
import { ReviewModal } from './components/ReviewModal';
import { ReportModal } from './components/ReportModal';
import { SellerProfileModal } from './components/SellerProfileModal';
import { SavedSearchesModal } from './components/SavedSearchesModal';
import { BreedDirectoryModal } from './components/BreedDirectoryModal';
import { HowItWorksModal } from './components/HowItWorksModal';
import { LoginModal } from './components/LoginModal';
import { Toaster } from './components/ui/Toaster';
import { ProfileModal } from './components/ProfileModal';
import { EditListingModal } from './components/EditListingModal';
import { VerificationCenter } from './components/VerificationCenter';
import { SmartImage } from './components/ui/SmartImage';
import type { UserRole } from './types';
import { Loader2 } from 'lucide-react';

// Heavier views load on first use, keeping the initial download small.
const SellCattleWizard = lazy(() => import('./components/SellCattleWizard').then(m => ({ default: m.SellCattleWizard })));
const SellerDashboard = lazy(() => import('./components/SellerDashboard').then(m => ({ default: m.SellerDashboard })));
const AdminDashboard = lazy(() => import('./components/AdminDashboard').then(m => ({ default: m.AdminDashboard })));
const AiWeightEstimator = lazy(() => import('./components/AiWeightEstimator').then(m => ({ default: m.AiWeightEstimator })));
const MarketIntelligence = lazy(() => import('./components/MarketIntelligence').then(m => ({ default: m.MarketIntelligence })));
const DbSchemaModal = lazy(() => import('./components/DbSchemaModal').then(m => ({ default: m.DbSchemaModal })));

const ViewLoading: React.FC = () => (
  <div className="py-24 flex items-center justify-center text-stone-500 text-sm gap-2">
    <Loader2 className="w-5 h-5 animate-spin" /> Loading…
  </div>
);

/**
 * Gate for pages that need a signed-in account with a given role. In offline
 * demo mode the mock role switcher decides instead.
 */
const RequireRole: React.FC<{ roles: UserRole[]; children: React.ReactNode }> = ({ roles, children }) => {
  const { dataSource, authUser, currentRole, openLoginModal, setRole, setActiveTab } = useMarketplace();
  const live = dataSource === 'database';
  const effectiveRole = live ? authUser?.role : currentRole;

  if (dataSource === 'loading') return null;
  if (effectiveRole && roles.includes(effectiveRole)) return <>{children}</>;

  const wantsSelling = roles.includes('seller');
  const signedOut = live && !authUser;
  return (
    <div className="max-w-md mx-auto my-16 px-4 text-center space-y-4">
      <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-2xl mx-auto">
        {wantsSelling ? '🐂' : '🔒'}
      </div>
      <h2 className="text-lg font-semibold text-stone-900">
        {signedOut ? 'Sign in to continue' : wantsSelling ? 'Start selling on the marketplace' : 'Moderators only'}
      </h2>
      <p className="text-sm text-stone-500">
        {signedOut
          ? 'Sign in with your email address. It only takes a minute.'
          : wantsSelling
            ? 'Switch your account to selling to post cattle and manage your listings.'
            : 'This area is only available to marketplace moderators.'}
      </p>
      <div className="flex justify-center gap-2">
        {signedOut ? (
          <button
            onClick={() => openLoginModal(wantsSelling ? 'Sign in to start selling your cattle.' : undefined)}
            className="bg-emerald-800 hover:bg-emerald-700 text-white text-sm font-semibold px-4 py-2 rounded-xl"
          >
            Sign in
          </button>
        ) : wantsSelling ? (
          <button
            onClick={() => setRole('seller')}
            className="bg-emerald-800 hover:bg-emerald-700 text-white text-sm font-semibold px-4 py-2 rounded-xl"
          >
            Start selling
          </button>
        ) : null}
        <button
          onClick={() => setActiveTab('browse')}
          className="bg-stone-100 hover:bg-stone-200 text-stone-800 text-sm font-medium px-4 py-2 rounded-xl border border-stone-200"
        >
          Back to listings
        </button>
      </div>
    </div>
  );
};
import {
  Search,
  SlidersHorizontal,
  LayoutGrid,
  List,
  Sparkles,
  ArrowUpDown,
  Bell,
  Heart,
  MessageCircle,
  HelpCircle,
  ShieldCheck,
  Award,
  ChevronRight,
  FilterX,
  TrendingUp,
  Scale,
  X
} from 'lucide-react';
import { CattleType } from './types';
import { BREEDS_DATA } from './data/breedsData';
import { formatCurrency } from './utils/formatters';

const MarketplaceContent: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    filteredListings,
    listings,
    filters,
    setFilters,
    viewMode,
    setViewMode,
    isFilterSidebarOpen,
    setIsFilterSidebarOpen,
    favorites,
    conversations,
    currentUser,
    openChat,
    openCattleDetail,
    activeEstimatorCattle,
    saveCurrentSearch,
    setIsBreedsModalOpen,
    setIsHowItWorksModalOpen,
    isDbModalOpen,
    setIsDbModalOpen,
    resetFilters,
    currency,
    dataSource,
    reloadData
  } = useMarketplace();

  const favoriteListings = (listings || []).filter(l => (favorites || []).includes(l.id));

  // Quick categories 
  const categories: { label: string; value: CattleType | ''; }[] = [
    { label: 'All Cattle', value: '' },
    { label: 'Bulls', value: 'Bull' },
    { label: 'Cows (Dairy)', value: 'Cow' },
    { label: 'Heifers', value: 'Heifer' },
    { label: 'Calves', value: 'Calf' },
    { label: 'Steers', value: 'Steer' },
    { label: 'Breeding Stock', value: 'Breeding Stock' },
  ];

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-stone-800 flex flex-col font-sans selection:bg-amber-500 selection:text-white">
      {/* Top Header */}
      <Header />

      {/* Main Content Area */}
      <main className="flex-1 pb-24 md:pb-12 w-full max-w-full overflow-x-hidden">
        {/* VIEW 1: BROWSE MARKETPLACE */}
        {activeTab === 'browse' && (
          <div className="w-full">
            {/* Hero Quick Search & Category Strip */}
            <section className="bg-white/80 border-b border-stone-200/80 py-4 px-4 shadow-2xs">
              <div className="max-w-7xl mx-auto space-y-3.5">
                {/* Search Bar + Quick Actions */}
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1">
                    <Search className="absolute left-3.5 top-3 w-4 h-4 text-stone-400" />
                    <input
                      type="text"
                      placeholder="Search Ankole bulls, Friesian milk cows, Boran, Nyakashashara, ear tags, districts..."
                      value={filters.query}
                      onChange={(e) => setFilters(prev => ({ ...prev, query: e.target.value }))}
                      className="w-full bg-stone-50 border border-stone-300 rounded-xl pl-10 pr-16 py-2.5 text-sm text-stone-800 placeholder-stone-400 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 shadow-xs transition"
                    />
                    {filters.query && (
                      <button
                        onClick={() => setFilters(prev => ({ ...prev, query: '' }))}
                        className="absolute right-3.5 top-2.5 text-xs text-stone-400 hover:text-stone-700 font-semibold"
                      >
                        CLEAR
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setIsFilterSidebarOpen(true)}
                      className="lg:hidden bg-stone-100 hover:bg-stone-200 border border-stone-300 text-stone-800 px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition"
                    >
                      <SlidersHorizontal className="w-4 h-4 text-emerald-700" />
                      <span>Filters</span>
                    </button>

                    <button
                      onClick={() => saveCurrentSearch()}
                      className="bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition"
                      title="Save Search & Alert"
                    >
                      <Bell className="w-4 h-4 text-emerald-700" />
                      <span className="hidden sm:inline">Save Alert</span>
                    </button>
                  </div>
                </div>

                {/* Category Pills Strip */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                  {categories.map((cat) => {
                    const isSelected = (filters.type || '') === cat.value;
                    return (
                      <button
                        key={cat.label}
                        onClick={() => setFilters(prev => ({ ...prev, type: cat.value }))}
                        className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 flex-shrink-0 transition border shadow-xs ${
                          isSelected
                            ? 'bg-emerald-800 text-white border-emerald-800 shadow-sm'
                            : 'bg-white text-stone-700 border-stone-200 hover:border-stone-300 hover:bg-stone-50'
                        }`}
                      >
                        <span>{cat.label}</span>
                      </button>
                    );
                  })}

                  <div className="md:hidden h-5 w-px bg-stone-200 mx-1 flex-shrink-0" />

                  {/* Quick links (desktop has these in the header) */}
                  <button
                    onClick={() => setIsBreedsModalOpen(true)}
                    className="md:hidden px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 flex-shrink-0 bg-stone-100 border border-stone-200 text-stone-700 hover:bg-stone-200 transition shadow-2xs"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-stone-500" />
                    <span>Breed Matrix</span>
                  </button>

                  {/* AI Weight Estimator quick tab */}
                  <button
                    onClick={() => setActiveTab('ai-estimator')}
                    className="md:hidden px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 flex-shrink-0 bg-amber-500 hover:bg-amber-400 text-stone-950 transition shadow-xs"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-stone-950" />
                    <span>AI Weight Estimator</span>
                  </button>

                  {/* Market Intelligence quick tab */}
                  <button
                    onClick={() => setActiveTab('market-intelligence')}
                    className="md:hidden px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 flex-shrink-0 bg-emerald-800 hover:bg-emerald-700 text-white transition shadow-xs"
                  >
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-300" />
                    <span>Price Index & Trends</span>
                  </button>
                </div>
              </div>
            </section>

            {/* Main Listing Layout: Sidebar + Grid */}
            <div className="max-w-7xl mx-auto px-4 py-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Desktop Filter Sidebar (3 cols) */}
                <aside className="hidden lg:block lg:col-span-3">
                  <div className="sticky top-24">
                    <FilterSidebar />
                  </div>
                </aside>

                {/* Listing Results Stream (9 cols) */}
                <div className="lg:col-span-9 space-y-4">
                  {/* Results Count & View Sort Bar */}
                  <div className="bg-white border border-stone-200 rounded-2xl p-3 px-4 flex items-center justify-between gap-4 shadow-xs">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-bold text-stone-900 bg-stone-100 px-2.5 py-1 rounded-lg border border-stone-200">
                        {filteredListings.length}
                      </span>
                      <span className="text-stone-500 font-medium">
                        Livestock Available
                      </span>

                      {(filters.type || filters.breed || filters.district || filters.verifiedOnly || filters.query) && (
                        <button
                          onClick={resetFilters}
                          className="ml-3 text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
                        >
                          <FilterX className="w-3.5 h-3.5" />
                          <span>Reset</span>
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      {/* Sort Dropdown */}
                      <div className="flex items-center gap-1.5 text-xs text-stone-600 font-medium">
                        <ArrowUpDown className="w-3.5 h-3.5 text-stone-400" />
                        <select
                          value={filters.sortBy}
                          onChange={(e) => setFilters(prev => ({ ...prev, sortBy: e.target.value as any }))}
                          className="bg-stone-50 border border-stone-200 rounded-lg px-2.5 py-1.5 text-xs font-medium text-stone-800 focus:outline-none focus:border-emerald-600"
                        >
                          <option value="newest">Newest First</option>
                          <option value="price_low">Price: Low to High</option>
                          <option value="price_high">Price: High to Low</option>
                          <option value="weight_desc">Weight: Heaviest First</option>
                          <option value="distance">Distance: Nearest First</option>
                        </select>
                      </div>

                      {/* View Mode Toggle */}
                      <div className="hidden sm:flex items-center bg-stone-100 p-0.5 rounded-lg border border-stone-200">
                        <button
                          onClick={() => setViewMode('grid')}
                          className={`p-1.5 rounded-md transition ${
                            viewMode === 'grid' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-500 hover:text-stone-900'
                          }`}
                          title="Grid View"
                        >
                          <LayoutGrid className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setViewMode('list')}
                          className={`p-1.5 rounded-md transition ${
                            viewMode === 'list' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-500 hover:text-stone-900'
                          }`}
                          title="List View"
                        >
                          <List className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {dataSource === 'offline' && (
                    <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl px-4 py-3 text-xs flex items-center justify-between gap-3">
                      <span>
                        <strong>Offline demo mode:</strong> the listings database is unreachable, so sample data is shown and changes won't be saved.
                      </span>
                      <button
                        onClick={() => reloadData()}
                        className="shrink-0 font-semibold text-amber-800 hover:text-amber-950 underline"
                      >
                        Retry
                      </button>
                    </div>
                  )}

                  {/* Listings Container */}
                  {dataSource === 'loading' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5" aria-busy="true" aria-label="Loading listings">
                      {Array.from({ length: 6 }).map((_, i) => (
                        <div key={i} className="bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-xs">
                          <div className="aspect-[4/3] bg-stone-200/70 animate-pulse" />
                          <div className="p-3.5 space-y-2.5">
                            <div className="h-3 w-1/3 bg-stone-200 rounded animate-pulse" />
                            <div className="h-4 w-3/4 bg-stone-200 rounded animate-pulse" />
                            <div className="h-3 w-1/2 bg-stone-200 rounded animate-pulse" />
                            <div className="h-5 w-2/5 bg-stone-200 rounded animate-pulse mt-4" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : listings.length === 0 ? (
                    <div className="bg-white border border-stone-200 rounded-3xl p-12 text-center space-y-4 shadow-xs">
                      <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-3xl mx-auto">
                        🐄
                      </div>
                      <div>
                        <h3 className="text-base font-semibold text-stone-900">No cattle listed yet</h3>
                        <p className="text-xs text-stone-500 font-light mt-1.5 max-w-md mx-auto">
                          Be the first to list your animals, or save an alert and we'll tell you as soon as cattle are posted.
                        </p>
                      </div>
                      <div className="flex items-center justify-center gap-3 pt-2 flex-wrap">
                        <button
                          onClick={() => setActiveTab('sell')}
                          className="bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xs transition"
                        >
                          List your cattle
                        </button>
                        <button
                          onClick={() => saveCurrentSearch('All new cattle')}
                          className="bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold px-4 py-2.5 rounded-xl border border-stone-200 flex items-center gap-2 transition"
                        >
                          <Bell className="w-3.5 h-3.5" />
                          <span>Alert me</span>
                        </button>
                      </div>
                    </div>
                  ) : filteredListings.length === 0 ? (
                    <div className="bg-white border border-stone-200 rounded-3xl p-12 text-center space-y-4 shadow-xs">
                      <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200/80 flex items-center justify-center text-3xl mx-auto shadow-2xs">
                        🐂
                      </div>
                      <div>
                        <h3 className="text-base font-semibold text-stone-900">No matching livestock found</h3>
                        <p className="text-xs text-stone-500 font-light mt-1.5 max-w-md mx-auto">
                          Try relaxing price limits, selecting other districts, or clearing breed filters to view available herd stock.
                        </p>
                      </div>
                      <div className="flex items-center justify-center gap-3 pt-2">
                        <button
                          onClick={resetFilters}
                          className="bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold px-4 py-2.5 rounded-xl border border-stone-200 transition"
                        >
                          Reset Filters
                        </button>
                        <button
                          onClick={() => saveCurrentSearch()}
                          className="bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-semibold px-4 py-2.5 rounded-xl flex items-center gap-2 shadow-xs transition"
                        >
                          <Bell className="w-3.5 h-3.5" />
                          <span>Create Search Alert</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      className={
                        viewMode === 'grid'
                          ? 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5'
                          : 'space-y-3'
                      }
                    >
                      {filteredListings.map((cattle) => (
                        <CattleCard key={cattle.id} cattle={cattle} viewMode={viewMode} />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        <Suspense fallback={<ViewLoading />}>
        {/* VIEW 2: SELL CATTLE WIZARD */}
        {activeTab === 'sell' && <RequireRole roles={['seller', 'admin']}><SellCattleWizard /></RequireRole>}

        {/* VIEW 3: SELLER DASHBOARD */}
        {activeTab === 'dashboard' && <RequireRole roles={['seller', 'admin']}><SellerDashboard /></RequireRole>}

        {/* VIEW 4: ADMIN SUPERVISOR */}
        {activeTab === 'admin' && <RequireRole roles={['admin']}><AdminDashboard /></RequireRole>}
        </Suspense>

        {/* VIEW 5: FAVORITES / WATCHLIST */}
        {activeTab === 'favorites' && (
          <div className="max-w-7xl mx-auto py-6 px-4 space-y-5">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <div>
                <h1 className="text-xl font-semibold text-stone-900 flex items-center gap-2">
                  <Heart className="w-5 h-5 text-rose-500" />
                  Saved Livestock Watchlist ({favoriteListings.length})
                </h1>
                <p className="text-xs text-stone-500 font-light mt-0.5">
                  Keep track of shortlisted cattle, milk yields, and price adjustments
                </p>
              </div>
              <button
                onClick={() => setActiveTab('browse')}
                className="bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-medium px-3.5 py-1.5 rounded-lg border border-stone-200 transition"
              >
                Back to Feed
              </button>
            </div>

            {favoriteListings.length === 0 ? (
              <div className="bg-white border border-stone-200 rounded-2xl p-10 text-center space-y-3 shadow-xs">
                <Heart className="w-10 h-10 text-stone-300 mx-auto" />
                <h3 className="font-semibold text-stone-900 text-base">Your watchlist is empty</h3>
                <p className="text-xs text-stone-500 font-light max-w-sm mx-auto">
                  Click the heart icon on any livestock listing to bookmark it for comparison or price tracking.
                </p>
                <button
                  onClick={() => setActiveTab('browse')}
                  className="bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-medium px-4 py-2 rounded-lg shadow-xs transition"
                >
                  Explore Livestock
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {favoriteListings.map((cattle) => (
                  <CattleCard key={cattle.id} cattle={cattle} />
                ))}
              </div>
            )}
          </div>
        )}

        {/* VIEW 6: MESSAGES & NEGOTIATIONS FEED */}
        {activeTab === 'messages' && (
          <div className="max-w-4xl mx-auto py-6 px-4 space-y-5">
            <div className="border-b border-stone-200 pb-3">
              <h1 className="text-xl font-semibold text-stone-900 flex items-center gap-2">
                <MessageCircle className="w-5 h-5 text-emerald-700" />
                Negotiations & Escrow Inquiries
              </h1>
              <p className="text-xs text-stone-500 font-light mt-0.5">
                Direct pastoralist conversations, formal valuation offers, and deposit confirmations
              </p>
            </div>

            <div className="bg-white border border-stone-200 rounded-2xl divide-y divide-stone-100 overflow-hidden shadow-xs">
              {conversations.length === 0 ? (
                <div className="p-10 text-center space-y-2">
                  <MessageCircle className="w-10 h-10 text-stone-300 mx-auto" />
                  <p className="text-sm font-semibold text-stone-800">No active transaction chats</p>
                  <p className="text-xs text-stone-500 font-light max-w-xs mx-auto">
                    Visit any cattle listing and tap "Chat" to initiate an inquiry or offer.
                  </p>
                </div>
              ) : (
                conversations.map((conv) => {
                  const lastMsg = conv.messages && conv.messages.length > 0 ? conv.messages[conv.messages.length - 1] : null;
                  const iAmBuyer = conv.buyerId === currentUser.id;
                  const unread = unreadFor(conv, currentUser.id);
                  return (
                    <div
                      key={conv.id}
                      onClick={() => openChat(conv.id)}
                      className="p-4 sm:p-5 hover:bg-stone-50 cursor-pointer transition flex items-center justify-between gap-4 group"
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <SmartImage
                          src={conv.cattle.photo}
                          alt={conv.cattle.title}
                          wrapperClassName="w-14 h-14 rounded-xl border border-stone-200 group-hover:border-emerald-600/60 transition flex-shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="font-bold text-sm text-stone-900 truncate">{conv.cattle.title}</h3>
                            {conv.dealStatus === 'deal_completed' && (
                              <span className="bg-emerald-50 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-200">
                                COMPLETED
                              </span>
                            )}
                            {conv.dealStatus === 'deal_accepted' && (
                              <span className="bg-amber-50 text-amber-800 text-[10px] font-bold px-2 py-0.5 rounded-full border border-amber-200">
                                OFFER ACCEPTED
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-stone-600 mt-0.5">
                            {iAmBuyer ? 'Seller' : 'Buyer'}:{' '}
                            <span className="text-stone-900 font-semibold">{iAmBuyer ? conv.sellerName : conv.buyerName}</span> • {conv.cattle.district}
                          </p>
                          <p className="text-xs text-stone-500 truncate mt-0.5">
                            {lastMsg ? lastMsg.text : 'Click to open conversation log...'}
                          </p>
                        </div>
                      </div>

                      <div className="text-right flex-shrink-0">
                        <span className="text-sm font-bold text-emerald-800 block">
                          {formatCurrency(conv.cattle.price, currency)}
                        </span>
                        {unread > 0 && (
                          <span className="inline-block mt-1 bg-rose-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                            {unread} new
                          </span>
                        )}
                        <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-emerald-700 ml-auto mt-1.5 transition" />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* VIEW 7: AI CATTLE WEIGHT & CONFORMATION ESTIMATOR */}
        <Suspense fallback={<ViewLoading />}>
        {activeTab === 'ai-estimator' && (
          <AiWeightEstimator initialCattle={activeEstimatorCattle} />
        )}

        {/* VIEW 8: MARKET INTELLIGENCE & PRICE INDEX */}
        {activeTab === 'market-intelligence' && (
          <MarketIntelligence />
        )}
        </Suspense>
      </main>

      {/* Global Modals & Overlays */}
      <CattleDetailModal />
      <ComparisonBar />
      <ComparisonModal />
      <ChatModal />
      <ReviewModal />
      <ReportModal />
      <LoginModal />
      <ProfileModal />
      <EditListingModal />
      <VerificationCenter />
      <Toaster />
      <SellerProfileModal />
      <SavedSearchesModal />
      <BreedDirectoryModal />
      <HowItWorksModal />
      {isDbModalOpen && (
        <Suspense fallback={null}>
          <DbSchemaModal isOpen onClose={() => setIsDbModalOpen(false)} />
        </Suspense>
      )}

      {/* Mobile Navigation Drawer for Sidebar Filters */}
      {isFilterSidebarOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-stone-950/60 backdrop-blur-sm flex justify-end"
          onClick={() => setIsFilterSidebarOpen(false)}
        >
          <div
            className="w-full max-w-xs bg-white h-full p-4 overflow-y-auto animate-in slide-in-from-right shadow-2xl safe-pb"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-stone-200">
              <span className="font-bold text-sm text-stone-900">Filter Cattle</span>
              <button
                onClick={() => setIsFilterSidebarOpen(false)}
                className="p-1.5 rounded-lg bg-stone-100 text-stone-500 hover:text-stone-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <FilterSidebar />
          </div>
        </div>
      )}

      {/* Bottom Sticky Mobile Navigation */}
      <MobileNav />
    </div>
  );
};

export function App() {
  return (
    <MarketplaceProvider>
      <MarketplaceContent />
    </MarketplaceProvider>
  );
}

export default App;
