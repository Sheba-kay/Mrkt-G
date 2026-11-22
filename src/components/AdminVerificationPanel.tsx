import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, AlertTriangle, Check, X, Phone, History, ExternalLink } from 'lucide-react';
import { verificationApi, type AdminVerificationRequest, type VerificationEvent } from '../api/verificationApi';
import { useMarketplace } from '../context/MarketplaceContext';
import { formatRelativeTime } from '../utils/formatters';
import { toast } from './ui/Toaster';

const DOC_LABEL = { id_front: 'ID front', id_back: 'ID back', selfie: 'Selfie with ID' } as const;
const QUICK_REASONS = [
  'A photo is blurry or cut off — please retake it in good light.',
  'The name on the ID does not match your account name.',
  'The selfie does not clearly match the ID photo.',
  'The mobile money registered name does not match your ID.'
];
const EVENT_LABEL: Record<string, string> = {
  submitted: 'Submitted ID',
  approved: 'Approved',
  rejected: 'Rejected',
  revoked: 'Badge removed',
  phone_confirmed: 'Phone confirmed',
  phone_unconfirmed: 'Phone un-confirmed',
  document_viewed: 'Viewed document',
  reset_profile_change: 'Reset after profile change'
};

const sameName = (a: string, b: string) => a.trim().toLowerCase().replace(/\s+/g, ' ') === b.trim().toLowerCase().replace(/\s+/g, ' ');

const ReviewCard: React.FC<{ r: AdminVerificationRequest; onDone: () => void }> = ({ r, onDone }) => {
  const { currentUser } = useMarketplace();
  const [checks, setChecks] = useState({ idMatchesName: false, selfieMatchesId: false, mobileMoneyNameMatches: false });
  const [momoName, setMomoName] = useState('');
  const [note, setNote] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [events, setEvents] = useState<VerificationEvent[] | null>(null);

  const isOwn = r.user.id === currentUser.id;
  const nameMismatch = !sameName(r.fullNameOnId, r.user.name);
  const phoneBlocker = !r.user.phoneVerified && !r.mobileMoneyIsAccountPhone;
  const allChecked = checks.idMatchesName && checks.selfieMatchesId && checks.mobileMoneyNameMatches && momoName.trim().length >= 3;

  const act = async (fn: () => Promise<unknown>, success: string) => {
    setBusy(true);
    try {
      await fn();
      toast.success(success);
      onDone();
    } catch (err: any) {
      toast.error(err?.message || 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  const confirmPhone = () => {
    const n = window.prompt(`Call ${r.user.name} on ${r.user.phone}. If the owner answered and confirmed, describe the call:`, 'Called, owner answered and confirmed');
    if (n) void act(() => verificationApi.setPhone(r.user.id, true, n), 'Phone confirmed.');
  };

  const toggleHistory = async () => {
    if (events) return setEvents(null);
    try {
      setEvents(await verificationApi.events(r.user.id));
    } catch (err: any) {
      toast.error(err?.message || 'Could not load history.');
    }
  };

  return (
    <div className="border border-stone-800 rounded-2xl bg-stone-950/40 p-4 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-bold text-white text-sm">{r.user.name}</p>
          <p className="text-xs text-stone-400">{r.user.email} · {r.user.phone} · {r.user.district}</p>
          <p className="text-[11px] text-stone-500">
            Submitted {formatRelativeTime(r.createdAt)} · {r.user.listingsCount} listing{r.user.listingsCount === 1 ? '' : 's'}
            {r.reviewedAt && ` · ${r.status} ${formatRelativeTime(r.reviewedAt)}${r.reviewerName ? ` by ${r.reviewerName}` : ''}`}
          </p>
        </div>
        <button onClick={toggleHistory} className="text-[11px] text-stone-400 hover:text-white flex items-center gap-1">
          <History className="w-3.5 h-3.5" /> {events ? 'Hide history' : 'History'}
        </button>
      </div>

      {events && (
        <ul className="text-[11px] text-stone-400 bg-stone-950 border border-stone-800 rounded-xl p-3 space-y-1 max-h-40 overflow-y-auto">
          {events.length === 0 ? <li>No events yet.</li> : events.map(e => (
            <li key={e.id}>
              <span className="text-stone-500">{new Date(e.createdAt).toLocaleString()}</span> · <span className="text-stone-200">{EVENT_LABEL[e.action] ?? e.action}</span>
              {e.actorName && ` by ${e.actorName}`}{e.note && ` — ${e.note}`}
            </li>
          ))}
        </ul>
      )}

      {r.sameIdAccounts.length > 0 && (
        <div className="flex gap-2 bg-rose-950/60 border border-rose-700 rounded-xl px-3 py-2 text-xs text-rose-200" role="alert">
          <AlertTriangle className="w-4 h-4 text-rose-400 flex-shrink-0" />
          <span><strong>Same National ID used on another account:</strong> {r.sameIdAccounts.map(a => `${a.name} (${a.email})`).join(', ')}. Possible duplicate or stolen ID.</span>
        </div>
      )}

      <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="bg-stone-950 border border-stone-800 rounded-xl p-3">
          <dt className="text-stone-500">Name on ID</dt>
          <dd className={`font-semibold ${nameMismatch ? 'text-amber-300' : 'text-white'}`}>{r.fullNameOnId}</dd>
          {nameMismatch && <dd className="text-[10px] text-amber-300 mt-0.5">Account name: {r.user.name}</dd>}
        </div>
        <div className="bg-stone-950 border border-stone-800 rounded-xl p-3">
          <dt className="text-stone-500">NIN</dt>
          <dd className="font-mono text-white">••••••••••{r.ninLast4}</dd>
        </div>
        <div className="bg-stone-950 border border-stone-800 rounded-xl p-3">
          <dt className="text-stone-500">Mobile money</dt>
          <dd className="font-semibold text-white">{r.mobileMoneyNumber}</dd>
          <dd className={`text-[10px] mt-0.5 ${r.mobileMoneyIsAccountPhone ? 'text-emerald-400' : 'text-amber-300'}`}>
            {r.mobileMoneyIsAccountPhone ? 'Same as account phone' : 'Different from account phone'}
          </dd>
          {r.mobileMoneyName && <dd className="text-[10px] text-stone-400 mt-0.5">Registered name seen: {r.mobileMoneyName}</dd>}
        </div>
      </dl>

      {r.documentsPurged ? (
        <p className="text-[11px] text-stone-500 italic">ID photos were deleted after the retention period.</p>
      ) : (
        <div className="grid grid-cols-3 gap-3">
          {r.documents.map(d => (
            <a key={d.id} href={verificationApi.documentUrl(d.id)} target="_blank" rel="noreferrer" className="group block">
              <div className="aspect-[4/3] rounded-xl overflow-hidden border border-stone-800 bg-stone-900">
                <img src={verificationApi.documentUrl(d.id)} alt={DOC_LABEL[d.kind]} className="w-full h-full object-cover group-hover:scale-105 transition" />
              </div>
              <p className="text-[11px] text-stone-400 mt-1 flex items-center gap-1">{DOC_LABEL[d.kind]} <ExternalLink className="w-3 h-3" /></p>
            </a>
          ))}
        </div>
      )}

      {r.status === 'rejected' && r.rejectionReason && (
        <p className="text-xs text-rose-300">Reason given: {r.rejectionReason}</p>
      )}

      {r.status === 'pending' && (isOwn ? (
        <p className="text-xs text-amber-300">This is your own submission — another admin must review it.</p>
      ) : (
        <div className="space-y-3 border-t border-stone-800 pt-3">
          {phoneBlocker && (
            <div className="flex flex-wrap items-center justify-between gap-2 bg-amber-950/40 border border-amber-800 rounded-xl px-3 py-2 text-xs text-amber-200">
              <span>The account phone isn't confirmed and the mobile money number is different. Call the seller first.</span>
              <button disabled={busy} onClick={confirmPhone} className="px-2.5 py-1 rounded-lg bg-amber-500 text-stone-950 font-bold flex items-center gap-1">
                <Phone className="w-3.5 h-3.5" /> Confirm phone
              </button>
            </div>
          )}
          {!rejecting ? (
            <>
              <fieldset className="space-y-1.5 text-xs text-stone-300">
                <legend className="font-bold text-stone-200 mb-1">Reviewer checklist</legend>
                {([
                  ['idMatchesName', 'The ID is genuine, readable, and the name matches the name above'],
                  ['selfieMatchesId', 'The person in the selfie matches the ID photo and is holding the ID'],
                  ['mobileMoneyNameMatches', `I sent UGX 500 to ${r.mobileMoneyNumber} and the registered name matches the ID`]
                ] as const).map(([key, label]) => (
                  <label key={key} className="flex items-start gap-2">
                    <input type="checkbox" className="mt-0.5 accent-emerald-500 w-4 h-4" checked={checks[key]}
                      onChange={e => setChecks(c => ({ ...c, [key]: e.target.checked }))} />
                    {label}
                  </label>
                ))}
              </fieldset>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input value={momoName} onChange={e => setMomoName(e.target.value)} placeholder="Name shown on the mobile money transfer"
                  className="bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs text-white" aria-label="Mobile money registered name" />
                <input value={note} onChange={e => setNote(e.target.value)} placeholder="Note (optional)"
                  className="bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs text-white" aria-label="Review note" />
              </div>
              <div className="flex gap-2 justify-end">
                <button disabled={busy} onClick={() => setRejecting(true)} className="px-3 py-2 rounded-xl text-xs font-bold bg-stone-800 hover:bg-stone-700 text-white flex items-center gap-1">
                  <X className="w-3.5 h-3.5" /> Reject
                </button>
                <button disabled={busy || !allChecked || phoneBlocker}
                  title={phoneBlocker ? 'Confirm the phone first' : !allChecked ? 'Tick all checks and enter the mobile money name' : undefined}
                  onClick={() => act(() => verificationApi.approve(r.id, { ...checks, mobileMoneyName: momoName, note: note || undefined }), `${r.user.name} is now ID verified.`)}
                  className="px-3 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white flex items-center gap-1">
                  {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />} Approve
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-2">
              <p className="text-xs font-bold text-stone-200">Reason (the seller sees this)</p>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_REASONS.map(q => (
                  <button key={q} type="button" onClick={() => setReason(q)} className="text-[11px] px-2 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-left">
                    {q}
                  </button>
                ))}
              </div>
              <textarea value={reason} onChange={e => setReason(e.target.value)} rows={2} maxLength={500}
                className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs text-white" aria-label="Rejection reason" />
              <div className="flex gap-2 justify-end">
                <button onClick={() => setRejecting(false)} className="px-3 py-2 rounded-xl text-xs text-stone-300 hover:text-white">Back</button>
                <button disabled={busy || reason.trim().length < 5}
                  onClick={() => act(() => verificationApi.reject(r.id, reason.trim()), 'Submission rejected; the seller has been told why.')}
                  className="px-3 py-2 rounded-xl text-xs font-bold bg-rose-700 hover:bg-rose-600 disabled:opacity-40 text-white">
                  Reject submission
                </button>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

/** Admin: review ID submissions (Level 2). */
export const AdminVerificationPanel: React.FC<{ onChanged?: () => void }> = ({ onChanged }) => {
  const { reloadData } = useMarketplace();
  const [status, setStatus] = useState<'pending' | 'approved' | 'rejected'>('pending');
  const [rows, setRows] = useState<AdminVerificationRequest[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setRows(await verificationApi.list(status));
    } catch (err: any) {
      setError(err?.message || 'Could not load submissions.');
    }
  }, [status]);

  useEffect(() => {
    setRows(null);
    void load();
  }, [load]);

  const done = () => {
    void load();
    reloadData();
    onChanged?.();
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {(['pending', 'approved', 'rejected'] as const).map(s => (
          <button key={s} onClick={() => setStatus(s)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize ${status === s ? 'bg-emerald-600 text-white' : 'bg-stone-950 border border-stone-800 text-stone-400 hover:text-white'}`}>
            {s}
          </button>
        ))}
      </div>
      {error && <p className="text-xs text-rose-400">{error}</p>}
      {!rows ? (
        <div className="py-10 flex justify-center text-stone-500"><Loader2 className="w-5 h-5 animate-spin" /></div>
      ) : rows.length === 0 ? (
        <p className="text-xs text-stone-500 text-center py-10">
          {status === 'pending' ? 'No submissions waiting for review.' : `No ${status} submissions yet.`}
        </p>
      ) : (
        <div className="space-y-4">{rows.map(r => <ReviewCard key={r.id} r={r} onDone={done} />)}</div>
      )}
      <p className="text-[11px] text-stone-500">
        Phone confirmation (Level 1) can also be recorded from User Accounts → Confirm phone. ID photos are deleted 30 days after a decision.
      </p>
    </div>
  );
};
