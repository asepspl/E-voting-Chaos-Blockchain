"use client";

import { useState, useEffect, useRef, createContext, useContext } from "react";
import { useRouter, usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  BarChart3,
  Plus,
  Menu,
  X,
  Sun,
  Moon,
  LayoutTemplate,
  FileText,
  ClipboardList,
  Cpu,
  Printer,
  Settings,
  Lock,
  ShieldAlert,
  ShieldCheck,
  KeyRound,
  Loader2,
  LogOut,
  Globe,
  Activity,
  Network,
  ChevronDown,
} from "lucide-react";
import { ConnectButton, useActiveAccount, useReadContract, useDisconnect, useActiveWallet } from "thirdweb/react";
import { client, monadTestnetChain, monadMainnetChain, votingContract } from "@/constants/contract";
import { useGlobalTheme } from "./ThemeProvider";
import { useLanguage } from "./LanguageProvider";
import { languages } from "@/constants/translations";
import { FlagIcon } from "./FlagIcon";
import {
  NetworkType,
  NETWORKS,
  getStoredActiveNetwork,
  getStoredTestnetEnabled,
  saveActiveNetwork,
} from "@/lib/networkConfig";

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

function WalletConnectWrapper({ c }: { c: any }) {
  const activeAccount = useActiveAccount();
  const { disconnect } = useDisconnect();
  const wallet = useActiveWallet();

  if (activeAccount && wallet) {
    const addr = activeAccount.address;
    const shortAddr = `${addr.substring(0, 6)}...${addr.substring(38)}`;
    return (
      <button
        onClick={() => disconnect(wallet)}
        className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all border cursor-pointer hover:bg-red-500/10 hover:text-red-500 hover:border-red-500/20"
        style={{
          background: c.searchBg,
          color: c.text,
          borderColor: c.searchBorder,
        }}
        title="Disconnect Wallet"
      >
        <span>{shortAddr}</span>
        <LogOut size={13} className="opacity-70" />
      </button>
    );
  }

  return <ConnectButton client={client} chain={monadTestnetChain} />;
}

const LayoutContext = createContext<{
  theme: Theme;
  setTheme: (t: Theme) => void;
  tokens: typeof THEMES["dark"];
  isSidebarOpen: boolean;
}>({
  theme: "dark",
  setTheme: () => {},
  tokens: THEMES.dark,
  isSidebarOpen: false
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

const sidebarTranslations = {
  id: {
    printReports: "Cetak Laporan",
    hashReport: "Monitor Transaksi",
  },
  en: {
    printReports: "Print Reports",
    hashReport: "Transaction Monitor",
  },
  ms: {
    printReports: "Cetak Laporan",
    hashReport: "Monitor Transaksi",
  },
  ko: {
    printReports: "보고서 인쇄",
    hashReport: "트랜잭션 모니터",
  },
  zh: {
    printReports: "打印报告",
    hashReport: "交易监控",
  },
  ar: {
    printReports: "طباعة التقارير",
    hashReport: "مراقبة المعاملات",
  }
};

export default function SidebarLayout({
  title,
  headerExtra,
  children,
  isDashboard = false,
}: {
  title: string;
  headerExtra?: React.ReactNode | ((tokens: any) => React.ReactNode);
  children: React.ReactNode;
  isDashboard?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { globalTheme: theme, setGlobalTheme: setTheme } = useGlobalTheme();
  const { language, setLanguage, t } = useLanguage();
  const sTSide = sidebarTranslations[language] || sidebarTranslations.en;
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isHeaderVisible, setIsHeaderVisible] = useState(true);
  const [lastScrollY, setLastScrollY] = useState(0);
  const [isLangOpen, setIsLangOpen] = useState(false);
  const langRef = useRef<HTMLDivElement>(null);

  // Network switcher state
  const [activeNetwork, setActiveNetworkState] = useState<NetworkType>("testnet");
  const [testnetEnabled, setTestnetEnabled] = useState(true);
  const [isNetworkOpen, setIsNetworkOpen] = useState(false);
  const [isSwitchingNetwork, setIsSwitchingNetwork] = useState(false);
  const networkRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("activeNetwork", "testnet");
      localStorage.setItem("testnetEnabled", "true");
    }
    setActiveNetworkState("testnet");
    setTestnetEnabled(true);
  }, []);

  // Listen for network changes from settings page
  useEffect(() => {
    const handler = () => {
      setActiveNetworkState(getStoredActiveNetwork());
      setTestnetEnabled(getStoredTestnetEnabled());
    };
    window.addEventListener("networkChanged", handler);
    return () => window.removeEventListener("networkChanged", handler);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (langRef.current && !langRef.current.contains(e.target as Node)) {
        setIsLangOpen(false);
      }
      if (networkRef.current && !networkRef.current.contains(e.target as Node)) {
        setIsNetworkOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const activeAccount = useActiveAccount();

  const { data: adminAddress, isLoading: isLoadingAdmin } = useReadContract({
    contract: votingContract,
    method: "admin",
    params: [],
  });

  const [isSigned, setIsSigned] = useState<boolean>(false);
  const [isSigningLoading, setIsSigningLoading] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window !== "undefined" && activeAccount) {
      const saved = sessionStorage.getItem(`admin_signed_${activeAccount.address.toLowerCase()}`);
      setIsSigned(saved === "true");
    } else {
      setIsSigned(false);
    }
  }, [activeAccount]);

  const NETWORK_WALLET_CONFIG = {
    testnet: {
      chainId: '0x279F', // 10143
      chainName: 'Monad Testnet',
      rpcUrls: [process.env.NEXT_PUBLIC_RPC_URL_TESTNET || 'https://testnet-rpc.monad.xyz'],
      nativeCurrency: { name: 'Monad', symbol: 'MON', decimals: 18 },
      blockExplorerUrls: [process.env.NEXT_PUBLIC_EXPLORER_URL_TESTNET || 'https://testnet.monadexplorer.com'],
    },
    mainnet: {
      chainId: '0x8F', // 143
      chainName: 'Monad Mainnet',
      rpcUrls: [process.env.NEXT_PUBLIC_RPC_URL_MAINNET || 'https://rpc.monad.xyz'],
      nativeCurrency: { name: 'Monad', symbol: 'MON', decimals: 18 },
      blockExplorerUrls: [process.env.NEXT_PUBLIC_EXPLORER_URL_MAINNET || 'https://monadscan.com'],
    },
  } as const;

  const handleSwitchNetwork = async (network: NetworkType) => {
    if (network === activeNetwork || isSwitchingNetwork) return;
    setIsSwitchingNetwork(true);
    setIsNetworkOpen(false);
    try {
      const cfg = NETWORK_WALLET_CONFIG[network];

      // Step 1: Add or switch network in wallet (no popup if already added)
      if (typeof window !== 'undefined' && (window as any).ethereum) {
        const eth = (window as any).ethereum;
        try {
          await eth.request({
            method: 'wallet_switchEthereumChain',
            params: [{ chainId: cfg.chainId }],
          });
        } catch (switchErr: any) {
          // 4902 = chain not added yet
          if (switchErr.code === 4902 || switchErr.code === -32603) {
            await eth.request({
              method: 'wallet_addEthereumChain',
              params: [cfg],
            });
          } else {
            throw switchErr;
          }
        }
      }

      // Step 2: Sign message with admin wallet to confirm
      if (activeAccount) {
        const networkName = NETWORKS[network].name;
        const chainId = NETWORKS[network].id;
        const msg = `NETWORK SWITCH REQUEST\n\nElection Management System (KPU)\nSwitching to: ${networkName}\nChain ID: ${chainId}\nTime: ${new Date().toISOString()}\n\nI confirm this network switch and understand that all subsequent transactions will be sent to ${networkName}.`;
        await activeAccount.signMessage({ message: msg });
      }

      saveActiveNetwork(network);
      setActiveNetworkState(network);
      window.dispatchEvent(new Event("networkChanged"));
    } catch {
      // User rejected — stay on current network
    } finally {
      setIsSwitchingNetwork(false);
    }
  };


  const handleSignAdmin = async () => {
    if (!activeAccount) return;
    setIsSigningLoading(true);
    try {
      let msg = "";
      if (language === "id") {
        msg = `OTENTIKASI SISTEM MANAJEMEN PEMILU\n\nKomisi Pemilihan Umum (KPU) RI\nJaringan: Monad Testnet\nAlamat Admin: ${activeAccount.address}\nWaktu: ${new Date().toLocaleString('id-ID')}\n\nSaya secara sah menyatakan memegang kunci privat Administrator dan bertanggung jawab penuh atas manipulasi data TPS di halaman admin ini.`;
      } else if (language === "ms") {
        msg = `PENGESAHAN SISTEM PENGURUSAN PILIHAN RAYA\n\nSuruhanjaya Pilihan Raya (KPU) RI\nRangkaian: Monad Testnet\nAlamat Admin: ${activeAccount.address}\nMasa: ${new Date().toLocaleString('ms-MY')}\n\nSaya secara sah mengesahkan bahawa saya memegang kunci peribadi Pentadbir dan bertanggungjawab sepenuhnya atas manipulasi data TPS di halaman pentadbir ini.`;
      } else if (language === "ko") {
        msg = `선거 관리 시스템 인증\n\n공화국 선거관리위원회 (KPU) RI\n네트워크: Monad Testnet\n관리자 주소: ${activeAccount.address}\n시간: ${new Date().toLocaleString('ko-KR')}\n\n본인은 관리자 개인 키를 보유하고 있으며 이 관리자 페이지에서 TPS 데이터 조작에 대한 모든 책임을 질 것임을 법적으로 선언합니다.`;
      } else if (language === "zh") {
        msg = `选举管理系统身份验证\n\n印度尼西亚共和国选举委员会 (KPU) RI\n网络: Monad Testnet\n管理员地址: ${activeAccount.address}\n时间: ${new Date().toLocaleString('zh-CN')}\n\n我合法声明本人持有管理员私钥，并对本管理页面上的 TPS 数据操作承担全部责任。`;
      } else if (language === "ar") {
        msg = `مصادقة نظام إدارة الانتخابات\n\nاللجنة العامة للانتخابات (KPU) RI\nالشبكة: Monad Testnet\nعنوان المسؤول: ${activeAccount.address}\nالوقت: ${new Date().toLocaleString('ar-SA')}\n\nأقر قانوناً بأنني أملك المفتاح الخاص للمسؤول وأتحمل المسؤولية الكاملة عن معالجة بيانات TPS على صفحة المسؤول هذه.`;
      } else {
        msg = `ELECTION MANAGEMENT SYSTEM AUTHENTICATION\n\nGeneral Election Commission (KPU) RI\nNetwork: Monad Testnet\nAdmin Address: ${activeAccount.address}\nTime: ${new Date().toLocaleString('en-US')}\n\nI legally declare that I hold the Administrator private key and take full responsibility for the TPS data manipulation on this admin page.`;
      }

      await activeAccount.signMessage({ message: msg });

      sessionStorage.setItem(`admin_signed_${activeAccount.address.toLowerCase()}`, "true");
      setIsSigned(true);
    } catch (e) {
      console.error("Pesan tidak ditandatangani", e);
      let alertMsg = "Otentikasi Tanda Tangan Dibatalkan atau Gagal!";
      if (language === "en") alertMsg = "Signature Authentication Canceled or Failed!";
      else if (language === "ms") alertMsg = "Pengesahan Tandatangan Dibatalkan atau Gagal!";
      else if (language === "ko") alertMsg = "서명 인증이 취소되었거나 실패했습니다!";
      else if (language === "zh") alertMsg = "签名认证已取消或失败！";
      else if (language === "ar") alertMsg = "إلغاء مصادقة التوقيع أو فشلها!";
      alert(alertMsg);
    } finally {
      setIsSigningLoading(false);
    }
  };

  const scrollRef = useRef<HTMLDivElement>(null);
  const c = THEMES[theme];
  const fontStyle = { fontFamily: "'HarmonyOS Sans SC','Google Sans','Roboto','Segoe UI',sans-serif" };

  const isProtected = true;
  const publicPages = ["/", "/dashboard", "/decrypt-nik"];
  const isPageProtected = isProtected && !publicPages.includes(pathname || "");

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

  const glass = (bg: string, border: string) => ({
    background: bg,
    backdropFilter: BLUR,
    WebkitBackdropFilter: BLUR,
    borderBottom: `1px solid ${border}`,
  });

  const sidebarItems = [
    { icon: <LayoutDashboard size={20}/>, label: t.dashboard,    path: "/" },
    { icon: <Plus size={20}/>,            label: t.registerTps, path: "/register" },
    { icon: <Cpu size={20}/>,             label: t.tpsControl,  path: "/tps-control" },
    { icon: <LayoutTemplate size={20}/>,  label: t.templates,    path: "/templates" },
    { icon: <ClipboardList size={20}/>,    label: t.inputData,   path: "/input-data" },
    { icon: <Printer size={20}/>,         label: t.cetakBarcode,path: "/dashboard" },
    { icon: <FileText size={20}/>,        label: sTSide.printReports, path: "/laporan" },
    { icon: <Activity size={20}/>,        label: sTSide.hashReport,  path: "/admin/monitor" },
    { icon: <KeyRound size={20}/>,        label: t.decryptPdf || "Dekripsi NIK PDF", path: "/decrypt-nik" },
    { icon: <Settings size={20}/>,        label: t.pengaturan,   path: "/settings" },
  ];

  return (
    <LayoutContext.Provider value={{ theme, setTheme, tokens: c, isSidebarOpen }}>
      <div className="min-h-screen flex overflow-hidden relative" style={{ background: c.pageBg, color: c.text, ...fontStyle }}>

        {isSidebarOpen && (
          <div className="fixed inset-0 bg-black/25 backdrop-blur-sm z-40" onClick={() => setIsSidebarOpen(false)} />
        )}

        {}
        <aside
          className="fixed top-0 left-0 h-full flex flex-col py-6 transition-all duration-300 z-50"
          style={{
            width: isSidebarOpen ? 240 : 72,
            boxShadow: "4px 0 32px rgba(0,0,0,0.10)",
            background: c.sidebarBg,
            backdropFilter: BLUR,
            WebkitBackdropFilter: BLUR,
            borderRight: `1px solid ${c.sidebarBorder}`,
          }}
        >
          <div className="px-4 mb-8">
            <button
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="p-2 rounded-xl transition-all"
              style={{ color: c.iconColor, background: "transparent" }}
            >
              {isSidebarOpen ? <X size={20}/> : <Menu size={20}/>}
            </button>
          </div>

          <nav className="flex flex-col gap-1 px-3 flex-1 overflow-y-auto scrollbar-hide">
            {sidebarItems.map(({ icon, label, path }) => {

              let isActive = false;
              if (path === "/") isActive = pathname === "/" || pathname === null;
              else isActive = pathname?.startsWith(path) || false;

              return (
                <div key={label}
                  onClick={() => router.push(path)}
                  className={`flex items-center gap-3 cursor-pointer transition-all rounded-2xl ${isSidebarOpen ? "px-4 py-3" : "justify-center p-3"}`}
                  style={{
                    background: isActive ? c.sideActiveBg : "transparent",
                    color: isActive ? c.sideActiveColor : c.sideInactiveColor,
                    fontWeight: 400,
                  }}
                  onMouseEnter={e => { if (!isActive) (e.currentTarget as HTMLDivElement).style.background = c.sideInactiveHover; }}
                  onMouseLeave={e => { if (!isActive) (e.currentTarget as HTMLDivElement).style.background = "transparent"; }}
                  title={!isSidebarOpen ? label : undefined}
                >
                  <div className="flex-shrink-0">{icon}</div>
                  {isSidebarOpen && <span className="text-[14px] whitespace-nowrap">{label}</span>}
                </div>
              );
            })}
          </nav>


        </aside>

        {}
        <main className="flex-1 flex flex-col" style={{ marginLeft: 72 }}>
          {}
          <motion.header
            animate={{ y: isHeaderVisible ? 0 : -180 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="fixed top-0 right-0 z-30"
            style={{ left: 72, ...glass(c.headerBg, c.headerBorder) }}
          >
            <div className="px-10 py-6 flex justify-between items-center">
              <div className="flex items-center gap-6">
                {title && (
                  <h1 className="text-4xl tracking-tight shrink-0" style={{ color: c.text, fontWeight: 500 }}>
                    {title}
                  </h1>
                )}
                {typeof headerExtra === "function" ? headerExtra(c) : headerExtra}
              </div>
              <div className="flex items-center gap-4">
                {/* Dark Mode Toggle */}
                <button
                  onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                  className="p-2.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-center shadow-sm"
                  style={{
                    background: c.searchBg,
                    color: c.text,
                    borderColor: c.searchBorder,
                  }}
                  title={theme === "dark" ? "Light Mode" : "Dark Mode"}
                >
                  {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
                </button>

                {/* Network Switcher - Temporarily Disabled */}
                {false && (
                <div className="relative" ref={networkRef}>
                  <button
                    onClick={() => setIsNetworkOpen(!isNetworkOpen)}
                    disabled={isSwitchingNetwork}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-2xl text-xs font-semibold transition-all shadow-sm border cursor-pointer"
                    style={{
                      background: c.searchBg,
                      borderColor: c.searchBorder,
                      color: c.text,
                    }}
                    title="Switch Network"
                  >
                    {isSwitchingNetwork ? (
                      <Loader2 size={14} className="animate-spin" style={{ color: activeNetwork === "mainnet" ? "#a78bfa" : "#fbbf24" }} />
                    ) : (
                      <img src="/monad.svg" alt="Monad" style={{ width: '16px', height: '16px', flexShrink: 0 }} />
                    )}
                    <span className="hidden sm:inline">
                      {activeNetwork === "mainnet" ? "Monad Mainnet" : "Monad Testnet"}
                    </span>
                    <ChevronDown
                      size={12}
                      style={{
                        transform: isNetworkOpen ? "rotate(180deg)" : "rotate(0deg)",
                        transition: "transform 0.2s",
                        color: c.iconColor,
                      }}
                    />
                  </button>

                  <AnimatePresence>
                    {isNetworkOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: -8, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -8, scale: 0.96 }}
                        transition={{ duration: 0.15, ease: "easeOut" }}
                        className="absolute top-full mt-2 right-0 w-52 rounded-2xl overflow-hidden z-50 shadow-2xl"
                        style={{
                          background: c.modalBg,
                          backdropFilter: BLUR,
                          WebkitBackdropFilter: BLUR,
                          border: `1px solid ${c.sidebarBorder}`,
                        }}
                      >
                        {/* Mainnet option — always visible */}
                        <button
                          onClick={() => handleSwitchNetwork("mainnet")}
                          className="w-full flex items-center gap-2.5 px-3 py-2.5 text-xs transition-all text-left cursor-pointer"
                          style={{
                            background: activeNetwork === "mainnet" ? (theme === "dark" ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.04)") : "transparent",
                            color: activeNetwork === "mainnet" ? c.text : c.textMid,
                            fontWeight: activeNetwork === "mainnet" ? 700 : 400,
                          }}
                          onMouseEnter={e => { if (activeNetwork !== "mainnet") (e.currentTarget as HTMLButtonElement).style.background = theme === "dark" ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)"; }}
                          onMouseLeave={e => { if (activeNetwork !== "mainnet") (e.currentTarget as HTMLButtonElement).style.background = "transparent"; }}
                        >
                          <img src="/monad.svg" alt="Monad" style={{ width: '16px', height: '16px', flexShrink: 0 }} />
                          <span>Monad Mainnet</span>
                          {activeNetwork === "mainnet" && (
                            <svg className="ml-auto" width="10" height="10" viewBox="0 0 10 10" fill="none">
                              <path d="M1.5 5L4 7.5L8.5 2.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                            </svg>
                          )}
                        </button>

                        {/* Testnet option — only when enabled in settings */}
                        {testnetEnabled && (
                          <button
                            onClick={() => handleSwitchNetwork("testnet")}
                            className="w-full flex items-center gap-2.5 px-3 py-2.5 text-xs transition-all text-left cursor-pointer"
                            style={{
                              background: activeNetwork === "testnet" ? (theme === "dark" ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.04)") : "transparent",
                              color: activeNetwork === "testnet" ? c.text : c.textMid,
                              fontWeight: activeNetwork === "testnet" ? 700 : 400,
                            }}
                            onMouseEnter={e => { if (activeNetwork !== "testnet") (e.currentTarget as HTMLButtonElement).style.background = theme === "dark" ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)"; }}
                            onMouseLeave={e => { if (activeNetwork !== "testnet") (e.currentTarget as HTMLButtonElement).style.background = "transparent"; }}
                          >
                            <img src="/monad.svg" alt="Monad" style={{ width: '16px', height: '16px', flexShrink: 0, filter: 'sepia(1) saturate(3) hue-rotate(10deg) brightness(1.1)' }} />
                            <span>Monad Testnet</span>
                            {activeNetwork === "testnet" && (
                              <svg className="ml-auto" width="10" height="10" viewBox="0 0 10 10" fill="none">
                                <path d="M1.5 5L4 7.5L8.5 2.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                              </svg>
                            )}
                          </button>
                        )}

                        {/* Note if testnet disabled */}
                        {!testnetEnabled && (
                          <div className="px-3 pb-2.5 pt-1" style={{ color: c.textSub, fontSize: "0.6rem", opacity: 0.6 }}>
                            Enable Testnet in Settings → Developer Mode → Network
                          </div>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
                )}

                {/* Language Switcher */}
                <div className="relative" ref={langRef}>
                  <button
                    onClick={() => setIsLangOpen(!isLangOpen)}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-2xl text-xs transition-all shadow-sm border cursor-pointer"
                    style={{
                      background: c.searchBg,
                      color: c.text,
                      borderColor: c.searchBorder,
                    }}
                  >
                    <FlagIcon code={language} className="w-5 h-3.5 shadow-sm rounded-sm" />
                    <span className="font-semibold">
                      {languages.find(l => l.code === language)?.nativeName}
                    </span>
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
                        {languages.map(lang => (
                          <button
                            key={lang.code}
                            onClick={() => { setLanguage(lang.code); setIsLangOpen(false); }}
                            className="w-full flex items-center gap-2.5 px-3 py-2.5 text-xs transition-all text-left cursor-pointer"
                            style={{
                              background: language === lang.code ? (theme === "dark" ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.06)") : "transparent",
                              color: language === lang.code ? c.text : c.textMid,
                              fontWeight: language === lang.code ? 600 : 400,
                            }}
                            onMouseEnter={e => { if (language !== lang.code) (e.currentTarget as HTMLButtonElement).style.background = theme === "dark" ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)"; }}
                            onMouseLeave={e => { if (language !== lang.code) (e.currentTarget as HTMLButtonElement).style.background = "transparent"; }}
                          >
                            <FlagIcon code={lang.code} className="w-5 h-3.5" />
                            <span>{lang.nativeName}</span>
                            {language === lang.code && (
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
                <WalletConnectWrapper c={c} />
              </div>
            </div>
          </motion.header>

          <div ref={scrollRef} className={`flex-1 px-10 ${isDashboard ? "overflow-hidden pt-[115px] pb-6" : "overflow-y-auto pb-10 pt-[140px]"}`}>
            {isPageProtected ? (

              !activeAccount ? (
                <div className="flex flex-col items-center justify-center py-20 h-full animate-in fade-in duration-500">
                  <div className="max-w-md w-full p-8 rounded-3xl text-center flex flex-col items-center gap-6 shadow-2xl transition-all" style={glassBox(c.modalBg, c.modalBorder)}>
                    <div className="p-5 rounded-full bg-blue-500/10 text-blue-500 ring-8 ring-blue-500/5">
                      <Lock size={36} className="animate-pulse" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-semibold mb-2 tracking-tight" style={{ color: c.text }}>{t.accessRestricted}</h2>
                      <p className="text-[14px] leading-relaxed" style={{ color: c.textMid }}>
                        {t.accessRestrictedDesc}
                      </p>
                    </div>
                    <div className="my-2 scale-110 transition-all hover:scale-105 duration-300">
                      <WalletConnectWrapper c={c} />
                    </div>
                  </div>
                </div>
              ) :

              isLoadingAdmin ? (
                <div className="flex flex-col items-center justify-center py-20 h-full animate-in fade-in duration-300">
                  <div className="flex flex-col items-center gap-4">
                    <Loader2 size={40} className="animate-spin text-blue-500" />
                    <p className="text-sm font-semibold tracking-wider animate-pulse" style={{ color: c.textMid }}>{t.verifyingAdmin}</p>
                  </div>
                </div>
              ) :

              !adminAddress || activeAccount.address.toLowerCase() !== adminAddress.toLowerCase() ? (
                <div className="flex flex-col items-center justify-center py-20 h-full animate-in fade-in duration-500">
                  <div className="max-w-lg w-full p-8 rounded-3xl text-center flex flex-col items-center gap-6 shadow-2xl border border-red-500/20" style={glassBox(c.modalBg, c.modalBorder)}>
                    <div className="p-5 rounded-full bg-red-500/10 text-red-500 ring-8 ring-red-500/5">
                      <ShieldAlert size={38} />
                    </div>
                    <div>
                      <h2 className="text-2xl font-extrabold mb-2 text-red-500 tracking-tight">{t.accessDenied}</h2>
                      <p className="text-sm font-semibold opacity-80 mb-3" style={{ color: c.textMid }}>
                        {language === "id" ? "Akun Terhubung" : language === "ms" ? "Akaun Disambung" : language === "ko" ? "연결된 계정" : language === "zh" ? "已连接账户" : language === "ar" ? "الحساب المتصل" : "Connected Account"}: <span className="font-mono bg-red-500/5 px-2 py-0.5 rounded border border-red-500/20 text-red-400">{activeAccount.address.substring(0,6)}...{activeAccount.address.substring(38)}</span>
                      </p>
                      <p className="text-[14px] leading-relaxed" style={{ color: c.textSub }}>
                        {t.accessRestrictedDesc}
                      </p>
                    </div>
                    <div className="w-full border-t border-dashed my-2" style={{ borderColor: c.divider }} />
                    <p className="text-xs text-gray-500 font-medium">
                      {language === "id" ? "Hubungkan dompet admin resmi untuk melanjutkan." :
                       language === "ms" ? "Sambungkan dompet pentadbir rasmi untuk meneruskan." :
                       language === "ko" ? "계속하려면 공식 관리자 지갑을 연결하세요." :
                       language === "zh" ? "连接官方管理员钱包以继续。" :
                       language === "ar" ? "اتصل بمحفظة المسؤول الرسمية للمتابعة." :
                       "Connect the official admin wallet to continue."}
                    </p>
                    <div className="scale-105">
                      <WalletConnectWrapper c={c} />
                    </div>
                  </div>
                </div>
              ) :

              !isSigned ? (
                <div className="flex flex-col items-center justify-center py-20 h-full animate-in fade-in duration-500">
                  <div className="max-w-md w-full p-8 rounded-3xl text-center flex flex-col items-center gap-6 shadow-2xl" style={glassBox(c.modalBg, c.modalBorder)}>
                    <div className="p-5 rounded-full bg-emerald-500/10 text-emerald-500 ring-8 ring-emerald-500/5">
                      <ShieldCheck size={38} />
                    </div>
                    <div>
                      <div className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-500 text-xs font-black uppercase tracking-widest mb-3">
                        {language === "id" ? "Admin Terdeteksi" : language === "ms" ? "Pentadbir Dikesan" : language === "ko" ? "관리자 감지됨" : language === "zh" ? "检测到管理员" : language === "ar" ? "تم كشف المسؤول" : "Admin Detected"}
                      </div>
                      <h2 className="text-2xl font-bold mb-2 tracking-tight" style={{ color: c.text }}>{t.authSignature}</h2>
                      <p className="text-[14px] leading-relaxed px-2" style={{ color: c.textMid }}>
                        {t.authSignatureDesc}
                      </p>
                    </div>
                    <button
                      onClick={handleSignAdmin}
                      disabled={isSigningLoading}
                      className="w-full flex items-center justify-center gap-3 py-4 px-6 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold shadow-lg shadow-emerald-900/20 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {isSigningLoading ? (
                        <>
                          <Loader2 size={20} className="animate-spin" />
                          {t.waitingSignature}
                        </>
                      ) : (
                        <>
                          <KeyRound size={20} />
                          {t.signAndEnter}
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ) : (

                children
              )
            ) : (

              children
            )}
          </div>
        </main>
      </div>
    </LayoutContext.Provider>
  );
}
