import React from 'react';
import { Search, PlusCircle, Heart, MessageSquare, LayoutDashboard, ShieldAlert } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';

export const MobileNav: React.FC = () => {
  const { activeTab, setActiveTab, currentRole, setRole, favorites, conversations } = useMarketplace();

  const unreadMessagesCount = conversations.reduce(
    (acc, conv) => acc + (currentRole === 'buyer' ? (conv.unreadCountBuyer || 0) : (conv.unreadCountSeller || 0)),
    0
  );

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-stone-200 px-2 py-1.5 shadow-2xl font-sans safe-pb">
      <div className="flex items-center justify-around max-w-lg mx-auto">
        {/* Browse / Search */}
        <button
          onClick={() => setActiveTab('browse')}
          className={`flex-1 py-1 flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition ${
            activeTab === 'browse' ? 'text-emerald-800 font-bold' : 'text-stone-500 hover:text-stone-900'
          }`}
        >
          <Search className="w-4 h-4" />
          <span className="text-[10px] font-medium leading-none">Browse</span>
        </button>

        {/* Saved / Watchlist */}
        <button
          onClick={() => setActiveTab('favorites')}
          className={`flex-1 py-1 flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition relative ${
            activeTab === 'favorites' ? 'text-rose-600 font-bold' : 'text-stone-500 hover:text-stone-900'
          }`}
        >
          <div className="relative">
            <Heart className="w-4 h-4" />
            {favorites.length > 0 && (
              <span className="absolute -top-1 -right-2 bg-rose-600 text-white text-[8px] font-bold w-3.5 h-3.5 rounded-full flex items-center justify-center">
                {favorites.length}
              </span>
            )}
          </div>
          <span className="text-[10px] font-medium leading-none">Saved</span>
        </button>

        {/* Sell Button (Hero Center) */}
        <button
          onClick={() => {
            if (currentRole !== 'seller') setRole('seller');
            setActiveTab('sell');
          }}
          className="flex-1 flex flex-col items-center justify-center -mt-4 transition group min-h-[44px]"
        >
          <div className="w-10 h-10 rounded-2xl bg-emerald-800 text-white flex items-center justify-center shadow-lg shadow-emerald-950/20 border border-emerald-700/60 group-hover:bg-emerald-700 transition">
            <PlusCircle className="w-5 h-5 stroke-[2.2]" />
          </div>
          <span className="text-[10px] font-bold text-emerald-900 mt-0.5 leading-none">List</span>
        </button>

        {/* Messages / Inquiries */}
        <button
          onClick={() => setActiveTab('messages')}
          className={`flex-1 py-1 flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition relative ${
            activeTab === 'messages' ? 'text-emerald-800 font-bold' : 'text-stone-500 hover:text-stone-900'
          }`}
        >
          <div className="relative">
            <MessageSquare className="w-4 h-4" />
            {unreadMessagesCount > 0 && (
              <span className="absolute -top-1 -right-2 bg-emerald-600 text-white text-[8px] font-bold w-3.5 h-3.5 rounded-full flex items-center justify-center">
                {unreadMessagesCount}
              </span>
            )}
          </div>
          <span className="text-[10px] font-medium leading-none">Chats</span>
        </button>

        {/* Profile / Dashboard */}
        <button
          onClick={() => {
            if (currentRole === 'admin') setActiveTab('admin');
            else setActiveTab('dashboard');
          }}
          className={`flex-1 py-1 flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition ${
            activeTab === 'dashboard' || activeTab === 'admin' ? 'text-emerald-800 font-bold' : 'text-stone-500 hover:text-stone-900'
          }`}
        >
          {currentRole === 'admin' ? (
            <ShieldAlert className="w-4 h-4" />
          ) : (
            <LayoutDashboard className="w-4 h-4" />
          )}
          <span className="text-[10px] font-medium leading-none truncate max-w-[60px]">
            {currentRole === 'admin' ? 'Admin' : 'Dashboard'}
          </span>
        </button>
      </div>
    </div>
  );
};

