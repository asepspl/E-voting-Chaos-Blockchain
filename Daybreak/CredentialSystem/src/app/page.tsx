"use client";

import { useMemo, useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search, SlidersHorizontal, RotateCw, ChevronRight, MapPin,
  ArrowUpDown, Calendar, Clock, CheckCircle2, Loader2, XCircle, Users, X,
  Upload, Database, Lock
} from "lucide-react";
import { useReadContract } from "thirdweb/react";
import { votingContract } from "@/constants/contract";
import SidebarLayout, { useLayoutTheme, glassBox, Theme } from "@/components/SidebarLayout";

interface FilterOptions {
  status: "all" | "active" | "ended";
  sortBy: "date-asc" | "date-desc";
  provinsi?: string;
  kotaDesa?: string;
  city?: string;
  district?: string;
}

function fmtDate(ts: bigint): string {
  const ms = Number(ts) * 1000;
  if (!ms) return "—";
  const d = new Date(ms);
  const date = d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  return `${date}  ${time}`;
}

function generateUniqueCode(id: bigint): string {
  const num = Number(id);

  const m = 1679616;

  const a = 1664525;
  const c = 1013904223;
  const scrambled = (num * a + c) % m;

  return scrambled.toString(36).toUpperCase().padStart(4, "0");
}

export default function DashboardPage() {
  const [filters, setFilters] = useState<FilterOptions>({ status: "all", sortBy: "date-desc" });
  const [tabKey, setTabKey] = useState(0);
  const router = useRouter();

  const handleTabChange = (status: FilterOptions["status"]) => {
    setFilters(prev => ({ ...prev, status }));
    setTabKey(k => k + 1);
  };

  return (
    <SidebarLayout
      title="TPS Overview"
      isDashboard={true}
      headerExtra={(c, t) => (
        <div className="flex gap-2 items-center">
          {(["all", "active", "ended"] as const).map(f => (
            <button key={f} onClick={() => handleTabChange(f)}
              className="px-5 py-2 rounded-full text-[14px] transition-colors duration-200"
              style={{
                background: filters.status === f ? c.sideActiveBg : "transparent",
                color: filters.status === f ? c.sideActiveColor : c.tabInactiveColor,
                fontWeight: filters.status === f ? 500 : 400,
              }}
            >
              {f === "all" ? t.all : f === "active" ? t.active : f === "ended" ? t.ended : ""}
            </button>
          ))}
        </div>
      )}
    >
      <DashboardPageInner filters={filters} tabKey={tabKey} setFilters={setFilters} setTabKey={setTabKey} />
    </SidebarLayout>
  );
}

function DashboardPageInner({ filters, tabKey, setFilters, setTabKey }: {
  filters: FilterOptions; tabKey: number; setFilters: any; setTabKey: any;
}) {
  const router = useRouter();
  const { tokens: c, theme, isSidebarOpen, lang, t } = useLayoutTheme();

  const [visibleCount, setVisibleCount] = useState(20);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showImportWarningModal, setShowImportWarningModal] = useState(false);
  const [warningTpsId, setWarningTpsId] = useState<number | null>(null);
  const [warningTpsCode, setWarningTpsCode] = useState<string | null>(null);

  const modalTranslations: Record<string, {
    title: string;
    sub: string;
    question: string;
    step1: string;
    step2: string;
    step3: string;
    step4: string;
    footer: string;
    close: string;
  }> = {
    id: {
      title: "Daftar Pemilih (DPT) Belum Diimpor",
      sub: "TPS ini belum menerima data DPT terenkripsi dari RegistrySystem KPU.",
      question: "Bagaimana cara sinkronisasi data?",
      step1: "Buka aplikasi RegistrySystem KPU lalu masuk ke Settings.",
      step2: "Pilih menu/tab Whitelist Data (Import Whitelist).",
      step3: "Pilih TPS yang sesuai, lalu masukkan Password Dekripsi DPT.",
      step4: "Unggah dan import file tpsid.enc milik TPS #{n} (#{code}).",
      footer: "Setelah selesai diimport, status TPS di Dashboard ini akan berubah menjadi centang hijau ✓ dan siap digunakan untuk pencoblosan.",
      close: "Tutup"
    },
    ms: {
      title: "Daftar Pemilih (DPT) Belum Diimport",
      sub: "TPS ini belum menerima data DPT yang disulitkan dari RegistrySystem KPU.",
      question: "Bagaimana cara menyinkronkan data?",
      step1: "Buka aplikasi RegistrySystem KPU lalu pergi ke Settings.",
      step2: "Pilih menu/tab Whitelist Data (Import Whitelist).",
      step3: "Pilih TPS yang sesuai, lalu masukkan Kata Laluan Dekripsi DPT.",
      step4: "Muat naik dan import fail tpsid.enc milik TPS #{n} (#{code}).",
      footer: "Selepas selesai diimport, status TPS di Papan Pemuka ini akan bertukar menjadi tanda rahan hijau ✓ dan sedia digunakan untuk pengundian.",
      close: "Tutup"
    },
    en: {
      title: "Voter List (DPT) Not Imported",
      sub: "This TPS has not received encrypted voter list (DPT) data from KPU RegistrySystem.",
      question: "How to synchronize data?",
      step1: "Open KPU RegistrySystem app and go to Settings.",
      step2: "Select the Whitelist Data tab (Import Whitelist).",
      step3: "Select the corresponding TPS, then enter the DPT Decryption Password.",
      step4: "Upload and import the tpsid.enc file belonging to TPS #{n} (#{code}).",
      footer: "Once imported, this TPS status on the Dashboard will turn into a green check ✓ and be ready for voting.",
      close: "Close"
    },
    zh: {
      title: "选民名册 (DPT) 尚未导入",
      sub: "此投票站尚未从 KPU RegistrySystem 接收加密的选民名册 (DPT) 数据。",
      question: "如何同步数据？",
      step1: "打开 KPU RegistrySystem 应用程序并进入 Settings（设置）。",
      step2: "选择 Whitelist Data（白名单数据）或 Import Whitelist 标签页。",
      step3: "选择相应的投票站 (TPS)，然后输入 DPT 解密密码。",
      step4: "上传并导入属于投票站 #{n} (#{code}) 的 tpsid.enc 文件。",
      footer: "导入完成后，此仪表板上的投票站状态将变为绿色勾号 ✓，并准备好进行投票。",
      close: "关闭"
    },
    ko: {
      title: "유권자 명부 (DPT) 가 가져오지 않았습니다",
      sub: "이 TPS는 KPU RegistrySystem으로부터 암호화된 유권자 명부 (DPT) 데이터를 수신하지 못했습니다.",
      question: "데이터를 동기화하는 방법은 무엇입니까?",
      step1: "KPU RegistrySystem 앱을 열고 Settings(설정)로 이동합니다.",
      step2: "Whitelist Data (Import Whitelist) 메뉴/탭을 선택합니다.",
      step3: "해당 TPS를 선택한 다음 DPT 복호화 비밀번호를 입력합니다.",
      step4: "TPS #{n} (#{code})에 속한 tpsid.enc 파일을 업로드하고 가져옵니다.",
      footer: "가져오기가 완료되면 이 대시보드의 TPS 상태가 녹색 체크 표시 ✓로 변경되고 투표할 준비가 됩니다.",
      close: "닫기"
    },
    ja: {
      title: "有権者名簿 (DPT) がインポートされていません",
      sub: "この投票所は KPU RegistrySystem から暗号化された有権者名簿 (DPT) データを受信していません。",
      question: "データを同期する方法は？",
      step1: "KPU RegistrySystem アプリを開き、Settings（設定）に移動します。",
      step2: "Whitelist Data（インポート・ホワイトリスト）メニュー/タブを選択します。",
      step3: "該当する投票所 (TPS) を選択し、DPT 復号パスワードを入力します。",
      step4: "投票所 #{n} (#{code}) に属する tpsid.enc ファイルをアップロードしてインポートします。",
      footer: "インポートが完了すると、このダッシュボード of 投票所ステータスが緑色のチェックマーク ✓ に変わり、投票の準備が整います。",
      close: "閉じる"
    },
    ar: {
      title: "لم يتم استيراد قائمة الناخبين (DPT)",
      sub: "لم يتلقَ مركز الاقتراع هذا بيانات قائمة الناخبين المشفرة (DPT) من نظام سجل المفوضية (RegistrySystem).",
      question: "كيفية مزامنة البيانات؟",
      step1: "افتح تطبيق نظام سجل المفوضية KPU ثم انتقل إلى الإعدادات (Settings).",
      step2: "اختر قائمة/علامة تبويب بيانات القائمة البيضاء (Import Whitelist).",
      step3: "اختر مركز الاقتراع (TPS) المناسب، ثم أدخل كلمة مرور فك تشفير قائمة الناخبين (DPT).",
      step4: "قم بتحميل واستيراد ملف tpsid.enc الخاص بمركز الاقتراع #{n} (#{code}).",
      footer: "بمجرد الاستيراد، ستتحول حالة مركز الاقتراع على لوحة القيادة هذه إلى علامة صح خضراء ✓ وتصبح جاهزة للتصويت.",
      close: "إغلاق"
    }
  };

  const mt = modalTranslations[lang] || modalTranslations['en'];

  const handleTpsClick = async (id: number, code: string) => {
    try {
      const res = await fetch(`/api/tps/${id}/whitelist-status`);
      const data = await res.json();
      if (data.success && data.imported) {
        router.push(`/voting/${code}`);
      } else {
        setWarningTpsId(id);
        setShowImportWarningModal(true);
      }
    } catch (err) {
      console.error("Gagal memeriksa status whitelist:", err);
      router.push(`/voting/${code}`);
    }
  };
  const [searchQuery, setSearchQuery] = useState("");
  const [tempSearch, setTempSearch] = useState("");
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchDone, setSearchDone] = useState(false);
  const [resultCount, setResultCount] = useState(0);

  const countRef = useRef(0);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [provinces, setProvinces] = useState<any[]>([]);
  const [cities, setCities] = useState<any[]>([]);
  const [districts, setDistricts] = useState<any[]>([]);
  const [villages, setVillages] = useState<any[]>([]);

  const [selProvId, setSelProvId] = useState("");
  const [selCityId, setSelCityId] = useState("");
  const [selDistId, setSelDistId] = useState("");

  useEffect(() => {
    fetch("https://www.emsifa.com/api-wilayah-indonesia/api/provinces.json")
      .then(r => r.json()).then(setProvinces).catch(() => { });
  }, []);

  useEffect(() => {
    if (!selProvId) { setCities([]); setDistricts([]); setVillages([]); return; }
    fetch(`https://www.emsifa.com/api-wilayah-indonesia/api/regencies/${selProvId}.json`)
      .then(r => r.json()).then(setCities).catch(() => { });
  }, [selProvId]);

  useEffect(() => {
    if (!selCityId) { setDistricts([]); setVillages([]); return; }
    fetch(`https://www.emsifa.com/api-wilayah-indonesia/api/districts/${selCityId}.json`)
      .then(r => r.json()).then(setDistricts).catch(() => { });
  }, [selCityId]);

  useEffect(() => {
    if (!selDistId) { setVillages([]); return; }
    fetch(`https://www.emsifa.com/api-wilayah-indonesia/api/villages/${selDistId}.json`)
      .then(r => r.json()).then(setVillages).catch(() => { });
  }, [selDistId]);

  useEffect(() => {
    countRef.current = 0;
    setResultCount(0);
    setSearchDone(false);
  }, [searchQuery, filters]);

  const onItemMatch = useCallback(() => {
    countRef.current += 1;
    const n = countRef.current;
    setTimeout(() => setResultCount(n), 0);
  }, []);

  const handleSearch = async () => {
    const q = tempSearch.trim();
    setSearchQuery("");
    setSearchDone(false);
    setResultCount(0);
    countRef.current = 0;

    if (!q) return;

    setIsSearching(true);
    await new Promise(r => setTimeout(r, 700));
    setSearchQuery(q);
    setIsSearching(false);
    setSearchDone(true);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => setSearchDone(false), 4500);
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => { setVisibleCount(v => v + 20); setIsRefreshing(false); }, 1200);
  };

  const { data: eventCount, isLoading: isCountLoading } = useReadContract({
    contract: votingContract,
    method: "getTpsCount",
    params: [] as [],
  });

  const totalEvents = Number(eventCount || 0);
  const hasMore = visibleCount < totalEvents;

  const eventIds = useMemo(() => {
    if (!eventCount) return [];
    const count = Math.min(visibleCount, totalEvents);
    return filters.sortBy === "date-desc"
      ? Array.from({ length: count }, (_, i) => BigInt(totalEvents - i))
      : Array.from({ length: count }, (_, i) => BigInt(i + 1));
  }, [eventCount, visibleCount, totalEvents, filters.sortBy]);

  const [loadingTimedOut, setLoadingTimedOut] = useState(false);

  useEffect(() => {
    if (!isCountLoading) {
      setLoadingTimedOut(false);
      return;
    }
    const timer = setTimeout(() => setLoadingTimedOut(true), 8000);
    return () => clearTimeout(timer);
  }, [isCountLoading]);

  const showSkeleton = isCountLoading && !loadingTimedOut;

  return (
    <>
      <div className="grid gap-4 px-5 mb-3 text-[11px] uppercase tracking-widest font-sans"
        style={{
          gridTemplateColumns: "18px 72px 120px 1fr 180px 180px 90px 70px 40px",
          color: c.colHeader, fontWeight: 500,
        }}
      >
        <span /><span>Status</span><span>{t.tpsId}</span><span>{t.address}</span>
        <span>{t.start}</span><span>{t.end}</span><span>{t.votes}</span><span className="text-center">Data</span><span />
      </div>
      <div className="h-px mb-1" style={{ background: c.divider }} />

      {showSkeleton ? (
        <div className="space-y-2 mt-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-[56px] animate-pulse rounded-2xl" style={{ background: c.skeleton }} />
          ))}
        </div>
      ) : loadingTimedOut ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4 opacity-70">
          <p className="text-sm" style={{ color: c.textSub }}>Gagal memuat data. Periksa koneksi atau RPC.</p>
          <button
            onClick={() => { setLoadingTimedOut(false); window.location.reload(); }}
            className="px-4 py-2 rounded-xl text-xs font-semibold"
            style={{ background: c.sideActiveBg, color: c.sideActiveColor }}
          >
            Coba Lagi
          </button>
        </div>
      ) : (
        <AnimatePresence mode="wait">
          <motion.div key={`list-${tabKey}`} className="space-y-0.5 mt-1">
            {eventIds.map((id, idx) => (
              <TPSListItem
                key={id.toString()} id={id} index={idx}
                searchQuery={searchQuery} filters={filters}
                onClick={(code) => handleTpsClick(Number(id), code)}
                onMatch={onItemMatch}
              />
            ))}
          </motion.div>
        </AnimatePresence>
      )}

      {hasMore && !searchQuery && (
        <div className="flex justify-center mt-10">
          <button onClick={handleRefresh} disabled={isRefreshing}
            className="flex items-center gap-2 px-6 py-3 rounded-2xl text-[13px] transition-all disabled:opacity-50"
            style={{ background: c.loadMoreBg, color: c.loadMoreColor, border: `1px solid ${c.loadMoreBorder}`, fontWeight: 400 }}
          >
            <motion.div animate={isRefreshing ? { rotate: 360 } : { rotate: 0 }}
              transition={{ duration: 1, repeat: isRefreshing ? Infinity : 0, ease: "linear" }}>
              <RotateCw size={14} />
            </motion.div>
            {isRefreshing ? t.loading : t.loadMore}
          </button>
        </div>
      )}

      { }
      <div className="fixed z-[100] transition-all duration-300"
        style={{
          bottom: 52,
          left: isSidebarOpen ? "calc(72px + 240px + 50%)" : "calc(72px + 50%)",
          transform: "translateX(-50%)",
          width: "min(500px, calc(100vw - 160px))",
        }}
      >
        <div className="rounded-[22px] px-5 py-4"
          style={{ ...glassBox(c.searchBg, c.searchBorder), boxShadow: "0 8px 48px rgba(0,0,0,0.16)" }}
        >
          <div className="flex items-center gap-3 mb-3">
            <Search size={15} style={{ color: c.textSub, flexShrink: 0 }} />
            <input
              type="text"
              placeholder={t.searchPlaceholder}
              className="bg-transparent border-none outline-none w-full text-[13px]"
              style={{ color: c.text, fontFamily: "'HarmonyOS Sans SC',sans-serif", fontWeight: 400 }}
              value={tempSearch}
              onChange={e => setTempSearch(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handleSearch()}
            />
            <button onClick={handleSearch}
              className="flex-shrink-0 px-3 py-1.5 rounded-xl text-[12px] transition-all"
              style={{ background: theme === "dark" ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.07)", color: c.text, fontWeight: 500 }}
            >
              {lang === "id" || lang === "ms" ? "Cari" : lang === "en" ? "Search" : lang === "zh" ? "搜索" : lang === "ko" ? "검색" : lang === "ja" ? "検索" : lang === "ar" ? "بحث" : "Search"}
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button onClick={() => setShowFilterModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] transition-all"
              style={{ background: c.filterBtnBg, color: c.filterBtnColor, fontWeight: 400 }}
            >
              <SlidersHorizontal size={11} /> {t.filterSort}
            </button>

            <AnimatePresence mode="wait">
              {isSearching && (
                <motion.div key="s" initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }}
                  className="flex items-center gap-1.5">
                  <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: "linear" }}>
                    <Loader2 size={13} style={{ color: "#60a5fa" }} />
                  </motion.div>
                  <span className="text-[12px]" style={{ color: "#60a5fa" }}>{t.searchingTps}</span>
                </motion.div>
              )}
              {searchDone && !isSearching && searchQuery && resultCount > 0 && (
                <motion.div key="found" initial={{ opacity: 0, scale: 0.88 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
                  className="flex items-center gap-1.5">
                  <CheckCircle2 size={13} style={{ color: "#34d399" }} />
                  <span className="text-[12px]" style={{ color: "#34d399" }}>{t.foundTps.replace("{n}", String(resultCount))}</span>
                </motion.div>
              )}
              {searchDone && !isSearching && searchQuery && resultCount === 0 && (
                <motion.div key="nf" initial={{ opacity: 0, scale: 0.88 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
                  className="flex items-center gap-1.5">
                  <XCircle size={13} style={{ color: "#f87171" }} />
                  <span className="text-[12px]" style={{ color: "#f87171" }}>{t.tpsNotFound}</span>
                </motion.div>
              )}
            </AnimatePresence>

            {filters.status !== "all" && (
              <span className="px-2.5 py-1 rounded-full text-[11px]"
                style={{ background: c.badgeBg, color: c.badgeColor, fontWeight: 400 }}>
                {filters.status === "active" ? `● ${t.active}` : `● ${t.ended}`}
              </span>
            )}
            {filters.sortBy !== "date-desc" && (
              <span className="px-2.5 py-1 rounded-full text-[11px]"
                style={{ background: c.filterBtnBg, color: c.filterBtnColor, fontWeight: 400 }}>
                {t.oldest}
              </span>
            )}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {showFilterModal && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-6">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/35 backdrop-blur-md"
              onClick={() => setShowFilterModal(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 14 }}
              className="relative rounded-[26px] p-7 w-full max-w-sm"
              style={{ ...glassBox(c.modalBg, c.modalBorder), boxShadow: "0 24px 64px rgba(0,0,0,0.25)" }}
            >
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-[18px] flex items-center gap-2" style={{ color: c.text, fontWeight: 500 }}>
                  <SlidersHorizontal size={18} style={{ color: c.textSub }} /> {t.filterSort}
                </h2>
                <button onClick={() => setShowFilterModal(false)} className="p-2 rounded-xl" style={{ color: c.iconColor }}>
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-5">
                <div>
                  <label className="text-[11px] uppercase tracking-widest mb-2.5 flex items-center gap-1.5"
                    style={{ color: c.textSub, fontWeight: 500 }}>
                    <ArrowUpDown size={11} /> {t.sortByDate}
                  </label>
                  <div className="flex gap-2">
                    {(["date-desc", "date-asc"] as const).map(v => (
                      <button key={v} onClick={() => setFilters((f: any) => ({ ...f, sortBy: v }))}
                        className="flex-1 py-2.5 px-3 rounded-xl border text-[13px] transition-all"
                        style={{
                          background: filters.sortBy === v ? c.filterActiveBg : c.filterInactiveBg,
                          color: filters.sortBy === v ? c.filterActiveColor : c.filterInactiveColor,
                          borderColor: filters.sortBy === v ? c.filterActiveBorder : c.filterInactiveBorder,
                          fontWeight: 400,
                        }}
                      >
                        {v === "date-desc" ? t.newest : t.oldest}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[11px] uppercase tracking-widest mb-2.5 flex items-center gap-1.5"
                    style={{ color: c.textSub, fontWeight: 500 }}>
                    <Calendar size={11} /> {t.tpsStatus}
                  </label>
                  <div className="flex gap-2">
                    {([
                      { v: "all", l: t.all, dot: null },
                      { v: "active", l: t.active, dot: "green" },
                      { v: "ended", l: t.ended, dot: "red" },
                    ] as const).map(opt => (
                      <button key={opt.v} onClick={() => setFilters((f: any) => ({ ...f, status: opt.v }))}
                        className="flex-1 py-2.5 px-3 rounded-xl border text-[13px] transition-all flex items-center justify-center gap-1.5"
                        style={{
                          background: filters.status === opt.v ? c.filterActiveBg : c.filterInactiveBg,
                          color: filters.status === opt.v ? c.filterActiveColor : c.filterInactiveColor,
                          borderColor: filters.status === opt.v ? c.filterActiveBorder : c.filterInactiveBorder,
                          fontWeight: 400,
                        }}
                      >
                        {opt.dot && <span className={`w-1.5 h-1.5 rounded-full ${opt.dot === "green" ? "bg-green-400" : "bg-red-400"}`} />}
                        {opt.l}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="h-px my-1" style={{ background: c.divider }} />

                <div>
                  <label className="text-[11px] uppercase tracking-widest mb-2.5 flex items-center gap-1.5"
                    style={{ color: c.textSub, fontWeight: 500 }}>
                    <MapPin size={11} /> {t.filterRegion}
                  </label>
                  <div className="space-y-2 max-h-[180px] overflow-y-auto pr-1 select-container">
                    <select
                      value={selProvId}
                      onChange={e => {
                        const sel = provinces.find(p => p.id === e.target.value);
                        setSelProvId(e.target.value);
                        setSelCityId(""); setSelDistId("");
                        setFilters((f: any) => ({
                          ...f,
                          provinsi: sel?.name ?? "",
                          city: "", district: "", kotaDesa: ""
                        }));
                      }}
                      className="w-full p-2.5 rounded-xl border text-[13px] bg-transparent outline-none cursor-pointer appearance-none"
                      style={{ borderColor: c.filterInactiveBorder, color: c.text }}
                    >
                      <option value="" style={{ background: c.modalBg }}>{t.selectProvince}</option>
                      {provinces.map((p: any) => (
                        <option key={p.id} value={p.id} style={{ background: c.modalBg }}>{p.name}</option>
                      ))}
                    </select>

                    <select
                      value={selCityId}
                      onChange={e => {
                        const sel = cities.find(c => c.id === e.target.value);
                        setSelCityId(e.target.value);
                        setSelDistId("");
                        setFilters((f: any) => ({
                          ...f,
                          city: sel?.name ?? "",
                          district: "", kotaDesa: ""
                        }));
                      }}
                      disabled={!selProvId}
                      className="w-full p-2.5 rounded-xl border text-[13px] bg-transparent outline-none cursor-pointer appearance-none disabled:opacity-40"
                      style={{ borderColor: c.filterInactiveBorder, color: c.text }}
                    >
                      <option value="" style={{ background: c.modalBg }}>{t.selectCity}</option>
                      {cities.map((cOption: any) => (
                        <option key={cOption.id} value={cOption.id} style={{ background: c.modalBg }}>{cOption.name}</option>
                      ))}
                    </select>

                    <select
                      value={selDistId}
                      onChange={e => {
                        const sel = districts.find(d => d.id === e.target.value);
                        setSelDistId(e.target.value);
                        setFilters((f: any) => ({
                          ...f,
                          district: sel?.name ?? "",
                          kotaDesa: ""
                        }));
                      }}
                      disabled={!selCityId}
                      className="w-full p-2.5 rounded-xl border text-[13px] bg-transparent outline-none cursor-pointer appearance-none disabled:opacity-40"
                      style={{ borderColor: c.filterInactiveBorder, color: c.text }}
                    >
                      <option value="" style={{ background: c.modalBg }}>{t.selectDistrict}</option>
                      {districts.map((dOption: any) => (
                        <option key={dOption.id} value={dOption.id} style={{ background: c.modalBg }}>{dOption.name}</option>
                      ))}
                    </select>

                    <select
                      value={filters.kotaDesa || ""}
                      onChange={e => {
                        setFilters((f: any) => ({ ...f, kotaDesa: e.target.value }));
                      }}
                      disabled={!selDistId}
                      className="w-full p-2.5 rounded-xl border text-[13px] bg-transparent outline-none cursor-pointer appearance-none disabled:opacity-40"
                      style={{ borderColor: c.filterInactiveBorder, color: c.text }}
                    >
                      <option value="" style={{ background: c.modalBg }}>{t.selectVillage}</option>
                      {villages.map((vOption: any) => (
                        <option key={vOption.id} value={vOption.name} style={{ background: c.modalBg }}>{vOption.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex gap-2 mt-6">
                <button onClick={() => {
                  setFilters({ status: "all", sortBy: "date-desc" });
                  setSelProvId(""); setSelCityId(""); setSelDistId("");
                  setTabKey((k: number) => k + 1);
                }}
                  className="flex-1 py-2.5 rounded-xl text-[13px] transition-all"
                  style={{ background: c.resetBg, color: c.resetColor, fontWeight: 400 }}>
                  {t.reset}
                </button>
                <button onClick={() => setShowFilterModal(false)}
                  className="flex-1 py-2.5 rounded-xl text-[13px] transition-all"
                  style={{ background: c.applyBg, color: c.applyColor, fontWeight: 500 }}>
                  {t.apply}
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {showImportWarningModal && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-6">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/45 backdrop-blur-md"
              onClick={() => setShowImportWarningModal(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 14 }}
              className="relative rounded-[26px] p-7 w-full max-w-md border overflow-hidden"
              style={{ ...glassBox(c.modalBg, c.modalBorder), boxShadow: "0 24px 64px rgba(0,0,0,0.22)" }}
            >
              {/* Header */}
              <div className="flex items-start gap-4 mb-6" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
                <div className="p-3 rounded-2xl bg-amber-500/10 text-amber-500 border border-amber-500/20 flex-shrink-0">
                  <Database size={22} />
                </div>
                <div>
                  <h2 className="text-[17px] font-bold leading-snug" style={{ color: c.text }}>
                    {mt.title}
                  </h2>
                  <p className="text-xs mt-1.5 leading-relaxed" style={{ color: c.text, opacity: 0.45 }}>
                    {mt.sub}
                  </p>
                </div>
              </div>

              {/* Instructions */}
              <div
                className="space-y-3.5 rounded-2xl p-5 mb-6 text-xs"
                style={{
                  background: theme === 'dark' ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
                  border: `1px solid ${theme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)'}`
                }}
              >
                <p className="font-semibold" style={{ color: c.text, opacity: 0.85 }} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
                  {mt.question}
                </p>
                <ol className="space-y-3 list-none pl-0" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
                  <li className="flex gap-2.5">
                    <span className="text-violet-400 dark:text-violet-400 font-bold">1.</span>
                    <span style={{ color: c.text, opacity: 0.75 }}>
                      {mt.step1}
                    </span>
                  </li>
                  <li className="flex gap-2.5">
                    <span className="text-violet-400 dark:text-violet-400 font-bold">2.</span>
                    <span style={{ color: c.text, opacity: 0.75 }}>
                      {mt.step2}
                    </span>
                  </li>
                  <li className="flex gap-2.5">
                    <span className="text-violet-400 dark:text-violet-400 font-bold">3.</span>
                    <span style={{ color: c.text, opacity: 0.75 }}>
                      {mt.step3}
                    </span>
                  </li>
                  <li className="flex gap-2.5">
                    <span className="text-violet-400 dark:text-violet-400 font-bold">4.</span>
                    <span style={{ color: c.text, opacity: 0.75 }}>
                      {mt.step4.replace('#{n}', warningTpsId ? String(warningTpsId) : '').replace('#{code}', warningTpsCode || '')}
                    </span>
                  </li>
                </ol>
                <div className="h-px my-3.5" style={{ background: theme === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)' }} />
                <p className="text-[11px] leading-normal" style={{ color: c.text, opacity: 0.45 }} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
                  {mt.footer}
                </p>
              </div>

              {/* Close Button Only */}
              <div className="flex justify-center mt-2">
                <button
                  onClick={() => setShowImportWarningModal(false)}
                  className="w-full py-3 rounded-xl text-[13px] font-semibold transition-all hover:opacity-90 active:scale-[0.98]"
                  style={{ background: c.resetBg, color: c.resetColor }}
                >
                  {mt.close}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </>
  );
}

function TPSListItem({ id, index, searchQuery, filters, onClick, onMatch }: {
  id: bigint; index: number; searchQuery: string;
  filters: FilterOptions;
  onClick: (code: string) => void; onMatch: () => void;
}) {
  const { tokens: c, t } = useLayoutTheme();
  const cardRef = useRef<HTMLDivElement>(null);
  const [isHover, setIsHover] = useState(false);
  const [glowPos, setGlowPos] = useState({ x: 0, y: 0 });
  const [, tick] = useState(0);

  const hueRef = useRef(Math.random() * 360);
  const colorRef = useRef(`hsl(${hueRef.current},100%,60%)`);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const notified = useRef(false);

  const [whitelistStatus, setWhitelistStatus] = useState<{ imported: boolean; voterCount: number } | null>(null);

  useEffect(() => {
    let isMounted = true;
    fetch(`/api/tps/${id}/whitelist-status`)
      .then(res => res.json())
      .then(data => {
        if (isMounted && data.success) {
          setWhitelistStatus({ imported: data.imported, voterCount: data.voterCount });
        }
      })
      .catch(err => console.error(err));
    return () => { isMounted = false; };
  }, [id]);

  useEffect(() => { notified.current = false; }, [searchQuery]);

  const startCycle = useCallback(() => {
    timerRef.current = setInterval(() => {
      hueRef.current = (hueRef.current + 137.508) % 360;
      colorRef.current = `hsl(${hueRef.current.toFixed(0)},100%,62%)`;
      tick(n => n + 1);
    }, 320);
  }, []);

  const stopCycle = useCallback(() => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
  }, []);

  useEffect(() => () => stopCycle(), [stopCycle]);

  const { data: tpsRaw, isLoading } = useReadContract({
    contract: votingContract,
    method: "tpsEvents",
    params: [id] as [bigint],
  });

  const [expired, setExpired] = useState(false);

  const d = tpsRaw ? {
    uniqueTPS: String((tpsRaw as any)[0] ?? ""),
    merkleRoot: String((tpsRaw as any)[1] ?? ""),
    provinsi: String((tpsRaw as any)[2] ?? ""),
    kotaDesa: String((tpsRaw as any)[3] ?? ""),
    alamatLengkap: String((tpsRaw as any)[4] ?? ""),
    startTime: (tpsRaw as any)[5] as bigint,
    endTime: (tpsRaw as any)[6] as bigint,
    registeredVoters: (tpsRaw as any)[7] as bigint,
    totalVoters: (tpsRaw as any)[8] as bigint,
  } : null;

  useEffect(() => {
    if (d?.endTime) setExpired(
      Math.floor(Date.now() / 1000) >= Number(d.endTime) &&
      Number(d.endTime) > 0
    );
  }, [d?.endTime]);

  if (isLoading || !d) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
        transition={{ delay: Math.min(index * 0.04, 0.4), duration: 0.16 }}
        className="h-[52px] animate-pulse rounded-2xl" style={{ background: c.skeleton }}
      />
    );
  }

  const now = Math.floor(Date.now() / 1000);
  const isPending = Number(d.startTime) > now;
  const isActive = !expired && Number(d.startTime) <= now && !isPending;

  let noTps = `TPS-${String(id).padStart(3, "0")}`;
  let cleanAlamatLengkap = d.alamatLengkap;
  if (d.alamatLengkap.startsWith("[TPS")) {
    const tpsRegex = /^\[TPS[- #]?([^\]]+)\]\s*(.*)/;
    const match = d.alamatLengkap.match(tpsRegex);
    if (match) {
      noTps = `TPS ${match[1]}`;
      cleanAlamatLengkap = match[2];
    }
  }

  const rawParts = [cleanAlamatLengkap, d.kotaDesa, d.provinsi];
  const allWords = rawParts.flatMap(p => p ? p.split(", ") : []);
  const uniqueParts = Array.from(new Set(allWords.map(w => w.trim())));
  const alamat = uniqueParts.filter(Boolean).join(", ");
  const code = d.uniqueTPS;

  if (filters.status === "active" && !isActive) return null;
  if (filters.status === "ended" && (isActive || isPending)) return null;

  if (filters.provinsi && d.provinsi.toLowerCase().trim() !== filters.provinsi.toLowerCase().trim()) return null;
  if (filters.kotaDesa && d.kotaDesa.toLowerCase().trim() !== filters.kotaDesa.toLowerCase().trim()) return null;

  if (filters.city && !alamat.toLowerCase().includes(filters.city.toLowerCase().trim())) return null;
  if (filters.district && !alamat.toLowerCase().includes(filters.district.toLowerCase().trim())) return null;

  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    const ok = alamat.toLowerCase().includes(q) || code.toLowerCase().includes(q) || noTps.toLowerCase().includes(q);
    if (!ok) return null;
    if (!notified.current) {
      notified.current = true;
      setTimeout(() => onMatch(), 0);
    }
  }

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const r = cardRef.current.getBoundingClientRect();
    setGlowPos({ x: e.clientX - r.left, y: e.clientY - r.top });
  };

  return (
    <motion.div
      ref={cardRef}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -5 }}
      transition={{ delay: Math.min(index * 0.05, 0.7), duration: 0.18, ease: "easeOut" }}
      onClick={() => onClick(code)}
      onMouseEnter={() => { setIsHover(true); startCycle(); }}
      onMouseLeave={() => { setIsHover(false); stopCycle(); }}
      onMouseMove={handleMouseMove}
      className="group relative overflow-hidden grid items-center px-5 py-[14px] rounded-2xl cursor-pointer"
      style={{
        gridTemplateColumns: "18px 72px 120px 1fr 180px 180px 90px 70px 40px",
        gap: "16px",
        background: isHover ? c.rowHoverBg : "transparent",
        border: `1px solid ${isHover ? c.rowHoverBorder : "transparent"}`,
        boxShadow: isHover ? c.rowHoverShadow : "none",
        transition: "background 0.15s, border 0.15s, box-shadow 0.15s",
        fontFamily: "'HarmonyOS Sans SC',sans-serif",
      }}
    >
      { }
      {isHover && (
        <div className="absolute pointer-events-none z-0" style={{
          left: glowPos.x, top: glowPos.y,
          width: 320, height: 320,
          transform: "translate(-50%,-50%)",
          background: `radial-gradient(circle,${colorRef.current}2a 0%,${colorRef.current}0d 40%,transparent 70%)`,
          filter: "blur(2px)",
        }} />
      )}

      { }
      <div className="relative z-10 flex items-center justify-center">
        {isPending ? (
          <div className="relative flex items-center justify-center">
            <span className="absolute w-4 h-4 rounded-full bg-amber-400/25 animate-ping" />
            <span className="relative w-2.5 h-2.5 rounded-full bg-amber-400 z-10" />
          </div>
        ) : isActive ? (
          <div className="relative flex items-center justify-center">
            <span className="absolute w-4 h-4 rounded-full bg-green-400/25 animate-ping" />
            <span className="relative w-2.5 h-2.5 rounded-full bg-green-500 z-10" />
          </div>
        ) : (
          <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
        )}
      </div>

      { }
      <div className="relative z-10">
        <span className="text-[14px]" style={{
          color: isPending ? "#f59e0b" : isActive ? "#22c55e" : "#ef4444",
          fontWeight: 400
        }}>
          {isPending ? t.pending : isActive ? t.active : t.ended}
        </span>
      </div>

         <div className="relative z-10">
        <span className="font-mono text-[13px] tracking-wider" style={{ color: c.textMono }}>{code}</span>
      </div>

      {/* Alamat Only */}
      <div className="relative z-10 flex items-center gap-1.5 min-w-0">
        <MapPin size={12} style={{ color: c.dot, flexShrink: 0 }} />
        <span className="text-[13px] text-slate-800 dark:text-white truncate" title={alamat || "—"}>
          {alamat || "—"}
        </span>
      </div>

      {/* Start Date */}
      <div className="relative z-10 flex items-center gap-1.5">
        <Calendar size={11} style={{ color: c.dot, flexShrink: 0 }} />
        <span className="text-[13px] whitespace-nowrap" style={{ color: c.text, fontWeight: 400 }}>
          {fmtDate(d.startTime)}
        </span>
      </div>

      {/* End Date */}
      <div className="relative z-10 flex items-center gap-1.5">
        <Clock size={11} style={{ color: c.dot, flexShrink: 0 }} />
        <span className="text-[13px] whitespace-nowrap" style={{ color: c.text, fontWeight: 400 }}>
          {fmtDate(d.endTime)}
        </span>
      </div>

      {/* Votes Ratio */}
      <div className="relative z-10 flex items-center gap-1.5">
        <Users size={12} style={{ color: c.dot, flexShrink: 0 }} />
        <span className="text-[13px]" style={{ color: c.text, fontWeight: 600 }}>
          {Number(d.totalVoters).toLocaleString("en")}/{Number(d.registeredVoters).toLocaleString("en")}
        </span>
      </div>

      {/* ENC status checkmark */}
      <div className="relative z-10 flex items-center justify-center">
        {whitelistStatus?.imported && d?.merkleRoot && d.merkleRoot !== "0x0000000000000000000000000000000000000000000000000000000000000000" ? (
          <span className="flex items-center justify-center w-5 h-5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400 font-bold text-xs" title={`Terimpor: ${whitelistStatus.voterCount} pemilih`}>
            ✓
          </span>
        ) : (
          <span className="text-slate-300 dark:text-slate-700 font-bold text-xs">-</span>
        )}
      </div>

      { }
      <div className="relative z-10 flex justify-end">
        <ChevronRight size={15}
          style={{ color: isHover ? c.arrowHover : c.arrow, transition: "color 0.15s" }}
          className="group-hover:translate-x-0.5 transition-transform"
        />
      </div>
    </motion.div>
  );
}
