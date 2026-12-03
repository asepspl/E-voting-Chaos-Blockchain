'use client';

import { useState, useEffect } from 'react';
import SidebarLayout from "@/components/SidebarLayout";
import { Settings, Shield, Key, CheckCircle, AlertTriangle, Save, Eye, EyeOff, Loader2, RefreshCw, Copy, Check } from "lucide-react";

interface ZkDidStatus {
  configured: boolean;
  publicKeyPreview: string | null;
  publicKeyLength: number;
}

export default function SettingsPage() {
  const [zkDidStatus, setZkDidStatus] = useState<ZkDidStatus | null>(null);
  const [isLoadingStatus, setIsLoadingStatus] = useState(true);

  const [newPublicKey, setNewPublicKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveResult, setSaveResult] = useState<{ success: boolean; message: string } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    loadZkDidStatus();
  }, []);

  async function loadZkDidStatus() {
    setIsLoadingStatus(true);
    try {
      const res = await fetch('/api/admin/update-zkdid-key');
      const data = await res.json();
      setZkDidStatus(data);
    } catch {
      setZkDidStatus({ configured: false, publicKeyPreview: null, publicKeyLength: 0 });
    } finally {
      setIsLoadingStatus(false);
    }
  }

  async function handleSaveKey() {
    if (!newPublicKey.trim()) return;
    setIsSaving(true);
    setSaveResult(null);
    try {
      const res = await fetch('/api/admin/update-zkdid-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ masterPublicKey: newPublicKey.trim() }),
      });
      const data = await res.json();
      setSaveResult({ success: data.success, message: data.message });
      if (data.success) {
        setNewPublicKey('');
        await loadZkDidStatus();
      }
    } catch (e: any) {
      setSaveResult({ success: false, message: e.message });
    } finally {
      setIsSaving(false);
    }
  }

  function copyPreview() {
    if (zkDidStatus?.publicKeyPreview) {
      navigator.clipboard.writeText(zkDidStatus.publicKeyPreview);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <SidebarLayout title="Settings">
      <div className="min-h-screen bg-[#0a0a0f] text-white p-6 md:p-10 max-w-3xl">

        {/* Header */}
        <div className="flex items-center gap-3 mb-8">
          <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center">
            <Settings size={18} className="text-white/60" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Pengaturan Sistem</h1>
            <p className="text-sm text-white/40">CredentialSystem · Bilik Suara</p>
          </div>
        </div>

        {/* ── ZK-DID Authority Key Section ─────────────────────────────────── */}
        <div className="rounded-2xl border border-white/10 bg-white/3 overflow-hidden mb-6">

          {/* Section header */}
          <div className="px-6 py-4 border-b border-white/8 flex items-center gap-3">
            <Shield size={16} className="text-violet-400" />
            <div>
              <h2 className="text-sm font-semibold text-white">ZK-DID Authority — Master Public Key</h2>
              <p className="text-xs text-white/40 mt-0.5">
                Public key ML-DSA-65 dari RegistrySystem untuk memverifikasi Verifiable Credential voter
              </p>
            </div>
          </div>

          <div className="px-6 py-5 space-y-5">

            {/* Status saat ini */}
            <div>
              <p className="text-xs text-white/40 mb-2">Status Saat Ini</p>
              {isLoadingStatus ? (
                <div className="flex items-center gap-2 text-white/30 text-sm">
                  <Loader2 size={14} className="animate-spin" /> Memuat status...
                </div>
              ) : zkDidStatus?.configured ? (
                <div className="flex items-center justify-between bg-emerald-500/8 border border-emerald-500/25 rounded-xl px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle size={15} className="text-emerald-400 flex-shrink-0" />
                    <div>
                      <p className="text-sm text-emerald-300 font-medium">Aktif</p>
                      <p className="text-xs text-white/40 font-mono mt-0.5">
                        {zkDidStatus.publicKeyPreview}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-white/30">{zkDidStatus.publicKeyLength} chars</span>
                    <button
                      onClick={loadZkDidStatus}
                      className="text-white/30 hover:text-white/70 transition-colors"
                      title="Refresh status"
                    >
                      <RefreshCw size={13} />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2.5 bg-amber-500/8 border border-amber-500/25 rounded-xl px-4 py-3">
                  <AlertTriangle size={15} className="text-amber-400 flex-shrink-0" />
                  <div>
                    <p className="text-sm text-amber-300 font-medium">Belum Dikonfigurasi</p>
                    <p className="text-xs text-white/40 mt-0.5">
                      Verifikasi ZK-DID akan menggunakan mode self-signed (keamanan rendah). Paste public key dari RegistrySystem.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Input field */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs text-white/50">
                  Paste Master Public Key Baru <span className="text-white/30">(dari RegistrySystem → ZK-DID Authority)</span>
                </label>
                <button
                  onClick={() => setShowKey(v => !v)}
                  className="text-white/30 hover:text-white/60 transition-colors"
                >
                  {showKey ? <EyeOff size={13} /> : <Eye size={13} />}
                </button>
              </div>
              <textarea
                value={newPublicKey}
                onChange={e => setNewPublicKey(e.target.value)}
                placeholder="Paste hex string ML-DSA-65 public key di sini (3904 karakter)..."
                rows={3}
                className={`w-full bg-black/30 border border-white/10 rounded-xl px-4 py-3 text-xs font-mono text-white/70 placeholder-white/20 focus:outline-none focus:border-violet-500/50 resize-none transition-all ${
                  showKey ? '' : 'tracking-widest text-white/30'
                }`}
                style={!showKey ? { WebkitTextSecurity: 'disc' } as any : {}}
              />
              {newPublicKey && (
                <p className={`text-xs mt-1.5 ${
                  newPublicKey.trim().replace(/^0x/, '').length === 3904
                    ? 'text-emerald-400'
                    : 'text-amber-400'
                }`}>
                  {newPublicKey.trim().replace(/^0x/, '').length} / 3904 chars
                  {newPublicKey.trim().replace(/^0x/, '').length === 3904 ? ' ✓ Panjang valid' : ' (kurang)'}
                </p>
              )}
            </div>

            {/* Save button + result */}
            <div className="flex items-center gap-3">
              <button
                onClick={handleSaveKey}
                disabled={isSaving || !newPublicKey.trim()}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-medium transition-all"
              >
                {isSaving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                {isSaving ? 'Menyimpan...' : 'Simpan & Aktifkan'}
              </button>
              {saveResult && (
                <div className={`flex items-center gap-1.5 text-xs ${
                  saveResult.success ? 'text-emerald-400' : 'text-red-400'
                }`}>
                  {saveResult.success
                    ? <><CheckCircle size={13} /> {saveResult.message}</>
                    : <><AlertTriangle size={13} /> {saveResult.message}</>
                  }
                </div>
              )}
            </div>

            {/* Petunjuk */}
            <div className="bg-blue-500/6 border border-blue-500/15 rounded-xl px-4 py-3 space-y-1.5">
              <p className="text-xs font-medium text-blue-300 flex items-center gap-1.5">
                <Key size={12} /> Cara mendapatkan Master Public Key:
              </p>
              <ol className="text-xs text-white/40 space-y-1 list-none">
                <li>1. Buka <span className="text-violet-300">RegistrySystem → ZK-DID Authority</span></li>
                <li>2. Klik <span className="text-white/60">"Generate Master Keypair ML-DSA-65"</span> (jika belum)</li>
                <li>3. Klik ikon salin di sebelah Master Public Key</li>
                <li>4. Paste ke field di atas, klik <span className="text-white/60">"Simpan &amp; Aktifkan"</span></li>
                <li>5. Selesai — verifikasi ZK-DID langsung aktif tanpa restart server</li>
              </ol>
            </div>
          </div>
        </div>

        {/* ── Info Terpusat ─────────────────────────────────────────────────── */}
        <div className="rounded-2xl border border-white/8 bg-white/2 px-6 py-5">
          <div className="flex items-start gap-3">
            <Settings size={15} className="text-white/30 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-white/60">Pengaturan Lainnya</p>
              <p className="text-xs text-white/30 mt-1 leading-relaxed">
                Seluruh konfigurasi bilik suara lainnya — impor daftar pemilih (DPT), kunci privat relayer,
                dan manajemen TPS — dikelola secara terpusat dari <strong className="text-white/50">RegistrySystem KPU</strong>.
              </p>
            </div>
          </div>
        </div>

      </div>
    </SidebarLayout>
  );
}
