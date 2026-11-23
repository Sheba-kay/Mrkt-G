import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Send,
  DollarSign,
  CheckCircle,
  XCircle,
  MapPin,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  Handshake,
  Star,
  Check
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { Avatar } from './ui/Avatar';
import { toast } from './ui/Toaster';
import { validateOffer, TEXT_LIMITS } from '../shared/validation';
import { FieldError, invalid, errorRing } from './ui/Field';
import { formatCurrency, formatRelativeTime } from '../utils/formatters';

export const ChatModal: React.FC = () => {
  const {
    activeChatConversationId,
    closeChat,
    conversations,
    currentUser,
    openReviewModal,
    currentRole,
    sendMessage,
    makeOffer,
    acceptOffer,
    declineOffer,
    completeDeal,
    openCattleDetail,
    currency
  } = useMarketplace();

  const [messageInput, setMessageInput] = useState<string>('');
  const [offerInput, setOfferInput] = useState<string>('');
  const [offerError, setOfferError] = useState<string | null>(null);
  const [isOfferDrawerOpen, setIsOfferDrawerOpen] = useState<boolean>(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const conversation = conversations.find(c => c.id === activeChatConversationId);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversation?.messages]);

  if (!activeChatConversationId || !conversation) return null;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageInput.trim()) return;
    if (messageInput.length > TEXT_LIMITS.messageMax) {
      toast.error(`Messages can be up to ${TEXT_LIMITS.messageMax} characters.`);
      return;
    }
    sendMessage(conversation.id, messageInput.trim());
    setMessageInput('');
  };

  const handleMakeOfferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(offerInput.replace(/[,\s]/g, ''));
    const problem = offerInput.trim() ? validateOffer(amount, conversation.cattle.price) : 'Enter the amount you want to offer.';
    if (problem) {
      setOfferError(problem);
      return;
    }
    setOfferError(null);
    makeOffer(conversation.id, amount);
    setOfferInput('');
    setIsOfferDrawerOpen(false);
  };

  const handleQuickOffer = (percentDiscount: number) => {
    const discounted = Math.round((conversation.cattle.price * (1 - percentDiscount / 100)) / 50000) * 50000;
    makeOffer(conversation.id, discounted);
    setIsOfferDrawerOpen(false);
  };

  const isBuyer = currentUser.id === conversation.buyerId;

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 overflow-y-auto animate-in fade-in">
      <div className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-2xl h-[90vh] max-h-[750px] flex flex-col shadow-2xl overflow-hidden text-stone-200">
        {/* Chat Top Header: Participant & Close */}
        <div className="p-3.5 sm:p-4 border-b border-stone-800 flex items-center justify-between bg-stone-950/90">
          <div className="flex items-center gap-3">
            <Avatar
              src={isBuyer ? conversation.sellerAvatar : conversation.buyerAvatar}
              name={isBuyer ? conversation.sellerName : conversation.buyerName}
              className="w-10 h-10 text-xs border border-amber-500/50"
            />
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="font-bold text-sm text-white">
                  {isBuyer ? conversation.sellerName : conversation.buyerName}
                </h3>
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <p className="text-[11px] text-stone-400">
                {isBuyer ? 'Cattle Seller & Farm Manager' : 'Interested Livestock Buyer'}
              </p>
            </div>
          </div>

          <button
            onClick={closeChat}
            className="p-2 rounded-xl bg-stone-800 text-stone-400 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cattle Listing Banner */}
        <div className="bg-stone-950 px-4 py-2.5 border-b border-stone-800/80 flex items-center justify-between gap-3">
          <div
            onClick={() => openCattleDetail(conversation.cattleId)}
            className="flex items-center gap-3 cursor-pointer group flex-1 min-w-0"
          >
            <img
              src={conversation.cattle.photo || 'https://images.unsplash.com/photo-1546445317-29f4545e9d53?auto=format&fit=crop&w=800&q=80'}
              alt={conversation.cattle.title}
              className="w-12 h-12 rounded-xl object-cover border border-stone-800 group-hover:border-amber-500/60 transition"
            />
            <div className="min-w-0">
              <span className="text-[10px] font-bold text-amber-400 uppercase">
                {conversation.cattle.breed} • {conversation.cattle.type}
              </span>
              <h4 className="text-xs font-bold text-stone-100 truncate group-hover:text-amber-400 transition">
                {conversation.cattle.title}
              </h4>
              <p className="text-[11px] text-stone-400 flex items-center gap-1">
                <MapPin className="w-3 h-3 text-amber-500" />
                {conversation.cattle.district}
              </p>
            </div>
          </div>

          <div className="text-right flex-shrink-0">
            <span className="text-[10px] text-stone-400 block font-medium">Asking Price</span>
            <div className="text-sm font-black text-amber-400">
              {formatCurrency(conversation.cattle.price, currency)}
            </div>
          </div>
        </div>

        {/* Deal Status Action Bar */}
        {conversation.dealStatus === 'deal_completed' ? (
          <div className="bg-emerald-950/80 border-b border-emerald-800/80 px-4 py-2 flex items-center justify-between text-xs text-emerald-300">
            <span className="font-bold flex items-center gap-1.5">
              <CheckCircle className="w-4 h-4 text-emerald-400" />
              Deal Completed & Handover Confirmed!
            </span>
            {isBuyer && !conversation.reviewed && (
              <button
                onClick={() => openReviewModal(conversation.sellerId, conversation.cattleId, conversation.cattle.title)}
                className="bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold px-3 py-1 rounded-lg text-xs transition"
              >
                Review seller
              </button>
            )}
          </div>
        ) : conversation.dealStatus === 'deal_accepted' ? (
          <div className="bg-amber-950/60 border-b border-amber-800/60 px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 text-amber-300 font-bold">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>Offer of {formatCurrency(conversation.currentOffer || 0, currency)} Accepted!</span>
            </div>
            <button
              onClick={() => completeDeal(conversation.id)}
              className="bg-emerald-600 hover:bg-emerald-500 text-white font-black px-3 py-1.5 rounded-xl text-xs flex items-center gap-1 shadow transition"
            >
              <Handshake className="w-3.5 h-3.5" />
              <span>Confirm Deal Done</span>
            </button>
          </div>
        ) : conversation.dealStatus === 'offer_made' && conversation.currentOffer ? (
          <div className="bg-stone-950 border-b border-stone-800 px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
            <div className="text-stone-300">
              <span className="font-bold text-amber-400">
                Pending Offer: {formatCurrency(conversation.currentOffer, currency)}
              </span>
            </div>
            {conversation.currentOfferBy === currentUser.id ? (
              <span className="text-stone-400 italic">
                Waiting for {isBuyer ? conversation.sellerName : conversation.buyerName} to respond
              </span>
            ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={() => acceptOffer(conversation.id)}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-1 rounded-lg text-xs flex items-center gap-1 transition"
              >
                <Check className="w-3 h-3 stroke-[3]" />
                <span>Accept</span>
              </button>
              <button
                onClick={() => declineOffer(conversation.id)}
                className="bg-stone-800 hover:bg-stone-700 text-stone-300 font-medium px-2.5 py-1 rounded-lg text-xs transition"
              >
                Decline
              </button>
            </div>
            )}
          </div>
        ) : null}

        {/* Message Feed */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {conversation.messages.map((msg) => {
            const isMe = msg.senderId === currentUser.id;

            if (msg.type === 'offer' || msg.type === 'offer_accepted' || msg.type === 'offer_declined') {
              return (
                <div key={msg.id} className="my-3 flex justify-center">
                  <div className={`p-4 rounded-2xl border max-w-sm w-full text-center space-y-1.5 shadow-lg ${
                    msg.type === 'offer_accepted'
                      ? 'bg-emerald-950/80 border-emerald-600 text-emerald-200'
                      : msg.type === 'offer_declined'
                      ? 'bg-rose-950/60 border-rose-800 text-rose-300'
                      : 'bg-amber-950/60 border-amber-600 text-amber-200'
                  }`}>
                    <span className="text-[10px] uppercase font-bold tracking-wider block">
                      {msg.type === 'offer_accepted' ? '🎉 Deal Agreed' : msg.type === 'offer_declined' ? 'Offer Declined' : 'Official Price Offer'}
                    </span>
                    {msg.offerAmount && (
                      <div className="text-xl font-black text-white">
                        {formatCurrency(msg.offerAmount, currency)}
                      </div>
                    )}
                    <p className="text-xs text-stone-300">{msg.text}</p>
                    <span className="text-[10px] text-stone-400 block mt-1">
                      {formatRelativeTime(msg.timestamp)}
                    </span>
                  </div>
                </div>
              );
            }

            if (msg.type === 'system') {
              return (
                <div key={msg.id} className="text-center my-2">
                  <span className="bg-stone-800 text-stone-300 text-[11px] px-3 py-1 rounded-full font-medium">
                    {msg.text}
                  </span>
                </div>
              );
            }

            return (
              <div
                key={msg.id}
                className={`flex gap-2.5 items-end ${isMe ? 'justify-end' : 'justify-start'}`}
              >
                {!isMe && (
                  <Avatar
                    src={msg.senderAvatar}
                    name={msg.senderName}
                    className="w-7 h-7 text-[10px] mb-1 border border-stone-700"
                  />
                )}
                <div
                  className={`max-w-[78%] sm:max-w-md p-3.5 rounded-2xl text-xs leading-relaxed shadow ${
                    isMe
                      ? 'bg-amber-500 text-stone-950 font-medium rounded-br-none'
                      : 'bg-stone-800 text-stone-100 rounded-bl-none border border-stone-700'
                  }`}
                >
                  <p>{msg.text}</p>
                  <span
                    className={`text-[9px] block mt-1 text-right ${
                      isMe ? 'text-stone-900/80 font-semibold' : 'text-stone-400'
                    }`}
                  >
                    {formatRelativeTime(msg.timestamp)}
                  </span>
                </div>
              </div>
            );
          })}
          <div ref={messagesEndRef} />
        </div>

        {/* Offer Drawer */}
        {isOfferDrawerOpen && (
          <div className="bg-stone-950 border-t border-stone-800 p-4 animate-in slide-in-from-bottom-2">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-xs font-bold text-stone-100 flex items-center gap-1.5">
                <DollarSign className="w-4 h-4 text-amber-400" />
                Submit Official Negotiated Offer
              </h4>
              <button
                onClick={() => setIsOfferDrawerOpen(false)}
                className="text-stone-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 mb-3">
              <button
                type="button"
                onClick={() => handleQuickOffer(5)}
                className="bg-stone-900 hover:bg-stone-800 border border-stone-700 p-2 rounded-xl text-center text-xs"
              >
                <span className="text-[10px] text-stone-400 block">5% Below Asking</span>
                <span className="font-bold text-amber-400">
                  {formatCurrency(conversation.cattle.price * 0.95, currency, true)}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleQuickOffer(10)}
                className="bg-stone-900 hover:bg-stone-800 border border-stone-700 p-2 rounded-xl text-center text-xs"
              >
                <span className="text-[10px] text-stone-400 block">10% Below Asking</span>
                <span className="font-bold text-amber-400">
                  {formatCurrency(conversation.cattle.price * 0.9, currency, true)}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleQuickOffer(15)}
                className="bg-stone-900 hover:bg-stone-800 border border-stone-700 p-2 rounded-xl text-center text-xs"
              >
                <span className="text-[10px] text-stone-400 block">15% Below Asking</span>
                <span className="font-bold text-amber-400">
                  {formatCurrency(conversation.cattle.price * 0.85, currency, true)}
                </span>
              </button>
            </div>

            <form noValidate onSubmit={handleMakeOfferSubmit} className="flex gap-2">
              <label htmlFor="offer-amount" className="sr-only">Your offer in UGX</label>
              <input
                id="offer-amount"
                type="text"
                inputMode="numeric"
                placeholder="Or enter custom offer in UGX..."
                value={offerInput}
                {...invalid('offer-amount', offerError ?? undefined)}
                onChange={(e) => {
                  const v = e.target.value.replace(/[^\d,\s]/g, '');
                  setOfferInput(v);
                  // Once an error is showing, re-check as they type so it clears the moment it's fixed.
                  if (offerError) setOfferError(v.trim() ? validateOffer(Number(v.replace(/[,\s]/g, '')), conversation.cattle.price) : null);
                }}
                className={'flex-1 bg-stone-900 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500' + errorRing(offerError ?? undefined)}
              />
              <button
                type="submit"
                className="bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold px-4 py-2 rounded-xl text-xs transition"
              >
                Send Offer
              </button>
            </form>
            {offerError
              ? <FieldError id="offer-amount" message={offerError} />
              : offerInput.trim() && Number(offerInput.replace(/[,\s]/g, '')) > 0 && (
                <p className="text-[11px] text-stone-400 mt-1">= {formatCurrency(Number(offerInput.replace(/[,\s]/g, '')), 'UGX')}</p>
              )}
          </div>
        )}

        {/* Chat Input Bar */}
        <div className="p-3 bg-stone-950 border-t border-stone-800">
          <form onSubmit={handleSend} className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsOfferDrawerOpen(!isOfferDrawerOpen)}
              className="bg-stone-800 hover:bg-stone-750 border border-amber-500/40 text-amber-400 hover:text-amber-300 font-bold px-3 py-2.5 rounded-xl text-xs flex items-center gap-1 transition flex-shrink-0"
            >
              <DollarSign className="w-4 h-4" />
              <span className="hidden sm:inline">Make Offer</span>
            </button>

            <input
              type="text"
              placeholder="Ask about cattle health, visit scheduling, or negotiations..."
              maxLength={TEXT_LIMITS.messageMax}
              value={messageInput}
              onChange={(e) => setMessageInput(e.target.value)}
              className="flex-1 bg-stone-900 border border-stone-700/80 rounded-xl px-4 py-2.5 text-xs text-white placeholder-stone-400 focus:outline-none focus:border-amber-500"
            />

            <button
              type="submit"
              disabled={!messageInput.trim()}
              className="bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-stone-950 font-bold p-2.5 rounded-xl transition flex-shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
