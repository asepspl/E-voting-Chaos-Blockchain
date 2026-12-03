"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Cpu,
  MapPin,
  Users,
  TrendingUp,
  Vote,
  Star,
  Loader2,
  Calendar,
  Clock,
  Search,
  AlertCircle,
  XCircle
} from "lucide-react";
import { readContract } from "thirdweb";
import { useActiveAccount } from "thirdweb/react";
import { votingContract, monadChain } from "@/constants/contract";
import { useLanguage } from "@/components/LanguageProvider";
import { useGlobalTheme } from "@/components/ThemeProvider";
import SidebarLayout from "@/components/SidebarLayout";

interface CandidateResult {
  id: number;
  name: string;
  voteCount: number;
  percentage: number;
  photoIPFS: string;
  description: string;
}

interface CategoryResult {
  categoryType: number;
  label: string;
  candidates: CandidateResult[];
  totalVotes: number;
}

interface TpsResult {
  tpsId: number;
  uniqueTPS: string;
  provinsi: string;
  kotaDesa: string;
  kecamatan: string;
  kelurahan: string;
  alamatLengkap: string;
  registeredVoters: number;
  totalVoters: number;
  startTime: number;
  endTime: number;
  categories: CategoryResult[];
}

const CATEGORY_LABELS: Record<number, string> = {
  0: "Calon Presiden & Wakil Presiden",
  1: "Calon Anggota DPR RI / Partai",
  2: "Calon Anggota DPD RI",
  3: "Calon Anggota DPRD Provinsi",
  4: "Calon Anggota DPRD Kabupaten/Kota",
  5: "Calon Gubernur & Wakil Gubernur",
  6: "Calon Bupati & Wakil Bupati",
  7: "Calon Walikota & Wakil Walikota",
  8: "Calon Kepala Desa",
};

export default function TpsControlPage() {
  const account = useActiveAccount();
  const { t, language } = useLanguage();
  const { globalTheme: theme } = useGlobalTheme();
  const isDark = theme === 'dark';
  const colors = {
    divider: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.08)',
    text: isDark ? '#ECECEC' : '#111111',
    textMid: isDark ? '#AAAAAA' : '#3a3a3a',
    textSub: isDark ? '#606060' : '#888888',
    cardBg: isDark ? 'rgba(255, 255, 255, 0.02)' : 'rgba(255, 255, 255, 0.65)',
    cardBorder: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.06)',
    inputBg: isDark ? '#1e293b' : '#ffffff',
    inputBorder: isDark ? '#475569' : '#cbd5e1',
    inputText: isDark ? '#ffffff' : '#0f172a',
    warningBg: isDark ? 'rgba(239, 68, 68, 0.05)' : 'rgba(239, 68, 68, 0.03)',
    warningBorder: isDark ? 'rgba(239, 68, 68, 0.2)' : 'rgba(239, 68, 68, 0.15)',
    warningText: isDark ? '#f87171' : '#dc2626',
    activeTabBg: isDark ? 'rgba(59, 130, 246, 0.15)' : 'rgba(59, 130, 246, 0.08)',
  };

  const bcp47Locale = useMemo(() => {
    switch (language) {
      case "id": return "id-ID";
      case "ms": return "ms-MY";
      case "ko": return "ko-KR";
      case "zh": return "zh-CN";
      case "ar": return "ar-SA";
      default: return "en-US";
    }
  }, [language]);

  const [activeTab, setActiveTab] = useState<"statistik" | "tps">("statistik");
  const [tpsList, setTpsList] = useState<TpsResult[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState("");

  const fetchTpsData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {

      const tpsCountRaw = await readContract({
        contract: votingContract,
        method: "getTpsCount",
        params: [],
      });
      const totalTps = Number(tpsCountRaw);

      if (totalTps === 0) {
        setTpsList([]);
        setIsLoading(false);
        return;
      }

      const ids = Array.from({ length: totalTps }, (_, i) => BigInt(i + 1));
      const loadedTpsList: TpsResult[] = [];

      for (const id of ids) {
        try {
          const info = await readContract({
            contract: votingContract,
            method: "tpsEvents",
            params: [id],
          }) as any;

          const categoryResults: CategoryResult[] = [];
          for (let catType = 0; catType <= 8; catType++) {
            const candidatesRaw = await readContract({
              contract: votingContract,
              method: "getCandidatesByType",
              params: [id, catType],
            }) as any[];

            if (candidatesRaw && candidatesRaw.length > 0) {
              const totalVotes = candidatesRaw.reduce((sum, c) => sum + Number(c.voteCount), 0);
              const mapped: CandidateResult[] = candidatesRaw.map((c) => ({
                id: Number(c.id),
                name: `${c.firstName} ${c.lastName}`.trim(),
                voteCount: Number(c.voteCount),
                percentage: totalVotes > 0 ? Math.round((Number(c.voteCount) / totalVotes) * 1000) / 10 : 0,
                photoIPFS: c.photoIPFS || "",
                description: c.description || "",
              }));

              categoryResults.push({
                categoryType: catType,
                label: CATEGORY_LABELS[catType],
                candidates: mapped.sort((a, b) => b.voteCount - a.voteCount),
                totalVotes,
              });
            }
          }

          loadedTpsList.push({
            tpsId: Number(id),
            uniqueTPS: info[0],
            provinsi: info[2] || "TIDAK DIKETAHUI",
            kotaDesa: info[3] || "TIDAK DIKETAHUI",
            kecamatan: "TIDAK DIKETAHUI",
            kelurahan: "TIDAK DIKETAHUI",
            alamatLengkap: info[4] || "",
            startTime: Number(info[5]),
            endTime: Number(info[6]),
            registeredVoters: Number(info[7]),
            totalVoters: Number(info[8]),
            categories: categoryResults,
          });
        } catch (e) {
          console.error(`Failed to load TPS ${id}:`, e);
        }
      }

      setTpsList(loadedTpsList);
    } catch (e: any) {
      console.error(e);
      setError("Gagal memuat data dari Monad Smart Contract. Pastikan RPC terkoneksi.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTpsData();
  }, [fetchTpsData]);

  const metrics = useMemo(() => {
    const total = tpsList.length;
    const now = Date.now() / 1000;
    const active = tpsList.filter((t) => t.endTime > now).length;
    const stopped = tpsList.filter((t) => t.endTime <= now).length;
    const totalVotes = tpsList.reduce((sum, t) => sum + t.totalVoters, 0);
    const totalDPT = tpsList.reduce((sum, t) => sum + t.registeredVoters, 0);
    const participationPct = totalDPT > 0 ? Math.round((totalVotes / totalDPT) * 1000) / 10 : 0;

    return { total, active, stopped, totalVotes, totalDPT, participationPct };
  }, [tpsList]);

  const aggregatedStats = useMemo(() => {
    const candidateMap = new Map<string, { id: number; name: string; votes: number; photo: string; desc: string }>();
    let totalCatVotes = 0;

    for (const tps of tpsList) {
      const cat = tps.categories.find((c) => c.categoryType === activeCategory);
      if (cat) {
        totalCatVotes += cat.totalVotes;
        for (const cand of cat.candidates) {
          const key = `${cand.id}-${cand.name}`;
          const current = candidateMap.get(key) || {
            id: cand.id,
            name: cand.name,
            votes: 0,
            photo: cand.photoIPFS,
            desc: cand.description
          };
          current.votes += cand.voteCount;
          candidateMap.set(key, current);
        }
      }
    }

    const sortedList = Array.from(candidateMap.values())
      .map((c) => ({
        id: c.id,
        name: c.name,
        voteCount: c.votes,
        photoIPFS: c.photo,
        description: c.desc,
        percentage: totalCatVotes > 0 ? Math.round((c.votes / totalCatVotes) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.voteCount - a.voteCount);

    return {
      candidates: sortedList,
      totalVotes: totalCatVotes,
    };
  }, [tpsList, activeCategory]);

  const filteredTps = useMemo(() => {
    if (!searchQuery) return tpsList;
    const q = searchQuery.toLowerCase();
    return tpsList.filter(
      (t) =>
        t.uniqueTPS.toLowerCase().includes(q) ||
        t.provinsi.toLowerCase().includes(q) ||
        t.kotaDesa.toLowerCase().includes(q) ||
        t.alamatLengkap.toLowerCase().includes(q)
    );
  }, [tpsList, searchQuery]);

  return (
    <SidebarLayout
      title={t.tpsControl}
      headerExtra={
        <div className="flex bg-slate-100 dark:bg-slate-900 p-1.5 rounded-full border border-slate-200 dark:border-slate-800 shrink-0">
          <button
            onClick={() => setActiveTab("statistik")}
            className={`px-6 py-2.5 rounded-full text-sm font-bold transition-all duration-300 ${
              activeTab === "statistik"
                ? "bg-white dark:bg-slate-800 text-blue-600 shadow-md scale-102"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            {t.statisticsTab}
          </button>
          <button
            onClick={() => setActiveTab("tps")}
            className={`px-6 py-2.5 rounded-full text-sm font-bold transition-all duration-300 ${
              activeTab === "tps"
                ? "bg-white dark:bg-slate-800 text-blue-600 shadow-md scale-102"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            {t.tpsListTab}
          </button>
        </div>
      }
    >
      <div className="flex-1 p-6 max-w-[98%] mx-auto w-full" style={{ fontFamily: "'HarmonyOS Sans SC', sans-serif" }}>

      {}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
        {/* Card 1: Total TPS */}
        <div style={{ background: colors.cardBg, border: `1px solid ${colors.cardBorder}`, borderRadius: '16px', padding: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', transition: 'all 0.2s', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.02)' }} className="hover:shadow-md hover:-translate-y-0.5">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 800, color: colors.textSub, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Total TPS</span>
            <span style={{ fontSize: '1.75rem', fontWeight: 900, color: colors.text, lineHeight: 1.2 }}>{metrics.total}</span>
          </div>
          <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: isDark ? 'rgba(59, 130, 246, 0.12)' : 'rgba(59, 130, 246, 0.06)', color: '#3b82f6', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <MapPin size={20} />
          </div>
        </div>

        {/* Card 2: Active TPS */}
        <div style={{ background: colors.cardBg, border: `1px solid ${colors.cardBorder}`, borderRadius: '16px', padding: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', transition: 'all 0.2s', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.02)' }} className="hover:shadow-md hover:-translate-y-0.5">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 800, color: colors.textSub, textTransform: 'uppercase', letterSpacing: '0.08em' }}>{t.activeTpsCount}</span>
            <span style={{ fontSize: '1.75rem', fontWeight: 900, color: colors.text, lineHeight: 1.2 }}>{metrics.active}</span>
          </div>
          <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: isDark ? 'rgba(16, 185, 129, 0.12)' : 'rgba(16, 185, 129, 0.06)', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Clock size={20} />
          </div>
        </div>

        {/* Card 3: Stopped TPS */}
        <div style={{ background: colors.cardBg, border: `1px solid ${colors.cardBorder}`, borderRadius: '16px', padding: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', transition: 'all 0.2s', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.02)' }} className="hover:shadow-md hover:-translate-y-0.5">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 800, color: colors.textSub, textTransform: 'uppercase', letterSpacing: '0.08em' }}>{t.stoppedTpsCount}</span>
            <span style={{ fontSize: '1.75rem', fontWeight: 900, color: colors.text, lineHeight: 1.2 }}>{metrics.stopped}</span>
          </div>
          <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: isDark ? 'rgba(239, 68, 68, 0.12)' : 'rgba(239, 68, 68, 0.06)', color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <XCircle size={20} />
          </div>
        </div>

        {/* Card 4: Total Votes */}
        <div style={{ background: colors.cardBg, border: `1px solid ${colors.cardBorder}`, borderRadius: '16px', padding: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', transition: 'all 0.2s', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.02)' }} className="hover:shadow-md hover:-translate-y-0.5">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', width: '70%' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 800, color: colors.textSub, textTransform: 'uppercase', letterSpacing: '0.08em' }}>{t.totalVotesCast}</span>
            <span style={{ fontSize: '1.75rem', fontWeight: 900, color: colors.text, lineHeight: 1.2 }}>{metrics.totalVotes.toLocaleString(bcp47Locale)}</span>
            {metrics.totalDPT > 0 && (
              <span style={{ fontSize: '0.72rem', color: colors.textSub, fontWeight: 700 }}>
                <span style={{ color: '#10b981', fontWeight: 800 }}>{metrics.participationPct}%</span>
                {" "}dari {metrics.totalDPT.toLocaleString(bcp47Locale)} DPT
              </span>
            )}
          </div>
          <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: isDark ? 'rgba(99, 102, 241, 0.12)' : 'rgba(99, 102, 241, 0.06)', color: '#6366f1', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Vote size={20} />
          </div>
        </div>
      </div>

      {}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <Loader2 className="animate-spin text-blue-600 mb-4" size={40} />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-300">{t.loading}</p>
          <p className="text-xs text-slate-400 mt-2">{t.connectingRpc}</p>
        </div>
      ) : error ? (
        <div className="bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800/40 rounded-2xl p-6 flex gap-4 items-start shadow-sm">
          <AlertCircle className="text-rose-600 shrink-0 mt-0.5" size={24} />
          <div>
            <h3 className="font-extrabold text-rose-800 dark:text-rose-400 text-lg">{t.contractConnectionError}</h3>
            <p className="text-rose-600 dark:text-rose-300 mt-2 text-sm font-medium">{error}</p>
            <button
              onClick={fetchTpsData}
              className="mt-4 px-5 py-2 bg-rose-600 text-white rounded-xl text-sm font-bold transition hover:bg-rose-700 shadow-sm"
            >
              🔄 {t.reloadButton}
            </button>
          </div>
        </div>
      ) : (
        <>
                  {/* 2. STATISTICS VIEW */}
          {activeTab === "statistik" && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-fade-in">
              {/* CATEGORIES SIDEBAR */}
              <div className="lg:col-span-1 flex flex-col gap-3">
                <h3 style={{ fontSize: '0.72rem', fontWeight: 800, color: colors.textSub, textTransform: 'uppercase', letterSpacing: '0.08em', margin: '0 0 0.5rem 0' }}>{t.electionCategory}</h3>
                <div className="flex lg:flex-col overflow-x-auto lg:overflow-x-visible pb-3 lg:pb-0 gap-2 shrink-0 max-w-full">
                  {Object.entries(CATEGORY_LABELS).map(([key, label]) => {
                    const numKey = Number(key);
                    const isSelected = activeCategory === numKey;
                    return (
                      <button
                        key={key}
                        onClick={() => setActiveCategory(numKey)}
                        style={{
                          padding: '0.75rem 1rem',
                          borderRadius: '12px',
                          fontWeight: isSelected ? 700 : 600,
                          fontSize: '0.8125rem',
                          transition: 'all 0.2s',
                          border: `1px solid ${isSelected ? (isDark ? '#3b82f6' : '#2563eb') : colors.cardBorder}`,
                          background: isSelected ? colors.activeTabBg : colors.cardBg,
                          color: isSelected ? (isDark ? '#60a5fa' : '#2563eb') : colors.textMid,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.75rem',
                          textAlign: 'left'
                        }}
                        className="hover:bg-slate-50/50 dark:hover:bg-white/5"
                      >
                        <span className="truncate">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* CANDIDATES RESULTS PANEL */}
              <div style={{ background: colors.cardBg, border: `1px solid ${colors.cardBorder}`, borderRadius: '16px', padding: '2rem', display: 'flex', flexDirection: 'column' }} className="lg:col-span-2">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '1rem', borderBottom: `1px solid ${colors.divider}`, marginBottom: '1.5rem', gap: '0.5rem' }}>
                  <div>
                    <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: colors.text, margin: 0 }}>
                      {CATEGORY_LABELS[activeCategory]}
                    </h3>
                    <p style={{ fontSize: '0.75rem', color: colors.textSub, fontWeight: 700, margin: '0.25rem 0 0 0' }}>
                      {t.nationalRecap} • {t.votesTotalLabel}:{" "}
                      <span style={{ color: '#3b82f6', fontWeight: 800 }}>
                        {aggregatedStats.totalVotes.toLocaleString(bcp47Locale)}
                      </span>
                    </p>
                  </div>
                </div>

                {aggregatedStats.candidates.length === 0 ? (
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '4rem 1rem', textAlign: 'center' }}>
                    <Vote style={{ color: colors.textSub, marginBottom: '1rem', opacity: 0.6 }} size={44} />
                    <p style={{ fontWeight: 700, color: colors.textMid, fontSize: '0.875rem', margin: 0 }}>{t.noRecapData}</p>
                    <p style={{ fontSize: '0.75rem', color: colors.textSub, marginTop: '0.25rem', margin: 0 }}>
                      {t.noRecapDesc}
                    </p>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    {aggregatedStats.candidates.map((c, i) => {
                      const isWinner = i === 0;
                      return (
                        <div
                          key={c.id}
                          style={{
                            background: isDark ? 'rgba(255,255,255,0.01)' : 'rgba(0,0,0,0.01)',
                            border: `1px solid ${colors.divider}`,
                            padding: '1rem 1.25rem',
                            borderRadius: '12px',
                            display: 'flex',
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '1rem',
                            transition: 'transform 0.2s'
                          }}
                          className="flex-col md:flex-row hover:-translate-y-0.5"
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.875rem', flex: 1, width: '100%' }}>
                            {/* Rank Badge */}
                            <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)', border: `1px solid ${colors.divider}`, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              {isWinner ? (
                                <Star size={18} className="text-amber-500 fill-amber-500" />
                              ) : (
                                <span style={{ fontSize: '0.8125rem', fontWeight: 800, color: colors.textSub }}>{i + 1}</span>
                              )}
                            </div>

                            {/* Name + Progress bar */}
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', gap: '0.5rem' }}>
                                <span style={{ fontWeight: 800, fontSize: '0.925rem', color: colors.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {c.name}
                                </span>
                                <span style={{ fontWeight: 800, fontSize: '0.875rem', color: isWinner ? '#3b82f6' : colors.textSub }}>
                                  {c.percentage}%
                                </span>
                              </div>
                              <div style={{ width: '100%', background: isDark ? '#1e293b' : '#e2e8f0', height: '6px', borderRadius: '3px', overflow: 'hidden' }}>
                                <div
                                  style={{
                                    width: `${c.percentage}%`,
                                    background: isWinner ? '#3b82f6' : (isDark ? '#475569' : '#94a3b8'),
                                    height: '100%',
                                    borderRadius: '3px',
                                    transition: 'width 0.5s ease'
                                  }}
                                />
                              </div>
                            </div>
                          </div>

                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', justifyContent: 'center', flexShrink: 0 }} className="self-end md:self-auto pt-2 md:pt-0 border-t md:border-t-0 border-slate-200 dark:border-slate-800 w-full md:w-auto">
                            <span style={{ fontSize: '1.125rem', fontWeight: 900, color: colors.text }}>
                              {c.voteCount.toLocaleString(bcp47Locale)}
                            </span>
                            <span style={{ fontSize: '0.625rem', fontWeight: 800, color: colors.textSub, textTransform: 'uppercase', letterSpacing: '0.08em', marginTop: '0.1rem' }}>
                              {t.votesUnit}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

                  {/* 3. TPS LIST VIEW */}
          {activeTab === "tps" && (
            <div style={{ background: colors.cardBg, border: `1px solid ${colors.cardBorder}`, borderRadius: '16px', padding: '2rem' }} className="animate-fade-in">
              
              {/* Header with Search */}
              <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '1.25rem', borderBottom: `1px solid ${colors.divider}`, marginBottom: '1.5rem', gap: '1rem', flexWrap: 'wrap' }}>
                <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: colors.text, margin: 0 }}>
                  {t.registeredTpsList}
                </h3>
                <div style={{ position: 'relative', width: '100%', maxWidth: '320px' }}>
                  <Search size={16} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: colors.textSub }} />
                  <input
                    type="text"
                    placeholder={t.searchPlaceholder}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    style={{
                      width: '100%',
                      background: colors.inputBg,
                      border: `1px solid ${colors.inputBorder}`,
                      color: colors.inputText,
                      padding: '0.6rem 0.75rem 0.6rem 2.25rem',
                      borderRadius: '10px',
                      fontSize: '0.8125rem',
                      fontWeight: 600,
                      outline: 'none',
                      transition: 'border-color 0.2s'
                    }}
                    className="focus:border-blue-500"
                  />
                </div>
              </div>

              {filteredTps.length === 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '4rem 1rem', textAlign: 'center' }}>
                  <XCircle style={{ color: colors.textSub, marginBottom: '1rem', opacity: 0.6 }} size={44} />
                  <p style={{ fontWeight: 700, color: colors.textMid, fontSize: '0.875rem', margin: 0 }}>{t.noTpsFound}</p>
                  <p style={{ fontSize: '0.75rem', color: colors.textSub, marginTop: '0.25rem', margin: 0 }}>{t.adjustSearchKeywords}</p>
                </div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.8125rem' }}>
                    <thead>
                      <tr style={{ borderBottom: `1px solid ${colors.divider}`, color: colors.textSub, fontWeight: 700 }}>
                        <th style={{ padding: '0.85rem 0.75rem', fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', width: '120px' }}>
                          {t.status}
                        </th>
                        <th style={{ padding: '0.85rem 0.75rem', fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', width: '60px' }}>
                          ID
                        </th>
                        <th style={{ padding: '0.85rem 0.75rem', fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', width: '130px' }}>
                          {t.tpsNumber}
                        </th>
                        <th style={{ padding: '0.85rem 0.75rem', fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', minWidth: '220px', maxWidth: '320px' }}>
                          {t.locationAddress}
                        </th>
                        <th style={{ padding: '0.85rem 0.75rem', fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', width: '180px' }}>
                          {t.electionSchedule}
                        </th>
                        <th style={{ padding: '0.85rem 0.75rem', fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', textAlign: 'right', width: '120px' }}>
                          {t.votesTotalLabel}
                        </th>
                      </tr>
                    </thead>
                    <tbody style={{ color: colors.text }}>
                      {filteredTps.map((tps) => {
                        const startDt = new Date(tps.startTime * 1000);
                        const endDt = new Date(tps.endTime * 1000);
                        const isCompleted = Date.now() / 1000 > tps.endTime;

                        return (
                          <tr
                            key={tps.tpsId}
                            style={{ borderBottom: `1px solid ${colors.divider}`, transition: 'background-color 0.2s' }}
                            className="hover:bg-slate-50/30 dark:hover:bg-white/5"
                          >
                            {/* Status */}
                            <td style={{ padding: '0.85rem 0.75rem' }}>
                              {isCompleted ? (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.25rem 0.6rem', borderRadius: '9999px', fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)', color: colors.textSub, border: `1px solid ${colors.divider}` }}>
                                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: isDark ? '#606060' : '#888888' }} />
                                  {t.statusCompleted}
                                </span>
                              ) : (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.25rem 0.6rem', borderRadius: '9999px', fontSize: '0.68rem', fontWeight: 800, textTransform: 'uppercase', background: isDark ? 'rgba(16,185,129,0.12)' : 'rgba(16,185,129,0.06)', color: '#10b981', border: '1px solid rgba(16,185,129,0.2)' }} className="animate-pulse">
                                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981' }} />
                                  {t.statusActive}
                                </span>
                              )}
                            </td>

                            {/* ID */}
                            <td style={{ padding: '0.85rem 0.75rem', fontWeight: 600, color: colors.textSub }}>
                              #{tps.tpsId}
                            </td>

                            {/* TPS Number */}
                            <td style={{ padding: '0.85rem 0.75rem', fontWeight: 800 }}>
                              {tps.uniqueTPS}
                            </td>

                            {/* Location Address */}
                            <td style={{ padding: '0.85rem 0.75rem', maxWidth: '320px', overflow: 'hidden' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', overflow: 'hidden' }}>
                                <p style={{ fontWeight: 800, fontSize: '0.8125rem', color: colors.text, margin: 0 }}>
                                  {tps.provinsi}
                                </p>
                                <p
                                  style={{
                                    fontSize: '0.75rem',
                                    color: colors.textSub,
                                    margin: 0,
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap'
                                  }}
                                  title={`${tps.kotaDesa} • ${tps.alamatLengkap}`}
                                >
                                  {tps.kotaDesa} • {tps.alamatLengkap}
                                </p>
                              </div>
                            </td>

                            {/* Election Schedule */}
                            <td style={{ padding: '0.85rem 0.75rem' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', fontSize: '0.75rem', color: colors.textMid, fontWeight: 600 }}>
                                <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                  <Calendar size={12} style={{ color: colors.textSub }} />
                                  {startDt.toLocaleDateString(bcp47Locale, {
                                    day: "2-digit",
                                    month: "short",
                                    year: "numeric",
                                  })}
                                </span>
                                <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                  <Clock size={12} style={{ color: colors.textSub }} />
                                  {startDt.toLocaleTimeString(bcp47Locale, {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}{" "}
                                  -{" "}
                                  {endDt.toLocaleTimeString(bcp47Locale, {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                </span>
                              </div>
                            </td>

                            {/* Total Votes */}
                            <td style={{ padding: '0.85rem 0.75rem', textAlign: 'right', fontWeight: 800, fontSize: '0.9rem' }}>
                              {tps.totalVoters.toLocaleString(bcp47Locale)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}       </>
      )}
    </div>
    </SidebarLayout>
  );
}
