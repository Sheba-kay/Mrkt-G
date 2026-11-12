import React from 'react';
import { X, Bell, BellOff, Trash2, Search, ArrowRight, SlidersHorizontal } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { formatRelativeTime } from '../utils/formatters';

export const SavedSearchesModal: React.FC = () => {
  const {
    isSavedSearchesModalOpen,
    setIsSavedSearchesModalOpen,
    savedSearches,
    deleteSavedSearch,
    toggleSavedSearchAlerts,
    setFilters,
    setActiveTab
  } = useMarketplace();

  if (!isSavedSearchesModalOpen) return null;

  const handleApplySavedSearch = (params: any) => {
    setFilters(prev => ({
      ...prev,
      type: params.type || '',
      breed: params.breed || '',
      sex: params.sex || '',
      minPrice: params.minPrice || '',
      maxPrice: params.maxPrice || '',
      district: params.district || '',
      maxDistance: params.maxDistance || '',
      verifiedOnly: params.verifiedOnly || false,
      query: params.query || ''
    }));
    setIsSavedSearchesModalOpen(false);
    setActiveTab('browse');
  };

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-in fade-in">
      <div className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-xl shadow-2xl overflow-hidden text-stone-200">
        <div className="p-5 border-b border-stone-800 flex items-center justify-between bg-stone-950/80">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-white">Saved Searches & Cattle Alerts</h3>
              <p className="text-[11px] text-stone-400">Get automatic alerts when matching livestock is listed</p>
            </div>
          </div>
          <button
            onClick={() => setIsSavedSearchesModalOpen(false)}
            className="p-1.5 rounded-lg bg-stone-800 text-stone-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 max-h-[70vh] overflow-y-auto">
          {savedSearches.length === 0 ? (
            <div className="text-center py-10 space-y-2">
              <Search className="w-10 h-10 text-stone-600 mx-auto" />
              <p className="text-sm font-bold text-stone-300">No saved searches yet</p>
              <p className="text-xs text-stone-500 max-w-sm mx-auto">
                Filter cattle by breed, category or district on the Browse page and click "Save Search & Get Match Alerts".
              </p>
            </div>
          ) : (
            savedSearches.map((ss) => (
              <div
                key={ss.id}
                className="p-4 rounded-2xl bg-stone-950 border border-stone-800 hover:border-stone-700 transition flex items-center justify-between gap-4"
              >
                <div className="flex-1 min-w-0">
                  <h4 className="font-bold text-sm text-stone-100 truncate">{ss.title}</h4>
                  <div className="flex items-center gap-2 text-[11px] text-stone-400 mt-1 flex-wrap">
                    {ss.parameters.type && (
                      <span className="bg-stone-900 px-2 py-0.5 rounded text-amber-400 font-medium">
                        Type: {ss.parameters.type}
                      </span>
                    )}
                    {ss.parameters.breed && (
                      <span className="bg-stone-900 px-2 py-0.5 rounded text-stone-300">
                        Breed: {ss.parameters.breed}
                      </span>
                    )}
                    {ss.parameters.district && (
                      <span className="bg-stone-900 px-2 py-0.5 rounded text-stone-300">
                        District: {ss.parameters.district}
                      </span>
                    )}
                    <span>• Saved {formatRelativeTime(ss.createdAt)}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    onClick={() => toggleSavedSearchAlerts(ss.id)}
                    title={ss.notificationsEnabled ? 'Alerts ON (Click to disable)' : 'Alerts OFF (Click to enable)'}
                    className={`p-2 rounded-xl transition ${
                      ss.notificationsEnabled
                        ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                        : 'bg-stone-900 text-stone-500 hover:text-stone-300'
                    }`}
                  >
                    {ss.notificationsEnabled ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
                  </button>

                  <button
                    onClick={() => deleteSavedSearch(ss.id)}
                    title="Delete saved search"
                    className="p-2 rounded-xl bg-stone-900 text-stone-500 hover:text-rose-400 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => handleApplySavedSearch(ss.parameters)}
                    className="bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold px-3 py-2 rounded-xl text-xs flex items-center gap-1 transition"
                  >
                    <span>View Matches</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
