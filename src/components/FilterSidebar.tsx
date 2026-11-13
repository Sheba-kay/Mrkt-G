import React from 'react';
import {
  RotateCcw,
  Bell,
  Check,
  ShieldCheck,
  MapPin
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { CattleType, CattleSex } from '../types';
import { DISTRICTS } from '../data/mockData';
import { BREEDS_DATA } from '../data/breedsData';

const CATTLE_TYPES: CattleType[] = ['Bull', 'Cow', 'Heifer', 'Calf', 'Steer', 'Breeding Stock'];

export const FilterSidebar: React.FC<{ onCloseMobile?: () => void }> = ({ onCloseMobile }) => {
  const {
    filters,
    setFilters,
    resetFilters,
    saveCurrentSearch,
    currency
  } = useMarketplace();
  const priceRangeInvalid =
    typeof filters.minPrice === 'number' && typeof filters.maxPrice === 'number' && filters.minPrice > filters.maxPrice;

  const handleTypeToggle = (type: CattleType) => {
    setFilters(prev => ({
      ...prev,
      type: prev.type === type ? '' : type
    }));
  };

  const handleSexToggle = (sex: CattleSex) => {
    setFilters(prev => ({
      ...prev,
      sex: prev.sex === sex ? '' : sex
    }));
  };

  return (
    <div className="bg-white border border-stone-200 rounded-2xl p-4 space-y-4 text-stone-700 shadow-xs">
      {/* Header */}
      <div className="flex items-center justify-between pb-2.5 border-b border-stone-100">
        <div className="flex items-center space-x-2">
          <span className="w-1.5 h-3.5 bg-emerald-700 rounded-full"></span>
          <h2 className="font-semibold text-xs tracking-wider uppercase text-stone-900">
            Filter Livestock
          </h2>
        </div>
        <button
          onClick={resetFilters}
          className="text-xs text-stone-500 hover:text-emerald-800 flex items-center gap-1 transition font-light"
        >
          <RotateCcw className="w-3 h-3" />
          Reset
        </button>
      </div>

      {/* Cattle Type / Category */}
      <div>
        <label className="text-xs font-medium text-stone-700 mb-1.5 block">
          Classification
        </label>
        <div className="grid grid-cols-2 gap-1.5">
          {CATTLE_TYPES.map(t => {
            const isSelected = filters.type === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => handleTypeToggle(t)}
                className={`text-[11px] py-1.5 px-2 rounded-lg font-normal text-left flex items-center justify-between border transition ${
                  isSelected
                    ? 'bg-emerald-800 text-white border-emerald-800 font-medium shadow-xs'
                    : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100 hover:border-stone-300'
                }`}
              >
                <span>{t}</span>
                {isSelected && <Check className="w-3 h-3 stroke-[2.5]" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Breed Selector */}
      <div>
        <label className="text-xs font-medium text-stone-700 mb-1 block">
          Breed
        </label>
        <select
          value={filters.breed}
          onChange={(e) => setFilters(prev => ({ ...prev, breed: e.target.value }))}
          className="w-full bg-stone-50 border border-stone-200 rounded-lg px-2.5 py-1.5 text-xs text-stone-900 focus:outline-none focus:border-emerald-700 focus:bg-white"
        >
          <option value="">All Breeds (Ankole, Boran, Friesian...)</option>
          {BREEDS_DATA.map(b => (
            <option key={b.id} value={b.name}>
              {b.name} ({b.primaryUse})
            </option>
          ))}
        </select>
      </div>

      {/* Sex Filter */}
      <div>
        <label className="text-xs font-medium text-stone-700 mb-1 block">
          Sex
        </label>
        <div className="grid grid-cols-2 gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => handleSexToggle('Male')}
            className={`py-1.5 text-[11px] font-normal rounded-lg border transition ${
              filters.sex === 'Male'
                ? 'bg-emerald-800 text-white border-emerald-800 font-medium shadow-xs'
                : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
            }`}
          >
            Male (Bull/Steer)
          </button>
          <button
            type="button"
            onClick={() => handleSexToggle('Female')}
            className={`py-1.5 text-[11px] font-normal rounded-lg border transition ${
              filters.sex === 'Female'
                ? 'bg-emerald-800 text-white border-emerald-800 font-medium shadow-xs'
                : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
            }`}
          >
            Female (Cow/Heifer)
          </button>
        </div>
      </div>

      {/* Location / District */}
      <div>
        <label className="text-xs font-medium text-stone-700 mb-1 flex items-center gap-1">
          <MapPin className="w-3.5 h-3.5 text-amber-600" /> District Region
        </label>
        <select
          value={filters.district}
          onChange={(e) => setFilters(prev => ({ ...prev, district: e.target.value }))}
          className="w-full bg-stone-50 border border-stone-200 rounded-lg px-2.5 py-1.5 text-xs text-stone-900 focus:outline-none focus:border-emerald-700 focus:bg-white"
        >
          <option value="">All Pastoral Districts</option>
          {DISTRICTS.map(d => (
            <option key={d} value={d}>
              {d} District
            </option>
          ))}
        </select>
      </div>

      {/* Distance Radius */}
      <div>
        <div className="flex items-center justify-between text-xs mb-1">
          <label className="text-xs font-medium text-stone-700">
            Proximity Radius
          </label>
          <span className="text-emerald-800 font-normal text-xs">
            {filters.maxDistance ? `≤ ${filters.maxDistance} km` : 'Nationwide'}
          </span>
        </div>
        <select
          value={filters.maxDistance}
          onChange={(e) => setFilters(prev => ({ ...prev, maxDistance: e.target.value ? Number(e.target.value) : '' }))}
          className="w-full bg-stone-50 border border-stone-200 rounded-lg px-2.5 py-1.5 text-xs text-stone-900 focus:outline-none focus:border-emerald-700 focus:bg-white"
        >
          <option value="">Nationwide (Any distance)</option>
          <option value="25">Within 25 km</option>
          <option value="50">Within 50 km</option>
          <option value="100">Within 100 km</option>
          <option value="200">Within 200 km</option>
        </select>
      </div>

      {/* Price Range */}
      <div>
        <label className="text-xs font-medium text-stone-700 mb-1 block">
          Price Range ({currency})
        </label>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <span className="text-[9px] text-stone-400 uppercase font-light block mb-0.5">Min</span>
            <input
              type="number"
              placeholder="e.g. 1,000,000"
              min={0}
              value={filters.minPrice}
              aria-invalid={priceRangeInvalid}
              onChange={(e) => setFilters(prev => ({ ...prev, minPrice: e.target.value ? Math.max(0, Number(e.target.value)) : '' }))}
              className="w-full bg-stone-50 border border-stone-200 rounded-lg px-2.5 py-1.5 text-xs text-stone-900 focus:outline-none focus:border-emerald-700 focus:bg-white font-light"
            />
          </div>
          <div>
            <span className="text-[9px] text-stone-400 uppercase font-light block mb-0.5">Max</span>
            <input
              type="number"
              placeholder="e.g. 8,000,000"
              min={0}
              value={filters.maxPrice}
              aria-invalid={priceRangeInvalid}
              onChange={(e) => setFilters(prev => ({ ...prev, maxPrice: e.target.value ? Math.max(0, Number(e.target.value)) : '' }))}
              className="w-full bg-stone-50 border border-stone-200 rounded-lg px-2.5 py-1.5 text-xs text-stone-900 focus:outline-none focus:border-emerald-700 focus:bg-white font-light"
            />
          </div>
        </div>
        {priceRangeInvalid && (
          <p className="text-[11px] text-rose-600 mt-1.5" role="alert">Min price is higher than max price — no animals can match.</p>
        )}
      </div>

      {/* Purpose Filter */}
      <div>
        <label className="text-xs font-medium text-stone-700 mb-1 block">
          Primary Utility
        </label>
        <select
          value={filters.purpose}
          onChange={(e) => setFilters(prev => ({ ...prev, purpose: e.target.value }))}
          className="w-full bg-stone-50 border border-stone-200 rounded-lg px-2.5 py-1.5 text-xs text-stone-900 focus:outline-none focus:border-emerald-700 focus:bg-white"
        >
          <option value="">Any Utility</option>
          <option value="Breeding">Breeding Stock</option>
          <option value="Dairy">Dairy & Milk Production</option>
          <option value="Beef">Beef & Feedlot</option>
          <option value="Dual Purpose">Dual Purpose</option>
        </select>
      </div>

      {/* Horns Filter */}
      <div>
        <label className="text-xs font-medium text-stone-700 mb-1 block">
          Horn Configuration
        </label>
        <select
          value={filters.horns}
          onChange={(e) => setFilters(prev => ({ ...prev, horns: e.target.value }))}
          className="w-full bg-stone-50 border border-stone-200 rounded-lg px-2.5 py-1.5 text-xs text-stone-900 focus:outline-none focus:border-emerald-700 focus:bg-white"
        >
          <option value="">Any Horns</option>
          <option value="Long Horned">Long Horned (Iconic Ankole)</option>
          <option value="Polled (Hornless)">Polled (Naturally Hornless)</option>
          <option value="Standard Horns">Standard Horns</option>
          <option value="Dehorned">Dehorned</option>
        </select>
      </div>

      {/* Verified Sellers Toggle */}
      <div className="pt-0.5">
        <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-stone-50 border border-stone-200 cursor-pointer hover:border-emerald-600 transition">
          <input
            type="checkbox"
            checked={filters.verifiedOnly}
            onChange={(e) => setFilters(prev => ({ ...prev, verifiedOnly: e.target.checked }))}
            className="w-3.5 h-3.5 rounded text-emerald-700 focus:ring-emerald-700 border-stone-300"
          />
          <div className="flex-1">
            <span className="text-xs font-semibold text-stone-900 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
              Verified Pastoralists
            </span>
            <span className="text-[10px] text-stone-500 block font-light">
              Govt ID & kraal inspected
            </span>
          </div>
        </label>
      </div>

      {/* Save Search & Alerts CTA */}
      <div className="pt-2 border-t border-stone-100">
        <button
          type="button"
          onClick={() => {
            saveCurrentSearch();
            if (onCloseMobile) onCloseMobile();
          }}
          className="w-full bg-emerald-800 hover:bg-emerald-700 text-white font-medium py-2 px-3 rounded-lg text-xs flex items-center justify-center gap-1.5 shadow-xs transition"
        >
          <Bell className="w-3.5 h-3.5" />
          Save Search Alerts
        </button>
      </div>
    </div>
  );
};

