import React, { useCallback, useEffect, useState } from 'react';
import { Search, ShieldCheck, Ban, RotateCcw, Trash2, Loader2, BadgeCheck } from 'lucide-react';
import { adminApi, type AdminUserRow } from '../api/adminApi';
import { useMarketplace } from '../context/MarketplaceContext';
import { toast } from './ui/Toaster';
import { verificationApi } from '../api/verificationApi';
import { VerificationLevelPill } from './ui/VerificationBadge';
import { formatRelativeTime } from '../utils/formatters';
import type { UserRole } from '../types';

const ROLE_STYLES: Record<UserRole, string> = {
  admin: 'bg-rose-950 text-rose-300 border-rose-800',
  seller: 'bg-emerald-950 text-emerald-300 border-emerald-800',
  buyer: 'bg-stone-800 text-stone-300 border-stone-700'
};

/** Admin: search accounts, change roles, suspend/reinstate, verify sellers, delete. */
export const AdminUsersPanel: React.FC = () => {
  const { currentUser, reloadData } = useMarketplace();
  const [rows, setRows] = useState<AdminUserRow[]>([]);
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | ''>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async (q: string, role: UserRole | '') => {
    setLoading(true);
    setError(null);
    try {
      setRows(await adminApi.listUsers({ q, role }));
    } catch (err: any) {
      setError(err?.message || 'Could not load accounts.');
    } finally {
      setLoading(false);
    }
  }, []);

  // Debounced search.
  useEffect(() => {
    const t = setTimeout(() => load(query, roleFilter), 250);
    return () => clearTimeout(t);
  }, [query, roleFilter, load]);

  const run = async (id: string, action: () => Promise<AdminUserRow | void>, refreshListings = false) => {
    setBusyId(id);
    try {
      const updated = await action();
      if (updated) setRows(prev => prev.map(r => (r.user.id === id ? updated : r)));
      else setRows(prev => prev.filter(r => r.user.id !== id));
      if (refreshListings) reloadData();
    } catch (err: any) {
      toast.error(err?.message || 'Action failed.');
    } finally {
      setBusyId(null);
    }
  };

  const changeRole = (row: AdminUserRow, role: UserRole) => {
    if (role === row.user.role) return;
    const note = role === 'admin' ? '\n\nAdmins can manage every account, listing and report.' : '';
    if (!window.confirm(`Change ${row.user.name} from ${row.user.role} to ${role}?${note}`)) return;
    run(row.user.id, () => adminApi.setRole(row.user.id, role));
  };

  const suspend = (row: AdminUserRow) => {
    const reason = window.prompt(
      `Suspend ${row.user.name}? They will be signed out, can't sign in, and their listings are hidden.\n\nReason (optional):`
    );
    if (reason === null) return;
    run(row.user.id, () => adminApi.setSuspended(row.user.id, true, reason), true);
  };

  const reinstate = (row: AdminUserRow) => {
    if (!window.confirm(`Reinstate ${row.user.name}? They can sign in again and their listings reappear.`)) return;
    run(row.user.id, () => adminApi.setSuspended(row.user.id, false), true);
  };

  const remove = (row: AdminUserRow) => {
    const what = row.listingsCount > 0 ? ` and their ${row.listingsCount} listing${row.listingsCount === 1 ? '' : 's'}` : '';
    if (!window.confirm(`Permanently delete ${row.user.name} (${row.user.email || row.user.phone})${what}? This cannot be undone.`)) return;
    run(row.user.id, async () => { await adminApi.deleteUser(row.user.id); }, true);
  };

  /** Level 1: record a phone call confirming the seller owns the number. */
  const confirmPhone = async (row: AdminUserRow) => {
    const note = window.prompt(
      `Call ${row.user.name} on ${row.user.phone}.\n\nIf the account owner answered and confirmed, describe the call (saved in the audit log):`,
      'Called, owner answered and confirmed'
    );
    if (!note) return;
    setBusyId(row.user.id);
    try {
      await verificationApi.setPhone(row.user.id, true, note);
      toast.success(`${row.user.name}'s phone is confirmed (Level 1).`);
      await load(query, roleFilter);
    } catch (err: any) {
      toast.error(err?.message || 'Could not confirm the phone.');
    } finally {
      setBusyId(null);
    }
  };

  /** Remove the ID-verified badge, e.g. after an upheld fraud report. */
  const revokeId = async (row: AdminUserRow) => {
    const reason = window.prompt(`Remove ${row.user.name}'s verified badge?\n\nReason (the seller will see it):`);
    if (!reason) return;
    setBusyId(row.user.id);
    try {
      await verificationApi.revoke(row.user.id, reason);
      toast.success('Verified badge removed.');
      await load(query, roleFilter);
      reloadData();
    } catch (err: any) {
      toast.error(err?.message || 'Could not remove the badge.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-stone-500 absolute left-3 top-2.5" />
          <input
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search name, email, phone or district…"
            className="w-full bg-stone-950 border border-stone-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
          />
        </div>
        <select
          value={roleFilter}
          onChange={e => setRoleFilter(e.target.value as UserRole | '')}
          className="bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs text-white"
          aria-label="Filter by role"
        >
          <option value="">All roles</option>
          <option value="admin">Admins</option>
          <option value="seller">Sellers</option>
          <option value="buyer">Buyers</option>
        </select>
      </div>

      {error && <p className="text-xs text-rose-400">{error}</p>}
      {loading && rows.length === 0 ? (
        <div className="py-10 flex justify-center text-stone-500"><Loader2 className="w-5 h-5 animate-spin" /></div>
      ) : rows.length === 0 ? (
        <p className="text-xs text-stone-500 text-center py-10">No accounts match.</p>
      ) : (
        <div className="divide-y divide-stone-800 border border-stone-800 rounded-2xl overflow-hidden">
          {rows.map(row => {
            const u = row.user;
            const isSelf = u.id === currentUser.id;
            const busy = busyId === u.id;
            return (
              <div key={u.id} className={`p-4 flex flex-col lg:flex-row lg:items-center gap-3 ${row.suspendedAt ? 'bg-rose-950/20' : 'bg-stone-950/40'}`}>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm text-white truncate">{u.name}</span>
                    <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${ROLE_STYLES[u.role]}`}>{u.role}</span>
                    <VerificationLevelPill level={u.verificationLevel ?? 0} />
                    {row.suspendedAt && (
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-rose-600 text-white">suspended</span>
                    )}
                    {isSelf && <span className="text-[10px] text-stone-500">(you)</span>}
                  </div>
                  <p className="text-xs text-stone-400 mt-0.5 truncate">
                    {u.email || 'no email'} · {u.phone || 'no phone'} · {u.district}
                  </p>
                  <p className="text-[11px] text-stone-500 mt-0.5">
                    Joined {formatRelativeTime(row.createdAt)} · {row.lastSeenAt ? `last active ${formatRelativeTime(row.lastSeenAt)}` : 'never signed in'} · {row.listingsCount} listing{row.listingsCount === 1 ? '' : 's'}
                    {row.suspendedReason ? ` · Reason: ${row.suspendedReason}` : ''}
                  </p>
                </div>

                {isSelf ? (
                  <span className="text-[11px] text-stone-500 italic">Your own account can't be changed here</span>
                ) : (
                  <div className="flex items-center gap-2 flex-wrap">
                    {busy && <Loader2 className="w-4 h-4 animate-spin text-stone-400" />}
                    <select
                      value={u.role}
                      disabled={busy}
                      onChange={e => changeRole(row, e.target.value as UserRole)}
                      className="bg-stone-900 border border-stone-700 rounded-lg px-2 py-1 text-xs text-white"
                      aria-label={`Role for ${u.name}`}
                    >
                      <option value="buyer">Buyer</option>
                      <option value="seller">Seller</option>
                      <option value="admin">Admin</option>
                    </select>
                    {!u.verifiedPhone && (
                      <button disabled={busy} onClick={() => confirmPhone(row)} title="Record a phone call confirming they own this number"
                        className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-700 hover:bg-emerald-600 text-white flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5" /> Confirm phone
                      </button>
                    )}
                    {u.verificationLevel === 2 && (
                      <button disabled={busy} onClick={() => revokeId(row)}
                        className="px-2.5 py-1 rounded-lg text-xs font-bold bg-stone-700 hover:bg-stone-600 text-white">
                        Revoke ID badge
                      </button>
                    )}
                    {row.suspendedAt ? (
                      <button disabled={busy} onClick={() => reinstate(row)} className="px-2.5 py-1 rounded-lg text-xs font-bold bg-stone-700 hover:bg-stone-600 text-white flex items-center gap-1">
                        <RotateCcw className="w-3.5 h-3.5" /> Reinstate
                      </button>
                    ) : (
                      <button disabled={busy} onClick={() => suspend(row)} className="px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-600 hover:bg-amber-500 text-stone-950 flex items-center gap-1">
                        <Ban className="w-3.5 h-3.5" /> Suspend
                      </button>
                    )}
                    <button disabled={busy} onClick={() => remove(row)} className="px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-700 hover:bg-rose-600 text-white flex items-center gap-1">
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
