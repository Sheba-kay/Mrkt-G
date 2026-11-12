import React, { useState } from 'react';
import {
  TrendingUp,
  BarChart3,
  Calendar,
  MapPin,
  Scale,
  ShieldCheck,
  ArrowUpRight,
  ArrowDownRight,
  Activity,
  Layers,
  Filter,
  DollarSign,
  Truck,
  CheckCircle2,
  Info,
  Clock,
  Sparkles,
  Download,
  Search
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  AreaChart,
  Area,
  BarChart,
  Bar
} from 'recharts';
import {
  DISTRICT_PRICE_INDICES,
  HISTORICAL_PRICE_TRENDS,
  CATTLE_MARKET_DAYS,
  DistrictPriceIndex
} from '../data/marketIntelligenceData';
import { useMarketplace } from '../context/MarketplaceContext';
import { formatCurrency } from '../utils/formatters';

export const MarketIntelligence: React.FC = () => {
  const { currency, setActiveTab } = useMarketplace();

  // Filters & State
  const [selectedRegion, setSelectedRegion] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeChartBreed, setActiveChartBreed] = useState<'all' | 'ankole' | 'boran' | 'friesian' | 'zebu'>('all');
  const [chartType, setChartType] = useState<'line' | 'area'>('area');

  // Valuation Calculator State
  const [calcWeightKg, setCalcWeightKg] = useState<number>(380);
  const [calcBreed, setCalcBreed] = useState<string>('Ankole Longhorn');
  const [calcDistrict, setCalcDistrict] = useState<string>('Mbarara');
  const [calcPurpose, setCalcPurpose] = useState<string>('Slaughter Steer');

  // Filtered districts
  const filteredDistricts = DISTRICT_PRICE_INDICES.filter(d => {
    const matchRegion = selectedRegion === 'All' || d.region === selectedRegion;
    const matchQuery = !searchQuery || 
      d.district.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.marketName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.region.toLowerCase().includes(searchQuery.toLowerCase());
    return matchRegion && matchQuery;
  });

  // Calculate high level summaries
  const avgNationalPrice = Math.round(
    DISTRICT_PRICE_INDICES.reduce((acc, d) => acc + d.averagePricePerKgLive, 0) / DISTRICT_PRICE_INDICES.length
  );
  const totalWeeklyVolume = DISTRICT_PRICE_INDICES.reduce((acc, d) => acc + d.volumeTradedWeekly, 0);

  // Dynamic Valuation calculation
  const targetDistrictObj = DISTRICT_PRICE_INDICES.find(d => d.district.toLowerCase().includes(calcDistrict.toLowerCase())) || DISTRICT_PRICE_INDICES[0];
  let pricePerKg = targetDistrictObj.averagePricePerKgLive;
  if (calcBreed.includes('Ankole')) pricePerKg = targetDistrictObj.breedPrices.ankole;
  else if (calcBreed.includes('Boran')) pricePerKg = targetDistrictObj.breedPrices.boran;
  else if (calcBreed.includes('Friesian')) pricePerKg = targetDistrictObj.breedPrices.friesianCross;
  else if (calcBreed.includes('Zebu')) pricePerKg = targetDistrictObj.breedPrices.zebu;

  const estimatedPaddockPriceUgx = Math.round((calcWeightKg * pricePerKg) / 10000) * 10000;
  const transportCostEstimateUgx = 120000; // Average per head to Kampala
  const expectedAbattoirWholesaleUgx = Math.round((estimatedPaddockPriceUgx * 1.14) / 10000) * 10000;
  const netTraderMarginUgx = expectedAbattoirWholesaleUgx - estimatedPaddockPriceUgx - transportCostEstimateUgx;

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6 font-sans">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-stone-900 via-stone-800 to-emerald-950 text-white rounded-3xl p-6 sm:p-8 border border-stone-700/80 shadow-xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-900/60 border border-emerald-500/40 text-[11px] font-semibold text-emerald-200">
              <Activity className="w-3.5 h-3.5 text-emerald-400" />
              <span>EAST AFRICA REGIONAL LIVESTOCK PRICE INDEX</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Market Intelligence & District Price Index
            </h1>
            <p className="text-xs sm:text-sm text-stone-300 font-light max-w-2xl">
              Live district-by-district liveweight prices, 12-month historical price curves, quarantine movement permits, and regional cattle market schedules.
            </p>
          </div>

          <button
            onClick={() => setActiveTab('ai-estimator')}
            className="flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold px-4 py-2.5 rounded-xl text-xs shadow-md transition transform active:scale-95"
          >
            <Scale className="w-4 h-4" />
            <span>AI Weight Estimator</span>
          </button>
        </div>
      </div>

      {/* 4 Hero KPI Tickers */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: National Average Price */}
        <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-stone-500 text-[11px] font-medium">
            <span>National Avg Liveweight</span>
            <span className="text-emerald-700 font-bold flex items-center gap-0.5">
              <ArrowUpRight className="w-3.5 h-3.5" /> +2.8%
            </span>
          </div>
          <div className="text-2xl font-black text-stone-900">
            {formatCurrency(avgNationalPrice, currency)} <span className="text-xs font-semibold text-stone-500">/ kg</span>
          </div>
          <p className="text-[10px] text-stone-400 font-light">Based on 12 key cattle trading districts</p>
        </div>

        {/* KPI 2: Top Gaining Region */}
        <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-stone-500 text-[11px] font-medium">
            <span>Highest Value District</span>
            <span className="bg-amber-50 text-amber-800 text-[10px] font-bold px-2 py-0.5 rounded-full border border-amber-200">
              Peak
            </span>
          </div>
          <div className="text-2xl font-black text-emerald-800">
            Mukono / Kyetume
          </div>
          <p className="text-[10px] text-stone-400 font-light">9,600 UGX/kg (Heavy metropolitan butcher demand)</p>
        </div>

        {/* KPI 3: Weekly Traded Volume */}
        <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-stone-500 text-[11px] font-medium">
            <span>Weekly Volume Traded</span>
            <span className="text-stone-700 font-bold">18,500+</span>
          </div>
          <div className="text-2xl font-black text-stone-900">
            {totalWeeklyVolume.toLocaleString()} <span className="text-xs font-semibold text-stone-500">Heads</span>
          </div>
          <p className="text-[10px] text-stone-400 font-light">Verified kraals & municipal auctions</p>
        </div>

        {/* KPI 4: Quarantine Status */}
        <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-stone-500 text-[11px] font-medium">
            <span>Corridor Movement Status</span>
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-emerald-700">
            92% Free / Clear
          </div>
          <p className="text-[10px] text-stone-400 font-light">Movement permits active for Isingiro & Kotido</p>
        </div>
      </div>

      {/* Section 1: Historical Trends Chart (Recharts) */}
      <div className="bg-white border border-stone-200 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-stone-100 pb-4">
          <div>
            <h3 className="font-bold text-stone-900 text-base flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-emerald-700" />
              12-Month Liveweight Price Trajectory (UGX / kg)
            </h3>
            <p className="text-xs text-stone-500 font-light">
              Historical price movements showing seasonal pasture dips and festive holiday spikes
            </p>
          </div>

          <div className="flex items-center gap-2 self-stretch sm:self-auto">
            {/* Chart mode toggle */}
            <div className="flex items-center bg-stone-100 p-0.5 rounded-lg border border-stone-200 text-xs">
              <button
                onClick={() => setChartType('area')}
                className={`px-3 py-1 rounded-md transition ${chartType === 'area' ? 'bg-white text-stone-900 font-semibold shadow-2xs' : 'text-stone-500'}`}
              >
                Area Fill
              </button>
              <button
                onClick={() => setChartType('line')}
                className={`px-3 py-1 rounded-md transition ${chartType === 'line' ? 'bg-white text-stone-900 font-semibold shadow-2xs' : 'text-stone-500'}`}
              >
                Lines
              </button>
            </div>
          </div>
        </div>

        {/* Recharts Component */}
        <div className="h-72 sm:h-80 w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            {chartType === 'area' ? (
              <AreaChart data={HISTORICAL_PRICE_TRENDS} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                <defs>
                  <linearGradient id="ankoleGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#047857" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#047857" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="boranGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#d97706" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#d97706" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis
                  domain={[6000, 10500]}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${(v / 1000).toFixed(1)}k`}
                />
                <Tooltip
                  formatter={(value: any) => [`${Number(value).toLocaleString()} UGX / kg`, '']}
                  contentStyle={{ backgroundColor: '#1c1917', borderRadius: '12px', border: '1px solid #44403c', color: '#fff', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Area type="monotone" dataKey="boranPricePerKg" name="Boran Beef" stroke="#d97706" strokeWidth={2} fill="url(#boranGrad)" />
                <Area type="monotone" dataKey="ankolePricePerKg" name="Ankole Longhorn" stroke="#047857" strokeWidth={2.5} fill="url(#ankoleGrad)" />
                <Area type="monotone" dataKey="friesianCrossPricePerKg" name="Friesian Cross" stroke="#0284c7" strokeWidth={1.5} fill="transparent" />
                <Area type="monotone" dataKey="zebuPricePerKg" name="Indigenous Zebu" stroke="#78716c" strokeWidth={1.5} fill="transparent" />
              </AreaChart>
            ) : (
              <LineChart data={HISTORICAL_PRICE_TRENDS} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis domain={[6000, 10500]} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${(v / 1000).toFixed(1)}k`} />
                <Tooltip
                  formatter={(value: any) => [`${Number(value).toLocaleString()} UGX / kg`, '']}
                  contentStyle={{ backgroundColor: '#1c1917', borderRadius: '12px', border: '1px solid #44403c', color: '#fff', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Line type="monotone" dataKey="boranPricePerKg" name="Boran Beef" stroke="#d97706" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="ankolePricePerKg" name="Ankole Longhorn" stroke="#047857" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="friesianCrossPricePerKg" name="Friesian Cross" stroke="#0284c7" strokeWidth={2} dot={{ r: 2 }} />
                <Line type="monotone" dataKey="zebuPricePerKg" name="Indigenous Zebu" stroke="#78716c" strokeWidth={2} dot={{ r: 2 }} />
              </LineChart>
            )}
          </ResponsiveContainer>
        </div>

        {/* Seasonality Insights Callout */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-2">
          <div className="p-3 bg-amber-50/80 rounded-2xl border border-amber-200">
            <span className="font-bold text-amber-900 block text-xs">Festive Demand Spike (Dec / Eid)</span>
            <p className="text-[11px] text-amber-800/90 mt-0.5 font-light">
              Liveweight prices rise by 14-18% due to peak slaughter demand in Kampala, Jinja, and regional towns.
            </p>
          </div>
          <div className="p-3 bg-emerald-50/80 rounded-2xl border border-emerald-200">
            <span className="font-bold text-emerald-900 block text-xs">Rainy Season Weight Gain (Apr - Jun)</span>
            <p className="text-[11px] text-emerald-800/90 mt-0.5 font-light">
              Abundant pasture improves body condition scores (BCS 6+), commanding top commercial prime grades.
            </p>
          </div>
          <div className="p-3 bg-stone-100 rounded-2xl border border-stone-200">
            <span className="font-bold text-stone-900 block text-xs">Dry Season Feeder Opportunity (Jan - Feb)</span>
            <p className="text-[11px] text-stone-600 mt-0.5 font-light">
              Feeder steers traded at discount rates in Nakasongola and Kotido; optimal timing for feedlot stocking.
            </p>
          </div>
        </div>
      </div>

      {/* Section 2: District Liveweight Price Heatmap Table */}
      <div className="bg-white border border-stone-200 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-stone-100 pb-4">
          <div>
            <h3 className="font-bold text-stone-900 text-base flex items-center gap-2">
              <MapPin className="w-5 h-5 text-emerald-700" />
              District Liveweight Benchmark Index
            </h3>
            <p className="text-xs text-stone-500 font-light">
              Real-time prices recorded across official livestock auction yards and farm-gate transactions
            </p>
          </div>

          {/* Region Filters + Search */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                placeholder="Filter district or market..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-stone-50 border border-stone-200 rounded-xl pl-8 pr-3 py-1.5 text-xs text-stone-800 focus:outline-none focus:border-emerald-600"
              />
            </div>

            <select
              value={selectedRegion}
              onChange={(e) => setSelectedRegion(e.target.value)}
              className="bg-stone-50 border border-stone-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-stone-800 focus:outline-none focus:border-emerald-600"
            >
              <option value="All">All Regions (12 Districts)</option>
              <option value="South Western">South Western (Kiruhura, Mbarara, Ntungamo)</option>
              <option value="Central / Cattle Corridor">Central Corridor (Nakasongola, Mukono)</option>
              <option value="Eastern">Eastern (Soroti, Ngora, Busia)</option>
              <option value="Northern">Northern (Gulu)</option>
              <option value="Karamoja">Karamoja (Kotido)</option>
            </select>
          </div>
        </div>

        {/* Table View */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 text-stone-500 font-semibold uppercase tracking-wider text-[10px]">
                <th className="py-3 px-3">District & Market Yard</th>
                <th className="py-3 px-3">Avg Live Price</th>
                <th className="py-3 px-3">Weekly Change</th>
                <th className="py-3 px-3">Ankole / Boran</th>
                <th className="py-3 px-3">Weekly Heads</th>
                <th className="py-3 px-3">Quarantine & Transit</th>
                <th className="py-3 px-3">Market Days</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filteredDistricts.map((item) => (
                <tr key={item.district} className="hover:bg-stone-50/80 transition">
                  <td className="py-3 px-3">
                    <div className="font-bold text-stone-900">{item.district}</div>
                    <div className="text-[11px] text-stone-500">{item.marketName}</div>
                  </td>
                  <td className="py-3 px-3">
                    <span className="font-black text-sm text-stone-900">
                      {formatCurrency(item.averagePricePerKgLive, currency)}
                    </span>
                    <span className="text-[10px] text-stone-400 block">/ kg live</span>
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`inline-flex items-center gap-0.5 font-bold text-xs ${
                        item.changePercentWeek >= 0 ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {item.changePercentWeek >= 0 ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                      {item.changePercentWeek >= 0 ? `+${item.changePercentWeek}%` : `${item.changePercentWeek}%`}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-stone-700">
                    <div>Ankole: <span className="font-semibold">{item.breedPrices.ankole.toLocaleString()}</span></div>
                    <div>Boran: <span className="font-semibold text-amber-800">{item.breedPrices.boran.toLocaleString()}</span></div>
                  </td>
                  <td className="py-3 px-3">
                    <span className="font-bold text-stone-900">{item.volumeTradedWeekly.toLocaleString()}</span>
                    <span className="text-[10px] text-stone-400 block">{item.demandLevel} Demand</span>
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        item.quarantineStatus === 'Free / Clear'
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}
                    >
                      {item.quarantineStatus}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-stone-600 text-[11px]">
                    {item.marketDays.join(', ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 3: Interactive Paddock-to-Abattoir Valuation Calculator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Calculator Input (5 cols) */}
        <div className="lg:col-span-5 bg-white border border-stone-200 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-stone-100 pb-3">
            <DollarSign className="w-5 h-5 text-emerald-700" />
            <h3 className="font-bold text-stone-900 text-base">Livestock Trading Margin Calculator</h3>
          </div>
          <p className="text-xs text-stone-500 font-light">
            Calculate estimated paddock farm-gate price, transport overhead, and expected abattoir gross value.
          </p>

          <div className="space-y-3.5 text-xs">
            <div>
              <div className="flex justify-between font-bold text-stone-900 mb-1">
                <span>Animal Live Weight</span>
                <span className="text-emerald-800">{calcWeightKg} kg</span>
              </div>
              <input
                type="range"
                min={150}
                max={650}
                value={calcWeightKg}
                onChange={(e) => setCalcWeightKg(Number(e.target.value))}
                className="w-full accent-emerald-700 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-stone-400">
                <span>150 kg (Calf)</span>
                <span>380 kg (Steer)</span>
                <span>650 kg (Heavy Bull)</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-stone-700 mb-1">Breed</label>
                <select
                  value={calcBreed}
                  onChange={(e) => setCalcBreed(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-200 rounded-xl p-2 text-xs font-medium text-stone-800"
                >
                  <option value="Ankole Longhorn">Ankole Longhorn</option>
                  <option value="Boran">Boran Beef</option>
                  <option value="Friesian Cross">Friesian Cross</option>
                  <option value="Small East African Zebu">Zebu</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-700 mb-1">Trading District</label>
                <select
                  value={calcDistrict}
                  onChange={(e) => setCalcDistrict(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-200 rounded-xl p-2 text-xs font-medium text-stone-800"
                >
                  <option value="Mbarara">Mbarara</option>
                  <option value="Kiruhura">Kiruhura</option>
                  <option value="Nakasongola">Nakasongola</option>
                  <option value="Mukono / Kyetume">Mukono (Kyetume)</option>
                  <option value="Ntungamo">Ntungamo</option>
                  <option value="Soroti">Soroti</option>
                  <option value="Gulu">Gulu</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Projected Margin Breakdown (7 cols) */}
        <div className="lg:col-span-7 bg-stone-900 text-white rounded-3xl p-5 sm:p-6 border border-stone-800 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-stone-800 pb-3">
            <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
              Projected Commercial Breakdown
            </span>
            <span className="text-[11px] text-stone-400">{calcBreed} • {calcDistrict}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-stone-950 p-3.5 rounded-2xl border border-stone-800 space-y-1">
              <span className="text-[10px] text-stone-400 block uppercase">Paddock Farm-Gate</span>
              <span className="text-lg font-black text-white">
                {formatCurrency(estimatedPaddockPriceUgx, currency)}
              </span>
              <span className="text-[10px] text-stone-500 block">At {pricePerKg.toLocaleString()} UGX/kg</span>
            </div>

            <div className="bg-stone-950 p-3.5 rounded-2xl border border-stone-800 space-y-1">
              <span className="text-[10px] text-stone-400 block uppercase">Transport / Permit</span>
              <span className="text-lg font-black text-amber-400">
                {formatCurrency(transportCostEstimateUgx, currency)}
              </span>
              <span className="text-[10px] text-stone-500 block">Trucking + DLMP clearance</span>
            </div>

            <div className="bg-stone-950 p-3.5 rounded-2xl border border-stone-800 space-y-1">
              <span className="text-[10px] text-emerald-400 block uppercase">Abattoir Wholesale</span>
              <span className="text-lg font-black text-emerald-400">
                {formatCurrency(expectedAbattoirWholesaleUgx, currency)}
              </span>
              <span className="text-[10px] text-emerald-300/80 block">~14% Gross margin spread</span>
            </div>
          </div>

          <div className="p-3.5 bg-emerald-950/60 rounded-2xl border border-emerald-800/80 flex items-center justify-between text-xs">
            <div>
              <span className="font-bold text-emerald-300 block">Estimated Net Trader Profit:</span>
              <span className="text-[11px] text-emerald-200/70 font-light">Per head after fuel, transit permit & handling</span>
            </div>
            <span className="text-xl font-black text-white">
              +{formatCurrency(netTraderMarginUgx, currency)}
            </span>
          </div>
        </div>
      </div>

      {/* Section 4: Cattle Market Days & Regional Bomas */}
      <div className="bg-white border border-stone-200 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-stone-100 pb-3">
          <Calendar className="w-5 h-5 text-emerald-700" />
          <div>
            <h3 className="font-bold text-stone-900 text-base">Key East African Cattle Market Days</h3>
            <p className="text-xs text-stone-500 font-light">
              Official operating schedules, weighbridge facilities, and veterinary presence
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {CATTLE_MARKET_DAYS.map((mkt) => (
            <div key={mkt.id} className="p-4 rounded-2xl border border-stone-200 bg-stone-50/50 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="font-bold text-stone-900 text-xs">{mkt.name}</h4>
                  <p className="text-[11px] text-stone-500">{mkt.district} • {mkt.location}</p>
                </div>
                {mkt.weighbridgeAvailable && (
                  <span className="bg-emerald-50 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-md border border-emerald-200 flex-shrink-0">
                    Weighbridge
                  </span>
                )}
              </div>

              <div className="bg-white p-2.5 rounded-xl border border-stone-200 text-xs space-y-1">
                <div className="flex items-center gap-1.5 text-emerald-800 font-bold text-[11px]">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{mkt.days}</span>
                </div>
                <div className="text-[11px] text-stone-600">
                  Capacity: <span className="font-semibold text-stone-900">{mkt.estimatedHeadsPerDay.toLocaleString()} Heads / day</span>
                </div>
              </div>

              <div className="flex flex-wrap gap-1">
                {mkt.facilities.map((fac, idx) => (
                  <span key={idx} className="bg-stone-200/70 text-stone-700 text-[9px] font-medium px-2 py-0.5 rounded-md">
                    {fac}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
