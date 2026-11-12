import React from 'react';
import { Scale, X, ArrowRight, Trash2 } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { SmartImage } from './ui/SmartImage';

export const ComparisonBar: React.FC = () => {
  const { comparedCattleIds, listings, removeCompare, clearCompare, setIsComparisonModalOpen } = useMarketplace();

  if (!comparedCattleIds || comparedCattleIds.length === 0) return null;

  const comparedList = (listings || []).filter(c => (comparedCattleIds || []).includes(c.id));

  return (
    <div className="fixed bottom-14 sm:bottom-16 md:bottom-6 left-1/2 -translate-x-1/2 z-40 w-[calc(100vw-1rem)] sm:w-[94%] max-w-2xl bg-stone-900/95 backdrop-blur-md border border-amber-500/40 rounded-2xl p-2.5 sm:p-3 shadow-2xl animate-in slide-in-from-bottom-4 flex items-center justify-between gap-2 sm:gap-3">
      <div className="flex items-center gap-2 sm:gap-3 overflow-x-auto py-0.5 scrollbar-none min-w-0 flex-1">
        <div className="flex items-center gap-1 sm:gap-1.5 text-amber-400 font-bold text-[11px] sm:text-xs flex-shrink-0">
          <Scale className="w-3.5 h-3.5" />
          <span className="whitespace-nowrap">Compare ({comparedList.length}/4):</span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {comparedList.map(c => (
            <div
              key={c.id}
              className="relative flex-shrink-0 bg-stone-800 rounded-lg p-1 pr-1.5 sm:pr-2 flex items-center gap-1 sm:gap-1.5 border border-stone-700 max-w-[120px]"
            >
              <SmartImage src={c.photos?.[0]} alt={c.title} width={28} tone="dark" wrapperClassName="w-6 h-6 sm:w-7 sm:h-7 rounded-md flex-shrink-0" />
              <span className="text-[10px] sm:text-xs font-semibold text-stone-200 truncate">
                {c.breed.split(' ')[0]} {c.type}
              </span>
              <button
                onClick={() => removeCompare(c.id)}
                className="text-stone-400 hover:text-rose-400 ml-0.5"
                title="Remove"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
        <button
          onClick={clearCompare}
          className="p-1.5 sm:p-2 text-stone-400 hover:text-rose-400 transition"
          title="Clear all"
        >
          <Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        </button>

        <button
          onClick={() => setIsComparisonModalOpen(true)}
          className="bg-amber-500 hover:bg-amber-400 text-stone-950 font-black px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl text-[11px] sm:text-xs flex items-center gap-1 sm:gap-1.5 shadow-lg shadow-amber-900/30 transition whitespace-nowrap"
        >
          <span>Matrix</span>
          <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 stroke-[3]" />
        </button>
      </div>
    </div>
  );
};
