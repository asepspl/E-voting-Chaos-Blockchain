'use client';

import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { ShieldCheck, Download, Key, Lock, RefreshCw, AlertTriangle, CheckCircle2, Clock, FileDown } from "lucide-react";

export interface BoothWallet {
  address: string;
  privateKey: string;
}

export interface DownloadMeta {
  downloadedAt: string; // ISO string
  fileName: string;
}

interface BoothWalletGeneratorProps {
  wallet: BoothWallet | null;
  setWallet: (w: BoothWallet | null) => void;
  confirmed: boolean;
  setConfirmed: (c: boolean) => void;
  onAddressGenerated: (address: string) => void;
  /** When true, shows address as a locked/restored view (no private key, came from localStorage) */
  restoredFromStorage?: boolean;
  /** Called when user requests to regenerate (clear stored address) */
  onClearRestored?: () => void;
  /** Metadata about the previous .env download (persisted across refresh) */
  downloadMeta?: DownloadMeta | null;
}

export function BoothWalletGenerator({ 
  wallet, 
  setWallet, 
  confirmed, 
  setConfirmed, 
  onAddressGenerated,
  restoredFromStorage = false,
  onClearRestored,
  downloadMeta,
}: BoothWalletGeneratorProps) {

  function handleGenerate() {
    const privateKey = generatePrivateKey();
    const account = privateKeyToAccount(privateKey);
    setWallet({ address: account.address, privateKey });
    setConfirmed(false);
  }

  function handleDownload() {
    if (!wallet) return;
    const content = `# Wallet Booth — GENERATE ULANG jika hilang, JANGAN commit ke git\n# Dibuat: ${new Date().toISOString()}\n\nBOOTH_RELAYER_PRIVATE_KEY=${wallet.privateKey}\nBOOTH_RELAYER_ADDRESS=${wallet.address}\n`;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `booth-wallet-${wallet.address.slice(0, 8)}.env`;
    a.click();
    URL.revokeObjectURL(url);
    setConfirmed(true);
    onAddressGenerated(wallet.address);
  }

  function handleClearAndRegenerate() {
    const ok = window.confirm(
      '⚠️ Generate ulang akan menghapus address relayer yang tersimpan untuk TPS ini.\n\n' +
      'Pastikan sudah tidak menggunakan relayer lama sebelum melanjutkan.\n\n' +
      'Lanjutkan?'
    );
    if (!ok) return;
    onClearRestored?.();
    setWallet(null);
    setConfirmed(false);
  }

  /** Format ISO date to human-readable local time */
  function formatDate(iso: string) {
    try {
      return new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  }

  // ── RESTORED VIEW (address came from localStorage, no private key) ──────────
  if (restoredFromStorage && wallet?.address) {
    return (
      <div className="space-y-3">
        {/* Download Receipt Banner */}
        {downloadMeta && (
          <div className="border border-blue-500/25 dark:border-blue-400/20 rounded-2xl p-4 bg-blue-500/5 dark:bg-blue-400/[0.05] space-y-3">
            <div className="flex items-center gap-2">
              <FileDown className="text-blue-500 dark:text-blue-400 w-4 h-4 flex-shrink-0" />
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                Riwayat Unduhan Credentials
              </span>
              <span className="ml-auto px-2 py-0.5 bg-blue-500/15 dark:bg-blue-400/15 text-blue-600 dark:text-blue-400 text-[10px] font-bold rounded-full tracking-wide uppercase">
                ✓ Sudah Diunduh
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {/* File name */}
              <div className="flex items-center gap-2 p-2 bg-white/60 dark:bg-white/[0.04] border border-blue-500/15 dark:border-blue-400/10 rounded-xl">
                <Download size={12} className="text-blue-400 flex-shrink-0" />
                <div className="min-w-0">
                  <p className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wide">Nama File</p>
                  <code className="text-[11px] font-mono font-bold text-blue-600 dark:text-blue-400 break-all">
                    {downloadMeta.fileName}
                  </code>
                </div>
              </div>

              {/* Download timestamp */}
              <div className="flex items-center gap-2 p-2 bg-white/60 dark:bg-white/[0.04] border border-blue-500/15 dark:border-blue-400/10 rounded-xl">
                <Clock size={12} className="text-blue-400 flex-shrink-0" />
                <div>
                  <p className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wide">Waktu Unduhan</p>
                  <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {formatDate(downloadMeta.downloadedAt)}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2 p-2.5 bg-blue-500/10 dark:bg-blue-400/10 border border-blue-500/20 dark:border-blue-400/15 rounded-xl">
              <CheckCircle2 size={13} className="text-blue-500 dark:text-blue-400 mt-0.5 flex-shrink-0" />
              <p className="text-[10px] text-blue-600 dark:text-blue-400 font-medium leading-relaxed">
                File <strong>.env</strong> sudah berhasil diunduh. Salin isinya ke folder <strong>CredentialSystem</strong> di komputer bilik suara menggunakan USB. Riwayat ini akan otomatis terhapus setelah TPS berhasil dikirim ke blockchain.
              </p>
            </div>
          </div>
        )}

        {/* Address card */}
        <div className="border border-emerald-500/20 dark:border-emerald-500/15 rounded-2xl p-4 bg-emerald-500/5 dark:bg-emerald-500/[0.04] space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Lock className="text-emerald-500 w-4 h-4" />
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                Relayer Tersimpan
              </span>
            </div>
            <button
              type="button"
              onClick={handleClearAndRegenerate}
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-100 hover:bg-red-50 dark:bg-white/5 dark:hover:bg-red-500/10 text-slate-500 hover:text-red-500 dark:text-slate-400 dark:hover:text-red-400 rounded-lg font-bold text-[10px] tracking-wide uppercase transition-all cursor-pointer border-none"
            >
              <RefreshCw size={10} />
              Generate Baru
            </button>
          </div>

          <div>
            <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase">
              ✓ Address Relayer (Dipulihkan Otomatis)
            </span>
            <code className="block bg-white dark:bg-[#111] border border-emerald-500/20 dark:border-emerald-500/10 p-2 rounded-lg mt-1 text-xs break-all font-mono font-bold text-emerald-600 dark:text-emerald-400 select-all">
              {wallet.address}
            </code>
          </div>

          <div className="flex items-start gap-2 p-2.5 bg-amber-500/10 border border-amber-500/20 rounded-xl">
            <AlertTriangle size={13} className="text-amber-500 mt-0.5 flex-shrink-0" />
            <p className="text-[10px] text-amber-600 dark:text-amber-400 font-medium leading-relaxed">
              <strong>Private key tidak tersimpan.</strong> Jika file .env hilang, klik "Generate Baru" untuk membuat relayer baru (address akan berubah).
            </p>
          </div>

          <div className="flex items-start gap-1.5 p-2 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
            <ShieldCheck size={14} className="text-emerald-500 mt-0.5 flex-shrink-0" />
            <p className="text-[9px] text-emerald-600 dark:text-emerald-400 font-semibold leading-relaxed">
              Address ini terdaftar untuk TPS ini. Akan otomatis dihapus setelah TPS berhasil dikirim ke blockchain.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // ── NORMAL GENERATE VIEW ────────────────────────────────────────────────────
  return (
    <div className="border border-slate-200 dark:border-white/5 rounded-2xl p-4 bg-slate-50/50 dark:bg-white/[0.02] space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Key className="text-blue-500 w-4 h-4" />
          <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
            Generator Wallet Relayer Bilik
          </span>
        </div>
        <button
          type="button"
          onClick={handleGenerate}
          className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold text-[10px] tracking-wide uppercase transition-all shadow-sm cursor-pointer border-none"
        >
          Generate Wallet Baru
        </button>
      </div>

      {wallet && (
        <div className="space-y-3 pt-2 border-t border-dashed dark:border-white/5">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase">Address Relayer (Publik)</span>
            <code className="block bg-white dark:bg-[#111] border dark:border-white/5 p-2 rounded-lg mt-1 text-xs break-all font-mono font-bold text-blue-600 dark:text-blue-400 select-all">
              {wallet.address}
            </code>
          </div>

          <div className="bg-amber-500/10 border border-amber-500/20 p-3 rounded-xl text-[10px] text-amber-600 dark:text-amber-400 font-medium leading-relaxed">
            ⚠️ <strong>PENTING:</strong> Unduh file private key sekarang. Setelah halaman ini direfresh/ditutup, kunci privat ini tidak akan pernah bisa dipulihkan kembali.
          </div>

          <button
            type="button"
            onClick={handleDownload}
            className="w-full py-2.5 bg-slate-800 hover:bg-slate-900 dark:bg-[#222] dark:hover:bg-[#333] border dark:border-white/5 text-slate-200 hover:text-white rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm"
          >
            <Download size={14} />
            Download Credentials (.env)
          </button>

          {confirmed && (
            <div className="flex items-start gap-1.5 p-2 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
              <ShieldCheck size={14} className="text-emerald-500 mt-0.5 flex-shrink-0" />
              <p className="text-[9px] text-emerald-600 dark:text-emerald-400 font-semibold leading-relaxed">
                Wallet berhasil didaftarkan ke TPS. Unduh berkas di atas, lalu pindahkan dan <strong>ganti namanya menjadi .env</strong> (atau salin isinya ke berkas .env) di dalam folder <strong>CredentialSystem</strong> komputer bilik suara tujuan menggunakan USB.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
