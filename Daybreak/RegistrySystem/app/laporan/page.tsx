"use client";

import { useState, useEffect } from "react";
import {
  FileText,
  Printer,
  Calendar,
  Users,
  Trash2,
  ShieldCheck,
  Info,
  Download,
  Search,
  MapPin,
  Check,
  Cpu,
  BookOpen,
  Upload,
  LockKeyhole,
  AlertCircle,
  Zap
} from "lucide-react";
import SidebarLayout from "@/components/SidebarLayout";
import { useLanguage } from "@/components/LanguageProvider";
import { decryptData, extractPayload } from "../../utils/cryptoUtils";

interface LogEntry {
  nikMasked: string;
  time: string;
  tpsId: number;
}

const localTranslations: Record<string, any> = {
  id: {
    laporanKpu: "Laporan Resmi KPU RI",
    descReports: "Rekapitulasi KPU, monitoring cetak barcode, verifikasi status cetak & rekapitulasi data pemilih di lapangan.",
    totalVoters: "Total Pemilih",
    reportingTps: "TPS Terdata",
    blockchainSync: "Status Sinkronisasi",
    exportSection: "Pusat Ekspor & Cetak Dokumen",
    searchPlaceholder: "Cari NIK, TPS ID...",
    voterNik: "NIK Pemilih",
    clearLogs: "Bersihkan Riwayat",
    printPdf: "Cetak Dokumen (PDF)",
    exportCsv: "Ekspor ke CSV",
    exportExcel: "Ekspor ke Excel",
    exportWord: "Ekspor ke Word",
    exportJson: "Ekspor ke JSON",
    noDataFound: "Data laporan tidak ditemukan.",
    clearLogsConfirm: "Apakah Anda yakin ingin menghapus semua riwayat laporan?",
    sheetUnit: "Lembar",
    tpsUnit: "TPS",
    voterUnit: "Orang",
    validTime: "Waktu Cetak",
    loadTpsFileTitle: "Muat File Laporan TPS (.enc)",
    loadTpsFileDesc: "Unggah berkas pemilih terenkripsi untuk melihat daftar pemilih dan memverifikasi status cetak.",
    chooseFile: "Pilih File .enc",
    loadReport: "Muat Laporan",
    exportSectionDesc: "Ekspor dalam format resmi untuk cetak, analisis lapangan, dan cadangan.",
    printAndExport: "Cetak & Ekspor",
    allTps: "Semua TPS",
    printStatus: "Status Cetak",
    allStatus: "Semua Status",
    printed: "Sudah Dicetak",
    unprinted: "Belum Dicetak",
    aesPassword: "Password AES",
    status: "Status",
  },
  en: {
    laporanKpu: "KPU RI Official Report",
    descReports: "KPU Recapitulation, barcode print monitoring, verification status & voter data recapitulation.",
    totalVoters: "Total Voters",
    reportingTps: "Reporting TPS",
    blockchainSync: "Sync Status",
    exportSection: "Export & Print Control Center",
    searchPlaceholder: "Search NIK, TPS ID...",
    voterNik: "Voter NIK",
    clearLogs: "Clear History",
    printPdf: "Print Document (PDF)",
    exportCsv: "Export to CSV",
    exportExcel: "Export to Excel",
    exportWord: "Export to Word",
    exportJson: "Export to JSON",
    noDataFound: "No report data found.",
    clearLogsConfirm: "Are you sure you want to clear all report history?",
    sheetUnit: "Sheets",
    tpsUnit: "TPS",
    voterUnit: "People",
    validTime: "Print Timestamp",
    loadTpsFileTitle: "Load TPS Report File (.enc)",
    loadTpsFileDesc: "Upload encrypted voter file to view voter list and verify print status.",
    chooseFile: "Choose .enc File",
    loadReport: "Load Report",
    exportSectionDesc: "Export official formats for printing, field analysis, and backups.",
    printAndExport: "Print & Export",
    allTps: "All TPS",
    printStatus: "Print Status",
    allStatus: "All Status",
    printed: "Printed",
    unprinted: "Unprinted",
    aesPassword: "AES Password",
    status: "Status",
  },
  ms: {
    laporanKpu: "Laporan Rasmi KPU RI",
    descReports: "Rekapitulasi KPU, pemantauan cetak kod bar, status pengesahan & rekapitulasi data pemilih di lapangan.",
    totalVoters: "Jumlah Pengundi",
    reportingTps: "TPS Terdaftar",
    blockchainSync: "Status Penyegerakan",
    exportSection: "Pusat Eksport & Cetak Dokumen",
    searchPlaceholder: "Cari NIK, TPS ID...",
    voterNik: "NIK Pengundi",
    clearLogs: "Padam Sejarah",
    printPdf: "Cetak Dokumen (PDF)",
    exportCsv: "Eksport ke CSV",
    exportExcel: "Eksport ke Excel",
    exportWord: "Eksport ke Word",
    exportJson: "Eksport ke JSON",
    noDataFound: "Tiada data laporan ditemui.",
    clearLogsConfirm: "Adakah anda pasti mahu pemadamkan semua sejarah laporan?",
    sheetUnit: "Helaian",
    tpsUnit: "TPS",
    voterUnit: "Orang",
    validTime: "Masa Cetak",
    loadTpsFileTitle: "Muat Fail Laporan TPS (.enc)",
    loadTpsFileDesc: "Muat naik fail pengundi disulitkan untuk melihat senarai pengundi dan mengesahkan status cetak.",
    chooseFile: "Pilih Fail .enc",
    loadReport: "Muat Laporan",
    exportSectionDesc: "Eksport format rasmi untuk cetakan, analisis lapangan, dan sandaran.",
    printAndExport: "Cetak & Eksport",
    allTps: "Semua TPS",
    printStatus: "Status Cetak",
    allStatus: "Semua Status",
    printed: "Sudah Dicetak",
    unprinted: "Belum Dicetak",
    aesPassword: "Kata Laluan AES",
    status: "Status",
  },
  ko: {
    laporanKpu: "KPU RI 공식 보고서",
    descReports: "KPU 요약, 바코드 인쇄 모니터링, 인쇄 상태 검증 및 유권자 데이터 정리.",
    totalVoters: "총 유권자 수",
    reportingTps: "보고 중인 TPS",
    blockchainSync: "동기화 상태",
    exportSection: "내보내기 및 인쇄 제어 센터",
    searchPlaceholder: "NIK, TPS ID 검색...",
    voterNik: "유권자 NIK",
    clearLogs: "기록 지우기",
    printPdf: "문서 인쇄 (PDF)",
    exportCsv: "CSV로 내보내기",
    exportExcel: "Excel로 내보내기",
    exportWord: "Word로 내보내기",
    exportJson: "JSON으로 내보내기",
    noDataFound: "보고서 데이터가 없습니다.",
    clearLogsConfirm: "모든 보고서 기록을 지우시겠습니까?",
    sheetUnit: "장",
    tpsUnit: "TPS",
    voterUnit: "명",
    validTime: "인쇄 시간",
    loadTpsFileTitle: "TPS 보고서 파일 로드 (.enc)",
    loadTpsFileDesc: "암호화된 유권자 파일을 업로드하여 유권자 목록을 보고 인쇄 상태를 검증합니다.",
    chooseFile: "파일 선택 (.enc)",
    loadReport: "보고서 로드",
    exportSectionDesc: "인쇄, 현장 분석 및 백업을 위해 공식 형식으로 내보냅니다.",
    printAndExport: "인쇄 및 내보내기",
    allTps: "모든 TPS",
    printStatus: "인쇄 상태",
    allStatus: "모든 상태",
    printed: "인쇄 완료",
    unprinted: "미인쇄",
    aesPassword: "AES 비밀번호",
    status: "상태",
  },
  zh: {
    laporanKpu: "KPU RI 官方报告",
    descReports: "KPU 汇总，条形码打印监控，打印状态验证及选民数据统计分析。",
    totalVoters: "总选民数",
    reportingTps: "报告 TPS 数",
    blockchainSync: "同步状态",
    exportSection: "导出与打印控制中心",
    searchPlaceholder: "搜索 NIK、TPS ID...",
    voterNik: "选民 NIK",
    clearLogs: "清除历史",
    printPdf: "打印文档 (PDF)",
    exportCsv: "导出为 CSV",
    exportExcel: "导出为 Excel",
    exportWord: "导出为 Word",
    exportJson: "导出为 JSON",
    noDataFound: "未找到报告数据。",
    clearLogsConfirm: "确定要清除所有报告历史记录吗？",
    sheetUnit: "张",
    tpsUnit: "TPS",
    voterUnit: "人",
    validTime: "打印时间",
    loadTpsFileTitle: "载入 TPS 报告文件 (.enc)",
    loadTpsFileDesc: "上传加密选民文件以查看选民列表并验证打印状态。",
    chooseFile: "选择 .enc 文件",
    loadReport: "载入报告",
    exportSectionDesc: "导出官方格式用于打印、现场分析和备份。",
    printAndExport: "打印与导出",
    allTps: "所有 TPS",
    printStatus: "打印状态",
    allStatus: "所有状态",
    printed: "已打印",
    unprinted: "未打印",
    aesPassword: "AES 密码",
    status: "状态",
  },
  ar: {
    laporanKpu: "تقرير رسمي للمفوضية KPU RI",
    descReports: "خلاصة المفوضية العامة، ومراقبة طباعة الرمز الباركود، والتحقق من حالة الطباعة وناخبين.",
    totalVoters: "إجمالي الناخبين",
    reportingTps: "مراكز TPS النشطة",
    blockchainSync: "حالة المزامنة",
    exportSection: "مركز التحكم بالتصدير والطباعة",
    searchPlaceholder: "البحث عن الهوية NIK، أو مركز TPS...",
    voterNik: "الرقم القومي للناخب",
    clearLogs: "مسح السجل",
    printPdf: "طباعة المستند (PDF)",
    exportCsv: "تصدير إلى CSV",
    exportExcel: "تصدير إلى Excel",
    exportWord: "تصدير إلى Word",
    exportJson: "تصدير إلى JSON",
    noDataFound: "لم يتم العثور على بيانات التقرير.",
    clearLogsConfirm: "هل أنت متأكد من مسح جميع سجلات التقرير؟",
    sheetUnit: "ورقة",
    tpsUnit: "TPS",
    voterUnit: "شخص",
    validTime: "طابع وقت الطباعة",
    loadTpsFileTitle: "تحميل ملف تقرير TPS (.enc)",
    loadTpsFileDesc: "قم بتحميل ملف الناخبين المشفر لعرض قائمة الناخبين والتحقق من حالة الطباعة.",
    chooseFile: "اختر ملف .enc",
    loadReport: "تحميل التقرير",
    exportSectionDesc: "تصدير التنسيقات الرسمية للطباعة والتحليل الميداني والنسخ الاحتياطي.",
    printAndExport: "طباعة وتصدير",
    allTps: "كل مراكز TPS",
    printStatus: "حالة الطباعة",
    allStatus: "كل الحالات",
    printed: "تمت الطباعة",
    unprinted: "لم تتم الطباعة",
    aesPassword: "كلمة مرور AES",
    status: "الحالة",
  }
};

const MOCK_SEEDED_LOGS = [
  { nikMasked: "3171010047", time: "Minggu, 5 Juli 2026 pukul 11.59.47", tpsId: 1 },
  { nikMasked: "3171010046", time: "Minggu, 5 Juli 2026 pukul 11.58.34", tpsId: 1 },
  { nikMasked: "3171010045", time: "Minggu, 5 Juli 2026 pukul 11.57.00", tpsId: 1 },
  { nikMasked: "3171010044", time: "Minggu, 5 Juli 2026 pukul 11.48.25", tpsId: 2 },
  { nikMasked: "3171010043", time: "Minggu, 5 Juli 2026 pukul 11.47.35", tpsId: 2 },
  { nikMasked: "3171010042", time: "Minggu, 5 Juli 2026 pukul 11.47.02", tpsId: 3 },
  { nikMasked: "3171010041", time: "Minggu, 5 Juli 2026 pukul 11.43.57", tpsId: 3 },
  { nikMasked: "3171010040", time: "Minggu, 5 Juli 2026 pukul 11.28.40", tpsId: 4 },
  { nikMasked: "3171010039", time: "Minggu, 5 Juli 2026 pukul 11.28.09", tpsId: 5 }
];

export default function LaporanPage() {
  const { language } = useLanguage();
  const t = localTranslations[language] || localTranslations.id;

  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [mounted, setMounted] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTpsFilter, setSelectedTpsFilter] = useState("all");
  const [showExportDropdown, setShowExportDropdown] = useState(false);
  const [selectedStatusFilter, setSelectedStatusFilter] = useState("all"); // 'all' | 'printed' | 'unprinted'

  // File Upload states for reports
  const [encryptedFileContent, setEncryptedFileContent] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [importedVoters, setImportedVoters] = useState<any[]>([]);

  useEffect(() => {
    setMounted(true);
    
    // Fetch logs from server database (.data)
    const fetchServerLogs = async () => {
      try {
        const res = await fetch("/api/admin/print-logs");
        if (res.ok) {
          const data = await res.json();
          if (data.success && Array.isArray(data.logs)) {
            // Sort by time or display in natural order
            setLogs(data.logs);
            // Sync with local storage
            localStorage.setItem("barcode_print_logs", JSON.stringify(data.logs));
            return;
          }
        }
      } catch (e) {
        console.error("Gagal mengambil log print dari server:", e);
      }
      
      // Fallback to localStorage if server fails
      let savedLogs = localStorage.getItem("barcode_print_logs");
      let parsedLogs = [];
      if (!savedLogs) {
        localStorage.setItem("barcode_print_logs", JSON.stringify(MOCK_SEEDED_LOGS));
        parsedLogs = MOCK_SEEDED_LOGS;
      } else {
        try {
          parsedLogs = JSON.parse(savedLogs);
        } catch (e) {
          parsedLogs = MOCK_SEEDED_LOGS;
        }
      }
      setLogs(parsedLogs);
    };

    fetchServerLogs();

    // Load imported voters if any
    let savedVoters = localStorage.getItem("kpu_imported_voters");
    if (savedVoters) {
      try {
        setImportedVoters(JSON.parse(savedVoters));
      } catch (e) {
        console.error("Gagal membaca kpu_imported_voters", e);
      }
    }
  }, []);

  const handlePrint = () => {
    window.print();
  };

  const handleClearLogs = async () => {
    if (confirm(t.clearLogsConfirm)) {
      try {
        await fetch("/api/admin/print-logs", { method: "DELETE" });
      } catch (e) {
        console.error("Gagal menghapus log print di server:", e);
      }
      localStorage.setItem("barcode_print_logs", "[]");
      setLogs([]);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setEncryptedFileContent(null);
    setError("");

    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target?.result) {
        setEncryptedFileContent(event.target.result as string);
      }
    };
    reader.readAsText(file);
  };

  const handleDecryptFile = async () => {
    setError("");
    if (!encryptedFileContent) {
      setError(language === "id" ? "Pilih file .enc terlebih dahulu" : "Please select .enc file first");
      return;
    }
    if (!password) {
      setError(language === "id" ? "Password AES wajib diisi" : "AES password is required");
      return;
    }

    try {
      const decryptedRaw = await decryptData(encryptedFileContent, password);
      if (!decryptedRaw) {
        setError(language === "id" ? "Password salah atau berkas rusak" : "Incorrect password or corrupted file");
        return;
      }

      const { data: decryptedData } = extractPayload(decryptedRaw);
      if (!Array.isArray(decryptedData)) {
        setError(language === "id" ? "Format data pemilih tidak valid" : "Invalid voter data format");
        return;
      }

      setImportedVoters(decryptedData);
      localStorage.setItem("kpu_imported_voters", JSON.stringify(decryptedData));
      setPassword("");
    } catch (e: any) {
      setError(e.message || "Gagal mendekripsi berkas");
    }
  };

  const handleClearFile = () => {
    setImportedVoters([]);
    localStorage.removeItem("kpu_imported_voters");
    setFileName("");
    setEncryptedFileContent(null);
    setPassword("");
    setError("");

    // Reset file input element value so that uploading the same file again triggers onChange
    const fileInput = document.getElementById("enc-file-upload-laporan") as HTMLInputElement;
    if (fileInput) {
      fileInput.value = "";
    }
  };

  // Masking helper
  const maskNik = (nik: string) => nik;

  // Determine what data to display and print
  const isFileLoaded = importedVoters.length > 0;

  // Map voter data or log data to consistent row format
  const allRows = isFileLoaded
    ? importedVoters.map((voter) => {
        const masked = maskNik(voter.nik);
        const logMatch = logs.find(
          (l) => l.nikMasked.replace(/\*/g, "") === voter.nik || l.nikMasked === voter.nik
        );
        return {
          nikMasked: masked,
          time: logMatch ? logMatch.time : "-",
          tpsId: voter.tpsId,
          status: !!logMatch,
        };
      })
    : logs.map((log) => ({
        nikMasked: log.nikMasked.replace(/\*/g, ""),
        time: log.time,
        tpsId: log.tpsId,
        status: true,
      }));

  // Apply filters: search query, TPS filter, and status filter
  const filteredRows = allRows.filter((row) => {
    const query = searchQuery.trim().toLowerCase();
    const matchesSearch =
      row.nikMasked.toLowerCase().includes(query) ||
      `tps ${row.tpsId}`.toLowerCase().includes(query) ||
      row.time.toLowerCase().includes(query);

    const matchesTps =
      selectedTpsFilter === "all" ||
      String(row.tpsId) === selectedTpsFilter;

    const matchesStatus =
      selectedStatusFilter === "all" ||
      (selectedStatusFilter === "printed" && row.status) ||
      (selectedStatusFilter === "unprinted" && !row.status);

    return matchesSearch && matchesTps && matchesStatus;
  });

  // Extract unique TPS IDs for filtering
  const uniqueTpsIds = Array.from(
    new Set(allRows.map((r) => r.tpsId).filter(Boolean))
  ).sort((a, b) => Number(a) - Number(b));

  // Export functions aligned with simplified layout
  const handleExportCSV = () => {
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "No,NIK,Waktu Cetak,Status\n";

    filteredRows.forEach((row, index) => {
      const csvRow = [
        index + 1,
        `"${row.nikMasked}"`,
        `"${row.time}"`,
        row.status ? "SUDAH DICETAK" : "BELUM DICETAK"
      ].join(",");
      csvContent += csvRow + "\n";
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `laporan_cetak_barcode_tps_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportExcel = () => {
    const tableHtml = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="utf-8">
        <style>
          table { border-collapse: collapse; font-family: Arial, sans-serif; }
          th { background-color: #2563eb; color: white; font-weight: bold; border: 1px solid #ddd; padding: 8px; font-size: 11px; }
          td { border: 1px solid #ddd; padding: 8px; font-size: 11px; }
        </style>
      </head>
      <body>
        <table>
          <thead>
            <tr>
              <th>No</th>
              <th>NIK</th>
              <th>Waktu Cetak</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${filteredRows.map((row, index) => `
              <tr>
                <td style="text-align: center;">${index + 1}</td>
                <td>${row.nikMasked}</td>
                <td>${row.time}</td>
                <td style="text-align: center;">${row.status ? "✓" : "-"}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </body>
      </html>
    `;

    const blob = new Blob([tableHtml], { type: "application/vnd.ms-excel" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `laporan_cetak_excel_${Date.now()}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportWord = () => {
    const docHtml = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: 'Times New Roman', serif; }
          table { width: 100%; border-collapse: collapse; }
          th, td { border: 1px solid black; padding: 6px; font-size: 10pt; }
          th { background-color: #f3f4f6; }
        </style>
      </head>
      <body>
        <table>
          <thead>
            <tr>
              <th style="width: 10%;">No</th>
              <th>NIK</th>
              <th>Waktu Cetak</th>
              <th style="width: 20%;">Status</th>
            </tr>
          </thead>
          <tbody>
            ${filteredRows.map((row, index) => `
              <tr>
                <td style="text-align: center;">${index + 1}</td>
                <td style="font-family: monospace;">${row.nikMasked}</td>
                <td>${row.time}</td>
                <td style="text-align: center;">${row.status ? "✓" : "-"}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </body>
      </html>
    `;

    const blob = new Blob([docHtml], { type: "application/msword" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `laporan_cetak_word_${Date.now()}.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportJSON = () => {
    const outputData = filteredRows.map((row, idx) => ({
      no: idx + 1,
      nik: row.nikMasked,
      waktuCetak: row.time,
      status: row.status ? "SUDAH DICETAK" : "BELUM DICETAK"
    }));

    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(outputData, null, 2));
    const link = document.createElement("a");
    link.setAttribute("href", dataStr);
    link.setAttribute("download", `laporan_cetak_raw_${Date.now()}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const totalVotersCount = allRows.length;
  const uniqueTpsCount = uniqueTpsIds.length;
  const printedVotersCount = allRows.filter((r) => r.status).length;

  const tpsFilterLabel = {
    id: "Filter Nomor TPS",
    en: "Filter TPS Number",
    ms: "Tapis Nombor TPS",
    ko: "TPS 번호 필터",
    zh: "过滤 TPS 编号",
    ar: "تصفية رقم مركز الاقتراع"
  }[language] || "Filter TPS Number";

  if (!mounted) return null;

  return (
    <SidebarLayout title={t.laporanKpu}>
      <div className="page-large-font space-y-6 pt-4 font-sans text-slate-900 dark:text-slate-100 relative print:hidden animate-in fade-in duration-500">
        
        {/* Glowing Mesh Gradients */}
        <div className="absolute top-[-100px] right-[10%] w-[450px] h-[450px] bg-gradient-to-tr from-blue-500/10 to-indigo-500/10 dark:from-blue-500/5 dark:to-indigo-500/5 rounded-full blur-3xl pointer-events-none -z-10" />
        <div className="absolute bottom-[20%] left-[-100px] w-[350px] h-[350px] bg-gradient-to-tr from-violet-500/10 to-blue-500/10 dark:from-violet-500/5 dark:to-blue-500/5 rounded-full blur-3xl pointer-events-none -z-10" />



        {/* Upload TPS File Card */}
        <div className="bg-white/70 dark:bg-[#151515]/70 backdrop-blur-md border border-slate-200/60 dark:border-white/5 rounded-3xl p-6 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div>
              <h3 className="text-sm font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                <Upload size={14} className="text-blue-500" />
                {t.loadTpsFileTitle}
              </h3>
              <p className="text-xs text-slate-400 dark:text-slate-500 font-bold mt-1">
                {t.loadTpsFileDesc}
              </p>
            </div>
            
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1 lg:max-w-2xl justify-end">
              <input
                type="file"
                accept=".enc"
                onChange={handleFileUpload}
                className="hidden"
                id="enc-file-upload-laporan"
              />
              <label
                htmlFor="enc-file-upload-laporan"
                className="flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 rounded-xl text-[10px] tracking-wider uppercase font-black cursor-pointer border border-dashed border-slate-350 dark:border-white/10 text-slate-700 dark:text-slate-300 transition-all"
              >
                <Upload size={13} />
                <span>{fileName || t.chooseFile}</span>
              </label>

              <div className="relative flex items-center">
                <LockKeyhole size={13} className="absolute left-3 text-slate-400" />
                <input
                  type="password"
                  placeholder={t.aesPassword}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full sm:w-44 p-2.5 pl-9 text-[10px] font-semibold bg-slate-50 dark:bg-[#1a1a1a]/60 border border-slate-200 dark:border-white/5 dark:text-white rounded-xl outline-none focus:border-blue-500/40 transition-all animate-none"
                />
              </div>

              <button
                onClick={handleDecryptFile}
                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-[10px] tracking-wider uppercase border-none cursor-pointer shadow-md hover:shadow-blue-500/25 transition-all"
              >
                {t.loadReport}
              </button>

              {isFileLoaded && (
                <button
                  onClick={handleClearFile}
                  className="px-3 py-2.5 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-xl font-bold text-[10px] tracking-wider uppercase border-none cursor-pointer transition-all"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
          {error && (
            <div className="mt-3 flex items-center gap-1.5 text-[9px] text-red-500 font-bold uppercase tracking-wider">
              <AlertCircle size={12} />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Export & Controls Center */}
        <div className="bg-white/70 dark:bg-[#151515]/70 backdrop-blur-md border border-slate-200/60 dark:border-white/5 rounded-3xl p-6 shadow-sm relative z-20">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-5 border-b border-slate-100 dark:border-white/5 pb-5 mb-5">
            <div>
              <h3 className="text-sm font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                <Download size={14} className="text-blue-500" /> {t.exportSection}
              </h3>
              <p className="text-xs text-slate-400 dark:text-slate-500 font-bold mt-1">{t.exportSectionDesc}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <button
                  onClick={() => setShowExportDropdown(!showExportDropdown)}
                  disabled={filteredRows.length === 0}
                  className="flex items-center gap-1.5 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:hover:bg-emerald-600 text-white rounded-xl font-bold text-[10px] tracking-wider uppercase transition-all shadow-md hover:shadow-emerald-500/25 border-none cursor-pointer"
                >
                  <Printer size={13} />
                  <span>{t.printAndExport}</span>
                </button>

                {showExportDropdown && (
                  <>
                    <div
                      style={{ position: 'fixed', inset: 0, zIndex: 40 }}
                      onClick={() => setShowExportDropdown(false)}
                    />
                    <div style={{
                      position: 'absolute',
                      top: '105%',
                      left: 0,
                      background: 'rgba(30, 41, 59, 0.95)',
                      backdropFilter: 'blur(10px)',
                      border: '1px solid rgba(255, 255, 255, 0.1)',
                      borderRadius: '12px',
                      boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 8px 10px -6px rgba(0, 0, 0, 0.5)',
                      zIndex: 50,
                      overflow: 'hidden',
                      display: 'flex',
                      flexDirection: 'column',
                      minWidth: '200px'
                    }}>
                      <button
                        onClick={() => {
                          setShowExportDropdown(false);
                          handlePrint();
                        }}
                        style={{
                          padding: '0.85rem 1.25rem',
                          background: 'transparent',
                          border: 'none',
                          color: 'white',
                          textAlign: 'left',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.75rem',
                          fontSize: '0.875rem',
                          fontWeight: 600,
                          transition: 'background 0.2s',
                          width: '100%'
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)'}
                        onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                      >
                        <Printer size={16} style={{ color: '#34d399' }} />
                        <span>{t.printPdf}</span>
                      </button>

                      <button
                        onClick={() => {
                          setShowExportDropdown(false);
                          handleExportCSV();
                        }}
                        style={{
                          padding: '0.85rem 1.25rem',
                          background: 'transparent',
                          border: 'none',
                          color: 'white',
                          textAlign: 'left',
                          borderTop: '1px solid rgba(255, 255, 255, 0.1)',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.75rem',
                          fontSize: '0.875rem',
                          fontWeight: 600,
                          transition: 'background 0.2s',
                          width: '100%'
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)'}
                        onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                      >
                        <Download size={16} style={{ color: '#60a5fa' }} />
                        <span>{language === 'id' ? 'Ekspor CSV' : 'Export to CSV'}</span>
                      </button>

                      <button
                        onClick={() => {
                          setShowExportDropdown(false);
                          handleExportExcel();
                        }}
                        style={{
                          padding: '0.85rem 1.25rem',
                          background: 'transparent',
                          border: 'none',
                          color: 'white',
                          textAlign: 'left',
                          borderTop: '1px solid rgba(255, 255, 255, 0.1)',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.75rem',
                          fontSize: '0.875rem',
                          fontWeight: 600,
                          transition: 'background 0.2s',
                          width: '100%'
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)'}
                        onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                      >
                        <Download size={16} style={{ color: '#a78bfa' }} />
                        <span>{language === 'id' ? 'Ekspor Excel' : 'Export to Excel'}</span>
                      </button>

                      <button
                        onClick={() => {
                          setShowExportDropdown(false);
                          handleExportWord();
                        }}
                        style={{
                          padding: '0.85rem 1.25rem',
                          background: 'transparent',
                          border: 'none',
                          color: 'white',
                          textAlign: 'left',
                          borderTop: '1px solid rgba(255, 255, 255, 0.1)',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.75rem',
                          fontSize: '0.875rem',
                          fontWeight: 600,
                          transition: 'background 0.2s',
                          width: '100%'
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)'}
                        onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                      >
                        <Download size={16} style={{ color: '#f472b6' }} />
                        <span>{language === 'id' ? 'Ekspor Word' : 'Export to Word'}</span>
                      </button>

                      <button
                        onClick={() => {
                          setShowExportDropdown(false);
                          handleExportJSON();
                        }}
                        style={{
                          padding: '0.85rem 1.25rem',
                          background: 'transparent',
                          border: 'none',
                          color: 'white',
                          textAlign: 'left',
                          borderTop: '1px solid rgba(255, 255, 255, 0.1)',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.75rem',
                          fontSize: '0.875rem',
                          fontWeight: 600,
                          transition: 'background 0.2s',
                          width: '100%'
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)'}
                        onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                      >
                        <Download size={16} style={{ color: '#fbbf24' }} />
                        <span>{t.exportJson}</span>
                      </button>
                    </div>
                  </>
                )}
              </div>

              {/* Clear logs */}
              {logs.length > 0 && (
                <button
                  onClick={handleClearLogs}
                  className="flex items-center gap-1.5 px-3 py-2.5 bg-transparent border border-red-500/20 hover:bg-red-500/5 text-red-500 rounded-xl font-bold text-[10px] tracking-wider uppercase transition-all cursor-pointer"
                >
                  <Trash2 size={13} />
                  <span>{t.clearLogs}</span>
                </button>
              )}
            </div>
          </div>

          {/* Interactive Filters Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Search Input */}
            <div className="relative flex items-center">
              <Search size={14} className="absolute left-3.5 text-slate-400" />
              <input
                type="text"
                placeholder={t.searchPlaceholder}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full p-2.5 pl-10 text-[10px] font-semibold bg-slate-50 dark:bg-[#1a1a1a]/60 border border-slate-200 dark:border-white/5 dark:text-white rounded-xl outline-none focus:border-blue-500/40 focus:ring-1 focus:ring-blue-500/25 transition-all placeholder-slate-400"
              />
            </div>

            {/* TPS Selector Dropdown */}
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-455 dark:text-slate-500 font-bold whitespace-nowrap">{tpsFilterLabel}:</span>
              <select
                value={selectedTpsFilter}
                onChange={(e) => setSelectedTpsFilter(e.target.value)}
                className="w-full p-2.5 text-[10px] font-bold bg-slate-50 dark:bg-[#1a1a1a]/60 border border-slate-200 dark:border-white/5 dark:text-white rounded-xl outline-none focus:border-blue-500/40 cursor-pointer"
              >
                <option value="all">{t.allTps}</option>
                {uniqueTpsIds.map((tpsId) => {
                  const isCurrentFileTps = isFileLoaded && importedVoters.some(v => v.tpsId === tpsId);
                  const optionLabel = isCurrentFileTps && fileName
                    ? fileName
                    : `TPS ${tpsId}`;
                  return (
                    <option key={tpsId} value={String(tpsId)}>
                      {optionLabel}
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Status Selector Dropdown */}
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-455 dark:text-slate-500 font-bold whitespace-nowrap">
                {t.printStatus}:
              </span>
              <select
                value={selectedStatusFilter}
                onChange={(e) => setSelectedStatusFilter(e.target.value)}
                className="w-full p-2.5 text-[10px] font-bold bg-slate-50 dark:bg-[#1a1a1a]/60 border border-slate-200 dark:border-white/5 dark:text-white rounded-xl outline-none focus:border-blue-500/40 cursor-pointer"
              >
                <option value="all">{t.allStatus}</option>
                <option value="printed">{t.printed}</option>
                <option value="unprinted">{t.unprinted}</option>
              </select>
            </div>
          </div>
        </div>

        {/* Interactive Data Table */}
        <div className="bg-white/70 dark:bg-[#151515]/70 backdrop-blur-md border border-slate-200/60 dark:border-white/5 rounded-3xl p-6 shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="text-slate-400 dark:text-slate-500 border-b border-slate-150 dark:border-white/5 font-bold text-[10px] tracking-wider">
                  <th className="pb-3 pr-2 w-12 text-center">NO</th>
                  <th className="pb-3 px-4 text-left">{t.voterNik}</th>
                  <th className="pb-3 px-4 text-left">{t.validTime}</th>
                  <th className="pb-3 pl-2 text-center w-36">{t.status.toUpperCase()}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5 font-medium">
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-12 text-center text-slate-400 dark:text-slate-500 font-bold">
                      {t.noDataFound}
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row, index) => (
                    <tr key={index} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.015] transition-colors border-b border-slate-100 dark:border-white/5">
                      <td className="py-4 pr-2 text-center text-slate-455 dark:text-slate-500 font-bold">{index + 1}</td>
                      <td className="py-4 px-4">
                        <span className="px-2.5 py-1 bg-blue-500/10 dark:bg-blue-500/20 text-blue-650 dark:text-blue-400 text-sm font-mono tracking-wider font-extrabold rounded-lg">
                          {row.nikMasked}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-slate-700 dark:text-slate-350 font-semibold">{row.time}</td>
                      <td className="py-4 pl-2 text-center">
                        {row.status ? (
                          <span className="inline-flex items-center justify-center w-5 h-5 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 rounded-full">
                            <Check size={12} className="stroke-[3]" />
                          </span>
                        ) : (
                          <span className="text-slate-350 dark:text-slate-650 font-bold">-</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>

      {/* Printer styles: Hidden on screen, only prints pure table */}
      <div className="hidden print:block w-full bg-white text-black p-0" id="printable-laporan">
        <table className="w-full border-collapse text-xs text-black" style={{ border: '1px solid black', color: '#000', fontFamily: 'monospace' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid black', background: '#f1f5f9' }}>
              <th className="border border-black px-3 py-2.5 text-center font-bold uppercase w-16 text-black">NO</th>
              <th className="border border-black px-4 py-2.5 text-left font-bold uppercase text-black">{t.voterNik}</th>
              <th className="border border-black px-4 py-2.5 text-left font-bold uppercase text-black">{t.validTime}</th>
              <th className="border border-black px-3 py-2.5 text-center font-bold uppercase w-32 text-black">STATUS</th>
            </tr>
          </thead>
          <tbody>
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan={4} className="border border-black px-4 py-8 text-center text-black italic font-semibold">
                  -- {t.noDataFound} --
                </td>
              </tr>
            ) : (
              filteredRows.map((row, index) => (
                <tr key={index} style={{ borderBottom: '1px solid black' }}>
                  <td className="border border-black px-3 py-2 text-center text-black">{index + 1}</td>
                  <td className="border border-black px-4 py-2 text-center font-bold text-black">{row.nikMasked}</td>
                  <td className="border border-black px-4 py-2 text-black">{row.time}</td>
                  <td className="border border-black px-3 py-2 text-center text-black font-bold">
                    {row.status ? "✓" : "-"}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </SidebarLayout>
  );
}
