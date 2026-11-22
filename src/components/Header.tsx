import React, { useState } from 'react';
import {
  LogIn,
  LogOut,
  Search,
  SlidersHorizontal,
  PlusCircle,
  Heart,
  MessageSquare,
  ShieldCheck,
  Bell,
  Scale,
  BookOpen,
  UserCheck,
  ChevronDown,
  Sparkles,
  DollarSign,
  CheckCircle,
  X,
  ExternalLink,
  Database
} from 'lucide-react';
import { useMarketplace, unreadFor } from '../context/MarketplaceContext';
import { Avatar } from './ui/Avatar';
import { formatRelativeTime } from '../utils/formatters';

export const Header: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    currentRole,
    setRole,
    currentUser,
    currency,
    setCurrency,
    favorites,
    comparedCattleIds,
    conversations,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    setIsComparisonModalOpen,
    setIsSavedSearchesModalOpen,
    setIsBreedsModalOpen,
    setIsHowItWorksModalOpen,
    setIsDbModalOpen,
    openChat,
    openCattleDetail,
    filters,
    setFilters,
    dataSource,
    authUser,
    availableRoles,
    openLoginModal,
    signOut,
    setIsProfileModalOpen,
    setIsVerificationOpen
  } = useMarketplace();

  const isSignedOut = dataSource === 'database' && !authUser;

  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);

  const unreadNotifs = (notifications || []).filter(n => !n.read);
  const unreadMessagesCount = (conversations || []).reduce(
    (acc, conv) => acc + unreadFor(conv, currentUser.id),
    0
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveTab('browse');
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FAF8F5]/95 backdrop-blur-md text-stone-800 border-b border-stone-200/90 shadow-sm flex-shrink-0">
      {/* Top telemetry & status banner */}
      <div className="bg-stone-900 px-3 sm:px-4 py-1.5 text-xs text-stone-300 border-b border-stone-800 font-sans text-[11px] w-full">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center space-x-2 sm:space-x-4 flex-wrap">
            <div className="flex items-center space-x-2">
              <span className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse flex-shrink-0"></span>
              <span className="text-emerald-400 font-semibold text-[10px] sm:text-[11px] tracking-wide whitespace-nowrap">UGANDA LIVESTOCK EXCHANGE</span>
            </div>
            <div className="h-3 w-px bg-stone-700 hidden sm:block"></div>
            {/*<span className="hidden md:inline text-stone-400 text-[11px]">Veterinary Inspected • Secure Livestock Escrow</span>*/}
          </div>

          <div className="flex items-center space-x-2 sm:space-x-4 ml-auto">
            {/* Currency toggle */}
            <div className="flex items-center bg-stone-800 rounded-md border border-stone-700 p-0.5 text-[10px] sm:text-[11px] font-medium">
              <button
                onClick={() => setCurrency('UGX')}
                className={`px-2 py-0.5 rounded font-semibold transition ${currency === 'UGX' ? 'bg-amber-600 text-white shadow-sm' : 'text-stone-300 hover:text-white'}`}
              >
                UGX
              </button>
              <button
                onClick={() => setCurrency('USD')}
                className={`px-2 py-0.5 rounded font-semibold transition ${currency === 'USD' ? 'bg-amber-600 text-white shadow-sm' : 'text-stone-300 hover:text-white'}`}
              >
                USD ($)
              </button>
            </div>

            {/* Database & Schema Studio */}
            {/*<button
              onClick={() => setIsDbModalOpen(true)}
              className="bg-emerald-950/80 hover:bg-emerald-900/90 text-emerald-300 border border-emerald-700/60 px-2 py-0.5 rounded-md transition flex items-center gap-1.5 text-[11px] font-semibold"
              title="PostgreSQL Database Connection & Schema Studio"
            >
              <Database className="w-3 h-3 text-emerald-400" />
              <span className="hidden sm:inline">Postgres DB</span>
            </button>*/}

            {/* Quick Guide */}
            {<button
              onClick={() => setIsHowItWorksModalOpen(true)}
              className="text-stone-300 hover:text-amber-400 transition hidden sm:flex items-center gap-1.5 text-[11px] font-medium"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Guide</span>
              <span className="md:hidden">Trading Guide</span>
            </button>}
          </div>
        </div>
      </div>

      {/* Main navigation row */}
      <div className="max-w-7xl mx-auto px-3 sm:px-4 py-2.5 sm:py-3 flex items-center justify-between gap-2 sm:gap-4 w-full">
        {/* Brand Logo */}
        <div className="flex items-center gap-2 sm:gap-6 min-w-0">
          <button
            onClick={() => setActiveTab('browse')}
            className="flex items-center space-x-2 sm:space-x-3 text-left group focus:outline-none min-w-0"
          >
            <div className="w-9 h-9 sm:w-10 sm:h-10 bg-emerald-800 rounded-xl flex items-center justify-center shadow-md shadow-emerald-950/10 flex-shrink-0 group-hover:bg-emerald-700 transition border border-emerald-700/50">
              <span className="text-amber-300 font-bold text-base sm:text-lg leading-none">K</span>
            </div>
            <div className="min-w-0">
              <div className="flex items-center space-x-1.5 sm:space-x-2">
                <span className="font-semibold text-sm sm:text-base tracking-tight text-stone-900 group-hover:text-emerald-800 transition truncate">
                  Katale
                </span>
                {/*<span className="text-[9px] sm:text-[10px] font-semibold bg-emerald-50 text-emerald-800 px-1.5 sm:px-2 py-0.5 rounded-full border border-emerald-200 hidden xs:inline-block">
                  Verified
                </span>*/}
              </div>
              <p className="text-[10px] sm:text-[11px] text-stone-500 font-light truncate hidden sm:block">
                Cattle exchange and Trading
              </p>
            </div>
          </button>

          {/* Desktop primary links */}
          <nav className="hidden lg:flex items-center space-x-1 text-sm font-medium">
            <button
              onClick={() => setActiveTab('browse')}
              className={`px-2.5 py-1.5 rounded-lg text-xs transition ${activeTab === 'browse' ? 'bg-emerald-50 text-emerald-900 font-semibold border border-emerald-200/80' : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100'}`}
            >
              Browse
            </button>
            <button
              onClick={() => setActiveTab('ai-estimator')}
              className={`px-2.5 py-1.5 rounded-lg text-xs transition flex items-center gap-1 ${activeTab === 'ai-estimator' ? 'bg-amber-100 text-amber-950 font-bold border border-amber-300' : 'text-amber-900 font-semibold hover:bg-amber-50'}`}
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              <span>AI Weight Estimator</span>
            </button>
            <button
              onClick={() => setActiveTab('market-intelligence')}
              className={`px-2.5 py-1.5 rounded-lg text-xs transition flex items-center gap-1 ${activeTab === 'market-intelligence' ? 'bg-emerald-100 text-emerald-950 font-bold border border-emerald-300' : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100'}`}
            >
              <Scale className="w-3.5 h-3.5 text-emerald-700" />
              <span>Price Index</span>
            </button>
            <button
              onClick={() => setIsBreedsModalOpen(true)}
              className="px-2.5 py-1.5 rounded-lg text-xs text-stone-600 hover:text-stone-900 hover:bg-stone-100 transition flex items-center gap-1"
            >
              <span>Breeds</span>
            </button>
          </nav>
        </div>

        {/* Global Quick Search (Desktop) */}
        <form onSubmit={handleSearchSubmit} className="hidden md:flex flex-1 max-w-md relative">
          <input
            type="text"
            placeholder="Search Ankole bulls, Friesian dairy, Boran, districts..."
            value={filters.query}
            onChange={(e) => setFilters(prev => ({ ...prev, query: e.target.value }))}
            className="w-full bg-white border border-stone-300 rounded-xl pl-9 pr-20 py-2 text-sm text-stone-800 placeholder-stone-400 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 shadow-xs transition"
          />
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-3 pointer-events-none" />
          <button
            type="submit"
            className="absolute right-1.5 top-1.5 px-3 py-1 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold rounded-lg border border-stone-200 transition"
          >
            Search
          </button>
        </form>

        {/* Right actions */}
        <div className="flex items-center gap-2">
          {/* Sell Cattle CTA */}
          <button
            onClick={() => {
              if (currentRole !== 'seller') setRole('seller');
              setActiveTab('sell');
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-800 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-xs transition"
          >
            <PlusCircle className="w-4 h-4" />
            <span className="hidden sm:inline">Post Cattle</span>
            <span className="sm:hidden">Sell</span>
          </button>

          {/* Favorites shortcut */}
          <button
            onClick={() => setActiveTab('favorites')}
            title="Saved Cattle Favorites"
            className={`p-2 rounded-xl border transition relative ${activeTab === 'favorites' ? 'bg-rose-50 border-rose-200 text-rose-600' : 'border-stone-200 text-stone-600 hover:text-rose-600 hover:bg-stone-100'}`}
          >
            <Heart className="w-4 h-4" />
            {favorites.length > 0 && (
              <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center shadow-xs">
                {favorites.length}
              </span>
            )}
          </button>

          {/* Compare shortcut */}
          <button
            onClick={() => setIsComparisonModalOpen(true)}
            title="Compare Cattle"
            className="p-2 rounded-xl border border-stone-200 text-stone-600 hover:text-emerald-800 hover:bg-stone-100 transition relative"
          >
            <Scale className="w-4 h-4" />
            {comparedCattleIds.length > 0 && (
              <span className="absolute -top-1 -right-1 bg-amber-600 text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center animate-pulse">
                {comparedCattleIds.length}
              </span>
            )}
          </button>

          {/* Messages shortcut */}
          <button
            onClick={() => {
              if (conversations.length > 0) {
                openChat(conversations[0].id);
              } else {
                setActiveTab('messages');
              }
            }}
            title="Messages & Negotiations"
            className="p-2 rounded-xl border border-stone-200 text-stone-600 hover:text-emerald-800 hover:bg-stone-100 transition relative"
          >
            <MessageSquare className="w-4 h-4" />
            {unreadMessagesCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-emerald-600 text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                {unreadMessagesCount}
              </span>
            )}
          </button>

          {/* Notifications Dropdown */}
          <div className="relative">
            <button
              onClick={() => setIsNotifOpen(!isNotifOpen)}
              title="Notifications"
              className="p-2 rounded-xl border border-stone-200 text-stone-600 hover:text-emerald-800 hover:bg-stone-100 transition relative"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifs.length > 0 && (
                <span className="absolute -top-1 -right-1 bg-amber-600 text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                  {unreadNotifs.length}
                </span>
              )}
            </button>

            {/* Notification popup */}
            {isNotifOpen && (
              <div className="fixed sm:absolute right-3 sm:right-0 top-14 sm:top-auto sm:mt-2 w-[calc(100vw-1.5rem)] sm:w-96 max-w-sm bg-white border border-stone-200 rounded-2xl shadow-xl p-4 z-50 animate-in fade-in slide-in-from-top-2">
                <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                  <h3 className="font-semibold text-xs text-stone-900 flex items-center gap-2">
                    <span className="w-2 h-2 bg-emerald-600 rounded-full"></span>
                    Alerts & Updates
                  </h3>
                  {unreadNotifs.length > 0 && (
                    <button
                      onClick={markAllNotificationsRead}
                      className="text-xs text-emerald-700 hover:text-emerald-800 font-semibold"
                    >
                      Mark all read
                    </button>
                  )}
                </div>

                <div className="divide-y divide-stone-100 max-h-72 overflow-y-auto mt-2 overscroll-contain">
                  {notifications.length === 0 ? (
                    <p className="text-xs text-stone-400 text-center py-6">No new notifications</p>
                  ) : (
                    notifications.map((notif) => (
                      <div
                        key={notif.id}
                        onClick={() => {
                          markNotificationRead(notif.id);
                          if (notif.linkConversationId) openChat(notif.linkConversationId);
                          if (notif.linkCattleId) openCattleDetail(notif.linkCattleId);
                          setIsNotifOpen(false);
                        }}
                        className={`py-3 px-2 rounded-xl text-left cursor-pointer transition flex items-start gap-3 ${
                          notif.read ? 'hover:bg-stone-50 opacity-70' : 'bg-amber-50/50 hover:bg-amber-50'
                        }`}
                      >
                        <div className="w-2 h-2 rounded-full mt-1.5 flex-shrink-0 bg-amber-500" />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-stone-900 truncate">{notif.title}</p>
                          <p className="text-xs text-stone-600 line-clamp-2 mt-0.5">{notif.message}</p>
                          <span className="text-[10px] text-stone-400 mt-1 block font-medium">
                            {formatRelativeTime(notif.createdAt)}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Role Switcher & User Profile Menu */}
          <div className="relative border-l border-stone-200 pl-1.5 sm:pl-2">
            {isSignedOut ? (
              <button
                onClick={() => openLoginModal()}
                className="flex items-center gap-1.5 bg-stone-900 hover:bg-stone-800 text-white rounded-xl px-3 py-2 text-xs font-semibold transition"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign in</span>
              </button>
            ) : (
            <button
              onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
              className="flex items-center space-x-1.5 sm:space-x-2 bg-stone-100 hover:bg-stone-200/80 border border-stone-200 rounded-xl px-2 sm:px-2.5 py-1.5 transition"
            >
              <Avatar src={currentUser.avatar} name={currentUser.name} className="w-6 h-6 border border-emerald-600/40 flex-shrink-0 text-[10px]" />
              <div className="text-left hidden md:block">
                <span className="text-xs font-bold text-stone-900 block leading-tight truncate max-w-[80px]">
                  {currentUser.name.split(' ')[0]}
                </span>
                <span className="text-[10px] font-semibold text-amber-700 capitalize">
                  {currentRole}
                </span>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-stone-500" />
            </button>
            )}

            {/* User & Role Dropdown */}
            {isUserMenuOpen && (
              <div className="fixed sm:absolute right-3 sm:right-0 top-14 sm:top-auto sm:mt-2 w-[calc(100vw-2rem)] sm:w-64 max-w-xs bg-white border border-stone-200 rounded-2xl shadow-xl p-3 z-50 animate-in fade-in">
                <div className="pb-3 border-b border-stone-100">
                  <p className="text-sm font-bold text-stone-900">{currentUser.name}</p>
                  <p className="text-xs text-stone-500">{currentUser.email || currentUser.phone}</p>
                  {currentUser.verificationStatus === 'verified' ? (
                    <div className="mt-1.5 flex items-center gap-1.5 text-xs text-emerald-700 font-medium">
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Verified Pastoralist</span>
                    </div>
                  ) : currentUser.verifiedEmail ? (
                    <div className="mt-1.5 flex items-center gap-1.5 text-xs text-stone-600 font-medium">
                      <CheckCircle className="w-3.5 h-3.5 text-stone-400" />
                      <span>Email verified</span>
                    </div>
                  ) : null}
                </div>

                {/* Role Switcher Section */}
                {availableRoles.length > 1 && (
                  <div className="py-2.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400 mb-1.5 px-1">
                      {dataSource === 'offline' ? 'Demo: Select Account View' : 'Select Account View'}
                    </p>
                    <div
                      className="grid gap-1 bg-stone-100 p-1 rounded-xl text-xs"
                      style={{ gridTemplateColumns: `repeat(${availableRoles.length}, minmax(0, 1fr))` }}
                    >
                      {availableRoles.map(role => (
                        <button
                          key={role}
                          onClick={() => {
                            setRole(role);
                            setIsUserMenuOpen(false);
                          }}
                          className={`py-1.5 font-semibold rounded-lg transition capitalize ${
                            currentRole === role
                              ? role === 'buyer'
                                ? 'bg-white text-stone-900 shadow-xs'
                                : role === 'seller'
                                  ? 'bg-emerald-800 text-white shadow-xs'
                                  : 'bg-stone-900 text-white shadow-xs'
                              : 'text-stone-600 hover:text-stone-900'
                          }`}
                        >
                          {role}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t border-stone-100 space-y-1 text-xs font-medium">
                  {currentRole === 'seller' && (
                    <button
                      onClick={() => {
                        setActiveTab('dashboard');
                        setIsUserMenuOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 text-stone-700 hover:bg-stone-100 rounded-xl transition"
                    >
                      Seller Operations Dashboard
                    </button>
                  )}
                  {currentRole === 'admin' && (
                    <button
                      onClick={() => {
                        setActiveTab('admin');
                        setIsUserMenuOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 text-stone-900 hover:bg-stone-100 rounded-xl transition font-semibold"
                    >
                      Admin Moderation Console
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setIsSavedSearchesModalOpen(true);
                      setIsUserMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 text-stone-700 hover:bg-stone-100 rounded-xl transition"
                  >
                    Saved Search Alerts
                  </button>
                  {authUser && (
                    <button
                      onClick={() => {
                        setIsProfileModalOpen(true);
                        setIsUserMenuOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 text-stone-700 hover:bg-stone-100 rounded-xl transition"
                    >
                      Edit profile
                    </button>
                  )}
                  {authUser && (
                    <button
                      onClick={() => {
                        setIsVerificationOpen(true);
                        setIsUserMenuOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 text-stone-700 hover:bg-stone-100 rounded-xl transition flex items-center justify-between"
                    >
                      {authUser.verificationLevel === 2 ? 'Verification' : 'Get verified'}
                      <span className="text-[10px] font-bold text-stone-400">Level {authUser.verificationLevel ?? 0}/2</span>
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setIsHowItWorksModalOpen(true);
                      setIsUserMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 text-stone-700 hover:bg-stone-100 rounded-xl transition"
                  >
                    Trading & Escrow Rules
                  </button>
                  {authUser && (
                    <button
                      onClick={() => {
                        setIsUserMenuOpen(false);
                        void signOut();
                      }}
                      className="w-full text-left px-3 py-2 text-rose-700 hover:bg-rose-50 rounded-xl transition flex items-center gap-2"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign out
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
