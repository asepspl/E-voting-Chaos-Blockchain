"use client";

import { useState, useEffect } from "react";
import { Shield, Key, CheckCircle, AlertTriangle, RefreshCw, Copy, Check, Loader2, FlaskConical, Database, ChevronRight } from "lucide-react";
import SidebarLayout from "@/components/SidebarLayout";

interface MasterKeyStatus {
  configured: boolean;
  masterPublicKey?: string;
  publicKeyPreview?: string;
}

interface VcResult {
  nik: string;
  credential: any;
  error?: string;
}

export default function ZkDidIssuerPage() {
  const [masterStatus, setMasterStatus] = useState<MasterKeyStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [activeTab, setActiveTab] = useState<"status" | "testing">("status");
  const [copied, setCopied] = useState(false);

  // Testing mode state
  const [testNik, setTestNik] = useState("3201234567890001");
  const [testSalt, setTestSalt] = useState("");
  const [testTpsId, setTestTpsId] = useState(1);
  const [testResult, setTestResult] = useState<VcResult | null>(null);
  const [isIssuing, setIsIssuing] = useState(false);

  useEffect(() => {
    loadMasterKeyStatus();
    setTestSalt(generateRandomSalt());
  }, []);

  function generateRandomSalt() {
    const arr = new Uint8Array(32);
    crypto.getRandomValues(arr);
    return Array.from(arr).map(b => b.toString(16).padStart(2, "0")).join("");
  }

  async function loadMasterKeyStatus() {
    setIsLoading(true);
    try {
      const res = await fetch("/api/zkdid/generate-master");
      const data = await res.json();
      setMasterStatus(data);
    } catch {
      setMasterStatus({ configured: false });
    } finally {
      setIsLoading(false);
    }
  }

  async function handleGenerateMasterKey(force = false) {
    if (force && !confirm("⚠️ PERHATIAN: Semua Verifiable Credential lama tidak akan valid lagi jika master key di-regenerate. Apakah Anda yakin?")) return;
    setIsGenerating(true);
    try {
      const res = await fetch("/api/zkdid/generate-master", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ force }),
      });
      const data = await res.json();
      if (data.success) {
        await loadMasterKeyStatus();
      } else {
        alert(data.message);
      }
    } catch (e) {
      alert("Gagal generate master keypair.");
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleIssueTestVc() {
    if (!testNik || !testSalt) return;
    setIsIssuing(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/zkdid/issue-credential", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nik: testNik, salt: testSalt, voterLeaf: "0x" + "0".repeat(64), tpsId: testTpsId }),
      });
      const data = await res.json();
      if (data.success) {
        setTestResult({ nik: testNik, credential: data.credential });
      } else {
        setTestResult({ nik: testNik, credential: null, error: data.message });
      }
    } catch (e: any) {
      setTestResult({ nik: testNik, credential: null, error: e.message });
    } finally {
      setIsIssuing(false);
    }
  }

  function copyPubKey() {
    if (masterStatus?.masterPublicKey) {
      navigator.clipboard.writeText(masterStatus.masterPublicKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <SidebarLayout title="ZK-DID Authority">
      <div className="min-h-screen bg-[#0a0a0f] text-white p-6 md:p-10">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center">
              <Shield size={20} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">ZK-DID Authority</h1>
              <p className="text-sm text-white/40">RegistrySystem · Internal Dukcapil RI</p>
            </div>
          </div>
          <p className="text-white/50 text-sm mt-3 max-w-2xl">
            Panel administrasi untuk mengelola ZK-DID Authority. RegistrySystem berperan sebagai penerbit Verifiable Credential (VC)
            yang ditandatangani menggunakan ML-DSA-65 (Dilithium). Setiap voter yang terdaftar menerima VC unik yang hanya bisa diverifikasi
            menggunakan master public key authority ini.
          </p>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mb-6 bg-white/5 rounded-xl p-1 w-fit">
          {[
            { id: "status", label: "Status & Konfigurasi", icon: Shield },
            { id: "testing", label: "Testing VC", icon: FlaskConical },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                activeTab === tab.id
                  ? "bg-violet-600 text-white"
                  : "text-white/50 hover:text-white/80"
              }`}
            >
              <tab.icon size={14} />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab: Status */}
        {activeTab === "status" && (
          <div className="space-y-6">
            {/* Master Key Status Card */}
            <div className={`rounded-2xl border p-6 ${
              masterStatus?.configured
                ? "border-emerald-500/30 bg-emerald-500/5"
                : "border-amber-500/30 bg-amber-500/5"
            }`}>
              {isLoading ? (
                <div className="flex items-center gap-3 text-white/50">
                  <Loader2 size={18} className="animate-spin" />
                  <span>Memuat status master keypair...</span>
                </div>
              ) : masterStatus?.configured ? (
                <>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <CheckCircle size={20} className="text-emerald-400" />
                      <span className="font-semibold text-emerald-300">Master Keypair ML-DSA-65 Aktif</span>
                    </div>
                    <button
                      onClick={() => handleGenerateMasterKey(true)}
                      disabled={isGenerating}
                      className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 text-xs transition-all"
                    >
                      <RefreshCw size={12} className={isGenerating ? "animate-spin" : ""} />
                      Regenerate (Berbahaya)
                    </button>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <p className="text-xs text-white/40 mb-1">Master Public Key (untuk CredentialSystem)</p>
                      <div className="flex items-center gap-2 bg-black/30 rounded-lg px-3 py-2">
                        <code className="text-xs text-violet-300 flex-1 truncate font-mono">
                          {masterStatus.publicKeyPreview || masterStatus.masterPublicKey?.slice(0, 64) + "..."}
                        </code>
                        <button onClick={copyPubKey} className="text-white/40 hover:text-white transition-colors">
                          {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                        </button>
                      </div>
                    </div>
                    <div className="flex items-start gap-2 bg-blue-500/10 border border-blue-500/20 rounded-lg p-3">
                      <Key size={14} className="text-blue-400 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-xs font-medium text-blue-300">Langkah Berikutnya</p>
                        <p className="text-xs text-white/50 mt-1">
                          Salin master public key di atas dan tambahkan ke file{" "}
                          <code className="text-violet-300">CredentialSystem/.env</code> sebagai:{" "}
                          <code className="text-violet-300">ZKDID_MASTER_PUBLIC_KEY=&lt;public_key&gt;</code>
                        </p>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-3 mb-4">
                    <AlertTriangle size={20} className="text-amber-400" />
                    <span className="font-semibold text-amber-300">Master Keypair Belum Dikonfigurasi</span>
                  </div>
                  <p className="text-sm text-white/50 mb-4">
                    ZK-DID Authority belum siap. Generate master keypair ML-DSA-65 untuk mulai menerbitkan
                    Verifiable Credential ke voter.
                  </p>
                  <button
                    onClick={() => handleGenerateMasterKey(false)}
                    disabled={isGenerating}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 text-white font-medium text-sm transition-all"
                  >
                    {isGenerating ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <Key size={16} />
                    )}
                    Generate Master Keypair ML-DSA-65
                  </button>
                </>
              )}
            </div>

            {/* Architecture Diagram */}
            <div className="rounded-2xl border border-white/10 bg-white/3 p-6">
              <h3 className="text-sm font-semibold text-white/70 mb-4 flex items-center gap-2">
                <Database size={14} />
                Alur ZK-DID Authority
              </h3>
              <div className="flex flex-col gap-2 text-xs text-white/50">
                {[
                  { step: "1", label: "RegistrySystem generate Master Keypair ML-DSA-65", note: "Secret key di .env — tidak pernah ke client" },
                  { step: "2", label: "Saat input voter, server issue VC per voter (batch API)", note: "VC ditandatangani master secret key" },
                  { step: "3", label: "VC disimpan terenkripsi di .enc voter file", note: "TIDAK masuk ke QR code" },
                  { step: "4", label: "Voter file diimpor ke CredentialSystem", note: "VC tersimpan di users.enc" },
                  { step: "5", label: "Saat voting, server cek VC dari mockDb", note: "Verifikasi dengan master PUBLIC key dari env" },
                  { step: "6", label: "Jika VC valid → lanjut pipeline ZK", note: "Jika VC tidak ada atau invalid → 401 Unauthorized" },
                ].map(item => (
                  <div key={item.step} className="flex items-start gap-3">
                    <span className="w-5 h-5 rounded-full bg-violet-600/40 text-violet-300 flex items-center justify-center flex-shrink-0 font-mono text-[10px]">
                      {item.step}
                    </span>
                    <div>
                      <span className="text-white/70">{item.label}</span>
                      <span className="text-white/30 ml-2">— {item.note}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab: Testing */}
        {activeTab === "testing" && (
          <div className="space-y-6">
            {!masterStatus?.configured && (
              <div className="flex items-center gap-3 bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 text-sm text-amber-300">
                <AlertTriangle size={16} />
                Master keypair belum dikonfigurasi. Pergi ke tab &ldquo;Status &amp; Konfigurasi&rdquo; untuk setup terlebih dahulu.
              </div>
            )}
            <div className="rounded-2xl border border-white/10 bg-white/3 p-6">
              <h3 className="text-sm font-semibold text-white/70 mb-5 flex items-center gap-2">
                <FlaskConical size={14} />
                Issue VC Testing — Simulasi Penerbitan Credential
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5">
                <div>
                  <label className="text-xs text-white/40 mb-1.5 block">NIK (Testing)</label>
                  <input
                    value={testNik}
                    onChange={e => setTestNik(e.target.value)}
                    className="w-full bg-black/30 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white font-mono focus:outline-none focus:border-violet-500/50"
                    placeholder="16-digit NIK"
                  />
                </div>
                <div>
                  <label className="text-xs text-white/40 mb-1.5 block">TPS ID</label>
                  <input
                    type="number"
                    value={testTpsId}
                    onChange={e => setTestTpsId(Number(e.target.value))}
                    className="w-full bg-black/30 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white font-mono focus:outline-none focus:border-violet-500/50"
                    min={1}
                  />
                </div>
                <div className="md:col-span-2">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs text-white/40">Salt (hex)</label>
                    <button
                      onClick={() => setTestSalt(generateRandomSalt())}
                      className="text-xs text-violet-400 hover:text-violet-300 flex items-center gap-1"
                    >
                      <RefreshCw size={10} /> Generate baru
                    </button>
                  </div>
                  <input
                    value={testSalt}
                    onChange={e => setTestSalt(e.target.value)}
                    className="w-full bg-black/30 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white/60 font-mono focus:outline-none focus:border-violet-500/50"
                  />
                </div>
              </div>
              <button
                onClick={handleIssueTestVc}
                disabled={isIssuing || !masterStatus?.configured}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-medium text-sm transition-all"
              >
                {isIssuing ? <Loader2 size={16} className="animate-spin" /> : <ChevronRight size={16} />}
                Issue Verifiable Credential (Test)
              </button>
            </div>

            {testResult && (
              <div className={`rounded-2xl border p-5 ${
                testResult.error
                  ? "border-red-500/30 bg-red-500/5"
                  : "border-emerald-500/30 bg-emerald-500/5"
              }`}>
                {testResult.error ? (
                  <div className="flex items-center gap-2 text-red-400 text-sm">
                    <AlertTriangle size={16} />
                    {testResult.error}
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-2 text-emerald-400 text-sm font-medium mb-3">
                      <CheckCircle size={16} />
                      VC Berhasil Diterbitkan untuk NIK {testResult.nik}
                    </div>
                    <pre className="text-xs text-white/50 font-mono bg-black/30 rounded-xl p-4 overflow-x-auto max-h-64">
                      {JSON.stringify(testResult.credential, null, 2)}
                    </pre>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </SidebarLayout>
  );
}
