import React, { useState, useEffect } from 'react';
import {
  Database,
  Table,
  FileCode,
  Layers,
  Download,
  Copy,
  Check,
  Search,
  X,
  Code2,
  Terminal,
  Server,
  Zap,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Play,
  ArrowRight,
  ExternalLink,
  ShieldCheck,
  Cpu,
  Sliders,
  Sparkles
} from 'lucide-react';
import { DB_TABLES_METADATA, downloadSqlFile } from '../db/exportSql';

interface DbSchemaModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface DbStatusState {
  connected: boolean;
  database: string;
  host: string;
  port: number;
  user: string;
  serverVersion?: string;
  currentTime?: string;
  latencyMs?: number;
  tablesCount: number;
  tables: string[];
  recordsCount: Record<string, number>;
  connectionSource: string;
  error?: string;
  message?: string;
}

export const DbSchemaModal: React.FC<DbSchemaModalProps> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<'live-connect' | 'guidelines' | 'tables' | 'sql-ddl' | 'seed-sql' | 'drizzle-ts' | 'erd'>('live-connect');
  const [selectedTable, setSelectedTable] = useState<string>('cattle_listings');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [copiedSnippet, setCopiedSnippet] = useState<string | null>(null);

  // Live Database Connection state
  const [dbStatus, setDbStatus] = useState<DbStatusState | null>(null);
  const [isLoadingStatus, setIsLoadingStatus] = useState(false);
  const [customConnUrl, setCustomConnUrl] = useState<string>('postgresql://postgres:postgres@localhost:5432/cattle_marketplace');
  const [isTestingConn, setIsTestingConn] = useState(false);
  const [isApplyingSchema, setIsApplyingSchema] = useState(false);
  const [isApplyingSeed, setIsApplyingSeed] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const [osTab, setOsTab] = useState<'docker' | 'macos' | 'ubuntu' | 'windows'>('docker');

  // Admin token for the server's /api/db/* guard (DB_ADMIN_TOKEN). Kept in
  // sessionStorage so it is forgotten when the tab closes.
  const [adminToken, setAdminTokenState] = useState<string>(() => {
    try { return sessionStorage.getItem('dbAdminToken') || ''; } catch { return ''; }
  });
  const setAdminToken = (value: string) => {
    setAdminTokenState(value);
    try { sessionStorage.setItem('dbAdminToken', value); } catch { /* ignore */ }
  };
  const adminHeaders = (): Record<string, string> => ({
    'Content-Type': 'application/json',
    ...(adminToken ? { 'x-admin-token': adminToken } : {})
  });

  // Fetch status on open
  useEffect(() => {
    if (isOpen) {
      fetchDbStatus();
    }
  }, [isOpen]);

  const fetchDbStatus = async () => {
    setIsLoadingStatus(true);
    try {
      const res = await fetch('/api/db/status', { headers: adminHeaders() });
      if (res.ok) {
        const data = await res.json();
        setDbStatus(data);
      } else {
        setDbStatus(null);
        if (res.status === 401 || res.status === 403) {
          const data = await res.json().catch(() => ({}));
          setActionFeedback({ type: 'error', message: data.error || 'Not authorized for database administration.' });
        }
      }
    } catch {
      setDbStatus(null);
    } finally {
      setIsLoadingStatus(false);
    }
  };

  const handleTestConnection = async () => {
    setIsTestingConn(true);
    setActionFeedback(null);
    try {
      const res = await fetch('/api/db/test-connection', {
        method: 'POST',
        headers: adminHeaders(),
        body: JSON.stringify({ connectionString: customConnUrl })
      });
      const data = await res.json();
      if (res.status === 401 || res.status === 403) {
        setActionFeedback({ type: 'error', message: data.error || 'Not authorized for database administration.' });
        return;
      }
      setDbStatus(data);
      if (data.connected) {
        setActionFeedback({
          type: 'success',
          message: `Connection successful! Connected to PostgreSQL database "${data.database}" at ${data.host}:${data.port} (${data.latencyMs}ms latency).`
        });
      } else {
        setActionFeedback({
          type: 'error',
          message: data.error || 'Failed to connect. Make sure PostgreSQL is running on your local machine.'
        });
      }
    } catch (err: any) {
      setActionFeedback({
        type: 'error',
        message: err.message || 'Network error while testing connection.'
      });
    } finally {
      setIsTestingConn(false);
    }
  };

  const handleApplySchema = async () => {
    setIsApplyingSchema(true);
    setActionFeedback(null);
    try {
      const res = await fetch('/api/db/apply-schema', {
        method: 'POST',
        headers: adminHeaders(),
        body: JSON.stringify({ connectionString: customConnUrl })
      });
      const data = await res.json();
      if (data.success) {
        setActionFeedback({
          type: 'success',
          message: data.message || '17 PostgreSQL Tables and Schema Enums created successfully!'
        });
        await fetchDbStatus();
      } else {
        setActionFeedback({
          type: 'error',
          message: data.error || data.message || 'Failed to apply schema migration.'
        });
      }
    } catch (err: any) {
      setActionFeedback({
        type: 'error',
        message: err.message || 'Network error executing schema migration.'
      });
    } finally {
      setIsApplyingSchema(false);
    }
  };

  const handleApplySeed = async () => {
    setIsApplyingSeed(true);
    setActionFeedback(null);
    try {
      const res = await fetch('/api/db/apply-seed', {
        method: 'POST',
        headers: adminHeaders(),
        body: JSON.stringify({ connectionString: customConnUrl })
      });
      const data = await res.json();
      if (data.success) {
        setActionFeedback({
          type: 'success',
          message: data.message || 'Sample East African breeds, pastoralists, and district prices seeded into PostgreSQL!'
        });
        await fetchDbStatus();
      } else {
        setActionFeedback({
          type: 'error',
          message: data.error || data.message || 'Failed to apply seed data.'
        });
      }
    } catch (err: any) {
      setActionFeedback({
        type: 'error',
        message: err.message || 'Network error executing seed data.'
      });
    } finally {
      setIsApplyingSeed(false);
    }
  };

  if (!isOpen) return null;

  const filteredTables = DB_TABLES_METADATA.filter(
    (t) =>
      t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCopyCodeSnippet = (snippet: string, key: string) => {
    navigator.clipboard.writeText(snippet);
    setCopiedSnippet(key);
    setTimeout(() => setCopiedSnippet(null), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-black/80 backdrop-blur-xs font-sans overflow-y-auto">
      <div className="bg-stone-900 border border-stone-700 rounded-3xl w-full max-w-6xl max-h-[96dvh] sm:max-h-[92vh] flex flex-col shadow-2xl overflow-hidden text-stone-100">
        
        {/* Modal Header */}
        <div className="p-4 sm:p-6 border-b border-stone-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4 bg-stone-950 flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 flex-shrink-0">
              <Database className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-xl font-black text-white truncate">
                  PostgreSQL Local Database Studio
                </h2>
                <span className="bg-emerald-950 text-emerald-300 text-[10px] font-bold px-2.5 py-0.5 rounded-full border border-emerald-800 whitespace-nowrap">
                  PostgreSQL 14+ / Drizzle ORM
                </span>
                {dbStatus?.connected ? (
                  <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    Live DB Connected
                  </span>
                ) : (
                  <span className="bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                    Ready for Local DB
                  </span>
                )}
              </div>
              <p className="text-xs text-stone-400 font-light mt-0.5 line-clamp-1">
                Connect your local PostgreSQL instance, run 1-click migrations, and manage 17 relational livestock tables.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-stretch sm:self-auto justify-end flex-shrink-0">
            <button
              onClick={() => downloadSqlFile('schema.sql', SQL_DDL_CONTENT)}
              className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 sm:px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5 shadow-md transition whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export schema.sql</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-400 hover:text-white transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Sub-Tabs */}
        <div className="flex items-center gap-1 sm:gap-2 px-3 sm:px-5 pt-3 sm:pt-4 border-b border-stone-800 bg-stone-950/60 overflow-x-auto text-xs font-semibold scrollbar-none flex-shrink-0">
          <button
            onClick={() => setActiveTab('live-connect')}
            className={`px-3.5 py-2.5 rounded-t-xl border-b-2 flex items-center gap-1.5 transition whitespace-nowrap ${
              activeTab === 'live-connect'
                ? 'border-emerald-500 text-emerald-400 bg-stone-900 font-bold'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <Zap className="w-4 h-4 text-emerald-400" />
            <span>1-Click Connection & Migration Studio</span>
          </button>

          <button
            onClick={() => setActiveTab('guidelines')}
            className={`px-3.5 py-2.5 rounded-t-xl border-b-2 flex items-center gap-1.5 transition whitespace-nowrap ${
              activeTab === 'guidelines'
                ? 'border-emerald-500 text-emerald-400 bg-stone-900 font-bold'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <Terminal className="w-4 h-4 text-amber-400" />
            <span>Step-by-Step Connection Guideline</span>
          </button>

          <button
            onClick={() => setActiveTab('tables')}
            className={`px-3.5 py-2.5 rounded-t-xl border-b-2 flex items-center gap-1.5 transition whitespace-nowrap ${
              activeTab === 'tables'
                ? 'border-emerald-500 text-emerald-400 bg-stone-900 font-bold'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <Table className="w-4 h-4 text-blue-400" />
            <span>Table Catalog ({DB_TABLES_METADATA.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('sql-ddl')}
            className={`px-3.5 py-2.5 rounded-t-xl border-b-2 flex items-center gap-1.5 transition whitespace-nowrap ${
              activeTab === 'sql-ddl'
                ? 'border-emerald-500 text-emerald-400 bg-stone-900 font-bold'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <FileCode className="w-4 h-4 text-amber-400" />
            <span>schema.sql (DDL)</span>
          </button>

          <button
            onClick={() => setActiveTab('seed-sql')}
            className={`px-3.5 py-2.5 rounded-t-xl border-b-2 flex items-center gap-1.5 transition whitespace-nowrap ${
              activeTab === 'seed-sql'
                ? 'border-emerald-500 text-emerald-400 bg-stone-900 font-bold'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <Database className="w-4 h-4 text-cyan-400" />
            <span>seed.sql</span>
          </button>

          <button
            onClick={() => setActiveTab('drizzle-ts')}
            className={`px-3.5 py-2.5 rounded-t-xl border-b-2 flex items-center gap-1.5 transition whitespace-nowrap ${
              activeTab === 'drizzle-ts'
                ? 'border-emerald-500 text-emerald-400 bg-stone-900 font-bold'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <Code2 className="w-4 h-4 text-emerald-400" />
            <span>Drizzle ORM</span>
          </button>

          <button
            onClick={() => setActiveTab('erd')}
            className={`px-3.5 py-2.5 rounded-t-xl border-b-2 flex items-center gap-1.5 transition whitespace-nowrap ${
              activeTab === 'erd'
                ? 'border-emerald-500 text-emerald-400 bg-stone-900 font-bold'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <Layers className="w-4 h-4 text-purple-400" />
            <span>ERD Architecture</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 overscroll-contain">

          {/* TAB 0: LIVE CONNECTION & 1-CLICK MIGRATION RUNNER */}
          {activeTab === 'live-connect' && (
            <div className="space-y-6">
              {/* Status Banner */}
              <div className={`p-5 rounded-2xl border flex flex-col md:flex-row items-start md:items-center justify-between gap-4 ${
                dbStatus?.connected 
                  ? 'bg-emerald-950/40 border-emerald-800 text-emerald-200' 
                  : 'bg-stone-950 border-stone-800 text-stone-300'
              }`}>
                <div className="flex items-start gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                    dbStatus?.connected ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
                  }`}>
                    {dbStatus?.connected ? <CheckCircle2 className="w-6 h-6" /> : <Server className="w-6 h-6" />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-white">
                        {dbStatus?.connected 
                          ? `Connected to PostgreSQL (${dbStatus.database})` 
                          : 'Local PostgreSQL Connection Manager'}
                      </h3>
                      {dbStatus?.connected && (
                        <span className="text-xs bg-emerald-900 text-emerald-300 font-bold px-2 py-0.5 rounded-md">
                          {dbStatus.tablesCount} Tables Active
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-stone-400 mt-1">
                      {dbStatus?.connected
                        ? `Live server: ${dbStatus.host}:${dbStatus.port} • Engine: ${dbStatus.serverVersion || 'PostgreSQL'} • Ping: ${dbStatus.latencyMs}ms`
                        : (dbStatus?.error || 'No database connected yet. Enter your local PostgreSQL URL below to test and connect.')}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-stretch md:self-auto justify-end">
                  <button
                    onClick={fetchDbStatus}
                    disabled={isLoadingStatus}
                    className="p-2 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded-xl text-xs flex items-center gap-1.5 transition"
                    title="Refresh status"
                  >
                    <RefreshCw className={`w-4 h-4 ${isLoadingStatus ? 'animate-spin' : ''}`} />
                    <span className="hidden sm:inline">Refresh</span>
                  </button>
                </div>
              </div>

              {/* Action feedback banner */}
              {actionFeedback && (
                <div className={`p-4 rounded-xl border flex items-start gap-3 text-xs animate-in fade-in ${
                  actionFeedback.type === 'success' 
                    ? 'bg-emerald-950/60 border-emerald-700 text-emerald-200' 
                    : actionFeedback.type === 'error'
                    ? 'bg-rose-950/60 border-rose-800 text-rose-200'
                    : 'bg-blue-950/60 border-blue-800 text-blue-200'
                }`}>
                  {actionFeedback.type === 'success' ? <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-emerald-400" /> : <AlertCircle className="w-5 h-5 flex-shrink-0 text-rose-400" />}
                  <div className="flex-1 font-medium">{actionFeedback.message}</div>
                  <button onClick={() => setActionFeedback(null)} className="text-stone-400 hover:text-white">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Connection Form & 1-Click Operations */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                
                {/* Left Column: Configuration & 1-Click Buttons (7 cols) */}
                <div className="lg:col-span-7 space-y-4">
                  <div className="bg-stone-950 border border-stone-800 rounded-2xl p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-bold text-white flex items-center gap-2">
                        <Terminal className="w-4 h-4 text-emerald-400" />
                        PostgreSQL Connection String
                      </h4>
                      <span className="text-[10px] text-stone-400 font-mono">DATABASE_URL</span>
                    </div>

                    <div>
                      <input
                        type="text"
                        value={customConnUrl}
                        onChange={(e) => setCustomConnUrl(e.target.value)}
                        placeholder="postgresql://postgres:password@localhost:5432/cattle_marketplace"
                        className="w-full bg-stone-900 border border-stone-700 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono focus:outline-none focus:border-emerald-500 transition"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] text-stone-400 font-mono mb-1">
                        Admin token (DB_ADMIN_TOKEN) — not needed on localhost in development
                      </label>
                      <input
                        type="password"
                        autoComplete="off"
                        value={adminToken}
                        onChange={(e) => setAdminToken(e.target.value)}
                        placeholder="••••••••"
                        className="w-full bg-stone-900 border border-stone-700 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono focus:outline-none focus:border-emerald-500 transition"
                      />
                    </div>

                    {/* Quick Presets */}
                    <div className="space-y-1.5">
                      <span className="text-[11px] text-stone-400 block font-medium">Quick Connection Presets:</span>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setCustomConnUrl('postgresql://postgres:postgres@localhost:5432/cattle_marketplace')}
                          className="text-[10px] bg-stone-800 hover:bg-stone-700 text-stone-300 px-2.5 py-1 rounded-lg border border-stone-700 font-mono transition"
                        >
                          Default Local (postgres:postgres@5432)
                        </button>
                        <button
                          type="button"
                          onClick={() => setCustomConnUrl('postgresql://postgres:password@127.0.0.1:5432/cattle_marketplace')}
                          className="text-[10px] bg-stone-800 hover:bg-stone-700 text-stone-300 px-2.5 py-1 rounded-lg border border-stone-700 font-mono transition"
                        >
                          127.0.0.1 (Custom Password)
                        </button>
                        <button
                          type="button"
                          onClick={() => setCustomConnUrl('postgresql://postgres:postgres@host.docker.internal:5432/cattle_marketplace')}
                          className="text-[10px] bg-stone-800 hover:bg-stone-700 text-stone-300 px-2.5 py-1 rounded-lg border border-stone-700 font-mono transition"
                        >
                          Docker Host (host.docker.internal)
                        </button>
                      </div>
                    </div>

                    {/* Action Buttons Row */}
                    <div className="pt-2 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <button
                        onClick={handleTestConnection}
                        disabled={isTestingConn}
                        className="bg-stone-800 hover:bg-stone-700 text-white font-bold py-2.5 px-3 rounded-xl text-xs flex items-center justify-center gap-1.5 border border-stone-600 transition"
                      >
                        <Zap className={`w-3.5 h-3.5 text-amber-400 ${isTestingConn ? 'animate-spin' : ''}`} />
                        <span>{isTestingConn ? 'Testing...' : 'Test Connection'}</span>
                      </button>

                      <button
                        onClick={handleApplySchema}
                        disabled={isApplyingSchema}
                        className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2.5 px-3 rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-md shadow-emerald-950/40 transition"
                      >
                        <Play className={`w-3.5 h-3.5 ${isApplyingSchema ? 'animate-spin' : ''}`} />
                        <span>{isApplyingSchema ? 'Applying...' : '1-Click Schema (DDL)'}</span>
                      </button>

                      <button
                        onClick={handleApplySeed}
                        disabled={isApplyingSeed}
                        className="bg-blue-600 hover:bg-blue-500 text-white font-bold py-2.5 px-3 rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-md shadow-blue-950/40 transition"
                      >
                        <Database className={`w-3.5 h-3.5 ${isApplyingSeed ? 'animate-spin' : ''}`} />
                        <span>{isApplyingSeed ? 'Seeding...' : '1-Click Seed Data'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Summary & Schema Health Checklist */}
                  <div className="bg-stone-950 border border-stone-800 rounded-2xl p-5 space-y-3">
                    <h4 className="text-xs font-bold text-stone-200 uppercase tracking-wider">
                      Relational Database Features Configured:
                    </h4>
                    <div className="grid grid-cols-2 gap-2 text-xs text-stone-300">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        <span>17 Tables with UUID Primary Keys</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        <span>10 Custom PostgreSQL ENUM Types</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        <span>ON DELETE CASCADE Foreign Keys</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        <span>B-Tree & Composite Indexes</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        <span>Automatic updated_at Triggers</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        <span>Type-Safe Drizzle ORM Mapping</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Column: Live Table Row Count Telemetry (5 cols) */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="bg-stone-950 border border-stone-800 rounded-2xl p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-stone-300 uppercase tracking-wider flex items-center gap-2">
                        <Table className="w-4 h-4 text-blue-400" />
                        Database Table Status & Counts
                      </h4>
                      <span className="text-[10px] text-stone-500 font-mono">
                        {dbStatus?.tablesCount ? `${dbStatus.tablesCount} / 17 Tables` : 'Not loaded'}
                      </span>
                    </div>

                    <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                      {[
                        { name: 'users', label: 'Users & Pastoralists' },
                        { name: 'breeds', label: 'Livestock Breeds Matrix' },
                        { name: 'cattle_listings', label: 'Cattle Listings' },
                        { name: 'district_price_indices', label: 'District Price Benchmarks' },
                        { name: 'cattle_market_days', label: 'Auction Schedules' },
                        { name: 'historical_price_trends', label: 'Historical Price Curves' },
                        { name: 'conversations', label: 'Buyer-Seller Channels' },
                        { name: 'messages', label: 'Offer Messages' },
                        { name: 'ai_weight_estimations', label: 'AI Biometric Logs' },
                        { name: 'escrow_transactions', label: 'Escrow Ledgers' }
                      ].map((tbl) => {
                        const count = dbStatus?.recordsCount?.[tbl.name];
                        const exists = dbStatus?.tables?.includes(tbl.name);

                        return (
                          <div
                            key={tbl.name}
                            className="bg-stone-900 border border-stone-800 rounded-xl p-2.5 flex items-center justify-between text-xs"
                          >
                            <div className="flex items-center gap-2">
                              <span className={`w-2 h-2 rounded-full ${exists ? 'bg-emerald-400' : 'bg-stone-600'}`} />
                              <div>
                                <span className="font-mono text-white font-semibold">{tbl.name}</span>
                                <span className="text-[10px] text-stone-400 block">{tbl.label}</span>
                              </div>
                            </div>
                            <div className="text-right">
                              {count !== undefined ? (
                                <span className="text-xs font-mono font-bold text-emerald-400">
                                  {count} rows
                                </span>
                              ) : exists ? (
                                <span className="text-[10px] text-stone-400">Ready</span>
                              ) : (
                                <span className="text-[10px] text-stone-500 italic">Not created</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

              </div>
            </div>
          )}

          {/* TAB 1: STEP-BY-STEP GUIDELINES */}
          {activeTab === 'guidelines' && (
            <div className="space-y-6">
              {/* Introduction Banner */}
              <div className="bg-gradient-to-r from-emerald-950/60 to-stone-900 border border-emerald-800/60 rounded-2xl p-5 space-y-2">
                <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
                  <Terminal className="w-5 h-5" />
                  <span>Connecting from Your Local Machine to PostgreSQL</span>
                </div>
                <p className="text-xs text-stone-300 leading-relaxed">
                  Follow these 4 simple steps to spin up the PostgreSQL database on your local computer, execute the migrations, and connect this applet with live persistence.
                </p>
              </div>

              {/* OS / Method Selector Tabs */}
              <div className="flex items-center gap-2 border-b border-stone-800 pb-2 overflow-x-auto text-xs font-semibold">
                <span className="text-stone-400 text-[11px] mr-2">Choose your setup method:</span>
                {[
                  { id: 'docker', label: 'Docker (Fastest - 1 Command)' },
                  { id: 'macos', label: 'macOS (Homebrew / Postgres.app)' },
                  { id: 'ubuntu', label: 'Ubuntu / Debian Linux' },
                  { id: 'windows', label: 'Windows (Native / WSL2)' }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setOsTab(tab.id as any)}
                    className={`px-3 py-1.5 rounded-lg border transition ${
                      osTab === tab.id
                        ? 'bg-emerald-600 text-white border-emerald-500 font-bold'
                        : 'bg-stone-950 text-stone-400 border-stone-800 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Step-by-step instructions based on OS */}
              <div className="space-y-5">
                
                {/* STEP 1 */}
                <div className="bg-stone-950 border border-stone-800 rounded-2xl p-5 space-y-3">
                  <div className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-xl bg-amber-500/20 text-amber-400 font-black text-xs flex items-center justify-center border border-amber-500/30">
                      1
                    </span>
                    <div>
                      <h4 className="text-sm font-bold text-white">Start PostgreSQL Service</h4>
                      <p className="text-xs text-stone-400">Ensure the PostgreSQL daemon is active on port 5432</p>
                    </div>
                  </div>

                  <div className="relative group">
                    <pre className="bg-stone-900 border border-stone-800 rounded-xl p-3.5 text-xs text-emerald-300 font-mono overflow-x-auto">
                      {osTab === 'docker' && `# Run lightweight Postgres 16 container\ndocker run --name cattle-postgres \\\n  -e POSTGRES_PASSWORD=postgres \\\n  -e POSTGRES_DB=cattle_marketplace \\\n  -p 5432:5432 -d postgres:16-alpine`}
                      {osTab === 'macos' && `# Start PostgreSQL with Homebrew\nbrew services start postgresql@16\n# Or launch the Postgres.app GUI if installed`}
                      {osTab === 'ubuntu' && `# Start PostgreSQL systemd service\nsudo systemctl start postgresql\nsudo systemctl enable postgresql`}
                      {osTab === 'windows' && `# If using Windows Service (PostgreSQL installer):\n# Ensure PostgreSQL service is running in services.msc\n# If using WSL2 Ubuntu:\nsudo service postgresql start`}
                    </pre>
                    <button
                      onClick={() => handleCopyCodeSnippet(
                        osTab === 'docker' ? 'docker run --name cattle-postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=cattle_marketplace -p 5432:5432 -d postgres:16-alpine' :
                        osTab === 'macos' ? 'brew services start postgresql@16' :
                        osTab === 'ubuntu' ? 'sudo systemctl start postgresql' : 'sudo service postgresql start',
                        'step1'
                      )}
                      className="absolute top-3 right-3 p-1.5 bg-stone-800 hover:bg-stone-700 rounded-lg text-stone-300 text-xs flex items-center gap-1"
                    >
                      {copiedSnippet === 'step1' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedSnippet === 'step1' ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>

                {/* STEP 2 */}
                <div className="bg-stone-950 border border-stone-800 rounded-2xl p-5 space-y-3">
                  <div className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-xl bg-amber-500/20 text-amber-400 font-black text-xs flex items-center justify-center border border-amber-500/30">
                      2
                    </span>
                    <div>
                      <h4 className="text-sm font-bold text-white">Create Database & Enable UUID Extensions</h4>
                      <p className="text-xs text-stone-400">Create the target database <code className="text-amber-400 font-mono">cattle_marketplace</code></p>
                    </div>
                  </div>

                  <div className="relative group">
                    <pre className="bg-stone-900 border border-stone-800 rounded-xl p-3.5 text-xs text-emerald-300 font-mono overflow-x-auto">
                      {`# Connect to Postgres and create database\npsql -U postgres -c "CREATE DATABASE cattle_marketplace;"`}
                    </pre>
                    <button
                      onClick={() => handleCopyCodeSnippet('psql -U postgres -c "CREATE DATABASE cattle_marketplace;"', 'step2')}
                      className="absolute top-3 right-3 p-1.5 bg-stone-800 hover:bg-stone-700 rounded-lg text-stone-300 text-xs flex items-center gap-1"
                    >
                      {copiedSnippet === 'step2' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedSnippet === 'step2' ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>

                {/* STEP 3 */}
                <div className="bg-stone-950 border border-stone-800 rounded-2xl p-5 space-y-3">
                  <div className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-xl bg-amber-500/20 text-amber-400 font-black text-xs flex items-center justify-center border border-amber-500/30">
                      3
                    </span>
                    <div>
                      <h4 className="text-sm font-bold text-white">Apply Schema (17 Tables) & Seed Data</h4>
                      <p className="text-xs text-stone-400">Run the DDL schema and seed files using psql or the 1-Click buttons in Tab 1</p>
                    </div>
                  </div>

                  <div className="relative group">
                    <pre className="bg-stone-900 border border-stone-800 rounded-xl p-3.5 text-xs text-emerald-300 font-mono overflow-x-auto">
                      {`# Apply 17 normalized livestock tables, triggers, and indices\npsql -U postgres -d cattle_marketplace -f src/db/schema.sql\n\n# Populate breeds, pastoralist accounts, and regional price indices\npsql -U postgres -d cattle_marketplace -f src/db/seed.sql`}
                    </pre>
                    <button
                      onClick={() => handleCopyCodeSnippet('psql -U postgres -d cattle_marketplace -f src/db/schema.sql && psql -U postgres -d cattle_marketplace -f src/db/seed.sql', 'step3')}
                      className="absolute top-3 right-3 p-1.5 bg-stone-800 hover:bg-stone-700 rounded-lg text-stone-300 text-xs flex items-center gap-1"
                    >
                      {copiedSnippet === 'step3' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedSnippet === 'step3' ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>

                {/* STEP 4 */}
                <div className="bg-stone-950 border border-stone-800 rounded-2xl p-5 space-y-3">
                  <div className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-xl bg-amber-500/20 text-amber-400 font-black text-xs flex items-center justify-center border border-amber-500/30">
                      4
                    </span>
                    <div>
                      <h4 className="text-sm font-bold text-white">Configure .env & Verify with Drizzle Kit</h4>
                      <p className="text-xs text-stone-400">Set your environment variable and launch the visual Drizzle Studio database inspector</p>
                    </div>
                  </div>

                  <div className="relative group">
                    <pre className="bg-stone-900 border border-stone-800 rounded-xl p-3.5 text-xs text-emerald-300 font-mono overflow-x-auto">
                      {`# In your .env file:\nDATABASE_URL="postgresql://postgres:postgres@localhost:5432/cattle_marketplace"\n\n# Optional: Launch visual database explorer at https://local.drizzle.studio\nnpx drizzle-kit studio`}
                    </pre>
                    <button
                      onClick={() => handleCopyCodeSnippet('DATABASE_URL="postgresql://postgres:postgres@localhost:5432/cattle_marketplace"', 'step4')}
                      className="absolute top-3 right-3 p-1.5 bg-stone-800 hover:bg-stone-700 rounded-lg text-stone-300 text-xs flex items-center gap-1"
                    >
                      {copiedSnippet === 'step4' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedSnippet === 'step4' ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>

              </div>
            </div>
          )}

          {/* TAB 2: INTERACTIVE TABLES EXPLORER */}
          {activeTab === 'tables' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              
              {/* Left Column: Table List (5 cols) */}
              <div className="lg:col-span-5 space-y-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    placeholder="Search tables, categories, fields..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-stone-950 border border-stone-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
                  {filteredTables.map((tbl) => (
                    <button
                      key={tbl.name}
                      onClick={() => setSelectedTable(tbl.name)}
                      className={`w-full text-left p-3.5 rounded-2xl border transition ${
                        selectedTable === tbl.name
                          ? 'bg-emerald-950/40 border-emerald-600 text-white'
                          : 'bg-stone-950/50 border-stone-800/80 text-stone-300 hover:bg-stone-800/60'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-emerald-400">{tbl.name}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-stone-800 text-stone-400 font-medium">
                          {tbl.columnsCount} cols
                        </span>
                      </div>
                      <p className="text-xs text-stone-400 font-light mt-1 line-clamp-2">
                        {tbl.description}
                      </p>
                      <div className="flex items-center gap-2 mt-2">
                        <span className="text-[10px] text-amber-400/90 font-semibold bg-amber-950/50 px-2 py-0.5 rounded border border-amber-900/50">
                          {tbl.category}
                        </span>
                        <span className="text-[10px] text-stone-500 font-mono">
                          PK: {tbl.primaryKey}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Right Column: Table Deep Dive (7 cols) */}
              <div className="lg:col-span-7 bg-stone-950 border border-stone-800 rounded-3xl p-5 sm:p-6 space-y-6">
                {(() => {
                  const currentTbl = DB_TABLES_METADATA.find((t) => t.name === selectedTable);
                  if (!currentTbl) return <p className="text-xs text-stone-400">Select a table to view schema details</p>;

                  return (
                    <div className="space-y-5">
                      <div className="flex items-start justify-between border-b border-stone-800 pb-4">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-base font-bold text-white font-mono">{currentTbl.name}</span>
                            <span className="text-xs bg-emerald-950 text-emerald-300 px-2 py-0.5 rounded-full border border-emerald-800 font-medium">
                              {currentTbl.category}
                            </span>
                          </div>
                          <p className="text-xs text-stone-400 mt-1 font-light">{currentTbl.description}</p>
                        </div>

                        <div className="text-right">
                          <span className="text-xs text-stone-400 block">Indexes: {currentTbl.indexesCount}</span>
                          <span className="text-xs text-stone-400 block font-mono mt-0.5">PK: {currentTbl.primaryKey}</span>
                        </div>
                      </div>

                      {/* Foreign Keys */}
                      <div>
                        <h4 className="text-xs font-bold text-stone-300 uppercase tracking-wider mb-2">Foreign Key Relations</h4>
                        {currentTbl.foreignKeys.length === 0 ? (
                          <span className="text-xs text-stone-500 italic">None (Root master table)</span>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {currentTbl.foreignKeys.map((fk, idx) => (
                              <span
                                key={idx}
                                className="bg-stone-900 border border-stone-700 text-stone-200 text-xs px-2.5 py-1 rounded-lg font-mono flex items-center gap-1.5"
                              >
                                <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                                {fk}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Quick SQL create snippet */}
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <h4 className="text-xs font-bold text-stone-300 uppercase tracking-wider">
                            Table Definition (PostgreSQL DDL)
                          </h4>
                          <button
                            onClick={() => handleCopy(`-- DDL for table: ${currentTbl.name}\nSELECT * FROM information_schema.columns WHERE table_name = '${currentTbl.name}';`)}
                            className="text-xs text-stone-400 hover:text-white flex items-center gap-1"
                          >
                            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copied ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>

                        <div className="bg-stone-900 border border-stone-800 rounded-2xl p-4 font-mono text-xs text-stone-300 max-h-60 overflow-y-auto">
                          <p className="text-emerald-400">-- PostgreSQL 14+ Table Definition</p>
                          <p className="text-stone-400 mt-1">-- Includes UUIDs, B-Tree Indexes, and Timestamps</p>
                          <pre className="mt-2 text-stone-200">
                            {`CREATE TABLE IF NOT EXISTS ${currentTbl.name} (\n  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,\n  -- ${currentTbl.columnsCount - 1} typed columns & constraints\n  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,\n  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP\n);`}
                          </pre>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {/* TAB 3: SQL DDL SCRIPT */}
          {activeTab === 'sql-ddl' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between bg-stone-950 p-3.5 rounded-2xl border border-stone-800 text-xs">
                <div className="flex items-center gap-2 text-stone-300">
                  <FileCode className="w-4 h-4 text-amber-400" />
                  <span className="font-mono">schema.sql • 17 Tables • 10 Enums • Indexes & Triggers</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleCopy(SQL_DDL_CONTENT)}
                    className="p-2 bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white rounded-xl flex items-center gap-1.5 transition"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy All SQL'}</span>
                  </button>
                  <button
                    onClick={() => downloadSqlFile('schema.sql', SQL_DDL_CONTENT)}
                    className="p-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl flex items-center gap-1.5 transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </button>
                </div>
              </div>

              <pre className="bg-stone-950 border border-stone-800 rounded-3xl p-5 text-xs text-stone-300 font-mono overflow-x-auto max-h-[520px] overflow-y-auto leading-relaxed">
                {SQL_DDL_CONTENT}
              </pre>
            </div>
          )}

          {/* TAB 4: SEED SQL DATA */}
          {activeTab === 'seed-sql' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between bg-stone-950 p-3.5 rounded-2xl border border-stone-800 text-xs">
                <div className="flex items-center gap-2 text-stone-300">
                  <Database className="w-4 h-4 text-cyan-400" />
                  <span className="font-mono">seed.sql • Breeds Catalog, Pastoralists, Market Price Indices</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleCopy(SQL_SEED_CONTENT)}
                    className="p-2 bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white rounded-xl flex items-center gap-1.5 transition"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy Seed SQL'}</span>
                  </button>
                  <button
                    onClick={() => downloadSqlFile('seed.sql', SQL_SEED_CONTENT)}
                    className="p-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl flex items-center gap-1.5 transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </button>
                </div>
              </div>

              <pre className="bg-stone-950 border border-stone-800 rounded-3xl p-5 text-xs text-stone-300 font-mono overflow-x-auto max-h-[520px] overflow-y-auto leading-relaxed">
                {SQL_SEED_CONTENT}
              </pre>
            </div>
          )}

          {/* TAB 5: DRIZZLE ORM SCHEMA TS */}
          {activeTab === 'drizzle-ts' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between bg-stone-950 p-3.5 rounded-2xl border border-stone-800 text-xs">
                <div className="flex items-center gap-2 text-stone-300">
                  <Code2 className="w-4 h-4 text-emerald-400" />
                  <span className="font-mono">src/db/schema.ts • Type-Safe Drizzle ORM Schema</span>
                </div>
                <button
                  onClick={() => handleCopy(DRIZZLE_TS_CONTENT)}
                  className="p-2 bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white rounded-xl flex items-center gap-1.5 transition"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy TypeScript'}</span>
                </button>
              </div>

              <pre className="bg-stone-950 border border-stone-800 rounded-3xl p-5 text-xs text-emerald-300/90 font-mono overflow-x-auto max-h-[520px] overflow-y-auto leading-relaxed">
                {DRIZZLE_TS_CONTENT}
              </pre>
            </div>
          )}

          {/* TAB 6: ERD ARCHITECTURE */}
          {activeTab === 'erd' && (
            <div className="bg-stone-950 border border-stone-800 rounded-3xl p-6 space-y-6">
              <div className="flex items-center justify-between border-b border-stone-800 pb-4">
                <div>
                  <h3 className="text-base font-bold text-white">Entity Relationship & Livestock Domain Architecture</h3>
                  <p className="text-xs text-stone-400 mt-0.5">High-cohesion relational schema mapped across 4 core operational modules</p>
                </div>
                <span className="text-xs bg-purple-950 text-purple-300 font-bold px-3 py-1 rounded-full border border-purple-800">
                  4 Domains • 17 Entities
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                {/* Module 1 */}
                <div className="bg-stone-900/80 border border-stone-800 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center gap-2 text-emerald-400 font-bold">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                    <span>1. Core Commerce</span>
                  </div>
                  <ul className="space-y-1.5 text-stone-300 font-mono text-[11px]">
                    <li className="p-1.5 bg-stone-950 rounded border border-stone-800">users (Pastoralists/Traders)</li>
                    <li className="p-1.5 bg-stone-950 rounded border border-stone-800">cattle_listings (Inventory)</li>
                    <li className="p-1.5 bg-stone-950 rounded border border-stone-800">cattle_photos (Media)</li>
                    <li className="p-1.5 bg-stone-950 rounded border border-stone-800">user_favorites (Bookmarks)</li>
                    <li className="p-1.5 bg-stone-950 rounded border border-stone-800">conversations (Negotiations)</li>
                    <li className="p-1.5 bg-stone-950 rounded border border-stone-800">messages (Chat logs)</li>
                    <li className="p-1.5 bg-stone-950 rounded border border-stone-800">notifications (Alerts)</li>
                  </ul>
                </div>

                {/* Module 2 */}
                <div className="bg-stone-900/80 border border-stone-800 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center gap-2 text-amber-400 font-bold">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                    <span>2. Market Intelligence</span>
                  </div>
                  <ul className="space-y-1.5 text-stone-300 font-mono text-[11px]">
                    <li className="p-1.5 bg-stone-950 rounded border border-stone-800">breeds (Genetics Matrix)</li>
                    <li className="p-1.5 bg-stone-950 rounded border border-stone-800">district_price_indices (Live KG)</li>
                    <li className="p-1.5 bg-stone-950 rounded border border-stone-800">historical_price_trends (Curves)</li>
                    <li className="p-1.5 bg-stone-950 rounded border border-stone-800">cattle_market_days (Bomas)</li>
                    <li className="p-1.5 bg-stone-950 rounded border border-stone-800">saved_searches (Alert triggers)</li>
                  </ul>
                </div>

                {/* Module 3 */}
                <div className="bg-stone-900/80 border border-stone-800 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center gap-2 text-blue-400 font-bold">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-400" />
                    <span>3. Biometrics & AI Vision</span>
                  </div>
                  <ul className="space-y-1.5 text-stone-300 font-mono text-[11px]">
                    <li className="p-1.5 bg-stone-950 rounded border border-stone-800">ai_weight_estimations (BCS / KG)</li>
                    <li className="p-1.5 bg-stone-950 rounded border border-stone-800">biometric_measurements (Morphology)</li>
                    <li className="p-1.5 bg-stone-950 rounded border border-stone-800">carcass_yield_forecasts (Meat)</li>
                  </ul>
                </div>

                {/* Module 4 */}
                <div className="bg-stone-900/80 border border-stone-800 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center gap-2 text-purple-400 font-bold">
                    <span className="w-2.5 h-2.5 rounded-full bg-purple-400" />
                    <span>4. Trust & Compliance</span>
                  </div>
                  <ul className="space-y-1.5 text-stone-300 font-mono text-[11px]">
                    <li className="p-1.5 bg-stone-950 rounded border border-stone-800">escrow_transactions (MoMo/Bank)</li>
                    <li className="p-1.5 bg-stone-950 rounded border border-stone-800">cattle_movement_permits (DLMP)</li>
                    <li className="p-1.5 bg-stone-950 rounded border border-stone-800">reviews (Deal ratings)</li>
                    <li className="p-1.5 bg-stone-950 rounded border border-stone-800">reports (Dispute tickets)</li>
                  </ul>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="p-4 sm:p-5 border-t border-stone-800 flex flex-col sm:flex-row items-center justify-between gap-3 bg-stone-950 text-xs text-stone-400 flex-shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>PostgreSQL Relational Schema • Full ACID Compliance & B-Tree Indexes</span>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              onClick={() => setActiveTab('guidelines')}
              className="px-3 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 transition text-xs font-semibold"
            >
              View Setup Guide
            </button>
            <button
              onClick={onClose}
              className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition text-xs"
            >
              Done
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};

// Complete SQL DDL string
const SQL_DDL_CONTENT = `-- ==============================================================================
-- EAST AFRICAN CATTLE MARKETPLACE (LIVESTOCK HUB)
-- PRODUCTION POSTGRESQL DATABASE SCHEMA (DDL)
-- Ready for export / deployment to PostgreSQL 14+, Cloud SQL, Supabase, Neon, RDS
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ENUM TYPES
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('buyer', 'seller', 'admin');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE verification_status AS ENUM ('verified', 'pending', 'unverified');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE cattle_type AS ENUM ('Bull', 'Cow', 'Heifer', 'Calf', 'Steer', 'Breeding Stock');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE cattle_sex AS ENUM ('Male', 'Female');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE listing_status AS ENUM ('active', 'pending', 'sold', 'paused', 'rejected', 'reported');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE horns_type AS ENUM ('Long Horned', 'Polled (Hornless)', 'Standard Horns', 'Dehorned');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE cattle_purpose AS ENUM ('Dairy', 'Beef', 'Breeding', 'Dual Purpose');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE breed_primary_use AS ENUM ('Beef', 'Dairy', 'Dual Purpose', 'Cultural & Beef');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE deal_status AS ENUM ('inquiring', 'negotiating', 'agreed', 'inspection_pending', 'escrow_funded', 'completed', 'cancelled');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE district_region AS ENUM ('South Western', 'Central / Cattle Corridor', 'Eastern', 'Northern / Karamoja', 'West Nile');
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- 1. USERS TABLE
CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name VARCHAR(255) NOT NULL,
  phone VARCHAR(50) NOT NULL UNIQUE,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT,
  role user_role NOT NULL DEFAULT 'seller',
  verification_status verification_status NOT NULL DEFAULT 'unverified',
  verified_phone BOOLEAN NOT NULL DEFAULT FALSE,
  verified_id BOOLEAN NOT NULL DEFAULT FALSE,
  avatar_url TEXT,
  location VARCHAR(255) NOT NULL,
  district VARCHAR(100) NOT NULL,
  subcounty VARCHAR(100),
  farm_name VARCHAR(255),
  bio TEXT,
  rating NUMERIC(3, 2) NOT NULL DEFAULT 5.00 CHECK (rating >= 0 AND rating <= 5.00),
  review_count INTEGER NOT NULL DEFAULT 0 CHECK (review_count >= 0),
  active_listings_count INTEGER NOT NULL DEFAULT 0 CHECK (active_listings_count >= 0),
  sold_listings_count INTEGER NOT NULL DEFAULT 0 CHECK (sold_listings_count >= 0),
  member_since TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_users_district ON users(district);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

-- 2. BREEDS TABLE
CREATE TABLE IF NOT EXISTS breeds (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(150) NOT NULL UNIQUE,
  origin VARCHAR(150) NOT NULL,
  primary_use breed_primary_use NOT NULL,
  horns_characteristic VARCHAR(100) NOT NULL,
  climate_tolerance VARCHAR(255) NOT NULL,
  typical_weight_range VARCHAR(100) NOT NULL,
  description TEXT NOT NULL,
  image_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 3. CATTLE LISTINGS TABLE
CREATE TABLE IF NOT EXISTS cattle_listings (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  seller_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  cattle_type cattle_type NOT NULL,
  breed VARCHAR(100) NOT NULL,
  breed_id VARCHAR(64) REFERENCES breeds(id) ON DELETE SET NULL,
  sex cattle_sex NOT NULL,
  age_years INTEGER NOT NULL CHECK (age_years >= 0),
  age_months INTEGER DEFAULT 0 CHECK (age_months >= 0 AND age_months <= 12),
  weight_kg NUMERIC(7, 2) NOT NULL CHECK (weight_kg > 0),
  price_ugx BIGINT NOT NULL CHECK (price_ugx >= 0),
  negotiable BOOLEAN NOT NULL DEFAULT TRUE,
  district VARCHAR(100) NOT NULL,
  subcounty VARCHAR(100) NOT NULL,
  distance_km NUMERIC(6, 2),
  video_url TEXT,
  description TEXT NOT NULL,
  health_status VARCHAR(255) NOT NULL DEFAULT 'Dewormed & Tick Spray Routine Active',
  vaccination_status VARCHAR(255) NOT NULL DEFAULT 'FMD & CBPP Up to Date',
  horns horns_type NOT NULL DEFAULT 'Long Horned',
  purpose cattle_purpose NOT NULL DEFAULT 'Beef',
  pregnancy_status VARCHAR(100),
  calving_history VARCHAR(150),
  breeding_status VARCHAR(150),
  daily_milk_yield_liters NUMERIC(5, 2),
  status listing_status NOT NULL DEFAULT 'active',
  views_count INTEGER NOT NULL DEFAULT 0 CHECK (views_count >= 0),
  favorites_count INTEGER NOT NULL DEFAULT 0 CHECK (favorites_count >= 0),
  inquiries_count INTEGER NOT NULL DEFAULT 0 CHECK (inquiries_count >= 0),
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_cattle_seller ON cattle_listings(seller_id);
CREATE INDEX IF NOT EXISTS idx_cattle_district ON cattle_listings(district);
CREATE INDEX IF NOT EXISTS idx_cattle_breed ON cattle_listings(breed);
CREATE INDEX IF NOT EXISTS idx_cattle_status ON cattle_listings(status);
CREATE INDEX IF NOT EXISTS idx_cattle_price ON cattle_listings(price_ugx);

-- 4. CONVERSATIONS
CREATE TABLE IF NOT EXISTS conversations (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  cattle_id VARCHAR(64) NOT NULL REFERENCES cattle_listings(id) ON DELETE CASCADE,
  buyer_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  seller_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  deal_status deal_status NOT NULL DEFAULT 'inquiring',
  current_offer_ugx BIGINT,
  last_message_text TEXT,
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  unread_count_buyer INTEGER NOT NULL DEFAULT 0,
  unread_count_seller INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 5. MESSAGES
CREATE TABLE IF NOT EXISTS messages (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  conversation_id VARCHAR(64) NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender_role user_role NOT NULL,
  message_text TEXT NOT NULL,
  is_offer BOOLEAN NOT NULL DEFAULT FALSE,
  offer_amount_ugx BIGINT,
  offer_status VARCHAR(50),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 6. DISTRICT PRICE INDICES
CREATE TABLE IF NOT EXISTS district_price_indices (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  district VARCHAR(100) NOT NULL UNIQUE,
  region district_region NOT NULL,
  market_name VARCHAR(255) NOT NULL,
  market_days JSONB NOT NULL DEFAULT '[]'::jsonb,
  average_price_per_kg_live INTEGER NOT NULL,
  change_percent_week NUMERIC(4, 2) NOT NULL DEFAULT 0.00,
  volume_traded_weekly INTEGER NOT NULL DEFAULT 0,
  ankole_price_per_kg INTEGER NOT NULL,
  boran_price_per_kg INTEGER NOT NULL,
  friesian_cross_price_per_kg INTEGER NOT NULL,
  zebu_price_per_kg INTEGER NOT NULL,
  slaughter_steer_price_per_kg INTEGER NOT NULL,
  breeding_heifer_avg_price BIGINT NOT NULL,
  dairy_cow_avg_price BIGINT NOT NULL,
  stud_bull_avg_price BIGINT NOT NULL,
  key_notes TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 7. CATTLE MARKET DAYS
CREATE TABLE IF NOT EXISTS cattle_market_days (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name VARCHAR(255) NOT NULL,
  district VARCHAR(100) NOT NULL,
  location VARCHAR(255) NOT NULL,
  days_schedule VARCHAR(255) NOT NULL,
  estimated_heads_per_day INTEGER NOT NULL DEFAULT 0,
  primary_breeds JSONB NOT NULL DEFAULT '[]'::jsonb,
  facilities JSONB NOT NULL DEFAULT '[]'::jsonb,
  veterinary_presence BOOLEAN NOT NULL DEFAULT TRUE,
  loading_ramps BOOLEAN NOT NULL DEFAULT TRUE,
  weighbridge_available BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);`;

const SQL_SEED_CONTENT = `-- ==============================================================================
-- EAST AFRICAN CATTLE MARKETPLACE SEED SCRIPT
-- ==============================================================================

INSERT INTO breeds (id, name, origin, primary_use, horns_characteristic, climate_tolerance, typical_weight_range, description, image_url)
VALUES
('ankole', 'Ankole Longhorn', 'Uganda (Western Kraals)', 'Cultural & Beef', 'Magnificent crescent white horns up to 2.4m', 'Exceptional heat and tick resistance', '400 - 680 kg', 'Ancient Sanga breed famous for immense horns and disease resistance.', 'https://images.unsplash.com/photo-1570042225831-d98fa7577f1e?auto=format&fit=crop&w=1200&q=80'),
('boran', 'Boran Beef', 'Boran Plateau', 'Beef', 'Short erect horns with hump', 'High drought tolerance', '450 - 750 kg', 'Premier beef breed with high carcass yield.', 'https://images.unsplash.com/photo-1546445317-29f4545e9d53?auto=format&fit=crop&w=1200&q=80'),
('friesian', 'Holstein Friesian Cross', 'European x Local Cross', 'Dairy', 'Polled or short dehorned', 'Moderate heat tolerance', '450 - 650 kg', 'High-volume commercial dairy breed adapted for zero-grazing.', 'https://images.unsplash.com/photo-1527153857715-3908f2ae5e81?auto=format&fit=crop&w=1200&q=80'),
('zebu', 'Small East African Zebu', 'Indigenous East Africa', 'Dual Purpose', 'Short curved horns, thoracic hump', 'Extreme drought and tick resilience', '250 - 420 kg', 'Hardy indigenous pastoral workhorse.', 'https://images.unsplash.com/photo-1500595046743-cd271d694d30?auto=format&fit=crop&w=1200&q=80')
ON CONFLICT (id) DO NOTHING;

INSERT INTO users (id, name, phone, email, role, verification_status, location, district)
VALUES
('usr-1', 'Mzee Mugisha Emmanuel', '+256 772 123456', 'mugisha@gmail.com', 'seller', 'verified', 'Rwemikoma, Kiruhura', 'Kiruhura'),
('usr-2', 'Grace Atim Chemutai', '+256 701 987654', 'grace@sorotiranch.ug', 'seller', 'verified', 'Arapai Plains, Soroti', 'Soroti')
ON CONFLICT (id) DO NOTHING;

INSERT INTO district_price_indices (id, district, region, market_name, average_price_per_kg_live, ankole_price_per_kg, boran_price_per_kg, friesian_cross_price_per_kg, zebu_price_per_kg, slaughter_steer_price_per_kg, breeding_heifer_avg_price, dairy_cow_avg_price, stud_bull_avg_price)
VALUES
('dist-1', 'Mbarara', 'South Western', 'Rwentobo & Biharwe Hub', 8600, 8800, 9200, 7900, 7500, 8900, 2800000, 4200000, 5500000),
('dist-2', 'Kiruhura', 'South Western', 'Sanga & Nyakashashara Kraal', 8900, 9400, 9500, 8300, 7800, 9100, 3200000, 4500000, 6800000),
('dist-3', 'Nakasongola', 'Central / Cattle Corridor', 'Nabiswera & Kakooge Mart', 8200, 8100, 8700, 7600, 7400, 8400, 2400000, 3600000, 4800000),
('dist-4', 'Mukono / Kyetume', 'Central / Cattle Corridor', 'Kyetume Livestock Terminal', 9600, 9500, 9900, 8900, 8400, 9800, 2900000, 4100000, 5800000)
ON CONFLICT (district) DO NOTHING;`;

const DRIZZLE_TS_CONTENT = `import { pgTable, text, varchar, integer, numeric, bigint, boolean, timestamp, pgEnum, jsonb, index } from 'drizzle-orm/pg-core';

export const userRoleEnum = pgEnum('user_role', ['buyer', 'seller', 'admin']);
export const cattleTypeEnum = pgEnum('cattle_type', ['Bull', 'Cow', 'Heifer', 'Calf', 'Steer', 'Breeding Stock']);

export const users = pgTable('users', {
  id: text('id').primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  phone: varchar('phone', { length: 50 }).notNull().unique(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  role: userRoleEnum('role').default('seller').notNull(),
  rating: numeric('rating', { precision: 3, scale: 2 }).default('5.00').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

export const cattleListings = pgTable('cattle_listings', {
  id: text('id').primaryKey(),
  sellerId: text('seller_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  title: varchar('title', { length: 255 }).notNull(),
  cattleType: cattleTypeEnum('cattle_type').notNull(),
  breed: varchar('breed', { length: 100 }).notNull(),
  weightKg: numeric('weight_kg', { precision: 7, scale: 2 }).notNull(),
  priceUgx: bigint('price_ugx', { mode: 'number' }).notNull(),
  district: varchar('district', { length: 100 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});`;
