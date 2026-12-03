"use client";

import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { 
  Plus, 
  LayoutTemplate, 
  ArrowRight, 
  ClipboardList, 
  Printer, 
  FileText, 
  KeyRound, 
  Activity, 
  Settings as SettingsIcon 
} from "lucide-react";
import SidebarLayout, { useLayoutTheme } from "@/components/SidebarLayout";
import { useLanguage } from "@/components/LanguageProvider";

// Local translations for the missing cards to avoid modifying the global translations.ts
const localTranslations = {
  id: {
    transactionMonitor: "Monitor Transaksi",
    transactionMonitorDesc: "Audit log transaksi pencoblosan, status antrean, dan visibilitas bilik suara",
    pengaturanDesc: "Konfigurasi 2FA, printer barcode, kunci privat bilik suara, dan impor whitelist DPT",
  },
  en: {
    transactionMonitor: "Transaction Monitor",
    transactionMonitorDesc: "Audit voting transaction logs, queue status, and voting booth visibility",
    pengaturanDesc: "Configure 2FA, barcode printer, voting booth private key, and import DPT whitelist",
  },
  ms: {
    transactionMonitor: "Monitor Transaksi",
    transactionMonitorDesc: "Audit log transaksi pengundian, status giliran, dan keterlihatan bilik undian",
    pengaturanDesc: "Konfigurasikan 2FA, pencetak kod bar, kunci peribadi bilik undian, dan import senarai putih DPT",
  },
  ko: {
    transactionMonitor: "트랜잭션 모니터",
    transactionMonitorDesc: "투표 트랜잭션 로그, 대기열 상태 및 투표소 가시성 감사",
    pengaturanDesc: "2FA, 바코드 프린터, 투표소 개인 키 구성 및 DPT 화이트리스트 가져오기",
  },
  zh: {
    transactionMonitor: "交易监控",
    transactionMonitorDesc: "审计投票交易日志、队列状态和投票站可见性",
    pengaturanDesc: "配置双重身份验证 (2FA)、条形码打印机、投票站私钥并导入 DPT 白名单",
  },
  ar: {
    transactionMonitor: "مراقبة المعاملات",
    transactionMonitorDesc: "تدقيق سجلات معاملات التصويت وحالة الطابور ورؤية كشك التصويت",
    pengaturanDesc: "تكوين المصادقة الثنائية (2FA)، وطابعة الباركود، والمفتاح الخاص لكشك التصويت، واستيراد القائمة البيضاء لـ DPT",
  }
};

export default function DashboardPage() {
  const { t } = useLanguage();

  return (
    <SidebarLayout title={t.dashboard} isDashboard={true}>
      <DashboardContent />
    </SidebarLayout>
  );
}

function DashboardContent() {
  const router = useRouter();
  const { tokens: c, theme } = useLayoutTheme();
  const { t, language } = useLanguage();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const lang = (language || "id") as "id" | "en" | "ms" | "ko" | "zh" | "ar";
  const localT = localTranslations[lang] || localTranslations.en;

  const cards = [
    {
      title: t.registerTps,
      desc: t.registerTpsDesc,
      icon: <Plus size={28} strokeWidth={2.5} />,
      path: "/register",
      color: "#3b82f6",
    },
    {
      title: t.templates,
      desc: t.templatesDesc,
      icon: <LayoutTemplate size={28} strokeWidth={2} />,
      path: "/templates",
      color: "#8b5cf6",
    },
    {
      title: t.inputData,
      desc: t.inputDataDesc,
      icon: <ClipboardList size={28} strokeWidth={2} />,
      path: "/input-data",
      color: "#10b981",
    },
    {
      title: t.cetakBarcode,
      desc: t.cetakBarcodeDesc,
      icon: <Printer size={28} strokeWidth={2} />,
      path: "/dashboard",
      color: "#f59e0b",
    },
    {
      title: t.laporan,
      desc: t.laporanDesc,
      icon: <FileText size={28} strokeWidth={2} />,
      path: "/laporan",
      color: "#0284c7",
    },
    {
      title: localT.transactionMonitor,
      desc: localT.transactionMonitorDesc,
      icon: <Activity size={28} strokeWidth={2} />,
      path: "/admin/monitor",
      color: "#4f46e5",
    },
    {
      title: t.decryptPdf,
      desc: t.decryptPdfDesc,
      icon: <KeyRound size={28} strokeWidth={2} />,
      path: "/decrypt-nik",
      color: "#ec4899",
    },
    {
      title: t.pengaturan,
      desc: localT.pengaturanDesc,
      icon: <SettingsIcon size={28} strokeWidth={2} />,
      path: "/settings",
      color: "#64748b",
    }
  ];

  return (
    <div className="w-full py-2">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 w-full max-w-[1500px] mx-auto">
        {cards.map((card, idx) => (
          <motion.div
            key={card.title}
            initial={mounted ? { opacity: 0, y: 20 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.04, duration: 0.25, ease: "easeOut" }}
            onClick={() => router.push(card.path)}
            style={{ "--card-hover-color": card.color } as React.CSSProperties}
            className="group cursor-pointer rounded-[32px] overflow-hidden bg-white dark:bg-[#161616] border border-[#f1f5f9] dark:border-[#222222] hover:border-[var(--card-hover-color)] p-8 flex flex-col items-center text-center h-full transition-[border-color,background-color] duration-300 shadow-sm dark:shadow-[0_10px_40px_rgba(0,0,0,0.5)] hover:shadow-xl dark:hover:shadow-[0_20px_50px_rgba(0,0,0,0.6)]"
            whileHover={{ y: -6, scale: 1.015, transition: { duration: 0.15, ease: "easeOut" } }}
          >
            <div
              className="absolute inset-0 opacity-0 group-hover:opacity-[0.03] transition-opacity duration-500 pointer-events-none"
              style={{ background: `radial-gradient(circle at center, ${card.color} 0%, transparent 70%)` }}
            />

            <div
              className="w-16 h-16 rounded-2xl flex items-center justify-center mb-6 transition-transform duration-300 group-hover:scale-105 shadow-md"
              style={{ background: card.color, color: "#fff" }}
            >
              {card.icon}
            </div>

            <h2 className="text-xl font-bold mb-2" style={{ color: c.text }}>{card.title}</h2>
            <p className="text-sm font-medium mb-8 leading-relaxed flex-grow" style={{ color: c.textSub }}>{card.desc}</p>

            <div
              className="mt-auto flex items-center gap-2 font-black text-[12px] tracking-[1.5px] uppercase transition-colors duration-300"
              style={{ color: card.color }}
            >
              {t.bukaMenu} <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
