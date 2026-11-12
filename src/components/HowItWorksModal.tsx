import React from 'react';
import { X, Search, PlusCircle, MessageCircle, ShieldCheck, Truck, Handshake, CheckCircle } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';

export const HowItWorksModal: React.FC = () => {
  const { isHowItWorksModalOpen, setIsHowItWorksModalOpen, setActiveTab, setRole } = useMarketplace();

  if (!isHowItWorksModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 md:p-6 overflow-y-auto animate-in fade-in">
      <div className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-3xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden text-stone-200">
        <div className="p-5 sm:p-6 border-b border-stone-800 flex items-center justify-between bg-stone-950/80">
          <div>
            <h2 className="text-lg font-bold text-white">How Katale Works</h2>
            <p className="text-xs text-stone-400">Safe, online livestock trade in Uganda</p>
          </div>
          <button
            onClick={() => setIsHowItWorksModalOpen(false)}
            className="p-2 rounded-xl bg-stone-800 text-stone-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-8">
          {/* For Buyers */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-amber-400 uppercase tracking-wider flex items-center gap-2">
              <Search className="w-4 h-4" /> For Buyers
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="p-4 bg-stone-950 rounded-2xl border border-stone-800 space-y-2">
                <span className="w-7 h-7 rounded-xl bg-amber-500 text-stone-950 font-black flex items-center justify-center text-xs">
                  1
                </span>
                <h4 className="font-bold text-white text-sm">Search & Compare</h4>
                <p className="text-stone-400 leading-relaxed">
                  Browse by category, breed, district, weight, milk yield, or pregnancy status.
                  Compare up to 4 animals side-by-side for better decision-making.
                </p>
              </div>

              <div className="p-4 bg-stone-950 rounded-2xl border border-stone-800 space-y-2">
                <span className="w-7 h-7 rounded-xl bg-amber-500 text-stone-950 font-black flex items-center justify-center text-xs">
                  2
                </span>
                <h4 className="font-bold text-white text-sm">Chat & Negotiate</h4>
                <p className="text-stone-400 leading-relaxed">
                  Direct message verified pastoralists and submit official price offers with live seller counter-offers.
                  You can also request veterinary inspection reports and movement permits before closing the deal.
                  You;re advised to first inspect the animal at the kraal before making any payments, and only pay after you are satisfied with the quality of the animal.
                </p>
              </div>

              <div className="p-4 bg-stone-950 rounded-2xl border border-stone-800 space-y-2">
                <span className="w-7 h-7 rounded-xl bg-amber-500 text-stone-950 font-black flex items-center justify-center text-xs">
                  3
                </span>
                <h4 className="font-bold text-white text-sm">Inspect & Close</h4>
                <p className="text-stone-400 leading-relaxed">
                  Inspect veterinary health reports at the kraal, verify and confirm qualities as indicated by the buyer, once certisified 
                  with the annimal then and only then you can make the agreed payment, and leave ratings.
                </p>
              </div>
            </div>
          </div>

          {/* For Sellers */}
          <div className="space-y-4 pt-4 border-t border-stone-800">
            <h3 className="text-sm font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-2">
              <PlusCircle className="w-4 h-4" /> For Farmers & Pastoralists (Sellers)
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="p-4 bg-stone-950 rounded-2xl border border-stone-800 space-y-2">
                <span className="w-7 h-7 rounded-xl bg-emerald-500 text-stone-950 font-black flex items-center justify-center text-xs">
                  1
                </span>
                <h4 className="font-bold text-white text-sm">Post in 7 Easy Steps</h4>
                <p className="text-stone-400 leading-relaxed">
                  Select category, enter age, weight, horns, photo gallery, price in UGX, and district kraal location.
                </p>
              </div>

              <div className="p-4 bg-stone-950 rounded-2xl border border-stone-800 space-y-2">
                <span className="w-7 h-7 rounded-xl bg-emerald-500 text-stone-950 font-black flex items-center justify-center text-xs">
                  2
                </span>
                <h4 className="font-bold text-white text-sm">Get Verified Badge</h4>
                <p className="text-stone-400 leading-relaxed">
                  Verify your National ID & phone number to gain the Verified Seller badge and rank higher in buyer searches.
                </p>
              </div>

              <div className="p-4 bg-stone-950 rounded-2xl border border-stone-800 space-y-2">
                <span className="w-7 h-7 rounded-xl bg-emerald-500 text-stone-950 font-black flex items-center justify-center text-xs">
                  3
                </span>
                <h4 className="font-bold text-white text-sm">Direct Inquiries</h4>
                <p className="text-stone-400 leading-relaxed">
                  Receive live chat messages, accept or counter price bids, and close transactions without middleman cuts.
                </p>
              </div>
            </div>
          </div>

          {/* Escrow & Movement Guarantee */}
          <div className="bg-stone-950 p-5 rounded-2xl border border-stone-800 flex items-start gap-4">
            <ShieldCheck className="w-8 h-8 text-emerald-400 flex-shrink-0" />
            <div className="text-xs space-y-1">
              <h4 className="font-bold text-white text-sm">Livestock Movement & Veterinary Safety</h4>
              <p className="text-stone-400 leading-relaxed">
                All cattle listings on Katale are required to adhere to national veterinary disease surveillance regulations (FMD, CBPP, Anthrax & Brucellosis testing) with official movement health permits.
              </p>
            </div>
          </div>
        </div>

        <div className="p-4 bg-stone-950 border-t border-stone-800 flex justify-end gap-2">
          <button
            onClick={() => {
              setIsHowItWorksModalOpen(false);
              setActiveTab('browse');
            }}
            className="bg-stone-800 hover:bg-stone-750 text-stone-200 font-bold px-4 py-2 rounded-xl text-xs"
          >
            Start Browsing
          </button>
          <button
            onClick={() => {
              setIsHowItWorksModalOpen(false);
              setRole('seller');
              setActiveTab('sell');
            }}
            className="bg-amber-500 hover:bg-amber-400 text-stone-950 font-black px-5 py-2 rounded-xl text-xs"
          >
            Sell Now
          </button>
        </div>
      </div>
    </div>
  );
};
