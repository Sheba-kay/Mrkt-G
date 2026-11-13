import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import confetti from 'canvas-confetti';
import { listingsApi, type ListingCounter } from '../api/listingsApi';
import { reportsApi } from '../api/reportsApi';
import { authApi, type ProfileUpdate } from '../api/authApi';
import { inboxApi, type Inbox } from '../api/inboxApi';
import { toast } from '../components/ui/Toaster';
import {
  CattleListing,
  CattleType,
  User,
  UserRole,
  SavedSearch,
  Conversation,
  Message,
  Review,
  Report,
  AppNotification,
  FilterState
} from '../types';
import {
  MOCK_CATTLE,
  MOCK_USERS,
  MOCK_REVIEWS,
  MOCK_SAVED_SEARCHES,
  MOCK_CONVERSATIONS,
  MOCK_NOTIFICATIONS,
  MOCK_REPORTS
} from '../data/mockData';

interface MarketplaceContextType {
  // Navigation & Modals
  activeTab: 'home' | 'browse' | 'sell' | 'saved' | 'favorites' | 'messages' | 'dashboard' | 'admin' | 'breeds' | 'ai-estimator' | 'market-intelligence';
  setActiveTab: (tab: 'home' | 'browse' | 'sell' | 'saved' | 'favorites' | 'messages' | 'dashboard' | 'admin' | 'breeds' | 'ai-estimator' | 'market-intelligence') => void;
  selectedCattleId: string | null;
  openCattleDetail: (id: string) => void;
  closeCattleDetail: () => void;
  activeEstimatorCattle: CattleListing | null;
  openEstimatorForCattle: (cattleId: string) => void;
  selectedSellerId: string | null;
  openSellerProfile: (sellerId: string) => void;
  closeSellerProfile: () => void;
  activeChatConversationId: string | null;
  openChat: (conversationId: string) => void;
  closeChat: () => void;
  isComparisonModalOpen: boolean;
  setIsComparisonModalOpen: (open: boolean) => void;
  isSavedSearchesModalOpen: boolean;
  setIsSavedSearchesModalOpen: (open: boolean) => void;
  isBreedsModalOpen: boolean;
  setIsBreedsModalOpen: (open: boolean) => void;
  isHowItWorksModalOpen: boolean;
  setIsHowItWorksModalOpen: (open: boolean) => void;
  isDbModalOpen: boolean;
  setIsDbModalOpen: (open: boolean) => void;
  isReviewModalOpen: boolean;
  reviewTarget: { sellerId: string; cattleId: string; cattleTitle: string } | null;
  openReviewModal: (sellerId: string, cattleId: string, cattleTitle: string) => void;
  closeReviewModal: () => void;
  isReportModalOpen: boolean;
  reportTarget: { sellerId: string; sellerName: string; cattleId?: string; cattleTitle?: string } | null;
  openReportModal: (target: { sellerId: string; sellerName: string; cattleId?: string; cattleTitle?: string }) => void;
  closeReportModal: () => void;

  // App Configuration & State
  currentRole: UserRole;
  setRole: (role: UserRole) => void;
  currentUser: User;
  currency: 'UGX' | 'USD';
  setCurrency: (c: 'UGX' | 'USD') => void;
  viewMode: 'grid' | 'list';
  setViewMode: (mode: 'grid' | 'list') => void;
  isFilterSidebarOpen: boolean;
  setIsFilterSidebarOpen: (open: boolean) => void;

  // Data
  listings: CattleListing[];
  filteredListings: CattleListing[];
  favorites: string[];
  comparedCattleIds: string[];
  savedSearches: SavedSearch[];
  conversations: Conversation[];
  reviews: Review[];
  reports: Report[];
  notifications: AppNotification[];
  filters: FilterState;

  // Actions
  setFilters: React.Dispatch<React.SetStateAction<FilterState>>;
  resetFilters: () => void;
  setQuickCategory: (cat: CattleType | '') => void;
  setQuickBreed: (breed: string) => void;
  toggleFavorite: (cattleId: string) => void;
  toggleCompare: (cattleId: string) => void;
  removeCompare: (cattleId: string) => void;
  clearCompare: () => void;
  startConversationWithSeller: (cattleId: string) => string;
  sendMessage: (conversationId: string, text: string) => void;
  makeOffer: (conversationId: string, amount: number) => void;
  acceptOffer: (conversationId: string) => void;
  declineOffer: (conversationId: string) => void;
  completeDeal: (conversationId: string) => void;
  addReview: (sellerId: string, cattleId: string, cattleTitle: string, rating: number, comment: string) => void;
  submitReport: (data: { sellerId: string; sellerName: string; cattleId?: string; cattleTitle?: string; reason: string; details: string }) => void;
  
  // Listing Management (Seller / Admin)
  createListing: (listingData: Omit<CattleListing, 'id' | 'createdAt' | 'updatedAt' | 'views' | 'favoritesCount' | 'inquiriesCount' | 'seller' | 'sellerId'>) => string;
  updateListing: (id: string, updates: Partial<CattleListing>) => void;
  markAsSold: (id: string) => void;
  togglePauseListing: (id: string) => void;
  deleteListing: (id: string) => void;

  // Admin Actions
  approvePendingListing: (id: string) => void;
  rejectPendingListing: (id: string) => void;
  toggleFeatureListing: (id: string) => void;
  verifySellerUser: (sellerId: string) => void;
  resolveReport: (reportId: string) => void;
  dismissReport: (reportId: string) => void;
  removeListingForReport: (reportId: string) => void;

  // Where listings & reports come from: the PostgreSQL API, or bundled mock data
  // when the API/database is unreachable (changes are then kept in memory only).
  dataSource: 'loading' | 'database' | 'offline';
  reloadData: () => Promise<void>;

  // Authentication (phone OTP). In offline demo mode there is no sign-in and
  // the role switcher uses the mock users instead.
  authUser: User | null;
  /** True when the user may act: signed in, or running in offline demo mode. */
  canAct: boolean;
  isLoginModalOpen: boolean;
  loginReason: string | null;
  openLoginModal: (reason?: string) => void;
  closeLoginModal: () => void;
  completeSignIn: (user: User) => void;
  signOut: () => Promise<void>;
  /** Roles the current account may view the app as. */
  availableRoles: UserRole[];

  // Own profile & listing editing
  isProfileModalOpen: boolean;
  setIsProfileModalOpen: (open: boolean) => void;
  /** Save profile changes; rejects with the server's message on failure. */
  saveProfile: (update: ProfileUpdate) => Promise<void>;
  editingListingId: string | null;
  setEditingListingId: (id: string | null) => void;
  /** Save listing edits; rejects with the server's message on failure. */
  saveListingEdits: (id: string, updates: Partial<CattleListing>) => Promise<void>;

  // Saved Searches & Notifications
  saveCurrentSearch: (customTitle?: string) => void;
  deleteSavedSearch: (id: string) => void;
  toggleSavedSearchAlerts: (id: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
}

const initialFilters: FilterState = {
  query: '',
  type: '',
  breed: '',
  sex: '',
  minAge: '',
  maxAge: '',
  minPrice: '',
  maxPrice: '',
  district: '',
  maxDistance: '',
  verifiedOnly: false,
  purpose: '',
  horns: '',
  sortBy: 'newest'
};

const MarketplaceContext = createContext<MarketplaceContextType | undefined>(undefined);

const TABS = ['home', 'browse', 'sell', 'saved', 'favorites', 'messages', 'dashboard', 'admin', 'breeds', 'ai-estimator', 'market-intelligence'] as const;
type Tab = (typeof TABS)[number];

const tabFromUrl = (): Tab => {
  const tab = new URLSearchParams(window.location.search).get('tab');
  return tab && (TABS as readonly string[]).includes(tab) ? (tab as Tab) : 'browse';
};
const listingFromUrl = (): string | null => new URLSearchParams(window.location.search).get('listing');

/** How often the signed-in user's inbox is refreshed while the tab is visible. */
const INBOX_POLL_MS = 20_000;

/** Unread messages for `userId` in a conversation they take part in. */
export const unreadFor = (conv: Conversation, userId: string) =>
  conv.buyerId === userId ? conv.unreadCountBuyer : conv.sellerId === userId ? conv.unreadCountSeller : 0;

const clearUnread = (conv: Conversation, userId: string): Conversation =>
  conv.buyerId === userId ? { ...conv, unreadCountBuyer: 0 } : { ...conv, unreadCountSeller: 0 };

/** Placeholder identity for signed-out visitors (never sent to the server). */
const GUEST_USER: User = {
  id: 'guest',
  name: 'Guest',
  phone: '',
  email: '',
  role: 'buyer',
  verificationStatus: 'unverified',
  verifiedPhone: false,
  verifiedId: false,
  avatar: '',
  location: '',
  district: '',
  memberSince: String(new Date().getFullYear()),
  activeListingsCount: 0,
  soldListingsCount: 0,
  rating: 0,
  reviewCount: 0
};

export const MarketplaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Navigation & active view states
  // Initial tab / open listing come from the URL (shared links, reloads).
  const [activeTab, setActiveTab] = useState<Tab>(() => tabFromUrl());
  const [selectedCattleId, setSelectedCattleId] = useState<string | null>(() => listingFromUrl());
  const [activeEstimatorCattle, setActiveEstimatorCattle] = useState<CattleListing | null>(null);
  const [selectedSellerId, setSelectedSellerId] = useState<string | null>(null);
  const [activeChatConversationId, setActiveChatConversationId] = useState<string | null>(null);
  const [isComparisonModalOpen, setIsComparisonModalOpen] = useState(false);
  const [isSavedSearchesModalOpen, setIsSavedSearchesModalOpen] = useState(false);
  const [isBreedsModalOpen, setIsBreedsModalOpen] = useState(false);
  const [isHowItWorksModalOpen, setIsHowItWorksModalOpen] = useState(false);
  const [isDbModalOpen, setIsDbModalOpen] = useState(false);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [reviewTarget, setReviewTarget] = useState<{ sellerId: string; cattleId: string; cattleTitle: string } | null>(null);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<{ sellerId: string; sellerName: string; cattleId?: string; cattleTitle?: string } | null>(null);

  // User & Settings
  const [currentRole, setRoleState] = useState<UserRole>('buyer');
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [editingListingId, setEditingListingId] = useState<string | null>(null);
  const [loginReason, setLoginReason] = useState<string | null>(null);
  // Role the user was trying to switch to when we asked them to sign in.
  const pendingRoleRef = useRef<UserRole | null>(null);
  const [currency, setCurrency] = useState<'UGX' | 'USD'>('UGX');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [isFilterSidebarOpen, setIsFilterSidebarOpen] = useState(false);

  // Core Data
  const [listings, setListings] = useState<CattleListing[]>([]);
  const [dataSource, setDataSource] = useState<'loading' | 'database' | 'offline'>('loading');
  const dataSourceRef = useRef(dataSource);
  dataSourceRef.current = dataSource;
  const [favorites, setFavorites] = useState<string[]>([]);
  const [comparedCattleIds, setComparedCattleIds] = useState<string[]>([]);
  const [savedSearches, setSavedSearches] = useState<SavedSearch[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [filters, setFilters] = useState<FilterState>(initialFilters);

  // ---------------------------------------------------------------------------
  // Listings persistence
  // ---------------------------------------------------------------------------

  const reloadData = useCallback(async () => {
    try {
      const listingData = await listingsApi.list();
      setListings(listingData);
      setDataSource('database');
    } catch (err) {
      console.warn('Marketplace API unavailable; using bundled mock data (changes will not be saved).', err);
      // Keep what we have if we were already online; otherwise fall back to mock data.
      if (dataSourceRef.current !== 'database') {
        setListings(MOCK_CATTLE);
        setReports(MOCK_REPORTS);
        setFavorites(['cat-001', 'cat-002']);
        setSavedSearches(MOCK_SAVED_SEARCHES);
        setConversations(MOCK_CONVERSATIONS);
        setNotifications(MOCK_NOTIFICATIONS);
        setReviews(MOCK_REVIEWS);
        setDataSource('offline');
      }
      return;
    }

    inboxApi.listReviews()
      .then(setReviews)
      .catch(err => console.warn('Could not load reviews', err));

    try {
      const { user } = await authApi.me();
      setAuthUser(user);
      if (user) setRoleState(user.role);
    } catch (err) {
      console.warn('Could not load session.', err);
    }
  }, []);

  useEffect(() => {
    reloadData();
  }, [reloadData]);

  // ---------------------------------------------------------------------------
  // Shareable URLs: ?tab=<tab>&listing=<id>. Back/forward move between them.
  // ---------------------------------------------------------------------------

  const applyingUrlRef = useRef(true); // true while state is being set FROM the URL

  // Browser back/forward.
  useEffect(() => {
    const onPop = () => {
      applyingUrlRef.current = true;
      setActiveTab(tabFromUrl());
      setSelectedCattleId(listingFromUrl());
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // State -> URL (a new history entry per tab change / opened listing).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (activeTab === 'browse') params.delete('tab');
    else params.set('tab', activeTab);
    if (selectedCattleId) params.set('listing', selectedCattleId);
    else params.delete('listing');
    const qs = params.toString();
    const url = `${window.location.pathname}${qs ? `?${qs}` : ''}`;
    if (url !== `${window.location.pathname}${window.location.search}`) {
      if (applyingUrlRef.current) window.history.replaceState(null, '', url);
      else window.history.pushState(null, '', url);
    }
    applyingUrlRef.current = false;
  }, [activeTab, selectedCattleId]);

  // A shared link to a listing that no longer exists.
  useEffect(() => {
    if (dataSource === 'loading' || !selectedCattleId) return;
    if (!listings.some(c => c.id === selectedCattleId)) {
      toast.info('That listing is no longer available.');
      setSelectedCattleId(null);
    }
  }, [dataSource, selectedCattleId, listings]);

  /** Close whichever dialog is on top. Returns false if none was open. */
  const closeTopDialog = (): boolean => {
    if (isLoginModalOpen) { setIsLoginModalOpen(false); setLoginReason(null); return true; }
    if (isProfileModalOpen) { setIsProfileModalOpen(false); return true; }
    if (editingListingId) return true; // EditListingModal handles Escape (unsaved-changes check)
    if (isReviewModalOpen) { setIsReviewModalOpen(false); return true; }
    if (isReportModalOpen) { setIsReportModalOpen(false); return true; }
    if (isDbModalOpen) { setIsDbModalOpen(false); return true; }
    if (activeChatConversationId) { setActiveChatConversationId(null); return true; }
    if (selectedSellerId) { setSelectedSellerId(null); return true; }
    if (isComparisonModalOpen) { setIsComparisonModalOpen(false); return true; }
    if (isSavedSearchesModalOpen) { setIsSavedSearchesModalOpen(false); return true; }
    if (isBreedsModalOpen) { setIsBreedsModalOpen(false); return true; }
    if (isHowItWorksModalOpen) { setIsHowItWorksModalOpen(false); return true; }
    if (selectedCattleId) { setSelectedCattleId(null); return true; }
    return false;
  };
  const closeTopDialogRef = useRef(closeTopDialog);
  closeTopDialogRef.current = closeTopDialog;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && closeTopDialogRef.current()) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Stop the page behind a dialog from scrolling.
  const anyDialogOpen =
    !!selectedCattleId || !!selectedSellerId || !!activeChatConversationId || isLoginModalOpen || isReviewModalOpen ||
    isProfileModalOpen || !!editingListingId ||
    isReportModalOpen || isDbModalOpen || isComparisonModalOpen || isSavedSearchesModalOpen || isBreedsModalOpen || isHowItWorksModalOpen;
  useEffect(() => {
    if (!anyDialogOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [anyDialogOpen]);

  // Reports are moderator-only on the server, so only admins load them.
  useEffect(() => {
    if (dataSource !== 'database') return;
    if (authUser?.role !== 'admin') {
      setReports([]);
      return;
    }
    let cancelled = false;
    reportsApi.list()
      .then(data => { if (!cancelled) setReports(data); })
      .catch(err => console.error('Could not load reports', err));
    return () => { cancelled = true; };
  }, [dataSource, authUser?.id, authUser?.role]);

  // ---------------------------------------------------------------------------
  // Per-user inbox (favourites, saved searches, conversations, notifications)
  // ---------------------------------------------------------------------------

  const activeChatRef = useRef<string | null>(null);
  activeChatRef.current = activeChatConversationId;
  const authUserRef = useRef<User | null>(authUser);
  authUserRef.current = authUser;

  const applyInbox = useCallback((inbox: Inbox, userId: string) => {
    setFavorites(inbox.favorites);
    setSavedSearches(inbox.savedSearches);
    setNotifications(inbox.notifications);
    // An open chat is being read: clear its unread count as messages arrive.
    const openId = activeChatRef.current;
    const open = openId ? inbox.conversations.find(c => c.id === openId) : undefined;
    if (open && unreadFor(open, userId) > 0) {
      inboxApi.markConversationRead(open.id).catch(() => {});
      setConversations(inbox.conversations.map(c => (c.id === open.id ? clearUnread(c, userId) : c)));
    } else {
      setConversations(inbox.conversations);
    }
  }, []);

  const refreshInbox = useCallback(async () => {
    const user = authUserRef.current;
    if (dataSourceRef.current !== 'database' || !user) return;
    try {
      const inbox = await inboxApi.load();
      if (authUserRef.current?.id === user.id) applyInbox(inbox, user.id);
    } catch (err) {
      console.warn('Could not refresh inbox', err);
    }
  }, [applyInbox]);

  // Load on sign-in, clear on sign-out, poll while the tab is visible.
  useEffect(() => {
    if (dataSource !== 'database') return;
    if (!authUser) {
      setFavorites([]);
      setSavedSearches([]);
      setConversations([]);
      setNotifications([]);
      return;
    }
    refreshInbox();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') refreshInbox();
    }, INBOX_POLL_MS);
    const onFocus = () => refreshInbox();
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [dataSource, authUser?.id, refreshInbox]);

  const upsertConversation = (conv: Conversation) => {
    setConversations(prev =>
      [conv, ...prev.filter(c => c.id !== conv.id)].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    );
  };

  /** Run a conversation action on the server and show the result. */
  const runConversationAction = (
    operation: () => Promise<Conversation>,
    failureMessage: string,
    onDone?: (c: Conversation) => void
  ) => {
    operation()
      .then(conv => {
        upsertConversation(conv);
        onDone?.(conv);
      })
      .catch(err => {
        toast.error(`${failureMessage}: ${err?.message || 'Unknown error'}`);
        refreshInbox();
      });
  };

  const replaceListing = (updated: CattleListing) => {
    setListings(prev => prev.map(c => (c.id === updated.id ? updated : c)));
  };

  const replaceReports = (updated: Report[]) => {
    const byId = new Map(updated.map(r => [r.id, r]));
    setReports(prev => prev.map(r => byId.get(r.id) ?? r));
  };

  const newClientId = (prefix: string) =>
    `${prefix}-${typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Date.now()}`;

  /**
   * Run a server write after the local (optimistic) state change. Skipped when
   * running on mock data. On failure the user is told and listings are reloaded
   * from the server so the UI matches what was actually saved.
   */
  const persist = <T,>(
    operation: () => Promise<T>,
    failureMessage: string,
    onSuccess?: (result: T) => void,
    { silent = false }: { silent?: boolean } = {}
  ) => {
    if (dataSourceRef.current !== 'database') return;
    operation()
      .then(result => onSuccess?.(result))
      .catch(err => {
        console.error(failureMessage, err);
        if (silent) return; // best-effort writes (e.g. counters) don't resync the UI
        toast.error(`${failureMessage}: ${err?.message || 'Unknown error'}`);
        reloadData();
      });
  };

  const bumpCounter = (id: string, counter: ListingCounter, delta: 1 | -1 = 1) => {
    persist(() => listingsApi.bumpCounter(id, counter, delta), `Could not record ${counter}`, undefined, { silent: true });
  };

  const persistUpdate = (id: string, updates: Partial<CattleListing>, failureMessage = 'Could not save listing changes') => {
    persist(() => listingsApi.update(id, updates), failureMessage, replaceListing);
  };

  // Latest conversations, readable from delayed callbacks (setTimeout) without stale closures
  const conversationsRef = useRef<Conversation[]>(conversations);
  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);

  // Compute filtered listings
  const filteredListings = React.useMemo(() => {
    return (listings || []).filter(cattle => {
      if (!cattle) return false;

      // 1. Query search
      if (filters.query) {
        const q = filters.query.toLowerCase().trim();
        const matchTitle = cattle.title?.toLowerCase().includes(q) || false;
        const matchBreed = cattle.breed?.toLowerCase().includes(q) || false;
        const matchDistrict = cattle.district?.toLowerCase().includes(q) || false;
        const matchSubcounty = cattle.subcounty?.toLowerCase().includes(q) || false;
        const matchDesc = cattle.description?.toLowerCase().includes(q) || false;
        const matchType = cattle.type?.toLowerCase().includes(q) || false;
        const matchPurpose = cattle.purpose?.toLowerCase().includes(q) || false;
        const matchHorns = cattle.horns?.toLowerCase().includes(q) || false;
        if (!matchTitle && !matchBreed && !matchDistrict && !matchSubcounty && !matchDesc && !matchType && !matchPurpose && !matchHorns) {
          return false;
        }
      }

      // 2. Type
      if (filters.type && cattle.type !== filters.type) {
        return false;
      }

      // 3. Breed
      if (filters.breed && !cattle.breed?.toLowerCase().includes(filters.breed.toLowerCase())) {
        return false;
      }

      // 4. Sex
      if (filters.sex && cattle.sex !== filters.sex) {
        return false;
      }

      // 5. Min/Max Age
      if (filters.minAge !== '' && cattle.ageYears < Number(filters.minAge)) {
        return false;
      }
      if (filters.maxAge !== '' && cattle.ageYears > Number(filters.maxAge)) {
        return false;
      }

      // 6. Min/Max Price
      if (filters.minPrice !== '' && cattle.price < Number(filters.minPrice)) {
        return false;
      }
      if (filters.maxPrice !== '' && cattle.price > Number(filters.maxPrice)) {
        return false;
      }

      // 7. District
      if (filters.district && cattle.district?.toLowerCase() !== filters.district.toLowerCase()) {
        return false;
      }

      // 8. Distance
      if (filters.maxDistance !== '' && cattle.distanceKm && cattle.distanceKm > Number(filters.maxDistance)) {
        return false;
      }

      // 9. Verified Only
      if (filters.verifiedOnly && cattle.seller?.verificationStatus !== 'verified') {
        return false;
      }

      // 10. Purpose
      if (filters.purpose && cattle.purpose !== filters.purpose) {
        return false;
      }

      // 11. Horns
      if (filters.horns && cattle.horns !== filters.horns) {
        return false;
      }

      return true;
    }).sort((a, b) => {
      if (filters.sortBy === 'price_low') {
        return a.price - b.price;
      }
      if (filters.sortBy === 'price_high') {
        return b.price - a.price;
      }
      if (filters.sortBy === 'weight_desc') {
        return (b.weightKg || 0) - (a.weightKg || 0);
      }
      if (filters.sortBy === 'distance') {
        // Listings without a known distance go last
        return (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity);
      }
      if (filters.sortBy === 'age_young') {
        return a.ageYears - b.ageYears;
      }
      if (filters.sortBy === 'popular') {
        return (b.views + b.favoritesCount * 3) - (a.views + a.favoritesCount * 3);
      }
      // 'newest' default
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [listings, filters]);

  const isLive = dataSource === 'database';

  // Live: the signed-in account (or a guest placeholder). Offline demo: mock user per role.
  const currentUser: User = isLive
    ? authUser ?? GUEST_USER
    : currentRole === 'admin'
      ? MOCK_USERS.adminUser
      : currentRole === 'seller'
        ? MOCK_USERS.seller1
        : MOCK_USERS.buyerCurrent;

  const canAct = !isLive || !!authUser;

  // Admins may view as anyone; buyers can switch to seller (which upgrades the account).
  const availableRoles: UserRole[] = !isLive
    ? ['buyer', 'seller', 'admin']
    : !authUser
      ? []
      : authUser.role === 'admin'
        ? ['buyer', 'seller', 'admin']
        : ['buyer', 'seller'];

  const openLoginModal = (reason?: string) => {
    setLoginReason(reason ?? null);
    setIsLoginModalOpen(true);
  };

  const closeLoginModal = () => {
    setIsLoginModalOpen(false);
    setLoginReason(null);
    pendingRoleRef.current = null;
  };

  /** Returns true if the user may act; otherwise asks them to sign in. */
  const ensureSignedIn = (reason = 'Sign in with your email address to continue.'): boolean => {
    if (dataSourceRef.current !== 'database' || authUser) return true;
    openLoginModal(reason);
    return false;
  };

  const applyRole = (role: UserRole, navigate = true) => {
    setRoleState(role);
    if (!navigate) return;
    if (role === 'admin') {
      setActiveTab('admin');
    } else if (role === 'seller') {
      setActiveTab('dashboard');
    } else {
      setActiveTab('browse');
    }
  };

  const upgradeToSeller = async (): Promise<boolean> => {
    if (!window.confirm('Start selling? This turns your account into a seller account so you can post cattle.')) {
      return false;
    }
    try {
      const { user } = await authApi.becomeSeller();
      setAuthUser(user);
      applyRole('seller', false);
      return true;
    } catch (err: any) {
      toast.error(`Could not switch your account to selling: ${err?.message || 'Unknown error'}`);
      return false;
    }
  };

  const setRole = (role: UserRole) => {
    if (dataSourceRef.current === 'database') {
      if (!authUser) {
        pendingRoleRef.current = role;
        openLoginModal(role === 'seller' ? 'Sign in to start selling your cattle.' : 'Sign in to continue.');
        return;
      }
      if (role === 'admin' && authUser.role !== 'admin') {
        toast.error('Your account does not have moderator access.');
        return;
      }
      if (role === 'seller' && authUser.role === 'buyer') {
        void upgradeToSeller();
        return;
      }
    }
    applyRole(role);
  };

  const completeSignIn = (user: User) => {
    const pending = pendingRoleRef.current;
    setAuthUser(user);
    setIsLoginModalOpen(false);
    setLoginReason(null);
    pendingRoleRef.current = null;

    if (pending === 'seller' && user.role === 'buyer') {
      void upgradeToSeller();
    } else if (pending && (pending !== 'admin' || user.role === 'admin')) {
      applyRole(pending, false);
    } else {
      applyRole(user.role, false);
    }
  };

  const signOut = async () => {
    try {
      await authApi.logout();
    } catch (err) {
      console.warn('Logout request failed', err);
    }
    setAuthUser(null);
    setReports([]);
    applyRole('buyer');
  };

  const openCattleDetail = (id: string) => {
    setListings(prev => prev.map(c => c.id === id ? { ...c, views: c.views + 1 } : c));
    bumpCounter(id, 'views');
    setSelectedCattleId(id);
  };

  const closeCattleDetail = () => {
    setSelectedCattleId(null);
  };

  const openEstimatorForCattle = (cattleId: string) => {
    const cattle = listings.find(c => c.id === cattleId) || null;
    setActiveEstimatorCattle(cattle);
    setActiveTab('ai-estimator');
    setSelectedCattleId(null);
  };

  const openSellerProfile = (sellerId: string) => {
    setSelectedSellerId(sellerId);
  };

  const closeSellerProfile = () => {
    setSelectedSellerId(null);
  };

  const openChat = (conversationId: string) => {
    setActiveChatConversationId(conversationId);
    const userId = currentUser.id;
    const conv = conversations.find(c => c.id === conversationId);
    if (!conv || unreadFor(conv, userId) === 0) return;
    setConversations(prev => prev.map(c => (c.id === conversationId ? clearUnread(c, userId) : c)));
    if (dataSourceRef.current === 'database') inboxApi.markConversationRead(conversationId).catch(() => {});
  };

  const closeChat = () => {
    setActiveChatConversationId(null);
  };

  const openReviewModal = (sellerId: string, cattleId: string, cattleTitle: string) => {
    if (!ensureSignedIn('Sign in to leave a review.')) return;
    setReviewTarget({ sellerId, cattleId, cattleTitle });
    setIsReviewModalOpen(true);
  };

  const closeReviewModal = () => {
    setIsReviewModalOpen(false);
    setReviewTarget(null);
  };

  const openReportModal = (target: { sellerId: string; sellerName: string; cattleId?: string; cattleTitle?: string }) => {
    if (!ensureSignedIn('Sign in to report a listing.')) return;
    setReportTarget(target);
    setIsReportModalOpen(true);
  };

  const closeReportModal = () => {
    setIsReportModalOpen(false);
    setReportTarget(null);
  };

  const resetFilters = () => {
    setFilters(initialFilters);
  };

  const setQuickCategory = (cat: CattleType | '') => {
    setFilters(prev => ({ ...prev, type: cat }));
    setActiveTab('browse');
  };

  const setQuickBreed = (breed: string) => {
    setFilters(prev => ({ ...prev, breed }));
    setActiveTab('browse');
  };

  const toggleFavorite = (cattleId: string) => {
    if (!ensureSignedIn('Sign in to save cattle to your favourites.')) return;
    // Side effects stay outside the state updater (StrictMode runs updaters twice).
    const exists = favorites.includes(cattleId);
    const delta = exists ? -1 : 1;
    const setLocal = (on: boolean) =>
      setFavorites(prev => (on ? (prev.includes(cattleId) ? prev : [...prev, cattleId]) : prev.filter(id => id !== cattleId)));
    const setCount = (count: (current: number) => number) =>
      setListings(all => all.map(c => (c.id === cattleId ? { ...c, favoritesCount: Math.max(0, count(c.favoritesCount)) } : c)));

    setLocal(!exists);
    setCount(n => n + delta);
    if (dataSourceRef.current !== 'database') return;

    (exists ? inboxApi.removeFavorite(cattleId) : inboxApi.addFavorite(cattleId))
      .then(({ favoritesCount }) => {
        setCount(() => favoritesCount);
        if (!exists) toast.success('Saved to your favourites.');
      })
      .catch(err => {
        setLocal(exists);
        setCount(n => n - delta);
        toast.error(`Could not update favourites: ${err?.message || 'Unknown error'}`);
      });
  };

  const toggleCompare = (cattleId: string) => {
    // Side effects stay outside the state updater (StrictMode runs updaters twice).
    if (!comparedCattleIds.includes(cattleId) && comparedCattleIds.length >= 4) {
      toast.info('You can compare up to 4 cattle at a time. Remove one to add another.');
      return;
    }
    setComparedCattleIds(prev =>
      prev.includes(cattleId) ? prev.filter(id => id !== cattleId) : prev.length >= 4 ? prev : [...prev, cattleId]
    );
  };

  const removeCompare = (cattleId: string) => {
    setComparedCattleIds(prev => prev.filter(id => id !== cattleId));
  };

  const clearCompare = () => {
    setComparedCattleIds([]);
  };

  const startConversationWithSellerDemo = (cattleId: string): string => {
    if (!ensureSignedIn('Sign in to message the seller.')) return '';
    const cattle = listings.find(c => c.id === cattleId);
    if (!cattle) return '';

    // Check if conversation already exists for this user and cattle
    const existing = conversations.find(conv => conv.cattleId === cattleId && conv.buyerId === currentUser.id);
    if (existing) {
      setActiveChatConversationId(existing.id);
      return existing.id;
    }

    // Create new conversation
    const newConvId = `conv-${Date.now()}`;
    const newConversation: Conversation = {
      id: newConvId,
      cattleId: cattle.id,
      cattle: {
        id: cattle.id,
        title: cattle.title,
        price: cattle.price,
        photo: cattle.photos[0] || '',
        type: cattle.type,
        district: cattle.district,
        breed: cattle.breed,
        status: cattle.status
      },
      buyerId: currentUser.id,
      buyerName: currentUser.name,
      buyerAvatar: currentUser.avatar,
      sellerId: cattle.seller.id,
      sellerName: cattle.seller.name,
      sellerAvatar: cattle.seller.avatar,
      lastMessage: `Hello ${cattle.seller.name}, I am inquiring about your ${cattle.title}.`,
      updatedAt: new Date().toISOString(),
      unreadCountBuyer: 0,
      unreadCountSeller: 1,
      dealStatus: 'inquiring',
      messages: [
        {
          id: `msg-${Date.now()}`,
          conversationId: newConvId,
          senderId: currentUser.id,
          senderName: currentUser.name,
          senderAvatar: currentUser.avatar,
          text: `Hello ${cattle.seller.name}, I am inquiring about this ${cattle.breed} ${cattle.type}. Is this animal available for inspection at ${cattle.district}?`,
          type: 'text',
          timestamp: new Date().toISOString()
        }
      ]
    };

    setConversations(prev => [newConversation, ...prev]);
    setActiveChatConversationId(newConvId);

    // Increment inquiry count
    setListings(prev => prev.map(c => c.id === cattleId ? { ...c, inquiriesCount: c.inquiriesCount + 1 } : c));
    bumpCounter(cattleId, 'inquiries');

    // Simulate friendly seller response after 1.5 seconds
    setTimeout(() => {
      const sellerReply: Message = {
        id: `msg-${Date.now() + 1}`,
        conversationId: newConvId,
        senderId: cattle.seller.id,
        senderName: cattle.seller.name,
        senderAvatar: cattle.seller.avatar,
        text: `Agandi! Yes, this ${cattle.breed} is in prime health and available at our farm in ${cattle.district}. You are welcome to visit or make an offer directly here!`,
        type: 'text',
        timestamp: new Date().toISOString()
      };

      setConversations(prev => prev.map(conv => {
        if (conv.id === newConvId) {
          return {
            ...conv,
            lastMessage: sellerReply.text,
            updatedAt: new Date().toISOString(),
            messages: [...conv.messages, sellerReply]
          };
        }
        return conv;
      }));
    }, 1500);

    return newConvId;
  };

  const sendMessageDemo = (conversationId: string, text: string) => {
    if (!ensureSignedIn('Sign in to send messages.')) return;
    const newMessage: Message = {
      id: `msg-${Date.now()}`,
      conversationId,
      senderId: currentUser.id,
      senderName: currentUser.name,
      senderAvatar: currentUser.avatar,
      text,
      type: 'text',
      timestamp: new Date().toISOString()
    };

    setConversations(prev => prev.map(conv => {
      if (conv.id === conversationId) {
        return {
          ...conv,
          lastMessage: text,
          updatedAt: new Date().toISOString(),
          messages: [...conv.messages, newMessage]
        };
      }
      return conv;
    }));

    // If buyer is messaging seller, simulate seller automated contextual reply
    if (currentRole === 'buyer') {
      setTimeout(() => {
        const conv = conversationsRef.current.find(c => c.id === conversationId);

        const autoReply: Message = {
          id: `msg-${Date.now() + 2}`,
          conversationId,
          senderId: conv?.sellerId || 'seller1',
          senderName: conv?.sellerName || 'Seller',
          senderAvatar: conv?.sellerAvatar || '',
          text: autoReplyReplyGen(text, conv?.cattle.title || 'the cattle'),
          type: 'text',
          timestamp: new Date().toISOString()
        };

        setConversations(currentConvs => currentConvs.map(c => {
          if (c.id === conversationId) {
            return {
              ...c,
              lastMessage: autoReply.text,
              updatedAt: new Date().toISOString(),
              messages: [...c.messages, autoReply]
            };
          }
          return c;
        }));
      }, 1800);
    }
  };

  const isLiveNow = () => dataSourceRef.current === 'database';

  const startConversationWithSeller = (cattleId: string): string => {
    if (!isLiveNow()) return startConversationWithSellerDemo(cattleId);
    if (!ensureSignedIn('Sign in to message the seller.')) return '';
    const existing = conversations.find(c => c.cattleId === cattleId && c.buyerId === authUser?.id);
    if (existing) {
      openChat(existing.id);
      return existing.id;
    }
    runConversationAction(() => inboxApi.startConversation(cattleId), 'Could not start the conversation', conv => {
      setListings(prev => prev.map(c => (c.id === cattleId ? { ...c, inquiriesCount: c.inquiriesCount + 1 } : c)));
      setActiveChatConversationId(conv.id);
    });
    return '';
  };

  const sendMessage = (conversationId: string, text: string) => {
    if (!isLiveNow()) return sendMessageDemo(conversationId, text);
    if (!ensureSignedIn('Sign in to send messages.')) return;
    runConversationAction(() => inboxApi.sendMessage(conversationId, text), 'Message not sent');
  };

  const makeOffer = (conversationId: string, amount: number) => {
    if (!isLiveNow()) return makeOfferDemo(conversationId, amount);
    if (!ensureSignedIn('Sign in to make an offer.')) return;
    runConversationAction(() => inboxApi.makeOffer(conversationId, Math.round(amount)), 'Offer not sent', () => {
      try {
        confetti({ particleCount: 40, spread: 60, origin: { y: 0.8 } });
      } catch {}
    });
  };

  const acceptOffer = (conversationId: string) => {
    if (!isLiveNow()) return acceptOfferDemo(conversationId);
    runConversationAction(() => inboxApi.acceptOffer(conversationId), 'Could not accept the offer', () => {
      try {
        confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
      } catch {}
    });
  };

  const declineOffer = (conversationId: string) => {
    if (!isLiveNow()) return declineOfferDemo(conversationId);
    runConversationAction(() => inboxApi.declineOffer(conversationId), 'Could not decline the offer');
  };

  const completeDeal = (conversationId: string) => {
    if (!isLiveNow()) return completeDealDemo(conversationId);
    runConversationAction(() => inboxApi.completeDeal(conversationId), 'Could not complete the deal', conv => {
      setListings(prev => prev.map(c => (c.id === conv.cattleId ? { ...c, status: 'sold' } : c)));
      try {
        confetti({ particleCount: 120, spread: 90, origin: { y: 0.5 } });
      } catch {}
      // The buyer is invited to review the seller.
      if (conv.buyerId === authUser?.id) {
        setTimeout(() => openReviewModal(conv.sellerId, conv.cattleId, conv.cattle.title), 1000);
      }
    });
  };

  const autoReplyReplyGen = (prompt: string, title: string) => {
    const p = prompt.toLowerCase();
    if (p.includes('price') || p.includes('negotiable') || p.includes('ugx')) {
      return `Regarding the price for ${title}, we have set it reasonably based on current market weight and genetics, but I am ready to review your counter offer!`;
    }
    if (p.includes('visit') || p.includes('location') || p.includes('come')) {
      return `You can visit our kraal anytime Monday to Saturday between 8:00 AM and 5:00 PM. Just call our ranch manager 2 hours before arrival!`;
    }
    return `Thank you for the message regarding ${title}. We ensure all paperwork and animal health requirements are fulfilled for safe transfer.`;
  };

  const makeOfferDemo = (conversationId: string, amount: number) => {
    if (!ensureSignedIn('Sign in to make an offer.')) return;
    const offerMessage: Message = {
      id: `msg-${Date.now()}`,
      conversationId,
      senderId: currentUser.id,
      senderName: currentUser.name,
      senderAvatar: currentUser.avatar,
      text: `Submitted official offer of UGX ${new Intl.NumberFormat('en-UG').format(amount)}`,
      type: 'offer',
      offerAmount: amount,
      timestamp: new Date().toISOString()
    };

    setConversations(prev => prev.map(conv => {
      if (conv.id === conversationId) {
        return {
          ...conv,
          lastMessage: `Official Offer: UGX ${new Intl.NumberFormat('en-UG').format(amount)}`,
          updatedAt: new Date().toISOString(),
          dealStatus: 'offer_made',
          currentOffer: amount,
          messages: [...conv.messages, offerMessage]
        };
      }
      return conv;
    }));

    // Trigger celebratory particle effect for offer placed
    try {
      confetti({ particleCount: 40, spread: 60, origin: { y: 0.8 } });
    } catch {
      // ignore
    }

    // If buyer makes offer, simulate seller accepting or countering after 2.5s
    if (currentRole === 'buyer') {
      setTimeout(() => {
        const conv = conversationsRef.current.find(c => c.id === conversationId);
        const originalPrice = conv?.cattle.price || amount;
        const ratio = amount / originalPrice;

        let responseText = '';
        let accepted = false;

        if (ratio >= 0.9) {
          accepted = true;
          responseText = `I accept your offer of UGX ${new Intl.NumberFormat('en-UG').format(amount)}! Let's arrange veterinary inspection and truck transport.`;
        } else {
          const counterAmount = Math.round((originalPrice * 0.94) / 100000) * 100000;
          responseText = `That is slightly below our reserve for this pedigree. How about UGX ${new Intl.NumberFormat('en-UG').format(counterAmount)}?`;
        }

        const replyMsg: Message = {
          id: `msg-${Date.now() + 3}`,
          conversationId,
          senderId: conv?.sellerId || 'seller1',
          senderName: conv?.sellerName || 'Seller',
          senderAvatar: conv?.sellerAvatar || '',
          text: responseText,
          type: accepted ? 'offer_accepted' : 'offer',
          offerAmount: accepted ? amount : undefined,
          timestamp: new Date().toISOString()
        };

        setConversations(currentConvs => currentConvs.map(c => {
          if (c.id === conversationId) {
            return {
              ...c,
              lastMessage: replyMsg.text,
              updatedAt: new Date().toISOString(),
              dealStatus: accepted ? 'deal_accepted' : 'offer_made',
              messages: [...c.messages, replyMsg]
            };
          }
          return c;
        }));

        if (accepted) {
          try {
            confetti({ particleCount: 100, spread: 80, origin: { y: 0.6 } });
          } catch {}
          // Push notification
          setNotifications(prev => [
            {
              id: `notif-${Date.now()}`,
              userId: currentUser.id,
              title: 'Offer Accepted! 🎉',
              message: `${conv?.sellerName} accepted your offer on "${conv?.cattle.title}".`,
              type: 'offer',
              linkConversationId: conversationId,
              read: false,
              createdAt: new Date().toISOString()
            },
            ...prev
          ]);
        }
      }, 2200);
    }
  };

  const acceptOfferDemo = (conversationId: string) => {
    setConversations(prev => prev.map(conv => {
      if (conv.id === conversationId) {
        const acceptMsg: Message = {
          id: `msg-${Date.now()}`,
          conversationId,
          senderId: currentUser.id,
          senderName: currentUser.name,
          senderAvatar: currentUser.avatar,
          text: `Offer of UGX ${new Intl.NumberFormat('en-UG').format(conv.currentOffer || 0)} was officially accepted!`,
          type: 'offer_accepted',
          offerAmount: conv.currentOffer,
          timestamp: new Date().toISOString()
        };
        return {
          ...conv,
          dealStatus: 'deal_accepted',
          lastMessage: acceptMsg.text,
          updatedAt: new Date().toISOString(),
          messages: [...conv.messages, acceptMsg]
        };
      }
      return conv;
    }));
    try {
      confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
    } catch {}
  };

  const declineOfferDemo = (conversationId: string) => {
    setConversations(prev => prev.map(conv => {
      if (conv.id === conversationId) {
        const declineMsg: Message = {
          id: `msg-${Date.now()}`,
          conversationId,
          senderId: currentUser.id,
          senderName: currentUser.name,
          senderAvatar: currentUser.avatar,
          text: `The proposed offer was declined. Let us continue discussion.`,
          type: 'offer_declined',
          timestamp: new Date().toISOString()
        };
        return {
          ...conv,
          dealStatus: 'deal_declined',
          lastMessage: declineMsg.text,
          updatedAt: new Date().toISOString(),
          messages: [...conv.messages, declineMsg]
        };
      }
      return conv;
    }));
  };

  const completeDealDemo = (conversationId: string) => {
    const conv = conversations.find(c => c.id === conversationId);
    if (!conv) return;

    setConversations(prev => prev.map(c => {
      if (c.id === conversationId) {
        const completedMsg: Message = {
          id: `msg-${Date.now()}`,
          conversationId,
          senderId: currentUser.id,
          senderName: currentUser.name,
          senderAvatar: currentUser.avatar,
          text: `Deal successfully completed and confirmed! Cattle marked as SOLD.`,
          type: 'system',
          timestamp: new Date().toISOString()
        };
        return {
          ...c,
          dealStatus: 'deal_completed',
          lastMessage: completedMsg.text,
          updatedAt: new Date().toISOString(),
          messages: [...c.messages, completedMsg]
        };
      }
      return c;
    }));

    // Mark listing as sold
    setListings(prev => prev.map(c => c.id === conv.cattleId ? { ...c, status: 'sold' } : c));
    persistUpdate(conv.cattleId, { status: 'sold' }, 'Could not mark listing as sold');

    try {
      confetti({ particleCount: 120, spread: 90, origin: { y: 0.5 } });
    } catch {}

    // Open review modal after short delay
    setTimeout(() => {
      openReviewModal(conv.sellerId, conv.cattleId, conv.cattle.title);
    }, 1000);
  };

  const addReview = (sellerId: string, cattleId: string, cattleTitle: string, rating: number, comment: string) => {
    if (isLiveNow()) {
      inboxApi.createReview({ cattleId, rating, comment })
        .then(({ review, sellerRating, sellerReviewCount }) => {
          setReviews(prev => [review, ...prev]);
          // Every listing embeds its seller: refresh the seller's rating everywhere.
          setListings(prev => prev.map(c => (c.seller.id === sellerId
            ? { ...c, seller: { ...c.seller, rating: sellerRating, reviewCount: sellerReviewCount } }
            : c)));
          setConversations(prev => prev.map(c => (c.cattleId === cattleId && c.buyerId === authUser?.id ? { ...c, reviewed: true } : c)));
          closeReviewModal();
          toast.success('Thanks! Your review is now on the seller\'s profile.');
          try {
            confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
          } catch {}
        })
        .catch(err => toast.error(`Could not save your review: ${err?.message || 'Unknown error'}`));
      return;
    }
    const newRev: Review = {
      id: `rev-${Date.now()}`,
      reviewerId: currentUser.id,
      reviewerName: currentUser.name,
      reviewerAvatar: currentUser.avatar,
      reviewerRole: currentRole === 'buyer' ? 'Verified Buyer' : 'Cattle Rancher',
      sellerId,
      cattleId,
      cattleTitle,
      rating,
      comment,
      date: new Date().toISOString().split('T')[0],
      verifiedDeal: true
    };

    setReviews(prev => [newRev, ...prev]);
    closeReviewModal();

    try {
      confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
    } catch {}
  };

  const submitReport = (data: { sellerId: string; sellerName: string; cattleId?: string; cattleTitle?: string; reason: string; details: string }) => {
    const newReport: Report = {
      id: newClientId('rep'),
      reporterId: currentUser.id,
      reporterName: currentUser.name,
      sellerId: data.sellerId,
      sellerName: data.sellerName,
      cattleId: data.cattleId,
      cattleTitle: data.cattleTitle,
      reason: data.reason,
      details: data.details,
      status: 'pending',
      createdAt: new Date().toISOString()
    };

    setReports(prev => [newReport, ...prev]);
    persist(
      () => reportsApi.create({
        id: newReport.id,
        reporterId: newReport.reporterId,
        sellerId: newReport.sellerId,
        cattleId: newReport.cattleId,
        cattleTitle: newReport.cattleTitle,
        reason: newReport.reason,
        details: newReport.details
      }),
      'Your report could not be submitted',
      saved => replaceReports([saved])
    );
    closeReportModal();
    toast.success('Thank you. Your report was sent to the moderators.');
  };

  const createListing = (listingData: Omit<CattleListing, 'id' | 'createdAt' | 'updatedAt' | 'views' | 'favoritesCount' | 'inquiriesCount' | 'seller' | 'sellerId'>): string => {
    if (!ensureSignedIn('Sign in to publish your listing.')) return '';
    // Id is generated client-side so callers get it synchronously; the server accepts it.
    const newId = newClientId('cat');
    const newListing: CattleListing = {
      ...listingData,
      id: newId,
      sellerId: currentUser.id,
      seller: currentUser,
      status: 'active',
      views: 1,
      favoritesCount: 0,
      inquiriesCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    setListings(prev => [newListing, ...prev]);
    try {
      confetti({ particleCount: 100, spread: 80, origin: { y: 0.6 } });
    } catch {}

    const { seller, views, favoritesCount, inquiriesCount, createdAt, updatedAt, ...payload } = newListing;
    persist(() => listingsApi.create(payload), 'Your listing could not be published', replaceListing);

    return newId;
  };

  const saveProfile = async (update: ProfileUpdate) => {
    if (!isLiveNow()) {
      toast.info('Profiles can only be edited when connected to the marketplace.');
      return;
    }
    const { user } = await authApi.updateProfile(update);
    setAuthUser(user);
    // Listings embed their seller: show the new name/photo everywhere.
    setListings(prev => prev.map(c => (c.seller.id === user.id ? { ...c, seller: { ...c.seller, ...user } } : c)));
  };

  const saveListingEdits = async (id: string, updates: Partial<CattleListing>) => {
    if (!isLiveNow()) {
      setListings(prev => prev.map(c => (c.id === id ? { ...c, ...updates, updatedAt: new Date().toISOString() } : c)));
      return;
    }
    const saved = await listingsApi.update(id, updates);
    replaceListing(saved);
  };

  const updateListing = (id: string, updates: Partial<CattleListing>) => {
    setListings(prev => prev.map(c => c.id === id ? { ...c, ...updates, updatedAt: new Date().toISOString() } : c));
    persistUpdate(id, updates);
  };

  const setListingStatus = (id: string, status: CattleListing['status'], failureMessage: string) => {
    setListings(prev => prev.map(c => c.id === id ? { ...c, status } : c));
    persistUpdate(id, { status }, failureMessage);
  };

  const markAsSold = (id: string) => {
    setListingStatus(id, 'sold', 'Could not mark listing as sold');
  };

  const togglePauseListing = (id: string) => {
    const current = listings.find(c => c.id === id);
    if (!current) return;
    setListingStatus(id, current.status === 'active' ? 'paused' : 'active', 'Could not update listing status');
  };

  const deleteListing = (id: string) => {
    setListings(prev => prev.filter(c => c.id !== id));
    persist(() => listingsApi.remove(id), 'Could not delete listing');
  };

  const approvePendingListing = (id: string) => {
    setListingStatus(id, 'active', 'Could not approve listing');
  };

  const rejectPendingListing = (id: string) => {
    setListingStatus(id, 'rejected', 'Could not reject listing');
  };

  const toggleFeatureListing = (id: string) => {
    const current = listings.find(c => c.id === id);
    if (!current) return;
    setListings(prev => prev.map(c => c.id === id ? { ...c, featured: !current.featured } : c));
    persistUpdate(id, { featured: !current.featured }, 'Could not update featured status');
  };

  const verifySellerUser = (sellerId: string) => {
    persist(() => listingsApi.verifySeller(sellerId), 'Could not verify seller', verified => {
      setListings(prev => prev.map(c => (c.sellerId === sellerId ? { ...c, seller: verified } : c)));
    });
    // Optimistic local update; replaced by the server's user record on success.
    setListings(prev => prev.map(c => {
      if (c.sellerId === sellerId || c.seller.id === sellerId) {
        return {
          ...c,
          seller: {
            ...c.seller,
            verificationStatus: 'verified',
            verifiedId: true,
            verifiedPhone: true
          }
        };
      }
      return c;
    }));
  };

  const closeReportLocally = (reportIds: string[], status: 'resolved' | 'dismissed', actionTaken: string) => {
    const now = new Date().toISOString();
    setReports(prev => prev.map(r =>
      reportIds.includes(r.id) && r.status === 'pending'
        ? { ...r, status, actionTaken, resolvedBy: currentUser.id, resolvedAt: now }
        : r
    ));
  };

  const resolveReport = (reportId: string) => {
    closeReportLocally([reportId], 'resolved', 'resolved');
    persist(() => reportsApi.close(reportId, 'resolve', currentUser.id), 'Could not resolve report', r => replaceReports([r]));
  };

  const dismissReport = (reportId: string) => {
    closeReportLocally([reportId], 'dismissed', 'dismissed');
    persist(() => reportsApi.close(reportId, 'dismiss', currentUser.id), 'Could not dismiss report', r => replaceReports([r]));
  };

  // Moderation action: take down the reported listing (if any), resolve this and
  // any other pending reports on it, and notify the seller. The server does all
  // of this in one transaction.
  const removeListingForReport = (reportId: string) => {
    const report = reports.find(r => r.id === reportId);
    if (!report) return;

    const relatedIds = reports
      .filter(r => r.id === reportId || (report.cattleId && r.cattleId === report.cattleId && r.status === 'pending'))
      .map(r => r.id);
    if (report.cattleId) {
      setListings(prev => prev.filter(c => c.id !== report.cattleId));
    }
    closeReportLocally(relatedIds, 'resolved', 'listing_removed');

    if (dataSourceRef.current === 'database') {
      persist(() => reportsApi.removeListing(reportId, currentUser.id), 'Could not remove listing', result => {
        replaceReports(result.resolvedReports);
        setNotifications(prev => [result.notification, ...prev]);
      });
      return;
    }

    // Offline demo mode: notify locally.
    setNotifications(prev => [
      {
        id: newClientId('notif'),
        userId: report.sellerId,
        title: 'Listing removed by moderators',
        message: report.cattleTitle
          ? `"${report.cattleTitle}" was removed following a "${report.reason}" report. Repeated violations may suspend your account.`
          : `Your account received a warning following a "${report.reason}" report.`,
        type: 'system',
        read: false,
        createdAt: new Date().toISOString()
      },
      ...prev
    ]);
  };

  const saveCurrentSearch = (customTitle?: string) => {
    if (!ensureSignedIn('Sign in to save searches and get alerts.')) return;
    const activeBreed = filters.breed ? filters.breed : '';
    const activeType = filters.type ? filters.type : '';
    const title = customTitle || `${activeBreed || 'All Breeds'} ${activeType || 'Cattle'}${filters.district ? ` in ${filters.district}` : ''}`;

    const newSaved: SavedSearch = {
      id: `ss-${Date.now()}`,
      userId: currentUser.id,
      title,
      parameters: {
        type: filters.type,
        breed: filters.breed,
        sex: filters.sex,
        minPrice: typeof filters.minPrice === 'number' ? filters.minPrice : undefined,
        maxPrice: typeof filters.maxPrice === 'number' ? filters.maxPrice : undefined,
        district: filters.district,
        maxDistance: typeof filters.maxDistance === 'number' ? filters.maxDistance : undefined,
        verifiedOnly: filters.verifiedOnly,
        query: filters.query
      },
      notificationsEnabled: true,
      matchCount: listings.length,
      createdAt: new Date().toISOString()
    };

    setIsSavedSearchesModalOpen(true);
    if (!isLiveNow()) {
      setSavedSearches(prev => [newSaved, ...prev]);
      return;
    }
    // Drop empty filters so the stored search only holds what was chosen.
    const parameters = Object.fromEntries(
      Object.entries(newSaved.parameters).filter(([, v]) => v !== undefined && v !== '' && v !== false)
    ) as SavedSearch['parameters'];
    inboxApi.saveSearch({ title: newSaved.title.slice(0, 255), parameters, matchCount: filteredListings.length })
      .then(saved => {
        setSavedSearches(prev => [saved, ...prev]);
        toast.success("Search saved. We'll notify you about new matches.");
      })
      .catch(err => toast.error(`Could not save this search: ${err?.message || 'Unknown error'}`));
  };

  const deleteSavedSearch = (id: string) => {
    setSavedSearches(prev => prev.filter(s => s.id !== id));
    if (isLiveNow()) {
      inboxApi.deleteSearch(id).catch(err => {
        toast.error(`Could not delete the saved search: ${err?.message || 'Unknown error'}`);
        refreshInbox();
      });
    }
  };

  const toggleSavedSearchAlerts = (id: string) => {
    const current = savedSearches.find(s => s.id === id);
    if (!current) return;
    const enabled = !current.notificationsEnabled;
    setSavedSearches(prev => prev.map(s => (s.id === id ? { ...s, notificationsEnabled: enabled } : s)));
    if (isLiveNow()) {
      inboxApi.setSearchAlerts(id, enabled).catch(err => {
        toast.error(`Could not update alerts: ${err?.message || 'Unknown error'}`);
        refreshInbox();
      });
    }
  };

  const markNotificationRead = (id: string) => {
    if (!notifications.some(n => n.id === id && !n.read)) return;
    setNotifications(prev => prev.map(n => (n.id === id ? { ...n, read: true } : n)));
    if (isLiveNow()) inboxApi.markNotificationRead(id).catch(() => {});
  };

  const markAllNotificationsRead = () => {
    if (!notifications.some(n => !n.read)) return;
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    if (isLiveNow()) inboxApi.markAllNotificationsRead().catch(() => {});
  };

  return (
    <MarketplaceContext.Provider
      value={{
        activeTab,
        setActiveTab,
        selectedCattleId,
        openCattleDetail,
        closeCattleDetail,
        activeEstimatorCattle,
        openEstimatorForCattle,
        selectedSellerId,
        openSellerProfile,
        closeSellerProfile,
        activeChatConversationId,
        openChat,
        closeChat,
        isComparisonModalOpen,
        setIsComparisonModalOpen,
        isSavedSearchesModalOpen,
        setIsSavedSearchesModalOpen,
        isBreedsModalOpen,
        setIsBreedsModalOpen,
        isHowItWorksModalOpen,
        setIsHowItWorksModalOpen,
        isDbModalOpen,
        setIsDbModalOpen,
        isReviewModalOpen,
        reviewTarget,
        openReviewModal,
        closeReviewModal,
        isReportModalOpen,
        reportTarget,
        openReportModal,
        closeReportModal,
        currentRole,
        setRole,
        currentUser,
        currency,
        setCurrency,
        viewMode,
        setViewMode,
        isFilterSidebarOpen,
        setIsFilterSidebarOpen,
        listings,
        filteredListings,
        favorites,
        comparedCattleIds,
        savedSearches,
        conversations,
        reviews,
        reports,
        notifications,
        filters,
        setFilters,
        resetFilters,
        setQuickCategory,
        setQuickBreed,
        toggleFavorite,
        toggleCompare,
        removeCompare,
        clearCompare,
        startConversationWithSeller,
        sendMessage,
        makeOffer,
        acceptOffer,
        declineOffer,
        completeDeal,
        addReview,
        submitReport,
        createListing,
        updateListing,
        markAsSold,
        togglePauseListing,
        deleteListing,
        approvePendingListing,
        rejectPendingListing,
        toggleFeatureListing,
        verifySellerUser,
        resolveReport,
        dismissReport,
        removeListingForReport,
        dataSource,
        reloadData,
        authUser,
        canAct,
        isLoginModalOpen,
        loginReason,
        openLoginModal,
        closeLoginModal,
        completeSignIn,
        signOut,
        availableRoles,
        isProfileModalOpen,
        setIsProfileModalOpen,
        saveProfile,
        editingListingId,
        setEditingListingId,
        saveListingEdits,
        saveCurrentSearch,
        deleteSavedSearch,
        toggleSavedSearchAlerts,
        markNotificationRead,
        markAllNotificationsRead
      }}
    >
      {children}
    </MarketplaceContext.Provider>
  );
};

export const useMarketplace = () => {
  const context = useContext(MarketplaceContext);
  if (!context) {
    throw new Error('useMarketplace must be used within a MarketplaceProvider');
  }
  return context;
};
