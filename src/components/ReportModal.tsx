import React, { useState } from 'react';
import { X, AlertTriangle, ShieldAlert } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { TEXT_LIMITS, validateReport, type ReportField } from '../shared/validation';
import { FieldError, CharCount, invalid, errorRing, useFieldErrors } from './ui/Field';

export const ReportModal: React.FC = () => {
  const { isReportModalOpen, closeReportModal, reportTarget, submitReport } = useMarketplace();

  const [reason, setReason] = useState<string>('Misleading information or age');
  const [details, setDetails] = useState<string>('');
  const form = useFieldErrors<ReportField>(validateReport({ reason, details }));

  if (!isReportModalOpen || !reportTarget) return null;
  const detailsError = form.errorFor('details');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.check()) return;
    setDetails('');
    form.reset();
    submitReport({
      sellerId: reportTarget.sellerId,
      sellerName: reportTarget.sellerName,
      cattleId: reportTarget.cattleId,
      cattleTitle: reportTarget.cattleTitle,
      reason,
      details: details.trim()
    });
  };

  const REASONS = [
    'Misleading information or age',
    'Unvaccinated or sick animal signs',
    'Suspicious or fraudulent pricing',
    'Animal already sold / duplicate ad',
    'Breach of livestock movement regulations',
    'Other concern'
  ];

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-in fade-in">
      <div className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-md p-6 shadow-2xl text-stone-200">
        <div className="flex items-center justify-between pb-3 border-b border-stone-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-rose-500/20 text-rose-400 flex items-center justify-center font-bold">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-white">Report Listing or Seller</h3>
              <p className="text-[11px] text-stone-400">Marketplace Safety & Moderation Board</p>
            </div>
          </div>
          <button
            onClick={closeReportModal}
            className="p-1.5 rounded-lg bg-stone-800 text-stone-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form ref={form.formRef} noValidate onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="bg-stone-950 p-3 rounded-2xl border border-stone-800 text-xs">
            <span className="text-stone-500 text-[10px] block">Target</span>
            <span className="font-bold text-stone-200">
              {reportTarget.cattleTitle ? `${reportTarget.cattleTitle} (${reportTarget.sellerName})` : reportTarget.sellerName}
            </span>
          </div>

          <div>
            <label className="text-xs font-bold text-stone-300 block mb-1.5">Primary Reason</label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs text-white focus:border-rose-500"
            >
              {REASONS.map(r => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="report-details" className="text-xs font-bold text-stone-300 block mb-1.5">Detailed Explanation</label>
            <textarea
              id="report-details"
              rows={3}
              placeholder="Please explain what you observed that violates livestock standards or seems incorrect..."
              value={details}
              maxLength={TEXT_LIMITS.reportMax}
              onChange={(e) => { setDetails(e.target.value); form.changed('details'); }}
              onBlur={form.blur('details', details)}
              {...invalid('report-details', detailsError)}
              className={'w-full bg-stone-950 border border-stone-800 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-rose-500' + errorRing(detailsError)}
            />
            <div className="flex items-start justify-between gap-2">
              <FieldError id="report-details" message={detailsError} />
              <span className="ml-auto mt-1"><CharCount value={details} min={TEXT_LIMITS.reportMin} max={TEXT_LIMITS.reportMax} /></span>
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={closeReportModal}
              className="flex-1 bg-stone-800 hover:bg-stone-750 text-stone-300 font-bold py-2.5 rounded-xl text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 bg-rose-600 hover:bg-rose-500 text-white font-black py-2.5 rounded-xl text-xs transition"
            >
              Submit Report
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
