import React, { useState } from 'react';
import { X, Star, ShieldCheck, CheckCircle } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { TEXT_LIMITS, validateReview, type ReviewField } from '../shared/validation';
import { FieldError, CharCount, invalid, errorRing, useFieldErrors } from './ui/Field';

export const ReviewModal: React.FC = () => {
  const { isReviewModalOpen, closeReviewModal, reviewTarget, addReview } = useMarketplace();

  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(5);
  const [comment, setComment] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const form = useFieldErrors<ReviewField>(validateReview({ rating, comment }));

  if (!isReviewModalOpen || !reviewTarget) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.check()) return;
    setBusy(true);
    try {
      await addReview(reviewTarget.sellerId, reviewTarget.cattleId, reviewTarget.cattleTitle, rating, comment.trim());
      setComment('');
      form.reset();
    } catch (err: any) {
      form.fromServer(err?.fields);
    } finally {
      setBusy(false);
    }
  };
  const commentError = form.errorFor('comment');

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-in fade-in">
      <div className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-md p-6 shadow-2xl text-stone-200">
        <div className="flex items-center justify-between pb-3 border-b border-stone-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold">
              ⭐
            </div>
            <div>
              <h3 className="font-bold text-sm text-white">Rate Seller & Cattle Deal</h3>
              <p className="text-[11px] text-stone-400">Verified Marketplace Transaction</p>
            </div>
          </div>
          <button
            onClick={closeReviewModal}
            className="p-1.5 rounded-lg bg-stone-800 text-stone-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form ref={form.formRef} noValidate onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="bg-stone-950 p-3.5 rounded-2xl border border-stone-800 text-xs">
            <span className="text-stone-400 text-[10px] block uppercase font-bold">Cattle Purchased</span>
            <span className="font-bold text-stone-200">{reviewTarget.cattleTitle}</span>
          </div>

          {/* Star rating selector */}
          <div className="text-center py-2">
            <label className="text-xs font-bold text-stone-300 block mb-2">
              How was your experience with this seller?
            </label>
            <div className="flex items-center justify-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onMouseEnter={() => setHoverRating(star)}
                  onMouseLeave={() => setHoverRating(rating)}
                  onClick={() => setRating(star)}
                  className="p-1 transition transform hover:scale-125 focus:outline-none"
                >
                  <Star
                    className={`w-7 h-7 ${
                      star <= (hoverRating || rating)
                        ? 'text-amber-400'
                        : 'text-stone-700'
                    }`}
                  />
                </button>
              ))}
            </div>
            <span className="text-xs font-bold text-amber-400 mt-1 block">
              {rating === 5 ? '5 Stars — Outstanding Livestock & Service' : `${rating} Stars`}
            </span>
            <FieldError id="review-rating" message={form.errorFor('rating')} className="justify-center" />
          </div>

          {/* Comment input */}
          <div>
            <label htmlFor="review-comment" className="text-xs font-bold text-stone-300 block mb-1">
              Your Review & Cattle Health Feedback
            </label>
            <textarea
              id="review-comment"
              rows={3}
              placeholder="Describe the animal's condition on arrival, veterinary paperwork accuracy, loading assistance..."
              value={comment}
              maxLength={TEXT_LIMITS.reviewMax}
              onChange={(e) => { setComment(e.target.value); form.changed('comment'); }}
              onBlur={form.blur('comment', comment)}
              {...invalid('review-comment', commentError)}
              className={'w-full bg-stone-950 border border-stone-800 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-amber-500' + errorRing(commentError)}
            />
            <div className="flex items-start justify-between gap-2">
              <FieldError id="review-comment" message={commentError} />
              <span className="ml-auto mt-1"><CharCount value={comment} min={TEXT_LIMITS.reviewMin} max={TEXT_LIMITS.reviewMax} /></span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-emerald-400">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Badge will appear as "Verified Deal Review"</span>
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={closeReviewModal}
              className="flex-1 bg-stone-800 hover:bg-stone-750 text-stone-300 font-bold py-2.5 rounded-xl text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="flex-1 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-stone-950 font-black py-2.5 rounded-xl text-xs transition"
            >
              {busy ? 'Saving…' : 'Submit Review'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
