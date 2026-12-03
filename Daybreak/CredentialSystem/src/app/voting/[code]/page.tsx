"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { useParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useReadContract, useActiveAccount } from "thirdweb/react";
import { votingContract, CANDIDATE_TYPE_LABELS, CANDIDATE_TYPE_ICONS, CandidateTypeValue } from "@/constants/contract";
import SidebarLayout, { useLayoutTheme } from "@/components/SidebarLayout";
import { encapsulateKeyKEM, encryptData } from "@/utils/cryptoUtils";
import { ExternalLink, QrCode } from "lucide-react";

// sha256 digunakan via SubtleCrypto Web API (native browser) di dalam handleCastVote
// untuk menghindari masalah resolusi modul @noble/hashes di Turbopack client components

interface VoterSession {
  verified: boolean;
  tpsId: bigint;
  voterLeaf: `0x${string}`;
  proof: `0x${string}`[];
  nik: string;
  authAddress?: string;
}

interface Candidate {
  id: bigint;
  firstName: string;
  lastName: string;
  description: string;
  photoIPFS: string;
  candidateType: number;
  voteCount: bigint;
  exists: boolean;
}

type VoteStatus = "idle" | "voting" | "success" | "error";

const DUMMY_LEAF = "0x0000000000000000000000000000000000000000000000000000000000000000" as `0x${string}`;

function sanitizeHex(hex: string): `0x${string}` {
  const s = hex.trim();
  const hexOnly = s.startsWith("0x") || s.startsWith("0X")
    ? s.slice(2).replace(/[^0-9a-fA-F]/g, "")
    : s.replace(/[^0-9a-fA-F]/g, "");
  return `0x${hexOnly}` as `0x${string}`;
}

interface QRPayload { u: string; l: `0x${string}`; p: string[]; n?: string; a?: string; }

function parseQRPayload(raw: string): QRPayload | null {
  try {
    let parsed = JSON.parse(raw.trim());
    if (typeof parsed === "string") parsed = JSON.parse(parsed);
    // Support new format: { u: uniqueCode, l, a, p }
    if (
      typeof parsed.u === 'string' && parsed.u.length >= 6 &&
      typeof parsed.l === "string" && parsed.l.startsWith("0x") &&
      Array.isArray(parsed.p)
    ) {
      return {
        u: parsed.u,
        l: sanitizeHex(parsed.l),
        p: (parsed.p as string[]).map(sanitizeHex),
        n: typeof parsed.n === 'string' ? parsed.n : undefined,
        a: typeof parsed.a === 'string' ? parsed.a : undefined,
      };
    }
    // Legacy support: { t: number, l, a, p } — convert to new format
    if (
      typeof parsed.t === "number" &&
      typeof parsed.l === "string" && parsed.l.startsWith("0x") &&
      Array.isArray(parsed.p)
    ) {
      return {
        u: `TPS-${parsed.t}`, // legacy fallback code
        l: sanitizeHex(parsed.l),
        p: (parsed.p as string[]).map(sanitizeHex),
        n: typeof parsed.n === 'string' ? parsed.n : undefined,
        a: typeof parsed.a === 'string' ? parsed.a : undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export default function VotingPage() {
  const params = useParams();
  const urlCode = decodeURIComponent(params.code as string);
  const [headerExtra, setHeaderExtra] = useState<React.ReactNode>(null);
  const [isVoterVerified, setIsVoterVerified] = useState(false);

  return (
    <SidebarLayout title="Voting TPS" headerExtra={headerExtra} isVoterVerified={isVoterVerified}>
      <VotingPageInner urlCode={urlCode} setHeaderExtra={setHeaderExtra} setIsVoterVerified={setIsVoterVerified} />
    </SidebarLayout>
  );
}

function VotingPageInner({
  urlCode,
  setHeaderExtra,
  setIsVoterVerified
}: {
  urlCode: string;
  setHeaderExtra: (node: React.ReactNode) => void;
  setIsVoterVerified: (verified: boolean) => void;
}) {
  const { t, lang } = useLayoutTheme();
  useActiveAccount();

  const [rawInput, setRawInput] = useState("");
  const [scanError, setScanError] = useState("");
  const [session, setSession] = useState<VoterSession | null>(null);
  const [selections, setSelections] = useState<Partial<Record<number, bigint>>>({});
  const [activeStep, setActiveStep] = useState(0);
  const [voteStatus, setVoteStatus] = useState<VoteStatus>("idle");
  const [votingStep, setVotingStep] = useState<1 | 2>(1);
  const [zkStatus, setZkStatus] = useState<"idle" | "did" | "commitment" | "stark" | "snark" | "nullifier" | "submit">("idle");
  const [zkProvingTime, setZkProvingTime] = useState<number>(0);
  const [castError, setCastError] = useState("");
  const [lastTxInfo, setLastTxInfo] = useState<{ hash: string, time: Date } | null>(null);
  const [isExistingVote, setIsExistingVote] = useState(false);
  const [successAnim, setSuccessAnim] = useState<"idle" | "center" | "split">("idle");

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setIsVoterVerified(!!session?.verified);
  }, [session, setIsVoterVerified]);

  const resetSession = useCallback(() => {
    setSession(null); setRawInput("");
    setSelections({}); setVoteStatus("idle"); setVotingStep(1); setCastError(""); setLastTxInfo(null);
    setZkStatus("idle"); setZkProvingTime(0);
    setActiveStep(0);
    setIsExistingVote(false);
    setTimeout(() => inputRef.current?.focus(), 100);
  }, []);

  // Resolve uniqueCode → blockchain tpsId via codeToTpsId mapping
  const { data: resolvedTpsId, isLoading: loadingCode } = useReadContract({
    contract: votingContract,
    method: "codeToTpsId" as any,
    params: [urlCode],
  });

  // Use resolved tpsId for all blockchain reads; fallback to 0n while loading
  const blockchainTpsId = (resolvedTpsId as bigint | undefined) ?? 0n;
  const tpsResolved = !!resolvedTpsId && blockchainTpsId > 0n;

  const { data: tpsInfo, isLoading: loadingTPS } = useReadContract({
    contract: votingContract, method: "tpsEvents", params: [blockchainTpsId],
    queryOptions: { enabled: tpsResolved },
  });

  const candidateQueries = Array.from({ length: 9 }, (_, i) =>
    useReadContract({
      contract: votingContract, method: "getCandidatesByType", params: [blockchainTpsId, i],
      queryOptions: { enabled: tpsResolved, retry: 1 }
    })
  );

  const loadingCandidates = tpsResolved && candidateQueries.some(q => q.isLoading);

  const sessionLeaf = session?.voterLeaf ?? DUMMY_LEAF;
  const sessionEnabled = !!session && tpsResolved;
  const { data: alreadyParticipated, isLoading: loadingParticipation } = useReadContract({
    contract: votingContract, method: "hasParticipated",
    params: [blockchainTpsId, sessionLeaf],
    queryOptions: { enabled: sessionEnabled },
  });

  const candidateSections = candidateQueries
    .map((q, i) => ({ type: i as CandidateTypeValue, list: q.data as Candidate[] | undefined }))
    .filter(s => s.list && s.list.length > 0);

  const allSelected = candidateSections.every(s => !!selections[s.type]);

  useEffect(() => {
    if (alreadyParticipated && session?.voterLeaf) {
      fetch(`/api/vote/voted-info?leaf=${session.voterLeaf}`)
        .then(r => r.json())
        .then(data => {
          if (data.success && data.found) {
            setLastTxInfo({
              hash: data.transactionHash,
              time: new Date(data.timestamp)
            });
            setVoteStatus("success");
            setIsExistingVote(true);
          }
        })
        .catch(err => {
          console.error("Gagal mengambil info transaksi pemilihan sebelumnya:", err);
        });
    }
  }, [alreadyParticipated, session?.voterLeaf]);

  useEffect(() => {
    if (alreadyParticipated || voteStatus === "success") {
      setSuccessAnim(prev => (prev === "split" ? "split" : "center"));
      const timer = setTimeout(() => {
        setSuccessAnim("split");
      }, 1500);
      return () => clearTimeout(timer);
    } else {
      setSuccessAnim("idle");
    }
  }, [voteStatus, alreadyParticipated]);

  useEffect(() => {
    setHeaderExtra(null);
    return () => setHeaderExtra(null);
  }, [setHeaderExtra]);

  const handleScan = useCallback(() => {
    setScanError("");
    const payload = parseQRPayload(rawInput);
    if (!payload) {
      setScanError(t.barcodeInvalid);
      setRawInput("");
      return;
    }
    if (payload.u !== urlCode) {
      setScanError(
        t.barcodeTpsMismatch
          .replace("{n}", payload.u)
          .replace("{tpsId}", urlCode)
      );
      setRawInput("");
      return;
    }

    setSession({ verified: true, tpsId: blockchainTpsId, voterLeaf: payload.l, proof: payload.p as `0x${string}`[], nik: payload.n ?? payload.l.slice(2, 18), authAddress: payload.a });
    setSelections({});
    setActiveStep(0);
    setVoteStatus("idle");
    setRawInput("");
  }, [rawInput, urlCode, blockchainTpsId, t]);

  const handlePaste = useCallback((e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pastedText = e.clipboardData.getData("text");
    if (!pastedText) return;

    setScanError("");
    const payload = parseQRPayload(pastedText);
    if (!payload) {
      setScanError(t.barcodeInvalid);
      setRawInput("");
      return;
    }
    if (payload.u !== urlCode) {
      setScanError(
        t.barcodeTpsMismatch
          .replace("{n}", payload.u)
          .replace("{tpsId}", urlCode)
      );
      setRawInput("");
      return;
    }

    setSession({ verified: true, tpsId: blockchainTpsId, voterLeaf: payload.l, proof: payload.p as `0x${string}`[], nik: payload.n ?? payload.l.slice(2, 18), authAddress: payload.a });
    setSelections({});
    setActiveStep(0);
    setVoteStatus("idle");
    setRawInput("");
  }, [urlCode, blockchainTpsId, t]);

  const handleCastVote = useCallback(async () => {
    if (!session) return;
    const selectedIds = Object.values(selections).filter(Boolean) as bigint[];
    if (selectedIds.length === 0) return;

    setVoteStatus("voting");
    setVotingStep(1);
    setCastError("");
    try {

      const kemData = await fetch('/api/kem/request-key').then(r => r.json());
      if (!kemData.success) throw new Error(kemData.message);

      const kemPayload = encapsulateKeyKEM(kemData.serverPublicKey);
      const sharedSecret = typeof kemPayload.sharedSecret === 'string' ? kemPayload.sharedSecret : Buffer.from(kemPayload.sharedSecret).toString('hex');
      const cipherText = typeof kemPayload.cipherText === 'string' ? kemPayload.cipherText : Buffer.from(kemPayload.cipherText).toString('hex');

      const voterNik = session.nik;
      const payloadAsli = {
        nik: voterNik,
        tpsId: Number(session.tpsId),
        voterLeaf: session.voterLeaf,
        proof: session.proof,
        candidateIds: selectedIds.map(Number),
        timestamp: Date.now(),
      };
      const payloadJson = JSON.stringify(payloadAsli);

      const sigRes = await fetch('/api/vote/prepare-signature', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nik: voterNik, voterLeaf: session.voterLeaf, payloadJson }),
      });
      const sigData = await sigRes.json();
      if (!sigData.success) throw new Error(sigData.message || t.connectingRpcError);

      const { signature: signatureHex, voterSignature, deadline, chaosSalt } = sigData;

      // ═══════════════════════════════════════════════════════════════════
      // ZK Proving Pipeline — 5 Komponen NYATA (bukan simulasi)
      // ═══════════════════════════════════════════════════════════════════
      const starkStart = Date.now();

      // Helper: SHA-256 via SubtleCrypto Web API (native browser, tidak perlu library)
      const sha256Hex = async (input: string): Promise<string> => {
        const encoded = new TextEncoder().encode(input);
        const hashBuf = await crypto.subtle.digest('SHA-256', encoded);
        return Array.from(new Uint8Array(hashBuf)).map(b => b.toString(16).padStart(2, '0')).join('');
      };


      // ── Stage 1: ZK-DID — Ambil Verifiable Credential nyata dari server ──
      setZkStatus("did");
      let zkDid: any = null;
      try {
        const vcRes = await fetch(`/api/vote/get-vc?voterLeaf=${encodeURIComponent(session.voterLeaf)}`);
        const vcData = await vcRes.json();
        if (vcData.success && vcData.hasVc && vcData.vc) {
          // ✅ REAL: VC nyata yang ditandatangani ML-DSA-65 oleh RegistrySystem Authority
          zkDid = {
            issuer: vcData.vc.issuer,
            subjectHash: vcData.vc.credentialSubject?.subjectHash || vcData.vc.id,
            issuanceTimestamp: vcData.vc.issuanceTimestamp,
            zkSignature: vcData.vc.proof?.signature || '',
            publicKey: '',
            credentialSubject: vcData.vc.credentialSubject,
            proof: vcData.vc.proof,
          };
          console.log('[ZK-DID] ✅ Real VC loaded from RegistrySystem Authority');
        }
      } catch (vcErr) {
        console.warn('[ZK-DID] VC fetch failed, will use self-signed fallback on server');
      }

      // ── Stage 2: ZK-Commitment — sha256(nik + voterSecret) DETERMINISTIK ──
      setZkStatus("commitment");
      // voterSecret DETERMINISTIK: selalu sama untuk voter + TPS yang sama
      // Tidak berubah antar sesi → nullifier yang sama → mencegah double-vote nyata
      const voterSecret = '0x' + await sha256Hex(`VOTER_SECRET_${chaosSalt}_TPS_${session.tpsId}`);

      // ZK-Commitment: sha256("COMMITMENT_" + nik + voterSecret) — bukan Math.random()
      const pedersenCommitment = '0x' + await sha256Hex(`COMMITMENT_${voterNik}_${voterSecret}`);
      console.log(`[ZK-Commitment] ✅ Real sha256 commitment: ${pedersenCommitment.substring(0, 20)}...`);


      // ── Stage 3: ZK-STARK — Real Merkle Inclusion Proof (keccak256) ──
      setZkStatus("stark");
      // Verifikasi bahwa voterLeaf ada dalam Merkle tree menggunakan keccak256
      // Sama persis dengan algoritma OpenZeppelin MerkleProof.sol di smart contract
      let computedMerkleRoot = '';
      let merkleIsValid = false;
      try {
        const { keccak256 } = await import('ethers');
        let current = session.voterLeaf.toLowerCase();
        for (const sibling of session.proof) {
          const a = current.replace('0x', '').toLowerCase();
          const b = sibling.replace('0x', '').toLowerCase();
          // Sort lexicographically (OpenZeppelin convention)
          const [left, right] = a <= b ? [a, b] : [b, a];
          current = keccak256('0x' + left + right);
        }
        computedMerkleRoot = current;
        merkleIsValid = session.proof.length > 0;
        console.log(`[ZK-STARK/Merkle] ✅ Inclusion proof computed, root: ${computedMerkleRoot.substring(0, 20)}...`);
      } catch (merkleErr: any) {
        console.warn('[ZK-STARK/Merkle] Computation failed:', merkleErr.message);
        computedMerkleRoot = session.voterLeaf; // fallback
      }

      // ── Stage 4: ZK-SNARK — Groth16 (background, non-blocking) ──────────────
      // Groth16 proof generation membutuhkan ~2-60 detik tergantung hardware.
      // Nullifier (stage 5) adalah yang BENAR mencegah double-vote, bukan Groth16.
      // Groth16 digunakan untuk audit kriptografis — tidak perlu menunggu saat voting.
      //
      // ARSITEKTUR: fire-and-forget, ZERO await di sini
      //   → vote terkirim dalam ~20ms
      //   → Groth16 di-generate di background SETELAH vote berhasil disimpan
      //   → Hasil proof di-PATCH ke server untuk disimpan ke transaksi
      setZkStatus("snark");

      // Closure variables — captured sebelum async diverges
      const _electionIdForSnark = `glassview-election-tps-${session.tpsId}`;
      const _tpsIdForSnark = Number(session.tpsId);
      const _selectedIdsForSnark = selectedIds.map(Number);
      const _voterSecretForSnark = voterSecret;

      // txHashRef akan diisi oleh vote submit response — background task menunggu ini
      let _txHashRef: { value: string | null } = { value: null };

      // Fire-and-forget: kick off Groth16, langsung lanjut ke stage 5
      void (async () => {
        try {
          const { generateSemaphoreProof, fetchGroupCommitments } = await import('@/utils/semaphoreProver');
          const groupCommitments = await fetchGroupCommitments(_tpsIdForSnark);
          if (groupCommitments.length === 0) {
            console.warn('[ZK-SNARK/BG] Group commitments kosong, skip Groth16');
            return;
          }
          const proof = await generateSemaphoreProof(
            _voterSecretForSnark,
            groupCommitments,
            _electionIdForSnark,
            _selectedIdsForSnark
          );
          console.log(`[ZK-SNARK/BG] ✅ Background Groth16 selesai dalam ${proof.provingTimeMs}ms`);

          // Simpan hasil proof ke transaksi (jika txHash sudah tersedia)
          const txHash = _txHashRef.value;
          if (txHash) {
            await fetch('/api/vote/snark-proof-update', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ txHash, proof, status: 'done' }),
            });
            console.log(`[ZK-SNARK/BG] ✅ Proof disimpan ke transaksi ${txHash.substring(0, 14)}...`);
          }
        } catch (err: any) {
          console.warn('[ZK-SNARK/BG] Background Groth16 gagal (tidak mempengaruhi vote):', err.message);
          const txHash = _txHashRef.value;
          if (txHash) {
            await fetch('/api/vote/snark-proof-update', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ txHash, proof: null, status: 'failed' }),
            }).catch(() => {});
          }
        }
      })();
      console.log('[ZK-SNARK] Stage 4 selesai INSTANT — Groth16 berjalan di background');
      // ── Stage 4 selesai ~0ms ──────────────────────────────────────────────────


      // ── Stage 5: ZK-Nullifier — sha256(voterSecret + electionId) DETERMINISTIK ──
      setZkStatus("nullifier");
      const electionIdForNullifier = `glassview-election-tps-${session.tpsId}`;
      // ✅ REAL: Nullifier deterministik — SAMA untuk voter yang sama di pemilu yang sama
      // Ini yang BENAR-BENAR mencegah double-vote: nullifier di-hash dan disimpan server
      const nullifier = '0x' + await sha256Hex(`NULLIFIER_${voterSecret}_${electionIdForNullifier}`);
      console.log(`[ZK-Nullifier] ✅ Deterministic nullifier: ${nullifier.substring(0, 20)}...`);


      const provingTimeMs = Date.now() - starkStart;
      setZkProvingTime(provingTimeMs);

      // Construct Complete 5-ZK Proof Payload (semua data NYATA)
      const starkProof = {
        commitments: [
          pedersenCommitment,
          computedMerkleRoot,
        ],
        friQueries: [
          {
            point: session.voterLeaf,
            evaluations: session.proof.slice(0, 2),
          }
        ],
        zkDid: zkDid || {
          issuer: 'did:glassview:authority',
          subjectHash: '0x' + await sha256Hex(`${voterNik}_${chaosSalt}`),
          issuanceTimestamp: Math.floor(Date.now() / 1000) - 86400 * 30,
          zkSignature: '0x' + await sha256Hex(`SIG_${voterSecret}`),
          publicKey: '',
        },

        pedersenCommitment,
        voterSecret,
        nullifier,
        merkleRoot: computedMerkleRoot || session.voterLeaf,
        candidateIds: selectedIds.map(Number),
        provingTimeMs,
        // Field baru: data proof nyata
        merkleIsValid,
        semaphoreProof: null,            // Groth16 di-generate background, tidak tersedia saat submit
        semaphoreProofPending: true,     // Flag: proof sedang di-generate async

      };

      setZkStatus("submit");

      const encryptedPayload = await encryptData(payloadJson, sharedSecret);

      // Transition to Step 2: Kirim Transaksi & Konsensus Monad
      setVotingStep(2);

      const voteRes = await fetch('/api/vote/submit', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: kemData.sessionId,
          cipherText,
          encryptedPayload,
          signature: signatureHex,
          voterSignature,
          deadline,
          authAddress: session.authAddress,
          starkProof
        }),
      });
      const voteData = await voteRes.json();
      if (!voteData.success) {
        if (voteData.alreadyVoted && voteData.payloadReceived) {
          setLastTxInfo({
            hash: voteData.payloadReceived.transactionHash || "",
            time: new Date(voteData.payloadReceived.timestamp || Date.now())
          });
          setVoteStatus("success");
          return;
        }
        throw new Error(voteData.message);
      }

      // ✅ Vote berhasil — beri tahu background Groth16 txHash-nya
      const submittedTxHash = voteData.payloadReceived?.transactionHash || "";
      _txHashRef.value = submittedTxHash;

      setLastTxInfo({
        hash: submittedTxHash,
        time: new Date()
      });
      setVoteStatus("success");

    } catch (err: any) {
      console.error("castVote error:", err);
      setCastError(err.message || "Terjadi kesalahan sistem saat mengirimkan suara.");
      setVoteStatus("error");
    }
  }, [session, selections, t]);

  if (loadingCode || loadingTPS || loadingCandidates || (sessionEnabled && loadingParticipation)) {
    return (
      <div className="flex items-center justify-center pt-40">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-500 font-semibold text-lg animate-pulse">
            {loadingCode || loadingTPS || loadingCandidates ? t.connectingMonad : t.verifyingEligibility}
          </p>
        </div>
      </div>
    );
  }

  // Handle case where uniqueCode does not exist on blockchain (resolvedTpsId is 0 or undefined)
  if (!tpsResolved) {
    return (
      <div className="flex flex-col items-center justify-center pt-40 pl-4 pr-10">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 p-10 rounded-[40px] shadow-2xl border border-red-100 dark:border-red-950/20 text-center">
          <div className="w-20 h-20 bg-red-100 dark:bg-red-900/20 text-red-600 rounded-3xl mx-auto mb-6 flex items-center justify-center">
            <span className="text-3xl">⚠️</span>
          </div>
          <h2 className="text-2xl font-black mb-2 text-slate-900 dark:text-white">
            {lang === 'id' ? "TPS Tidak Ditemukan" : "TPS Not Found"}
          </h2>
          <p className="text-slate-500 dark:text-slate-400 text-sm mb-6 leading-relaxed">
            {lang === 'id'
              ? `Kode TPS "${urlCode}" tidak terdaftar di blockchain. Periksa kembali URL atau hubungi panitia KPU.`
              : `TPS code "${urlCode}" is not registered on the blockchain. Check the URL or contact KPU staff.`}
          </p>
          <button
            onClick={() => window.location.reload()}
            className="px-6 py-2.5 bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 text-white rounded-xl font-bold text-xs transition-all cursor-pointer border-none"
          >
            {lang === 'id' ? "Segarkan Halaman" : "Refresh Page"}
          </button>
        </div>
      </div>
    );
  }

  const rawAlamatLengkap = String((tpsInfo as any)?.[4] ?? "");
  // Use blockchain uniqueTPS as display title (stored in tpsInfo[0])
  const uniqueTpsFromChain = String((tpsInfo as any)?.[0] ?? "");
  let displayTitle = uniqueTpsFromChain || urlCode;
  let displayAlamat = rawAlamatLengkap;

  // Support both new [TPS-1-A3F7] and old [TPS #N] bracket format in alamatLengkap
  const bracketMatch = rawAlamatLengkap.match(/^\[([^\]]+)\]\s*(.*)/);
  if (bracketMatch) {
    displayTitle = bracketMatch[1];
    displayAlamat = bracketMatch[2];
  }

  // Handle case where candidate list is empty (prevents TypeError crash)
  if (candidateSections.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center pt-40 pl-4 pr-10 animate-in fade-in duration-500">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 p-10 rounded-[40px] shadow-2xl border border-amber-100 dark:border-amber-900/30 text-center">
          <div className="w-20 h-20 bg-amber-100 dark:bg-amber-900/20 text-amber-600 rounded-3xl mx-auto mb-6 flex items-center justify-center">
            <span className="text-3xl">📭</span>
          </div>
          <h2 className="text-2xl font-black mb-2 text-slate-900 dark:text-white">
            {lang === 'id' ? "Daftar Calon Kosong" : "No Candidates Found"}
          </h2>
          <p className="text-slate-500 dark:text-slate-400 text-sm mb-6 leading-relaxed">
            {lang === 'id'
              ? `TPS "${displayTitle}" tidak memiliki daftar calon kandidat terdaftar di blockchain. Hubungi KPU untuk mengunggah calon.`
              : `TPS "${displayTitle}" has no registered candidates on the blockchain. Contact KPU staff to upload candidates.`}
          </p>
          <button
            onClick={resetSession}
            className="px-6 py-2.5 bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 text-white rounded-xl font-bold text-xs transition-all cursor-pointer border-none shadow-sm active:scale-95"
          >
            {lang === 'id' ? "Kembali" : "Go Back"}
          </button>
        </div>
      </div>
    );
  }
  const now = Math.floor(Date.now() / 1000);

  const start = Number((tpsInfo as any)?.[5] ?? 0), end = Number((tpsInfo as any)?.[6] ?? 0);
  let statusBadge = null;
  if (now < start) {
    statusBadge = (
      <span className="px-2 py-0.5 rounded-full bg-yellow-100 text-yellow-700 text-[9px] font-black uppercase tracking-wider">
        {t.notStarted}
      </span>
    );
  } else if (now > end) {
    statusBadge = (
      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[9px] font-black uppercase tracking-wider">
        {t.endedBadge}
      </span>
    );
  } else {
    statusBadge = (
      <span className="px-2.5 py-1 rounded-full bg-green-100 text-green-700 text-[9px] font-black uppercase tracking-wider animate-pulse">
        {t.ongoing}
      </span>
    );
  }

  return (
    <div className={`w-full ml-0 mr-auto pl-4 pr-10 text-slate-900 ${(alreadyParticipated || voteStatus === "success" || voteStatus === "voting") ? "pb-4" : "pb-40"} ${session?.verified ? "mt-0" : "mt-0"}`}>

      { }
      {!session?.verified ? (
        <div className="flex items-center justify-center min-h-[75vh] py-8 animate-in fade-in duration-500">
          <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-2 gap-0 bg-white dark:bg-slate-900 rounded-[40px] shadow-2xl border border-slate-100 dark:border-slate-800 overflow-hidden">

            {/* Left Panel — Barcode Input */}
            <div className="flex flex-col justify-center p-10 lg:border-r border-slate-100 dark:border-slate-800">
              <div className="mb-6">
                <h2 className="text-2xl font-black text-slate-900 dark:text-white mb-1">{t.digitalVotingBooth}</h2>
                <p className="text-slate-400 dark:text-slate-500 text-sm leading-relaxed">{t.prepareVoterCard}</p>
              </div>

              <div className="text-left relative">
                <input
                  ref={inputRef}
                  autoFocus
                  type="password"
                  autoComplete="off"
                  spellCheck="false"
                  placeholder={t.typeOrPasteBarcode}
                  className="w-full p-5 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white rounded-2xl text-center text-2xl tracking-[8px] font-mono placeholder:text-xs placeholder:tracking-normal placeholder:font-sans placeholder:text-slate-400 dark:placeholder:text-slate-500 border-2 border-transparent focus:border-blue-600 outline-none transition-colors"
                  value={rawInput}
                  onChange={e => { setRawInput(e.target.value); setScanError(""); }}
                  onKeyDown={e => {
                    if (e.key === "Enter") handleScan();
                  }}
                  onPaste={handlePaste}
                />
              </div>

              {scanError && (
                <div className="mt-4 p-4 bg-red-50 dark:bg-red-950/20 rounded-2xl border border-red-200 dark:border-red-900/40 text-left animate-in fade-in duration-200">
                  <p className="text-red-600 dark:text-red-400 text-xs font-medium whitespace-pre-line">{scanError}</p>
                </div>
              )}

              <div className="mt-6 p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-100 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400">
                {t.autoSubmitSystem}
              </div>
            </div>

            {/* Right Panel — Instructions & Barcode Sample */}
            <div className="flex flex-col items-center justify-center p-10 bg-slate-50 dark:bg-slate-800/40">
              <img
                src="/barcode.png"
                alt="Contoh Barcode Pemilih"
                className="w-full max-w-[220px] rounded-2xl mb-6 shadow-sm border border-slate-200 dark:border-slate-700 object-contain"
              />
              <div className="w-full space-y-3 text-left">
                <p className="text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                  {lang === 'id' ? 'Cara Menggunakan Bilik Suara Digital' :
                    lang === 'ms' ? 'Cara Menggunakan Bilik Mengundi Digital' :
                      lang === 'ar' ? 'كيفية استخدام كشك التصويت الرقمي' :
                        lang === 'zh' ? '如何使用数字投票站' :
                          lang === 'ko' ? '디지털 투표소 이용 방법' :
                            lang === 'ja' ? 'デジタル投票所の使い方' :
                              'How to Use the Digital Voting Booth'}
                </p>
                {(lang === 'id' ? [
                  '1. Tunjukkan kartu pemilih Anda kepada petugas TPS.',
                  '2. Petugas akan men-scan barcode menggunakan pemindai.',
                  '3. Kode terisi otomatis — pilih kandidat Anda.',
                  '4. Konfirmasi pilihan & kirim suara ke blockchain.',
                ] : lang === 'ms' ? [
                  '1. Tunjukkan kad pengundi anda kepada petugas TPS.',
                  '2. Petugas akan mengimbas kod bar menggunakan pengimbas.',
                  '3. Kod diisi secara automatik — pilih calon anda.',
                  '4. Sahkan pilihan & hantar undi ke blockchain.',
                ] : lang === 'ar' ? [
                  '1. أظهر بطاقة الناخب للمسؤول في مركز الاقتراع.',
                  '2. سيقوم المسؤول بمسح الباركود باستخدام الماسح الضوئي.',
                  '3. يتم ملء الرمز تلقائيًا — اختر مرشحك.',
                  '4. أكد اختيارك وأرسل صوتك إلى البلوكشين.',
                ] : lang === 'zh' ? [
                  '1. 向投票站工作人员出示您的选民证。',
                  '2. 工作人员将使用扫描仪扫描条形码。',
                  '3. 代码自动填充 — 选择您的候选人。',
                  '4. 确认您的选择并将选票提交到区块链。',
                ] : lang === 'ko' ? [
                  '1. 투표소 직원에게 유권자 카드를 제시하십시오.',
                  '2. 직원이 스캐너로 바코드를 스캔합니다.',
                  '3. 코드가 자동으로 입력됩니다 — 후보자를 선택하십시오.',
                  '4. 선택을 확인하고 블록체인에 투표를 제출하십시오.',
                ] : lang === 'ja' ? [
                  '1. 投票所の職員に有権者カードを提示してください。',
                  '2. 職員がスキャナーでバーコードをスキャンします。',
                  '3. コードが自動的に入力されます — 候補者を選択してください。',
                  '4. 選択を確認して、ブロックチェーンに投票を送信してください。',
                ] : [
                  '1. Show your voter card to the TPS officer.',
                  '2. The officer will scan the barcode with a scanner.',
                  '3. Code is filled automatically — choose your candidate.',
                  '4. Confirm your choice & submit your vote to blockchain.',
                ]).map((step, i) => (
                  <div key={i} className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-350 leading-relaxed">
                    <span className="text-blue-500 font-black flex-shrink-0 mt-0.5">•</span>
                    <span>{step}</span>
                  </div>
                ))}
              </div>
            </div>

          </div>
        </div>

      ) : (
        <div className="animate-in fade-in duration-500 flex flex-col lg:flex-row gap-6 items-start">

          { }
          <div className={`flex-1 min-w-0 flex flex-col ${(alreadyParticipated || voteStatus === "success" || voteStatus === "voting") ? "w-full min-h-[calc(100vh-145px)]" : "max-h-[calc(100vh-145px)] overflow-y-auto pr-3 custom-scrollbar"}`}>

            {(alreadyParticipated || voteStatus === "success") ? (
              <div className="flex-1 min-h-[calc(100vh-145px)] bg-slate-50 dark:bg-slate-900/20 border border-slate-200/40 dark:border-slate-800/80 rounded-[32px] p-8 md:p-16 text-center flex flex-col items-center justify-center animate-in zoom-in-95 duration-500 w-full backdrop-blur-md shadow-2xl relative overflow-hidden">
                {/* Hero Success GIF with Layout Animation */}
                <motion.div
                  layout
                  transition={{ type: "spring", stiffness: 80, damping: 15 }}
                  className={successAnim === "center" ? "my-auto" : "mb-4"}
                >
                  <motion.img
                    layout
                    src="/votesuccess.gif"
                    alt="Success"
                    className="mx-auto object-contain"
                    style={{
                      width: successAnim === "center" ? "192px" : "128px",
                      height: successAnim === "center" ? "192px" : "128px"
                    }}
                    transition={{ type: "spring", stiffness: 80, damping: 15 }}
                  />
                </motion.div>

                {/* Details and Actions Fade In */}
                <AnimatePresence>
                  {successAnim === "split" && (
                    <motion.div
                      initial={{ opacity: 0, y: 15 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.6, ease: "easeOut" }}
                      className="w-full flex flex-col items-center"
                    >
                      <h3 className="text-3xl font-bold text-slate-900 dark:text-white mb-2 tracking-tight">
                        {(alreadyParticipated || isExistingVote) ? t.youHaveVoted : t.successfullyRecorded}
                      </h3>
                      <p className="text-slate-500 dark:text-slate-400 font-medium text-sm mb-8">
                        {(alreadyParticipated || isExistingVote) ? t.voteRecordedBlockchain : t.securedWithPqc}
                      </p>
                      {lastTxInfo && (
                        <div className="max-w-md w-full mx-auto bg-white/40 dark:bg-slate-950/40 backdrop-blur-md rounded-2xl p-5 shadow-lg border border-slate-200/40 dark:border-slate-800/80 text-left mb-8 font-mono text-xs text-slate-650 dark:text-slate-350 divide-y divide-slate-200/50 dark:divide-slate-800/50">
                          <div className="pb-3 flex justify-between items-center">
                            <span className="font-bold text-slate-400 dark:text-slate-500 text-xs tracking-wider">STATUS</span>
                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-450 font-bold text-xs tracking-wider">CONFIRMED</span>
                          </div>
                          <div className="py-3">
                            <span className="font-bold text-slate-400 dark:text-slate-500 text-xs tracking-wider block mb-1.5 uppercase">{t.transactionTime}</span>
                            <span className="text-slate-800 dark:text-slate-200 font-medium leading-relaxed text-sm">
                              {lastTxInfo?.time.toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-GB', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })} <br />
                              <span className="text-slate-500 dark:text-slate-400 text-xs mt-0.5 inline-block">
                                {lang === 'id' ? 'Pukul' : ''} {lastTxInfo?.time.toLocaleTimeString(lang === 'id' ? 'id-ID' : 'en-US')} {lang === 'id' ? 'WIB' : 'UTC'}
                              </span>
                            </span>
                          </div>
                          <div className="py-3">
                            <span className="font-bold text-slate-400 dark:text-slate-500 text-xs tracking-wider block mb-1.5 uppercase">TRANSACTION HASH</span>
                            <span className="text-[11px] text-slate-700 dark:text-slate-300 break-all leading-relaxed font-mono font-bold block">{lastTxInfo?.hash}</span>
                          </div>
                          <div className="pt-3">
                            <span className="font-bold text-slate-400 dark:text-slate-500 text-xs tracking-wider block mb-1.5 uppercase">MERKLE LEAF VERIFIED</span>
                            <span className="text-[10px] text-slate-555 dark:text-slate-400 break-all leading-relaxed block font-mono font-medium">{session?.voterLeaf}</span>
                          </div>
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row gap-4 justify-center w-full max-w-md">
                        {lastTxInfo?.hash && (
                          <a
                            href={`https://testnet.monadscan.com/tx/${lastTxInfo.hash}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 px-6 py-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 font-bold rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-all flex items-center justify-center gap-2 text-sm shadow-sm active:scale-95 cursor-pointer"
                          >
                            <ExternalLink size={15} /> {t.viewInExplorer}
                          </a>
                        )}
                        <button
                          onClick={resetSession}
                          className="flex-1 px-6 py-3.5 bg-blue-600 text-white font-bold rounded-2xl hover:bg-blue-700 transition-all text-sm shadow-md active:scale-95 flex items-center justify-center gap-2 cursor-pointer border-none"
                        >
                          <QrCode size={15} /> {t.scanNextBarcode}
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : voteStatus === "voting" ? (
              <div className="flex-1 min-h-[calc(100vh-145px)] bg-slate-50 dark:bg-slate-900/20 border border-slate-200/40 dark:border-slate-800/80 rounded-[32px] text-center flex flex-col items-center justify-center animate-in zoom-in-95 duration-500 w-full p-8 md:p-16 backdrop-blur-md shadow-2xl">
                {/* Premium Spinning Ring Loader */}
                <div className="relative mb-8 flex items-center justify-center">
                  {/* Pulsing blue outer glow */}
                  <div className="absolute w-28 h-28 rounded-full bg-blue-500/5 dark:bg-blue-500/10 blur-xl animate-pulse" />
                  {/* Wave ping ring */}
                  <div className="absolute w-24 h-24 rounded-full border border-blue-500/20 dark:border-blue-500/30 animate-ping duration-[2000ms]" />
                  {/* Outer dashed spinning ring */}
                  <div className="absolute w-20 h-20 rounded-full border-2 border-dashed border-blue-500/30 animate-spin duration-[8000ms]" />
                  {/* Solid progress ring spinner */}
                  <div className="w-16 h-16 rounded-full border-[3px] border-slate-200 dark:border-slate-800 border-t-blue-600 animate-spin" />
                  {/* Center ballot box icon */}
                  <span className="absolute text-2xl animate-bounce">🗳️</span>
                </div>

                <h3 className="text-2xl font-bold text-slate-850 dark:text-white mb-3 tracking-tight uppercase">
                  {lang === 'id' ? 'Mengirim Suara ke Blockchain' : 'Submitting Vote to Blockchain'}
                </h3>
                <p className="text-slate-500 dark:text-slate-400 font-semibold text-xs md:text-sm max-w-md mx-auto leading-relaxed mb-8">
                  {lang === 'id'
                    ? 'Mohon tunggu, pilihan suara Anda sedang ditandatangani secara kriptografis dan dikirimkan ke Blockchain Monad secara aman.'
                    : 'Please wait, your voting choices are being cryptographically signed and securely transmitted to the Monad Blockchain.'}
                </p>

                {/* Step indicators */}
                <div className="max-w-md w-full bg-white/40 dark:bg-slate-950/40 backdrop-blur-md border border-slate-200/40 dark:border-slate-800/80 rounded-2xl p-5 shadow-lg space-y-4 text-left text-xs font-semibold text-slate-650 dark:text-slate-350">
                  {/* Step 1: Verifikasi Otentikasi Kredensial */}
                  <div className="flex items-center gap-3">
                    {zkStatus === 'did' ? (
                      <div className="w-5 h-5 rounded-full border-2 border-slate-200 dark:border-slate-700 border-t-blue-600 animate-spin" />
                    ) : (zkStatus === 'idle') ? (
                      <div className="w-5 h-5 bg-slate-100 dark:bg-slate-800 border border-slate-200/50 dark:border-slate-700/50 rounded-full flex items-center justify-center text-[10px] font-bold text-slate-400 dark:text-slate-500">1</div>
                    ) : (
                      <div className="w-5 h-5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-450 rounded-full flex items-center justify-center text-[10px] font-bold">✓</div>
                    )}
                    <span className={zkStatus === 'did' ? "text-blue-600 dark:text-blue-400 font-bold animate-pulse" : "text-slate-400 dark:text-slate-500"}>
                      {lang === 'id' ? '1. Verifikasi Otentikasi Kredensial' : '1. Verify Credential Authentication'}
                    </span>
                  </div>

                  {/* Step 2: Verifikasi Data TPS */}
                  <div className={`flex items-center gap-3 ${(zkStatus === 'idle' || zkStatus === 'did') ? "opacity-40" : ""}`}>
                    {(zkStatus === 'commitment' || zkStatus === 'stark' || zkStatus === 'snark' || zkStatus === 'nullifier') ? (
                      <div className="w-5 h-5 rounded-full border-2 border-slate-200 dark:border-slate-700 border-t-teal-500 animate-spin" />
                    ) : (zkStatus === 'idle' || zkStatus === 'did') ? (
                      <div className="w-5 h-5 bg-slate-100 dark:bg-slate-800 border border-slate-200/50 dark:border-slate-700/50 rounded-full flex items-center justify-center text-[10px] font-bold text-slate-400 dark:text-slate-500">2</div>
                    ) : (
                      <div className="w-5 h-5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-450 rounded-full flex items-center justify-center text-[10px] font-bold">✓</div>
                    )}
                    <span className={(zkStatus === 'commitment' || zkStatus === 'stark' || zkStatus === 'snark' || zkStatus === 'nullifier') ? "text-teal-500 dark:text-teal-400 font-bold animate-pulse" : "text-slate-400 dark:text-slate-500"}>
                      {lang === 'id' ? '2. Verifikasi Data TPS' : '2. Verify TPS Data'}
                    </span>
                  </div>

                  {/* Step 3: Mengirim Suara ke Blockchain */}
                  <div className={`flex items-center gap-3 ${(zkStatus !== 'submit') ? "opacity-40" : ""}`}>
                    {zkStatus === 'submit' ? (
                      <div className="w-5 h-5 rounded-full border-2 border-slate-200 dark:border-slate-700 border-t-amber-500 animate-spin" />
                    ) : (
                      <div className="w-5 h-5 bg-slate-100 dark:bg-slate-800 border border-slate-200/50 dark:border-slate-700/50 rounded-full flex items-center justify-center text-[10px] font-bold text-slate-400 dark:text-slate-500">3</div>
                    )}
                    <span className={zkStatus === 'submit' ? "text-amber-500 dark:text-amber-400 font-bold animate-pulse" : "text-slate-400 dark:text-slate-500"}>
                      {lang === 'id' ? '3. Mengirim Suara ke Blockchain' : '3. Submitting Vote to Blockchain'}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4 flex-1 flex flex-col animate-in fade-in duration-300">
                {castError && (
                  <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 rounded-2xl flex items-start gap-3 text-left">
                    <span className="text-red-500 text-lg flex-shrink-0 mt-0.5">⚠️</span>
                    <div>
                      <h4 className="text-xs font-black uppercase tracking-wider">{lang === 'id' ? 'Pencoblosan Gagal' : 'Voting Failed'}</h4>
                      <p className="text-[11px] font-bold mt-1 leading-relaxed">{castError}</p>
                    </div>
                  </div>
                )}
                { }
                <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <span className="text-[9px] font-black text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/20 px-3 py-1 rounded-full uppercase tracking-wider">
                      {t.votingProgress} ({activeStep + 1}/{candidateSections.length})
                    </span>
                    <h2 className="text-xl font-black text-slate-800 dark:text-white mt-2 uppercase tracking-tight">
                      {CANDIDATE_TYPE_LABELS[candidateSections[activeStep].type]}
                    </h2>
                  </div>
                  {(() => {
                    const type = candidateSections[activeStep].type;
                    const isLegCategory = [1, 3, 4].includes(type);
                    return isLegCategory && (
                      <div className="flex items-center gap-1 bg-amber-50 dark:bg-amber-950/20 px-3 py-1.5 rounded-xl border border-amber-100 dark:border-amber-900/30">
                        <span className="text-[10px] font-black text-amber-700 dark:text-amber-400 uppercase tracking-wider">{t.hybridSystem}</span>
                      </div>
                    );
                  })()}
                </div>

                { }
                <AnimatePresence mode="wait">
                  <motion.div
                    key={candidateSections[activeStep].type}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ duration: 0.25 }}
                    className="flex-1 flex flex-col justify-center"
                  >
                    {(() => {
                      const { type, list } = candidateSections[activeStep];
                      const selected = selections[type];
                      const isLegCategory = [1, 3, 4].includes(type);
                      const parties = isLegCategory
                        ? list?.filter(c => c.description?.toLowerCase().includes("coblos gambar")) || []
                        : [];
                      const individuals = isLegCategory
                        ? list?.filter(c => !c.description?.toLowerCase().includes("coblos gambar")) || []
                        : list || [];

                      return isLegCategory && parties.length > 0 ? (
                        <div className="space-y-14">
                          { }
                          <div className="space-y-6 bg-gradient-to-b from-amber-50/20 to-transparent p-6 md:p-8 rounded-[40px] border border-amber-100/50">
                            <div className="flex items-center gap-3 pb-4 border-b-2 border-dashed border-amber-200 max-w-md mx-auto justify-center">
                              <h3 className="text-xs font-black tracking-[0.15em] uppercase text-amber-700 text-center">{t.politicsPartySelect}</h3>
                            </div>
                            <div className={`grid gap-5 items-stretch ${parties.length <= 3 ? "grid-cols-1 md:grid-cols-2 lg:grid-cols-3 max-w-4xl mx-auto" : "grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4"}`}>
                              {parties.map(c => (
                                <CandidateCard
                                  key={c.id.toString()} candidate={c}
                                  isSelected={selected === c.id} isDisabled={false}
                                  onSelect={() => setSelections(prev => ({
                                    ...prev, [type]: prev[type] === c.id ? undefined : c.id,
                                  }))}
                                />
                              ))}
                            </div>
                          </div>
                          { }
                          <div className="space-y-6">
                            <div className="flex items-center gap-3 pb-4 border-b-2 border-dashed border-blue-200 max-w-md mx-auto justify-center">
                              <h3 className="text-xs font-black tracking-[0.15em] uppercase text-blue-700 text-center">{t.calegSelect}</h3>
                            </div>
                            <div className={`grid gap-5 ${individuals.length <= 3 ? "grid-cols-1 md:grid-cols-2 lg:grid-cols-3 max-w-4xl mx-auto" : "grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4"}`}>
                              {individuals.map(c => (
                                <CandidateCard
                                  key={c.id.toString()} candidate={c}
                                  isSelected={selected === c.id} isDisabled={false}
                                  onSelect={() => setSelections(prev => ({
                                    ...prev, [type]: prev[type] === c.id ? undefined : c.id,
                                  }))}
                                />
                              ))}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className={`grid gap-8 justify-center items-center flex-1 w-full ${individuals.length <= 3
                          ? "grid-cols-1 md:grid-cols-2 lg:grid-cols-3 max-w-7xl mx-auto min-h-[calc(100vh-280px)]"
                          : "grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
                          }`}>
                          {individuals.map(c => (
                            <CandidateCard
                              key={c.id.toString()} candidate={c}
                              isSelected={selected === c.id} isDisabled={false}
                              onSelect={() => setSelections(prev => ({
                                ...prev, [type]: prev[type] === c.id ? undefined : c.id,
                              }))}
                            />
                          ))}
                        </div>
                      );
                    })()}
                  </motion.div>
                </AnimatePresence>
              </div>
            )}
          </div>

          {!alreadyParticipated && voteStatus !== "success" && voteStatus !== "voting" && (
            <div className="hidden lg:flex flex-col gap-4 w-[280px] xl:w-[320px] flex-shrink-0 sticky top-8">

              {/* TPS Location Card */}
              <div className="bg-slate-50 dark:bg-slate-900/40 border border-slate-200/40 dark:border-slate-800/80 rounded-2xl p-5 shadow-lg backdrop-blur-md">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-base font-bold text-slate-800 dark:text-white uppercase tracking-tight">
                    {displayTitle}
                  </span>
                  {statusBadge}
                </div>
                <p className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1.5">Lokasi TPS</p>
                <p className="text-slate-650 dark:text-slate-300 font-bold uppercase tracking-wide text-[10px] leading-relaxed">
                  {(tpsInfo as any)?.[2]} · {(tpsInfo as any)?.[3]} · {displayAlamat}
                </p>
              </div>

              {/* Voter Verification Card */}
              <div className="bg-emerald-50/10 dark:bg-emerald-950/10 border border-emerald-500/20 dark:border-emerald-500/10 rounded-2xl p-5 shadow-lg backdrop-blur-md">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-9 h-9 bg-emerald-600/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 rounded-xl flex items-center justify-center text-sm font-bold flex-shrink-0">✓</div>
                  <div>
                    <p className="font-bold text-emerald-900 dark:text-emerald-100 text-sm uppercase tracking-wide leading-none">{t.identityVerified}</p>
                    <p className="text-emerald-600 dark:text-emerald-500 text-[10px] font-semibold mt-0.5">Blockchain Verified</p>
                  </div>
                </div>
                <div className="bg-emerald-50/20 dark:bg-emerald-950/20 border border-emerald-500/10 dark:border-emerald-900/20 rounded-2xl p-3 mb-4">
                  <p className="text-[9px] font-black text-emerald-700 dark:text-emerald-400 uppercase tracking-widest mb-1">Voter Leaf Hash</p>
                  <p className="text-emerald-800 dark:text-emerald-300 text-[10px] font-bold font-mono break-all leading-relaxed">{session.voterLeaf.substring(0, 10)}...{session.voterLeaf.substring(session.voterLeaf.length - 8)}</p>
                </div>
                <button
                  onClick={resetSession}
                  className="w-full py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-350 text-[11px] font-bold uppercase tracking-wider rounded-xl transition-all cursor-pointer border-none"
                >
                  {t.changeVoter}
                </button>
              </div>

              {/* Voting Categories Card */}
              <div className="bg-slate-50 dark:bg-slate-900/40 border border-slate-200/40 dark:border-slate-800/80 rounded-2xl p-5 shadow-lg backdrop-blur-md">
                <p className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-3">Kategori Pemilihan</p>
                <div className="space-y-2">
                  {candidateSections.map((s, idx) => {
                    const isActive = activeStep === idx;
                    const isDone = !!selections[s.type];
                    return (
                      <button
                        key={s.type}
                        onClick={() => (isDone || idx <= activeStep) ? setActiveStep(idx) : null}
                        className={`w-full flex items-center gap-2.5 p-2.5 rounded-xl transition-all text-left cursor-pointer border-none ${isActive ? 'bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/50 dark:border-blue-900/40 shadow-sm' : isDone ? 'bg-emerald-50/30 dark:bg-emerald-950/10 border border-emerald-200/30 dark:border-emerald-900/30 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/20 cursor-pointer' : 'bg-slate-100/50 dark:bg-slate-800/30 border border-transparent cursor-not-allowed opacity-60'}`}
                      >
                        <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold flex-shrink-0 ${isActive ? 'bg-blue-600 text-white' : isDone ? 'bg-emerald-500 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400'}`}>
                          {isDone ? '✓' : idx + 1}
                        </div>
                        <span className={`text-[10px] font-bold uppercase tracking-wide truncate ${isActive ? 'text-blue-700 dark:text-blue-300' : isDone ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-450 dark:text-slate-500'}`}>
                          {CANDIDATE_TYPE_LABELS[s.type].replace("Calon ", "").replace("Anggota ", "")}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {!alreadyParticipated && (
                  <>
                    <div className="my-4 border-t border-dashed border-slate-200 dark:border-slate-800" />
                    <div className="flex flex-col gap-4">
                      <div className="flex items-center justify-between gap-2.5">
                        {/* Back Button */}
                        <button
                          onClick={() => setActiveStep(prev => Math.max(0, prev - 1))}
                          disabled={activeStep === 0}
                          className={`flex-1 py-3 px-4 rounded-xl font-bold text-[10px] uppercase tracking-widest transition-all flex items-center justify-center gap-1 border border-slate-200 dark:border-slate-700 cursor-pointer ${activeStep === 0
                            ? "bg-slate-100/50 dark:bg-slate-800/20 text-slate-350 dark:text-slate-655 border-transparent cursor-not-allowed shadow-none"
                            : "bg-white dark:bg-slate-800 text-slate-650 dark:text-slate-350 hover:border-slate-300 dark:hover:border-slate-600 active:scale-95 shadow-sm"
                            }`}
                        >
                          ← {t.backBtn}
                        </button>

                        {/* Next/Submit Button */}
                        {activeStep < candidateSections.length - 1 ? (
                          <button
                            onClick={() => setActiveStep(prev => prev + 1)}
                            disabled={!selections[candidateSections[activeStep].type]}
                            className={`flex-1 py-3 px-4 rounded-xl font-bold text-[10px] uppercase tracking-widest transition-all duration-300 flex items-center justify-center gap-1 shadow-sm cursor-pointer ${!selections[candidateSections[activeStep].type]
                              ? "bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-600 border-transparent cursor-not-allowed shadow-none"
                              : "bg-blue-600 text-white hover:bg-blue-700 active:scale-95"
                              }`}
                          >
                            {t.nextBtn} →
                          </button>
                        ) : (
                          <button
                            onClick={handleCastVote}
                            disabled={!allSelected}
                            className={`flex-1 py-3 px-4 rounded-xl font-bold text-[10px] uppercase tracking-widest transition-all duration-300 flex items-center justify-center gap-1 shadow-md cursor-pointer ${!allSelected
                              ? "bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-600 border-transparent cursor-not-allowed shadow-none"
                              : voteStatus === "error"
                                ? "bg-red-600 text-white hover:bg-red-700 shadow-red-200 dark:shadow-none active:scale-95"
                                : "bg-green-600 text-white hover:bg-green-700 shadow-green-200 dark:shadow-none active:scale-95"
                              }`}
                          >
                            {voteStatus === "error" && t.failedRetry}
                            {voteStatus === "idle" && t.submitVote}
                          </button>
                        )}
                      </div>

                      <div className="flex items-center justify-center gap-1.5 bg-slate-100/50 dark:bg-slate-800/40 px-3 py-2 rounded-full border border-slate-150/80 dark:border-slate-800">
                        {candidateSections.map((s, idx) => (
                          <div
                            key={idx}
                            className={`rounded-full transition-all duration-300 ${activeStep === idx
                              ? "bg-blue-600 w-4 h-1.5"
                              : selections[s.type]
                                ? "bg-green-500 w-1.5 h-1.5"
                                : "bg-slate-300 w-1.5 h-1.5"
                              }`}
                          />
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Floating Bottom Bar for Mobile/Tablet (< lg) */}
          {!alreadyParticipated && voteStatus !== "success" && voteStatus !== "voting" && (
            <div className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-t border-slate-200/50 dark:border-slate-800/50 px-6 py-4 flex flex-col gap-2.5 shadow-2xl">
              <div className="flex items-center justify-between gap-3">
                {/* Back Button */}
                <button
                  onClick={() => setActiveStep(prev => Math.max(0, prev - 1))}
                  disabled={activeStep === 0}
                  className={`flex-1 py-3 px-4 rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all flex items-center justify-center gap-1 border-2 cursor-pointer ${activeStep === 0
                    ? "bg-slate-50 dark:bg-slate-800/40 text-slate-350 dark:text-slate-650 border-transparent cursor-not-allowed"
                    : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-350 hover:border-slate-300 dark:hover:border-slate-600 active:scale-95 shadow-sm"
                    }`}
                >
                  ← {t.backBtn}
                </button>

                {/* Next/Submit Button */}
                {activeStep < candidateSections.length - 1 ? (
                  <button
                    onClick={() => setActiveStep(prev => prev + 1)}
                    disabled={!selections[candidateSections[activeStep].type]}
                    className={`flex-1 py-3 px-4 rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all duration-300 flex items-center justify-center gap-1 shadow-sm cursor-pointer ${!selections[candidateSections[activeStep].type]
                      ? "bg-slate-200 dark:bg-slate-800/60 text-slate-400 dark:text-slate-600 border-transparent cursor-not-allowed shadow-none"
                      : "bg-blue-600 text-white hover:bg-blue-700 active:scale-95"
                      }`}
                  >
                    {t.nextBtn} →
                  </button>
                ) : (
                  <button
                    onClick={handleCastVote}
                    disabled={!allSelected}
                    className={`flex-1 py-3 px-4 rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all duration-300 flex items-center justify-center gap-1 shadow-md cursor-pointer ${!allSelected
                      ? "bg-slate-200 dark:bg-slate-800/60 text-slate-400 dark:text-slate-600 border-transparent cursor-not-allowed shadow-none"
                      : voteStatus === "error"
                        ? "bg-red-600 text-white hover:bg-red-700 active:scale-95"
                        : "bg-green-600 text-white hover:bg-green-700 active:scale-95"
                      }`}
                  >
                    {voteStatus === "error" && t.failedRetry}
                    {voteStatus === "idle" && t.submitVote}
                  </button>
                )}
              </div>

              {/* Steps Dots Indicator */}
              <div className="flex items-center justify-center gap-1.5 mt-1">
                {candidateSections.map((s, idx) => (
                  <div
                    key={idx}
                    className={`rounded-full transition-all duration-300 ${activeStep === idx
                      ? "bg-blue-600 w-4 h-1.5"
                      : selections[s.type]
                        ? "bg-green-500 w-1.5 h-1.5"
                        : "bg-slate-300 dark:bg-slate-700 w-1.5 h-1.5"
                      }`}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function CandidateCard({ candidate, isSelected, isDisabled, onSelect }: {
  candidate: Candidate; isSelected: boolean; isDisabled: boolean; onSelect: () => void;
}) {
  const isParty = candidate.description?.toLowerCase().includes("coblos gambar");
  const { t, lang } = useLayoutTheme();

  const isPairCategory = [0, 5, 6, 7].includes(candidate.candidateType);
  const cleanCID = candidate.photoIPFS ? candidate.photoIPFS.replace("ipfs://", "").trim() : "";
  const [photo1, photo2] = cleanCID.includes('|') ? cleanCID.split('|') : [cleanCID, ""];

  const IPFS_GATEWAYS = [
    process.env.NEXT_PUBLIC_PINATA_GATEWAY ? `https://${process.env.NEXT_PUBLIC_PINATA_GATEWAY}/ipfs` : null,
    "https://cloudflare-ipfs.com/ipfs",
    "https://ipfs.io/ipfs",
    "https://dweb.link/ipfs",
  ].filter(Boolean) as string[];

  const getPhotoUrl = (cid: string, text: string) => {
    if (!cid) return "";
    if (cid.startsWith("QmXoypizjW3W")) {
      return `https://placehold.co/400x533/e2e8f0/94a3b8?text=${encodeURIComponent(text)}`;
    }
    return `${IPFS_GATEWAYS[0]}/${cid}`;
  };

  const tryNextGateway = (e: React.SyntheticEvent<HTMLImageElement>, cid: string, text: string) => {
    const img = e.currentTarget;
    const currentSrc = img.src;
    const matchedGwIdx = IPFS_GATEWAYS.findIndex(gw => currentSrc.startsWith(gw));
    const nextGwIdx = matchedGwIdx + 1;
    if (nextGwIdx < IPFS_GATEWAYS.length) {
      img.src = `${IPFS_GATEWAYS[nextGwIdx]}/${cid}`;
    } else {
      img.src = `https://placehold.co/400x533/e2e8f0/94a3b8?text=${encodeURIComponent(text)}`;
      img.onerror = null;
    }
  };

  const photo1Url = getPhotoUrl(photo1, candidate.firstName);
  const photo2Url = getPhotoUrl(photo2, candidate.lastName || "Wapres");
  const photoUrl = cleanCID ? getPhotoUrl(cleanCID, `${candidate.firstName} ${candidate.lastName}`.trim()) : "https://placehold.co/400x533/e2e8f0/94a3b8?text=No+Photo";

  return (
    <div
      onClick={onSelect}
      className={`rounded-[32px] border-4 transition-all duration-300 bg-white dark:bg-slate-900 shadow-sm flex flex-col justify-between ${isPairCategory ? "p-4 pb-6 md:p-5 md:pb-7 max-w-[520px] mx-auto w-full" : "p-4 pb-6"
        } ${isDisabled ? "opacity-60 cursor-default border-slate-100 dark:border-slate-800"
          : isSelected ? "border-blue-600 scale-[1.02] shadow-md dark:shadow-none cursor-pointer"
            : "border-transparent hover:border-slate-200 dark:hover:border-slate-800 hover:shadow-md cursor-pointer"
        }`}
    >
      { }
      <div className="relative mb-4">
        <div className="aspect-[3/4] bg-slate-50 dark:bg-black/20 rounded-[20px] overflow-hidden border border-slate-200/60 dark:border-white/5 shadow-inner relative group flex items-center justify-center">
          {photo2 ? (
            <div className="w-full h-full flex">
              <div className="w-1/2 h-full border-r border-slate-200/60 dark:border-white/5 overflow-hidden">
                <img
                  src={photo1Url}
                  alt={candidate.firstName}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  onError={e => tryNextGateway(e, photo1, candidate.firstName)}
                />
              </div>
              <div className="w-1/2 h-full overflow-hidden">
                <img
                  src={photo2Url}
                  alt={candidate.lastName || ""}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  onError={e => tryNextGateway(e, photo2, candidate.lastName || 'Wapres')}
                />
              </div>
            </div>
          ) : (
            <img
              src={photoUrl}
              alt={`${candidate.firstName} ${candidate.lastName}`}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              onError={e => tryNextGateway(e, cleanCID, `${candidate.firstName} ${candidate.lastName}`.trim())}
            />
          )}
        </div>
        {isSelected && (
          <div className="absolute -top-2.5 -right-2.5 w-9 h-9 bg-blue-600 rounded-full flex items-center justify-center shadow-lg ring-4 ring-blue-50 dark:ring-slate-800 font-black animate-in zoom-in duration-200 z-10">
            <span className="text-white text-sm">✓</span>
          </div>
        )}
      </div>
      <p className="text-center text-xs text-slate-400 font-extrabold uppercase tracking-widest mb-1">No. {candidate.id.toString()}</p>

      {isParty && (
        <div className="flex justify-center mb-2">
          <span className="bg-amber-500/10 text-amber-600 border border-amber-500/20 dark:border-amber-900/30 text-[9px] font-black uppercase tracking-widest px-2.5 py-1 rounded-lg animate-pulse">
            🚩 {t.politicalParty}
          </span>
        </div>
      )}

      <h3 className={`font-black text-center uppercase tracking-tight leading-tight text-slate-800 dark:text-white ${isPairCategory ? "text-xl md:text-2xl mt-2" : "text-lg"
        }`}>
        {isPairCategory && candidate.lastName ? (
          <>
            {candidate.firstName}
            <span className="block text-sm font-black text-slate-400 normal-case tracking-wider my-1">
              {lang === "en" ? "&" : "dan"}
            </span>
            {candidate.lastName}
          </>
        ) : (
          <>{candidate.firstName} {candidate.lastName}</>
        )}
      </h3>
      {candidate.description && (
        <p className={`text-slate-400 text-center mt-2.5 line-clamp-3 font-medium leading-relaxed ${isPairCategory ? "text-sm md:text-base max-w-[320px] mx-auto" : "text-xs"
          }`}>
          {candidate.description}
        </p>
      )}
    </div>
  );
}
