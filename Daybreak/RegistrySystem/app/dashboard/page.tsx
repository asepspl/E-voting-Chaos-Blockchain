"use client";

import { useState, useEffect } from 'react';
import { Upload, QrCode, LockKeyhole, AlertCircle, FileText, Printer, Copy, Check, KeyRound, Download } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { decryptData, extractPayload } from '../../utils/cryptoUtils';
import SidebarLayout from "@/components/SidebarLayout";
import { useLanguage } from "@/components/LanguageProvider";
import { useRouter } from 'next/navigation';

interface LogEntry {
  nikMasked: string;
  time: string;
  tpsId: number;
}

interface BarcodeSettings {
  headerText: string;
  warning1: string;
  warning2: string;
  warning3: string;
}

export default function DashboardPage() {
  const { t, language } = useLanguage();
  const router = useRouter();
  const [encryptedFileContent, setEncryptedFileContent] = useState<string | null>(null);
  const [fileName, setFileName] = useState('');
  const [password, setPassword] = useState('');
  const [nikSearch, setNikSearch] = useState('');
  const [qrData, setQrData] = useState<string | null>(null);
  const [currentTpsId, setCurrentTpsId] = useState<number>(1);
  const [currentLocation, setCurrentLocation] = useState("");
  const [error, setError] = useState('');
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [copied, setCopied] = useState(false);
  const [showPrintDropdown, setShowPrintDropdown] = useState(false);

  const [settings, setSettings] = useState<BarcodeSettings>({
    headerText: 'Komisi Pemilihan Umum\nRepublik Indonesia',
    warning1: 'Jangan membuang kertas barcode jika belum digunakan.',
    warning2: 'Barcode hanya berlaku pada TPS yang anda tempati saat ini.',
    warning3: 'Barcode ini hanya untuk sekali pakai, pastikan untuk membuang kertas ke tempat yang seharusnya.'
  });

  useEffect(() => {
    const savedSettings = localStorage.getItem('barcodeSettings');
    if (savedSettings) {
      try {
        setSettings(JSON.parse(savedSettings));
      } catch (e) {
        console.error("Gagal membaca pengaturan barcode", e);
      }
    }

    const savedLogs = localStorage.getItem('barcode_print_logs');
    if (savedLogs) {
      try {
        setLogs(JSON.parse(savedLogs));
      } catch (e) {
        console.error("Gagal membaca riwayat log", e);
      }
    }
  }, []);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setEncryptedFileContent(null);
    setQrData(null);
    setError('');

    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target?.result) {
        setEncryptedFileContent(event.target.result as string);
      }
    };
    reader.readAsText(file);
  };

  const handleGenerateBarcode = async () => {
    setError('');
    setQrData(null);

    if (!encryptedFileContent) {
      setError(t.uploadEncFileFirst);
      return;
    }
    if (!password) {
      setError(t.aesPasswordRequired);
      return;
    }
    if (!nikSearch) {
      setError(t.nikToPrintRequired);
      return;
    }

    const decryptedRaw = await decryptData(encryptedFileContent, password);

    if (!decryptedRaw) {
      setError(t.decryptFailed);
      return;
    }

    const { data: decryptedData, verified, publicKey } = extractPayload(decryptedRaw);

    if (!Array.isArray(decryptedData)) {
      setError(t.invalidFileData);
      return;
    }

    if (publicKey) {
      console.info(
        verified
          ? `[ML-DSA ✅ VERIFIED] File autentik. Public Key: ${publicKey.slice(0, 32)}...`
          : `[ML-DSA ⚠️ INVALID] File mungkin telah dimodifikasi! Public Key: ${publicKey.slice(0, 32)}...`
      );
    }

    const targetNik = nikSearch.trim();
    const voterData = decryptedData.find((v: any) => v.nik === targetNik);

    if (!voterData) {
      setError(`${t.nik} ${targetNik} ${t.nikNotFoundInFile}`);
      return;
    }

    setQrData(voterData.qrPayload);
    setCurrentTpsId(voterData.tpsId);
    setCurrentLocation(voterData.targetLokasi || "");

    const maskNik = (nik: string) => nik;

    const newLog: LogEntry = {
      nikMasked: maskNik(voterData.nik),
      time: new Date().toLocaleString('id-ID', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      }),
      tpsId: voterData.tpsId
    };
    const updatedLogs = [newLog, ...logs];
    setLogs(updatedLogs);
    localStorage.setItem('barcode_print_logs', JSON.stringify(updatedLogs));

    // Save permanently to server database .data
    try {
      await fetch('/api/admin/print-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newLog)
      });
    } catch (e) {
      console.error("Gagal menyimpan log print ke server:", e);
    }

    setNikSearch('');
  };

  const handlePrint = () => {
    window.print();
  };

  const handlePrintThermal = () => {
    if (!qrData) return;
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      alert("Popup blocker aktif! Harap izinkan popup untuk mencetak ke thermal printer.");
      return;
    }

    const svgEl = document.querySelector("#printable-barcode svg");
    const svgHtml = svgEl ? svgEl.outerHTML : "";
    const locText = currentLocation || 'Jawa Barat, Kabupaten Bogor, Bojonggede, Gandaria';

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Cetak Barcode Thermal</title>
          <style>
            @page {
              margin: 0;
            }
            body {
              margin: 0;
              padding: 10px;
              font-family: Arial, Helvetica, sans-serif;
              color: #000 !important;
              background: #fff;
              width: 300px; /* Lebar optimal untuk kertas roll thermal 58mm/80mm */
            }
            .barcode-card {
              border: 1px solid #000;
              border-radius: 8px;
              padding: 12px;
              background: #fff;
              display: flex;
              flex-direction: column;
              align-items: center;
              box-sizing: border-box;
              width: 100%;
            }
            .barcode-header {
              display: flex;
              align-items: center;
              width: 100%;
              margin-bottom: 12px;
              gap: 8px;
              border-bottom: 1px dashed #000;
              padding-bottom: 8px;
            }
            .barcode-logo {
              width: 32px;
              height: 32px;
              object-fit: contain;
            }
            .barcode-header-text {
              font-size: 8px;
              font-weight: bold;
              line-height: 1.3;
              text-transform: uppercase;
            }
            .barcode-qr-wrapper {
              margin: 8px 0;
              display: flex;
              justify-content: center;
              align-items: center;
            }
            .barcode-qr-wrapper svg {
              width: 160px;
              height: 160px;
            }
            .barcode-address {
              font-size: 8px;
              text-align: center;
              margin-bottom: 12px;
              max-width: 95%;
              font-weight: bold;
              line-height: 1.3;
            }
            .barcode-warnings {
              width: 100%;
              font-size: 7px;
              border-top: 1px dashed #000;
              padding-top: 8px;
            }
            .barcode-warnings-title {
              font-weight: bold;
              margin-bottom: 2px;
            }
            .barcode-warnings ol {
              margin: 0;
              padding-left: 12px;
              line-height: 1.4;
            }
          </style>
        </head>
        <body>
          <div class="barcode-card">
            <div class="barcode-header">
              <img src="/kpu-logo.png" alt="Logo KPU" class="barcode-logo" />
              <div class="barcode-header-text">
                ${settings.headerText.replace(/\n/g, '<br/>')}
              </div>
            </div>

            <div class="barcode-qr-wrapper">
              ${svgHtml}
            </div>

            <div class="barcode-address">
              ${locText}
            </div>

            <div class="barcode-warnings">
              <div class="barcode-warnings-title">Peringatan :</div>
              <ol>
                ${settings.warning1 ? `<li>${settings.warning1}</li>` : ''}
                ${settings.warning2 ? `<li>${settings.warning2}</li>` : ''}
                ${settings.warning3 ? `<li>${settings.warning3}</li>` : ''}
              </ol>
            </div>
          </div>
          <script>
            window.onload = function() {
              window.print();
              setTimeout(function() {
                window.close();
              }, 500);
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const handleDownloadPng = async () => {
    if (!qrData) return;
    try {
      const svgEl = document.querySelector("#printable-barcode svg");
      if (!svgEl) {
        alert("Gagal menemukan QR Code untuk diubah ke gambar.");
        return;
      }
      
      const svgString = new XMLSerializer().serializeToString(svgEl);
      const svgBlob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
      const blobURL = URL.createObjectURL(svgBlob);

      const canvas = document.createElement("canvas");
      canvas.width = 400;
      canvas.height = 580;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.strokeStyle = "#000000";
      ctx.lineWidth = 2;
      ctx.beginPath();
      const r = 16;
      const w = canvas.width - 20;
      const h = canvas.height - 20;
      const x = 10;
      const y = 10;
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
      ctx.stroke();

      const logoImg = new Image();
      logoImg.src = "/kpu-logo.png";
      
      const qrImg = new Image();
      qrImg.src = blobURL;

      await Promise.all([
        new Promise((resolve) => { logoImg.onload = resolve; }),
        new Promise((resolve) => { qrImg.onload = resolve; })
      ]);

      ctx.drawImage(logoImg, 30, 30, 45, 45);

      ctx.fillStyle = "#000000";
      ctx.font = "bold 11px Arial";
      ctx.textBaseline = "top";
      const headerLines = settings.headerText.split("\n");
      let currentY = 32;
      headerLines.forEach(line => {
        ctx.fillText(line.toUpperCase(), 90, currentY);
        currentY += 15;
      });

      ctx.drawImage(qrImg, 90, 100, 220, 220);

      ctx.font = "bold 11px Arial";
      ctx.textAlign = "center";
      const locText = currentLocation || 'Jawa Barat, Kabupaten Bogor, Bojonggede, Gandaria';
      
      const words = locText.split(' ');
      let line = '';
      let locY = 345;
      const maxWidth = 340;
      
      for (let n = 0; n < words.length; n++) {
        let testLine = line + words[n] + ' ';
        let metrics = ctx.measureText(testLine);
        if (metrics.width > maxWidth && n > 0) {
          ctx.fillText(line, 200, locY);
          line = words[n] + ' ';
          locY += 15;
        } else {
          line = testLine;
        }
      }
      ctx.fillText(line, 200, locY);

      ctx.strokeStyle = "#cccccc";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(30, 400);
      ctx.lineTo(370, 400);
      ctx.stroke();
      ctx.setLineDash([]); 

      ctx.fillStyle = "#000000";
      ctx.font = "bold 10px Arial";
      ctx.textAlign = "left";
      ctx.fillText("Peringatan :", 30, 415);

      ctx.font = "9px Arial";
      let warnY = 432;
      const warningsList = [settings.warning1, settings.warning2, settings.warning3].filter(Boolean);
      
      warningsList.forEach((warn, index) => {
        const text = `${index + 1}. ${warn}`;
        const words = text.split(' ');
        let line = '';
        for (let n = 0; n < words.length; n++) {
          let testLine = line + words[n] + ' ';
          let metrics = ctx.measureText(testLine);
          if (metrics.width > 340 && n > 0) {
            ctx.fillText(line, 30, warnY);
            line = words[n] + ' ';
            warnY += 13;
          } else {
            line = testLine;
          }
        }
        ctx.fillText(line, 30, warnY);
        warnY += 16;
      });

      URL.revokeObjectURL(blobURL);

      const dataUrl = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      link.href = dataUrl;
      link.download = `barcode-voter.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

    } catch (err: any) {
      console.error("Gagal mengekspor gambar PNG:", err);
      alert("Gagal mengekspor gambar PNG: " + err.message);
    }
  };

  const handleCopyBarcode = () => {
    if (!qrData) return;
    navigator.clipboard.writeText(qrData).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const tipsMsg: Record<string, string> = {
    id: "💡 Tips: Jika file dikunci dengan sistem Chaos, masukkan Chaos Salt (64 karakter heksadesimal) sebagai password pembukanya.",
    en: "💡 Tip: If the file is locked with the Chaos system, enter the Chaos Salt (64 hex characters) as the unlocking password.",
    ms: "💡 Tip: Jika fail dikunci dengan sistem Chaos, masukkan Chaos Salt (64 aksara heksadesimal) sebagai kata laluan pembuka kunci.",
    ko: "💡 팁: 파일이 카오스(Chaos) 시스템으로 잠겨 있는 경우, 해제 비밀번호로 카오스 솔트(64자리 16진수)를 입력하세요.",
    zh: "💡 提示：如果文件使用混沌 (Chaos) 系统加密，请在密码栏输入混沌盐值 (64位十六进制字符串) 进行解锁。",
    ar: "💡 نصيحة: إذا كان الملف مغلقًا بنظام الفوضى (Chaos)، أدخل ملح الفوضى (Chaos Salt - 64 رمزًا سداسي عشر) ككلمة مرور لفك التشفير."
  };

  return (
    <SidebarLayout title={t.cetakBarcode}>
      <div className="dashboard-grid">
        {}
        <div className="card">
          <h2 className="page-title" style={{ fontSize: '1.25rem' }}>{t.barcodeControlTitle}</h2>
          <p className="page-subtitle" style={{ marginBottom: '1.5rem', fontSize: '0.875rem' }}>
            {t.openTpsDataDesc}
          </p>

          {error && (
            <div className="alert alert-error" style={{ fontSize: '0.875rem' }}>
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}

          <div className="form-group">
            <label className="form-label">{t.encryptedFileLabel}</label>
            <div className="flex items-center gap-4 bg-slate-100 dark:bg-black/20 p-2 rounded-xl border border-slate-200 dark:border-white/10">
              <Upload size={18} className="text-slate-400 dark:text-gray-500" />
              <input
                type="file"
                accept=".enc,.txt,.json"
                onChange={handleFileUpload}
                style={{ display: 'none' }}
                id="file-upload"
              />
              <label
                htmlFor="file-upload"
                className={`flex-1 cursor-pointer text-sm font-bold transition-colors ${
                  fileName ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-gray-400'
                }`}
              >
                {fileName || t.chooseFilePlaceholder}
              </label>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">{t.aesPasswordLabel}</label>
            <div style={{ position: 'relative' }}>
              <LockKeyhole size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                type="password"
                className="form-input"
                style={{ paddingLeft: '2.5rem', fontSize: '0.875rem' }}
                placeholder={t.aesPasswordPlaceholder}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <span className="text-[10px] text-slate-400 mt-2 block leading-relaxed opacity-75">
              {tipsMsg[language] || tipsMsg.en}
            </span>
          </div>

          <div className="form-group" style={{ marginTop: '1.5rem' }}>
            <label className="form-label">{t.voterNik}</label>
            <input
              type="text"
              className="form-input"
              style={{ fontSize: '0.875rem' }}
              placeholder={t.nikExamplePlaceholder}
              value={nikSearch}
              onChange={(e) => setNikSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleGenerateBarcode()}
            />
          </div>

          <button
            className="btn btn-primary btn-full"
            onClick={handleGenerateBarcode}
            disabled={!encryptedFileContent}
            style={{ fontSize: '0.875rem' }}
          >
            <QrCode size={18} />
            {t.generateBarcodeBtn}
          </button>


        </div>

        {}
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
            <FileText size={18} color="var(--primary)" />
            <h3 style={{ fontSize: '1.125rem', fontWeight: 600 }}>{t.historyLogTitle}</h3>
          </div>

          {logs.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', fontSize: '0.875rem', color: 'var(--text-muted)', border: '1px dashed var(--border)', borderRadius: '8px' }}>
              {t.noBarcodeGenerated}
            </div>
          ) : (
            <div className="table-container" style={{ maxHeight: '400px', overflowY: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    <th style={{ fontSize: '0.75rem' }}>{t.time}</th>
                    <th style={{ fontSize: '0.75rem' }}>{t.nik}</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log, index) => (
                    <tr key={index}>
                      <td style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{log.time}</td>
                      <td style={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>{log.nikMasked}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {}
        <div>
          {qrData ? (
            <>
              <div className="barcode-card-wrapper" id="printable-barcode">
                <div className="barcode-card">
                  <div className="barcode-header">
                    <img src="/kpu-logo.png" alt="Logo KPU" className="barcode-logo" />
                    <div className="barcode-header-text" style={{ whiteSpace: 'pre-line' }}>
                      {settings.headerText}
                    </div>
                  </div>

                  <div className="barcode-qr-wrapper">
                    <QRCodeSVG
                      value={qrData}
                      size={220}
                      level={"M"}
                      includeMargin={false}
                    />
                  </div>

                  <div className="barcode-address">
                    {currentLocation || 'Jawa Barat, Kabupaten Bogor, Bojonggede, Gandaria'}
                  </div>

                  <div className="barcode-warnings">
                    <div className="barcode-warnings-title">{t.warningsTitle} :</div>
                    <ol>
                      {settings.warning1 && <li>{settings.warning1}</li>}
                      {settings.warning2 && <li>{settings.warning2}</li>}
                      {settings.warning3 && <li>{settings.warning3}</li>}
                    </ol>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1rem', width: '100%', position: 'relative' }}>
                <div style={{ flex: 1, position: 'relative' }}>
                  <button
                    className="btn btn-primary"
                    onClick={() => setShowPrintDropdown(!showPrintDropdown)}
                    style={{ width: '100%', background: '#10b981', color: 'white', display: 'flex', gap: '0.5rem', justifyContent: 'center', alignItems: 'center', padding: '0.75rem' }}
                  >
                    <Printer size={18} />
                    <span>{t.printBtn}</span>
                  </button>

                  {showPrintDropdown && (
                    <>
                      <div 
                        style={{ position: 'fixed', inset: 0, zIndex: 40 }} 
                        onClick={() => setShowPrintDropdown(false)} 
                      />
                      <div style={{
                        position: 'absolute',
                        bottom: '105%',
                        left: 0,
                        right: 0,
                        background: 'rgba(30, 41, 59, 0.95)',
                        backdropFilter: 'blur(10px)',
                        border: '1px solid rgba(255, 255, 255, 0.1)',
                        borderRadius: '12px',
                        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 8px 10px -6px rgba(0, 0, 0, 0.5)',
                        zIndex: 50,
                        overflow: 'hidden',
                        display: 'flex',
                        flexDirection: 'column',
                        minWidth: '220px'
                      }}>
                        <button
                          onClick={() => {
                            setShowPrintDropdown(false);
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
                          <FileText size={16} style={{ color: '#34d399' }} />
                          <span>{language === 'id' ? 'Cetak PDF (Standard A4)' : 'Print as PDF (A4)'}</span>
                        </button>
                        <button
                          onClick={() => {
                            setShowPrintDropdown(false);
                            handlePrintThermal();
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
                          <Printer size={16} style={{ color: '#60a5fa' }} />
                          <span>{language === 'id' ? 'Cetak ke Thermal Printer' : 'Print to Thermal Printer'}</span>
                        </button>
                        <button
                          onClick={() => {
                            setShowPrintDropdown(false);
                            handleDownloadPng();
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
                          <span>{language === 'id' ? 'Simpan sebagai Gambar PNG' : 'Save as PNG Image'}</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
                <button
                  className="btn"
                  onClick={handleCopyBarcode}
                  style={{
                    flex: 1,
                    background: copied ? '#059669' : '#3b82f6',
                    color: 'white',
                    display: 'flex',
                    gap: '0.5rem',
                    justifyContent: 'center',
                    alignItems: 'center',
                    padding: '0.75rem',
                    border: 'none',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  {copied ? <Check size={18} /> : <Copy size={18} />}
                  <span>{copied ? t.copiedSuccess : t.copyBtn}</span>
                </button>
              </div>
            </>
          ) : (
             <div className="card" style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', opacity: 0.5 }}>
               <QrCode size={48} color="var(--text-muted)" style={{ marginBottom: '1rem' }} />
               <p style={{ textAlign: 'center', color: 'var(--text-muted)' }}>{t.barcodeWillShowHere}</p>
             </div>
          )}
        </div>
      </div>
    </SidebarLayout>
  );
}
