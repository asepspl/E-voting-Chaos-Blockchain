"use client";

import { useState, useEffect, useRef, createContext, useContext } from "react";
import { useRouter, usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { LayoutDashboard, Menu, X, Sun, Moon, FileClock, Check, Database, Settings, Maximize, Minimize, ArrowLeft, ChevronDown } from "lucide-react";
import { Language, languages, translations, Translations } from "@/constants/translations";
import { FlagIcon } from "./FlagIcon";

export type Theme = "light" | "dark";

export const THEMES = {
  light: {
    pageBg:        "#F0F0EE",
    sidebarBg:     "rgba(255,255,255,0.70)",
    sidebarBorder: "rgba(0,0,0,0.07)",
    headerBg:      "rgba(240,240,238,0.82)",
    headerBorder:  "rgba(0,0,0,0.07)",
    searchBg:      "rgba(255,255,255,0.78)",
    searchBorder:  "rgba(0,0,0,0.09)",
    modalBg:       "rgba(255,255,255,0.88)",
    modalBorder:   "rgba(0,0,0,0.07)",
    text:          "#111111",
    textMid:       "#3a3a3a",
    textSub:       "#888888",
    textMono:      "#555555",
    divider:       "rgba(0,0,0,0.09)",
    colHeader:     "#AAAAAA",
    rowHoverBg:    "rgba(255,255,255,0.92)",
    rowHoverBorder:"rgba(0,0,0,0.06)",
    rowHoverShadow:"0 2px 28px rgba(0,0,0,0.09)",
    skeleton:      "rgba(0,0,0,0.06)",
    arrow:         "#CCCCCC",
    arrowHover:    "#666666",
    dot:           "#CCCCCC",
    tabActive:     "background:#111;color:#fff",
    tabInactiveBg: "transparent",
    tabInactiveColor:"#777",
    sideActiveBg:  "#111111",
    sideActiveColor:"#ffffff",
    sideInactiveBg:"transparent",
    sideInactiveColor:"#777",
    sideInactiveHover:"rgba(0,0,0,0.05)",
    filterBtnBg:   "rgba(0,0,0,0.06)",
    filterBtnColor:"#555",
    filterActiveBg:"#111",
    filterActiveColor:"#fff",
    filterActiveBorder:"#111",
    filterInactiveBg:"transparent",
    filterInactiveColor:"#666",
    filterInactiveBorder:"rgba(0,0,0,0.12)",
    toggleBg:      "rgba(0,0,0,0.06)",
    iconColor:     "#999",
    loadMoreBg:    "rgba(0,0,0,0.05)",
    loadMoreColor: "#555",
    loadMoreBorder:"rgba(0,0,0,0.09)",
    resetBg:       "rgba(0,0,0,0.06)",
    resetColor:    "#555",
    applyBg:       "#111",
    applyColor:    "#fff",
    badgeBg:       "#111",
    badgeColor:    "#fff",
  },
  dark: {
    pageBg:        "#0d0d0d",
    sidebarBg:     "rgba(22,22,22,0.82)",
    sidebarBorder: "rgba(255,255,255,0.07)",
    headerBg:      "rgba(13,13,13,0.85)",
    headerBorder:  "rgba(255,255,255,0.06)",
    searchBg:      "rgba(28,28,28,0.88)",
    searchBorder:  "rgba(255,255,255,0.09)",
    modalBg:       "rgba(20,20,20,0.92)",
    modalBorder:   "rgba(255,255,255,0.08)",
    text:          "#ECECEC",
    textMid:       "#AAAAAA",
    textSub:       "#606060",
    textMono:      "#787878",
    divider:       "rgba(255,255,255,0.07)",
    colHeader:     "#4a4a4a",
    rowHoverBg:    "rgba(255,255,255,0.04)",
    rowHoverBorder:"rgba(255,255,255,0.08)",
    rowHoverShadow:"0 2px 32px rgba(0,0,0,0.5)",
    skeleton:      "rgba(255,255,255,0.04)",
    arrow:         "rgba(255,255,255,0.18)",
    arrowHover:    "rgba(255,255,255,0.60)",
    dot:           "rgba(255,255,255,0.20)",
    tabActive:     "background:#fff;color:#000",
    tabInactiveBg: "transparent",
    tabInactiveColor:"rgba(255,255,255,0.38)",
    sideActiveBg:  "#ffffff",
    sideActiveColor:"#000000",
    sideInactiveBg:"transparent",
    sideInactiveColor:"rgba(255,255,255,0.35)",
    sideInactiveHover:"rgba(255,255,255,0.05)",
    filterBtnBg:   "rgba(255,255,255,0.07)",
    filterBtnColor:"rgba(255,255,255,0.50)",
    filterActiveBg:"#fff",
    filterActiveColor:"#000",
    filterActiveBorder:"#fff",
    filterInactiveBg:"transparent",
    filterInactiveColor:"rgba(255,255,255,0.40)",
    filterInactiveBorder:"rgba(255,255,255,0.10)",
    toggleBg:      "rgba(255,255,255,0.07)",
    iconColor:     "rgba(255,255,255,0.35)",
    loadMoreBg:    "rgba(255,255,255,0.04)",
    loadMoreColor: "rgba(255,255,255,0.45)",
    loadMoreBorder:"rgba(255,255,255,0.07)",
    resetBg:       "rgba(255,255,255,0.07)",
    resetColor:    "rgba(255,255,255,0.55)",
    applyBg:       "#f0f0f0",
    applyColor:    "#111",
    badgeBg:       "#fff",
    badgeColor:    "#000",
  },
};

const LayoutContext = createContext<{
  theme: Theme;
  setTheme: (t: Theme) => void;
  tokens: typeof THEMES["light"];
  isSidebarOpen: boolean;
  lang: Language;
  setLang: (l: Language) => void;
  t: Translations;
}>({
  theme: "light",
  setTheme: () => {},
  tokens: THEMES.light,
  isSidebarOpen: false,
  lang: "id",
  setLang: () => {},
  t: translations["id"],
});

export function useLayoutTheme() {
  return useContext(LayoutContext);
}

export const BLUR = "blur(22px) saturate(1.5)";
export const glassBox = (bg: string, border: string) => ({
  background:          bg,
  backdropFilter:      BLUR,
  WebkitBackdropFilter:BLUR,
  border:              `1px solid ${border}`,
});

export default function SidebarLayout({
  title,
  headerExtra,
  children,
  isDashboard = false,
  isVoterVerified = false,
}: {
  title: string;
  headerExtra?: React.ReactNode | ((tokens: any, t: Translations) => React.ReactNode);
  children: React.ReactNode;
  isDashboard?: boolean;
  isVoterVerified?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [theme, setTheme] = useState<Theme>("light");
  const [lang, setLang] = useState<Language>("id");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isHeaderVisible, setIsHeaderVisible] = useState(true);
  const [lastScrollY, setLastScrollY] = useState(0);
  const [isLangOpen, setIsLangOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isControlsHovered, setIsControlsHovered] = useState(false);
  const langRef = useRef<HTMLDivElement>(null);

  // Network state — read-only in CredentialSystem, controlled by RegistrySystem
  const [activeNetwork, setActiveNetworkState] = useState<'mainnet' | 'testnet'>('testnet');
  const [testnetEnabled, setTestnetEnabled] = useState(true);

  useEffect(() => {
    const getNet = () => 'testnet' as const;
    const getTestnet = () => true;
    setActiveNetworkState(getNet() as 'mainnet' | 'testnet');
    setTestnetEnabled(getTestnet());

    // Fired in same tab by RegistrySystem settings
    const handler = () => {
      setActiveNetworkState(getNet() as 'mainnet' | 'testnet');
      setTestnetEnabled(getTestnet());
    };
    window.addEventListener('networkChanged', handler);

    // Fired when *another* tab (e.g. RegistrySystem on a different port) writes to localStorage
    const storageHandler = (e: StorageEvent) => {
      if (e.key === 'activeNetwork' || e.key === 'testnetEnabled') {
        setActiveNetworkState(getNet() as 'mainnet' | 'testnet');
        setTestnetEnabled(getTestnet());
      }
    };
    window.addEventListener('storage', storageHandler);

    // Re-sync when the user switches back to this tab (covers different-port dev setup)
    const visibilityHandler = () => {
      if (document.visibilityState === 'visible') {
        setActiveNetworkState(getNet() as 'mainnet' | 'testnet');
        setTestnetEnabled(getTestnet());
      }
    };
    document.addEventListener('visibilitychange', visibilityHandler);

    return () => {
      window.removeEventListener('networkChanged', handler);
      window.removeEventListener('storage', storageHandler);
      document.removeEventListener('visibilitychange', visibilityHandler);
    };
  }, []);

  // Heartbeat to keep session alive and prevent duplication on refresh
  useEffect(() => {
    const sendHeartbeat = () => {
      fetch('/api/session-ping').catch(() => {});
    };

    sendHeartbeat();
    const interval = setInterval(sendHeartbeat, 15000); // 15 seconds heartbeat

    return () => clearInterval(interval);
  }, []);

  const scrollRef = useRef<HTMLDivElement>(null);
  const c = THEMES[theme];
  const t = translations[lang];
  const fontStyle = { fontFamily: "'HarmonyOS Sans SC','Google Sans','Roboto','Segoe UI',sans-serif" };

  useEffect(() => {
    if (typeof window !== "undefined") {
      const storedTheme = localStorage.getItem("vote-theme") as Theme;
      if (storedTheme) {
        setTheme(storedTheme);
        if (storedTheme === "dark") {
          document.documentElement.classList.add("dark");
        } else {
          document.documentElement.classList.remove("dark");
        }
      }
      const storedLang = localStorage.getItem("vote-lang") as Language;
      if (storedLang) setLang(storedLang);
    }
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      if (theme === "dark") {
        document.documentElement.classList.add("dark");
      } else {
        document.documentElement.classList.remove("dark");
      }
    }
  }, [theme]);

  const handleThemeChange = (newTheme: Theme) => {
    setTheme(newTheme);
    localStorage.setItem("vote-theme", newTheme);
  };

  const handleLangChange = (newLang: Language) => {
    setLang(newLang);
    localStorage.setItem("vote-lang", newLang);
  };

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const h = () => {
      const y = el.scrollTop;
      setIsHeaderVisible(y <= lastScrollY || y <= 80);
      setLastScrollY(y);
    };
    el.addEventListener("scroll", h);
    return () => el.removeEventListener("scroll", h);
  }, [lastScrollY]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (langRef.current && !langRef.current.contains(e.target as Node)) {
        setIsLangOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    setIsFullscreen(!!document.fullscreenElement);
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch((err) => {
        console.warn("Fullscreen request rejected", err);
      });
    } else {
      document.exitFullscreen?.().catch((err) => {
        console.warn("Fullscreen exit rejected", err);
      });
    }
  };

  const glass = (bg: string, border: string) => ({
    background: bg,
    backdropFilter: BLUR,
    WebkitBackdropFilter: BLUR,
    borderBottom: `1px solid ${border}`,
  });

  const shouldShowHeader = title !== "Voting TPS";
  const relayerAddress = process.env.NEXT_PUBLIC_RELAYER_ADDRESS || '';
  const shortRelayer = relayerAddress
    ? `${relayerAddress.slice(0, 6)}...${relayerAddress.slice(-4)}`
    : '';
  const [relayerCopied, setRelayerCopied] = useState(false);

  const handleCopyRelayer = () => {
    if (!relayerAddress) return;
    navigator.clipboard.writeText(relayerAddress).then(() => {
      setRelayerCopied(true);
      setTimeout(() => setRelayerCopied(false), 1500);
    });
  };

  const renderControls = () => {
    return (
      <div className="flex items-center gap-2 relative">

        {/* Active Relayer Address Badge */}
        {relayerAddress && (
          <button
            onClick={handleCopyRelayer}
            className="flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-mono transition-all shadow-sm border cursor-pointer select-none"
            style={{
              background: c.searchBg,
              borderColor: c.searchBorder,
              color: relayerCopied ? '#10b981' : c.textMid,
              letterSpacing: '0.02em',
            }}
            title={relayerCopied ? 'Copied!' : `Relayer: ${relayerAddress}`}
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.6 }}>
              <circle cx="12" cy="12" r="3" />
              <path d="M12 2v3M12 19v3M4.22 4.22l2.12 2.12M17.66 17.66l2.12 2.12M2 12h3M19 12h3M4.22 19.78l2.12-2.12M17.66 6.34l2.12-2.12"/>
            </svg>
            <span>{relayerCopied ? 'Copied!' : shortRelayer}</span>
          </button>
        )}

        {/* Network Display (Read-Only — controlled by RegistrySystem) - Temporarily Disabled */}
        {false && (
        <div
          className="flex items-center gap-1.5 px-3 py-2.5 rounded-2xl text-xs font-semibold shadow-sm border select-none"
          style={{
            background: c.searchBg,
            borderColor: c.searchBorder,
            color: c.text,
            cursor: 'default',
          }}
          title="Network is controlled by RegistrySystem. Switch from RegistrySystem dashboard."
        >
          <img src="/monad.svg" alt="Monad" style={{ width: '14px', height: '14px', flexShrink: 0 }} />
          <span className="hidden sm:inline">
            {activeNetwork === 'mainnet' ? 'Monad Mainnet' : 'Monad Testnet'}
          </span>
          {/* Lock icon — indicates read-only */}
          <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.45, marginLeft: '1px' }}>
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
            <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
          </svg>
        </div>
        )}

        {/* Theme Toggle Button */}
        <button
          onClick={() => handleThemeChange(theme === "dark" ? "light" : "dark")}
          className="p-2.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-center shadow-sm"
          style={{
            background: c.searchBg,
            color: c.text,
            borderColor: c.searchBorder,
          }}
          title={theme === "dark" ? t.light : t.dark}
        >
          {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        {/* Fullscreen Toggle Button */}
        <button
          onClick={toggleFullscreen}
          className="p-2.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-center shadow-sm"
          style={{
            background: c.searchBg,
            color: c.text,
            borderColor: c.searchBorder,
          }}
          title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
        >
          {isFullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
        </button>

        {/* Language Dropdown */}
        <div className="relative" ref={langRef}>
          <button
            onClick={() => setIsLangOpen(!isLangOpen)}
            className="flex items-center gap-2 px-3 py-2.5 rounded-2xl text-xs transition-all shadow-sm border cursor-pointer font-semibold"
            style={{
              background: c.searchBg,
              color: c.text,
              borderColor: c.searchBorder,
            }}
          >
            <FlagIcon code={lang} className="w-5 h-3.5 shadow-sm rounded-sm" />
            <span className="uppercase">{lang}</span>
            <svg
              width="12" height="12" viewBox="0 0 12 12" fill="none"
              style={{ transform: isLangOpen ? "rotate(180deg)" : "rotate(0deg)", transition: "transform 0.2s", color: c.iconColor }}
            >
              <path d="M2 4L6 8L10 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>

          <AnimatePresence>
            {isLangOpen && (
              <motion.div
                initial={{ opacity: 0, y: -8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.96 }}
                transition={{ duration: 0.15, ease: "easeOut" }}
                className="absolute top-full mt-2 right-0 w-44 rounded-2xl overflow-hidden z-50 shadow-2xl"
                style={{
                  background: c.modalBg,
                  backdropFilter: BLUR,
                  WebkitBackdropFilter: BLUR,
                  border: `1px solid ${c.sidebarBorder}`,
                }}
              >
                {languages.map(l => (
                  <button
                    key={l.code}
                    onClick={() => { handleLangChange(l.code as Language); setIsLangOpen(false); }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 text-xs transition-all text-left cursor-pointer border-none"
                    style={{
                      background: lang === l.code ? (theme === "dark" ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.06)") : "transparent",
                      color: lang === l.code ? c.text : c.textMid,
                      fontWeight: lang === l.code ? 600 : 400,
                    }}
                    onMouseEnter={e => { if (lang !== l.code) (e.currentTarget as HTMLButtonElement).style.background = theme === "dark" ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)"; }}
                    onMouseLeave={e => { if (lang !== l.code) (e.currentTarget as HTMLButtonElement).style.background = "transparent"; }}
                  >
                    <FlagIcon code={l.code} className="w-5 h-3.5" />
                    <span>{l.name}</span>
                    {lang === l.code && (
                      <svg className="ml-auto" width="10" height="10" viewBox="0 0 10 10" fill="none">
                        <path d="M1.5 5L4 7.5L8.5 2.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    )}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    );
  };


  return (
    <LayoutContext.Provider value={{ theme, setTheme: handleThemeChange, tokens: c, isSidebarOpen, lang, setLang: handleLangChange, t }}>
      <div className="min-h-screen flex overflow-hidden relative" style={{ background: c.pageBg, ...fontStyle }}>

        {/* Invisible hover trigger area in the top-right corner */}
        {!shouldShowHeader && isVoterVerified && (
          <div
            className="fixed top-0 right-0 w-80 h-20 z-40"
            onMouseEnter={() => setIsControlsHovered(true)}
            onMouseLeave={() => setIsControlsHovered(false)}
          />
        )}

        {/* Floating controls when header is hidden */}
        {!shouldShowHeader && (
          <motion.div
            className="fixed z-50 flex items-center gap-3"
            initial={{ y: 16, opacity: 1 }}
            animate={{
              y: (!isVoterVerified || isControlsHovered || isLangOpen) ? 16 : -80,
              opacity: (!isVoterVerified || isControlsHovered || isLangOpen) ? 1 : 0
            }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            onMouseEnter={() => setIsControlsHovered(true)}
            onMouseLeave={() => setIsControlsHovered(false)}
            style={{ right: "2.5rem" }}
          >
            {pathname !== "/" && (
              <button
                onClick={() => router.push("/")}
                className="p-2.5 rounded-2xl border hover:opacity-80 transition-all cursor-pointer flex items-center justify-center shadow-sm"
                style={{
                  background: c.searchBg,
                  color: c.text,
                  borderColor: c.searchBorder,
                }}
                title="Back to Dashboard"
              >
                <ArrowLeft size={18} />
              </button>
            )}
            {renderControls()}
          </motion.div>
        )}

        <main className="flex-1 flex flex-col w-full">
          {title !== "Voting TPS" && (
            <motion.header
              animate={{ y: shouldShowHeader ? 0 : -180 }}
              transition={{ duration: 0.25, ease: "easeInOut" }}
              className="fixed top-0 left-0 right-0 z-30"
              style={glass(c.headerBg, c.headerBorder)}
            >
              <div className="px-10 py-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex flex-col md:flex-row md:items-center gap-3">
                    {title && title !== "Voting TPS" && (
                      <h1 className="text-2xl tracking-tight flex-shrink-0" style={{ color: c.text, fontWeight: 500 }}>
                        {title === "Daftar TPS" ? t.tpsOverview :
                         title === "Transaction Log Audit" ? t.transactionLogAudit : title}
                      </h1>
                    )}
                    {typeof headerExtra === "function" ? headerExtra(c, t) : headerExtra}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {pathname !== "/" && (
                    <button
                      onClick={() => router.push("/")}
                      className="p-2.5 rounded-2xl border hover:opacity-80 transition-all cursor-pointer flex items-center justify-center shadow-sm"
                      style={{
                        background: c.searchBg,
                        color: c.text,
                        borderColor: c.searchBorder,
                      }}
                      title="Back to Dashboard"
                    >
                      <ArrowLeft size={18} />
                    </button>
                  )}
                  {renderControls()}
                </div>
              </div>
            </motion.header>
          )}

          <div
            ref={scrollRef}
            className={`flex-1 overflow-y-auto transition-all ${
              title === "Voting TPS"
                ? "pb-10 pt-6 px-10"
                : isDashboard
                ? "pb-56 pt-[86px] px-10"
                : "pb-10 pt-[86px] px-10"
            }`}
          >
            {children}
          </div>
        </main>
      </div>
    </LayoutContext.Provider>
  );
}
