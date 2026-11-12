import React from 'react';
import { X, BookOpen, ArrowRight, ShieldCheck, Award } from 'lucide-react';
import { BREEDS_DATA } from '../data/breedsData';
import { useMarketplace } from '../context/MarketplaceContext';

export const BreedDirectoryModal: React.FC = () => {
  const { isBreedsModalOpen, setIsBreedsModalOpen, setQuickBreed } = useMarketplace();

  if (!isBreedsModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 md:p-6 overflow-y-auto animate-in fade-in">
      <div className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-5xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden text-stone-200">
        <div className="p-5 sm:p-6 border-b border-stone-800 flex items-center justify-between bg-stone-950/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-white">East African & Global Cattle Breeds Guide</h2>
              <p className="text-xs text-stone-400">Biological profiles, climatic resilience, and market traits</p>
            </div>
          </div>
          <button
            onClick={() => setIsBreedsModalOpen(false)}
            className="p-2 rounded-xl bg-stone-800 text-stone-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {BREEDS_DATA.map((breed) => (
              <div
                key={breed.id}
                className="bg-stone-950 rounded-2xl border border-stone-800 p-4 space-y-3 hover:border-amber-500/40 transition flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="relative aspect-video rounded-xl overflow-hidden bg-stone-900">
                    <img
                      src={breed.image}
                      alt={breed.name}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-2 left-2 bg-stone-900/90 text-amber-400 text-xs font-bold px-2.5 py-0.5 rounded-lg border border-amber-500/30">
                      {breed.primaryUse}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-white">{breed.name}</h3>
                    <p className="text-xs text-stone-400 mt-0.5">Origin: {breed.origin}</p>
                  </div>

                  <p className="text-xs text-stone-300 leading-relaxed">
                    {breed.description}
                  </p>

                  <div className="grid grid-cols-2 gap-2 text-[11px] bg-stone-900/80 p-2.5 rounded-xl border border-stone-800/80 text-stone-300">
                    <div>
                      <span className="text-stone-500 block text-[10px]">Typical Weight</span>
                      <span className="font-semibold text-emerald-400">{breed.typicalWeightKg}</span>
                    </div>
                    <div>
                      <span className="text-stone-500 block text-[10px]">Horns</span>
                      <span className="font-semibold">{breed.horns}</span>
                    </div>
                    <div className="col-span-2 pt-1 border-t border-stone-800">
                      <span className="text-stone-500 block text-[10px]">Climate Tolerance</span>
                      <span className="font-medium text-stone-300">{breed.climateTolerance}</span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => {
                    setIsBreedsModalOpen(false);
                    setQuickBreed(breed.name);
                  }}
                  className="w-full mt-2 bg-stone-800 hover:bg-amber-500 hover:text-stone-950 text-stone-200 font-bold py-2 px-3 rounded-xl text-xs flex items-center justify-center gap-1.5 transition"
                >
                  <span>Browse Available {breed.name}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
