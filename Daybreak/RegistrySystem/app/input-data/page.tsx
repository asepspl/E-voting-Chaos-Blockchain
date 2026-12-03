"use client";

import { useState, useEffect } from 'react';
import { Plus, Download, ShieldCheck, AlertCircle, Cpu, ChevronLeft, KeyRound, Copy, Check, Info, Shuffle, LockKeyhole, Printer, Loader2, MapPin } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { hashNIK, buildMerkleTree, getVoterLeaf, getMerkleProof, encryptData, generateChaosSalt, generateKEMKeyPair, encapsulateKeyKEM, generatePQCKeyPair, signDataPQC, deriveVoterAuthAddress, getCombinedLeaf, buildCombinedMerkleTree } from '../../utils/cryptoUtils';
import { issueVoterCredential } from '../../utils/zkDidIssuer';
import SidebarLayout from "@/components/SidebarLayout";
import { useReadContract } from "thirdweb/react";
import { votingContract } from "../../constants/contract";
import { useLanguage } from "@/components/LanguageProvider";
import QRCode from 'qrcode';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';

const OVERSEAS_REGIONS = [
  {
    country: "Jepang",
    embassies: ["KBRI Tokyo", "KJRI Osaka"]
  },
  {
    country: "Singapura",
    embassies: ["KBRI Singapura"]
  },
  {
    country: "Malaysia",
    embassies: ["KBRI Kuala Lumpur", "KJRI Johor Bahru", "KJRI Penang", "KJRI Kota Kinabalu", "KJRI Kuching"]
  },
  {
    country: "Arab Saudi",
    embassies: ["KBRI Riyadh", "KJRI Jeddah"]
  },
  {
    country: "Korea Selatan",
    embassies: ["KBRI Seoul"]
  },
  {
    country: "Australia",
    embassies: ["KJRI Sydney", "KJRI Melbourne", "KBRI Canberra", "KJRI Perth"]
  },
  {
    country: "Inggris",
    embassies: ["KBRI London"]
  },
  {
    country: "Amerika Serikat",
    embassies: ["KBRI Washington", "KJRI New York", "KJRI Los Angeles", "KJRI Chicago", "KJRI Houston", "KJRI San Francisco"]
  }
];

export default function UnifiedInputPage() {
  const { t, language } = useLanguage();
  const [inputMode, setInputMode] = useState<'STANDARD' | 'CHAOS' | 'TESTING' | null>(null);
  const [numNiks, setNumNiks] = useState<number>(100);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [isGeneratingNikPdf, setIsGeneratingNikPdf] = useState(false);
  const [nikList, setNikList] = useState<Array<{ nik: string; salt: string }>>([]);
  const [nikInput, setNikInput] = useState('');

  const [salt, setSalt] = useState('');
  const [saltType, setSaltType] = useState<'CSPRNG' | 'KYBER'>('KYBER');
  const [copied, setCopied] = useState(false);

  const [x0, setX0] = useState(3);
  const [y0, setY0] = useState(0);
  const [z0, setZ0] = useState(3);
  const [iterations, setIterations] = useState(2000);
  const [chaosSalt, setChaosSalt] = useState('');
  const [chaosPassword, setChaosPassword] = useState('');

  const [tpsId, setTpsId] = useState('1');
  const [uniqueCode, setUniqueCode] = useState('');
  const [password, setPassword] = useState('');
  const [showManualTpsInput, setShowManualTpsInput] = useState(false);
  const [devMode, setDevMode] = useState(false);
  const [devChaosActive, setDevChaosActive] = useState(false);
  const [devTestingActive, setDevTestingActive] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setDevMode(localStorage.getItem("developerMode") === "true");
      setDevChaosActive(localStorage.getItem("devChaosActive") !== "false");
      setDevTestingActive(localStorage.getItem("devTestingActive") !== "false");
    }
  }, []);
  const [activeModal, setActiveModal] = useState<'MLKEM' | 'AES' | 'CSPRNG' | null>(null);
  const [modalStep, setModalStep] = useState<1 | 2>(1);
  const [showSavedToast, setShowSavedToast] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateProgress, setGenerateProgress] = useState(0);
  const [generateDone, setGenerateDone] = useState(false);

  useEffect(() => {
    if (activeModal) {
      setModalStep(1);
    }
  }, [activeModal]);

  const [provinces, setProvinces] = useState<any[]>([]);
  const [cities, setCities] = useState<any[]>([]);
  const [districts, setDistricts] = useState<any[]>([]);
  const [villages, setVillages] = useState<any[]>([]);

  const [selProvId, setSelProvId] = useState("");
  const [selCityId, setSelCityId] = useState("");
  const [selDistId, setSelDistId] = useState("");
  const [selVillageId, setSelVillageId] = useState("");

  const [targetProvince, setTargetProvince] = useState("");
  const [targetCity, setTargetCity] = useState("");
  const [targetDistrict, setTargetDistrict] = useState("");
  const [targetVillage, setTargetVillage] = useState("");

  const [locationType, setLocationType] = useState<'DOMESTIC' | 'OVERSEAS'>('DOMESTIC');
  const [selectedOverseasCountry, setSelectedOverseasCountry] = useState("");
  const [selectedOverseasEmbassy, setSelectedOverseasEmbassy] = useState("");
  const [isCustomCountry, setIsCustomCountry] = useState(false);
  const [isCustomEmbassy, setIsCustomEmbassy] = useState(false);
  const [customCountry, setCustomCountry] = useState("");
  const [customEmbassy, setCustomEmbassy] = useState("");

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

  const { data: currentCount, isLoading: isLoadingCount } = useReadContract({
    contract: votingContract,
    method: "getTpsCount",
    params: [] as [],
  });

  const queryProvinsi = locationType === 'DOMESTIC' ? (targetProvince || "") : (selectedOverseasCountry || "");
  const queryKotaDesa = locationType === 'DOMESTIC' ? (targetVillage || "") : (selectedOverseasEmbassy || "");
  const hasSelectedRegion = !!queryProvinsi && !!queryKotaDesa;

  const { data: regionTpsCount, isLoading: isLoadingRegionCount } = useReadContract({
    contract: votingContract,
    method: "getTpsCountByRegion",
    params: [queryProvinsi, queryKotaDesa],
    queryOptions: { enabled: hasSelectedRegion },
  });

  const suggestedLocalNum = hasSelectedRegion && regionTpsCount != null ? Number(regionTpsCount) + 1 : 1;

  useEffect(() => {
    // Generate TPS code and set tpsId based on regional count dynamically
    setTpsId(String(suggestedLocalNum));
    setUniqueCode(generateUniqueTpsCode(suggestedLocalNum));
  }, [suggestedLocalNum]);

  // Helper: generate kode unik TPS format TPS-{n}-{4charRandom}
  function generateUniqueTpsCode(localNum: number): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // hapus karakter ambigu O,I,0,1
    const rand = Array.from(crypto.getRandomValues(new Uint8Array(4)))
      .map(b => chars[b % chars.length]).join('');
    return `TPS-${localNum}-${rand}`;
  }

  const [merkleRoot, setMerkleRoot] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleAddNik = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanNik = nikInput.trim();

    if (!cleanNik) return;

    if (!/^\d{16}$/.test(cleanNik)) {
      setError("NIK harus terdiri dari tepat 16 digit angka.");
      return;
    }

    if (nikList.some(item => item.nik === cleanNik)) {
      setError(t.nikAlreadyExists);
      return;
    }

    let newSalt = "";
    try {
      const keys = generateKEMKeyPair();
      const { sharedSecret } = encapsulateKeyKEM(keys.publicKey);
      newSalt = sharedSecret;
    } catch (err) {
      console.error("Gagal generate ML-KEM salt:", err);
      const bytes = new Uint8Array(32);
      globalThis.crypto.getRandomValues(bytes);
      newSalt = Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
    }

    setNikList([...nikList, { nik: cleanNik, salt: newSalt }]);
    setNikInput('');
  };

  const removeNik = (index: number) => {
    setNikList(nikList.filter((_, i) => i !== index));
  };

  const localT = {
    id: {
      generateSaltBtn: "Generate Salt Otomatis",
      copySaltBtn: "Salin Salt",
      copied: "Tersalin!",
      strengthLabel: "Kekuatan Kriptografi:",
      strengthStrong: "Kuat (Standard CSPRNG)",
      strengthVeryStrong: "Sangat Kuat (Chaos Dynamics)",
      strengthQuantum: "Tahan Kuantum (ML-KEM-768 Post-Quantum)",
      strongerThanSaltTitle: "Apakah ada yang lebih kuat dari Salt?",
      strongerThanSaltDesc: "Ya! Selain Random Salt standar (256-bit), sistem ini menyediakan Enkripsi Chaos Non-Linear dan Benih Kunci Post-Quantum (ML-KEM-768). Ini menggunakan dinamika chaos matematika Sundar dan kriptografi kisi (lattice-based) untuk menangkal serangan dekripsi berbasis komputer kuantum masa depan.",
      autoGeneratedLabel: "Salt Terpilih (Preview Hasil):",
      standardSaltDesc: "Salt heksadesimal 256-bit acak yang dihasilkan secara kriptografis (CSPRNG) untuk mencegah Rainbow Tables.",
      chaosSaltDesc: "Salt dengan entropi dinamis tinggi yang disimulasikan dari persamaan diferensial non-linear Sundar Chaos Map.",
      kyberSaltDesc: "Shared secret 256-bit yang didekapsulasi dari ML-KEM-768, standar post-quantum NIST terbaru.",
      selectSaltType: "Tipe Salt Keamanan:",
      chaosLockActive: "Enkripsi Chaos Otomatis Aktif",
      chaosLockDesc: "Dukungan Kunci Chaos deterministik aktif. Payload diamankan secara langsung menggunakan kunci entropi Sundar Chaos Map dari parameter awal (X0, Y0, Z0, Iterasi). Tidak memerlukan password manual!",
      csprngLabel: "CSPRNG Standar",
      kyberLabel: "Post-Quantum ML-KEM",
      whatIsMlkemTitle: "🔐 Mengenal Kriptografi Post-Quantum (ML-KEM)",
      whatIsMlkemDesc: "ML-KEM (Modular Lattice Key Encapsulation Mechanism) adalah standar internasional NIST (FIPS 203) berbasis matematika kisi-kisi (lattices). Metode ini dirancang khusus untuk melindungi pertukaran kunci kriptografi dari ancaman dekripsi superkomputer kuantum masa depan (Shor's Algorithm) yang dapat dengan mudah menjebol algoritma tradisional RSA atau ECC.",
      mlkemFlowStep1: "1. Inisialisasi parameter matematika kisi berdimensi tinggi untuk menghasilkan pasangan Kunci Publik & Privat.",
      mlkemFlowStep2: "2. Pihak pengirim mengenkapsulasi benih acak dengan Kunci Publik penerima untuk menghasilkan ciphertext kunci.",
      mlkemFlowStep3: "3. Pihak penerima mendekapsulasi ciphertext tersebut menggunakan Kunci Privat mereka untuk menyepakati Salt 256-bit berkeamanan mutlak.",
      whatIsAesTitle: "🛡️ Mengenal Enkripsi Autentikasi AES-GCM",
      whatIsAesDesc: "AES-GCM (Advanced Encryption Standard - Galois/Counter Mode) adalah standar enkripsi simetris premium tingkat militer. Tidak seperti AES biasa, GCM menggabungkan enkripsi CTR dengan Galois Message Authentication Code (GMAC). Ini menjamin dua hal sekaligus: Kerahasiaan data (Confidentiality) dan Perlindungan dari modifikasi ilegal (Integrity).",
      aesFlowStep1: "1. Sistem menurunkan Kunci Kriptografi 256-bit dari password pilihan Anda dikombinasikan dengan Salt melalui scrypt KDF.",
      aesFlowStep2: "2. Sistem menghasilkan IV (Initialization Vector) 12-byte unik untuk memastikan hasil enkripsi selalu acak.",
      aesFlowStep3: "3. Payload dienkripsi dan sistem menyematkan Tag Autentikasi GMAC untuk mencegah manipulasi isi file.",
      flowTitle: "📊 ALUR PROSES KRIPTOGRAFI",
      closeBtn: "Tutup Penjelasan",
      nextBtn: "Selanjutnya: Rumus & Alur",
      prevBtn: "Kembali ke Penjelasan",
      mlkemMathTitle: "🧮 Rumus Matematika ML-KEM-768 (Kyber)",
      mlkemMath1: "• Ring Polinomial: R_q = Z_q[X] / (X^256 + 1) dengan modulus prima q = 3329 dan dimensi n = 256. Parameter rank k = 3 (Kyber-768).",
      mlkemMath2: "• Key Gen: Matrix A ∈ R_q^{3x3}. Vektor secret s, e ∈ R_q^3 disampling dari distribusi CBD. Kunci Publik: b = A·s + e mod q.",
      mlkemMath3: "• Encapsulation: Menghasilkan ciphertext u = A^T·r + e_1 mod q dan v = b^T·r + e_2 + ⌈q/2⌉·m mod q, di mana m adalah benih pesan rahasia.",
      mlkemMath4: "• Decapsulation: Penerima mendekapsulasi ciphertext untuk memulihkan benih pesan rahasia: m' = v - s^T·u mod q.",
      aesMathTitle: "🧮 Rumus Matematika & Alur AES-GCM",
      aesMath1: "• Derivasi scrypt: Kunci 256-bit diturunkan melalui: K = scrypt(Password, Salt, N=65536, r=8, p=1, dkLen=32) yang membutuhkan memori fisik 64MB RAM.",
      aesMath2: "• Enkripsi CTR: Ciphertext dihitung melalui operasi XOR bitwise: C_i = P_i ⊕ E_K(Y_i), di mana Y_i = IV || Counter_i dengan IV 12-byte acak.",
      aesMath3: "• Otentikasi GHASH: Menghitung Tag di Galois Field GF(2^128): Tag = GHASH_H(A, C) ⊕ E_K(Y_0) mod (x^128 + x^7 + x^2 + x + 1).",
      aesMath4: "• Keamanan Integritas: Jika Tag yang didekripsi tidak cocok dengan GMAC pengirim, data otomatis ditolak sebagai manipulasi.",
      whatIsCsprngTitle: "🎲 Mengenal CSPRNG (Secure Random Number Generator)",
      whatIsCsprngDesc: "CSPRNG (Cryptographically Secure Pseudo-Random Number Generator) adalah algoritma penghasil angka acak yang dirancang khusus untuk kebutuhan kriptografi. Tidak seperti generator acak biasa (seperti Math.random) yang perilakunya dapat ditebak, CSPRNG mengambil sumber entropi dari sistem operasi (seperti noise perangkat keras, waktu interrupt CPU) untuk menghasilkan angka acak 256-bit berentropi tinggi yang secara matematis mustahil untuk diprediksi atau dilacak kembali oleh penyerang.",
      csprngFlowStep1: "1. Mengumpulkan entropi fisik sistem (seperti gerakan mouse, aktivitas perangkat keras, dan waktu CPU) ke dalam entropy pool.",
      csprngFlowStep2: "2. Mengaduk entropi menggunakan fungsi hash satu arah yang aman (SHA-256) untuk membangun seed acak berkeamanan tinggi.",
      csprngFlowStep3: "3. Menghasilkan bit acak tak terprediksi secara terus menerus dan mengubahnya menjadi string heksadesimal 64-karakter (Salt 256-bit).",
      csprngMathTitle: "🧮 Rumus Matematika & Sifat Unpredictability CSPRNG",
      csprngMath1: "• Entropy Pooling: Mengumpulkan input entropi bervariasi E_i untuk membangun seed state awal: S_0 = SHA-256(E_1 || E_2 || ... || E_k).",
      csprngMath2: "• State Transition: Transisi internal generator pada iterasi i menggunakan fungsi mixing aman: S_{i+1} = SHA-256(S_i || entropy_new).",
      csprngMath3: "• Next-Bit Unpredictability: Pr[b_{i+1} = 1 | b_1, b_2, ..., b_i] ≈ 1/2. Probabilitas menebak bit berikutnya sama dengan lemparan koin acak.",
      csprngMath4: "• Hex Output Formatting: Output bit stream dipotong sepanjang 256-bit dan dikonversi: Salt = Hex(b_1, b_2, ..., b_256) ∈ {0..9, a..f}^64."
    },
    en: {
      generateSaltBtn: "Auto-Generate Salt",
      copySaltBtn: "Copy Salt",
      copied: "Copied!",
      strengthLabel: "Cryptographic Strength:",
      strengthStrong: "Strong (Standard CSPRNG)",
      strengthVeryStrong: "Very Strong (Chaos Dynamics)",
      strengthQuantum: "Quantum-Resistant (ML-KEM-768 Post-Quantum)",
      strongerThanSaltTitle: "Is there anything stronger than Salt?",
      strongerThanSaltDesc: "Yes! In addition to standard random Salt (256-bit), this system features Non-Linear Chaos Encryption and Post-Quantum Key Seeds (ML-KEM-768). These utilize Sundar mathematical chaos dynamics and lattice-based cryptography to defeat future quantum-computing decryption attacks.",
      autoGeneratedLabel: "Active Salt (Live Preview):",
      standardSaltDesc: "A cryptographically secure (CSPRNG) random 256-bit hex salt to block Rainbow Tables.",
      chaosSaltDesc: "High dynamic entropy salt simulated from non-linear Sundar Chaos Map differential equations.",
      kyberSaltDesc: "A 256-bit shared secret decapsulated from ML-KEM-768, the latest NIST post-quantum standard.",
      selectSaltType: "Security Salt Type:",
      chaosLockActive: "Automatic Chaos Encryption Active",
      chaosLockDesc: "Deterministic Chaos Lock is active. The payload is encrypted directly using the Sundar Chaos Map entropy key derived from initial states (X0, Y0, Z0, Iterations). No manual password required!",
      csprngLabel: "Standard CSPRNG",
      kyberLabel: "Post-Quantum ML-KEM",
      whatIsMlkemTitle: "🔐 Understanding Post-Quantum Cryptography (ML-KEM)",
      whatIsMlkemDesc: "ML-KEM (Modular Lattice Key Encapsulation Mechanism) is a NIST international standard (FIPS 203) based on high-dimensional mathematical lattices. It is designed specifically to secure cryptographic key exchanges against future quantum-computing decryption attacks (Shor's Algorithm) which can easily break traditional RSA or ECC algorithms.",
      mlkemFlowStep1: "1. Initialize high-dimensional lattice math parameters to generate a secure Public and Private Key pair.",
      mlkemFlowStep2: "2. The sender encapsulates a highly random seed with the receiver's Public Key, producing an encrypted key ciphertext.",
      mlkemFlowStep3: "3. The receiver decapsulates the ciphertext using their Private Key to establish an ultra-secure 256-bit consensus Salt.",
      whatIsAesTitle: "🛡️ Understanding AES-GCM Authenticated Encryption",
      whatIsAesDesc: "AES-GCM (Advanced Encryption Standard - Galois/Counter Mode) is a military-grade symmetric encryption standard. Unlike standard AES, GCM fuses CTR mode encryption with Galois Message Authentication Code (GMAC). This provides both absolute data secrecy (Confidentiality) and protection against tampering (Integrity).",
      aesFlowStep1: "1. The system derives a secure 256-bit Cryptographic Key from your chosen password combined with the Salt using scrypt KDF.",
      aesFlowStep2: "2. A unique 12-byte IV (Initialization Vector) is generated to guarantee that the ciphertext outcome is always highly distinct.",
      aesFlowStep3: "3. The payload is encrypted, and a GMAC Authentication Tag is appended to prevent any data tampering.",
      flowTitle: "📊 CRYPTOGRAPHIC SYSTEM WORKFLOW",
      closeBtn: "Close Explanation",
      nextBtn: "Next: Formula & Workflow",
      prevBtn: "Back to Description",
      mlkemMathTitle: "🧮 Mathematical Formulas for ML-KEM-768 (Kyber)",
      mlkemMath1: "• Polynomial Ring: R_q = Z_q[X] / (X^256 + 1) with prime modulus q = 3329 and dimension n = 256. Module rank parameter k = 3 (Kyber-768).",
      mlkemMath2: "• Key Gen: Matrix A ∈ R_q^{3x3}. Secret vectors s, e ∈ R_q^3 sampled from a centered binomial distribution. Public Key: b = A·s + e mod q.",
      mlkemMath3: "• Encapsulation: Generates ciphertext u = A^T·r + e_1 mod q and v = b^T·r + e_2 + ⌈q/2⌉·m mod q, where m is the secret message seed.",
      mlkemMath4: "• Decapsulation: The receiver decapsulates the ciphertext to securely recover the message seed: m' = v - s^T·u mod q.",
      aesMathTitle: "🧮 Mathematical Formulas & Flow for AES-GCM",
      aesMath1: "• scrypt Derivation: A 256-bit symmetric key is derived via: K = scrypt(Password, Salt, N=65536, r=8, p=1, dkLen=32) requiring 64MB of physical RAM.",
      aesMath2: "• CTR Encryption: Ciphertext blocks are generated via bitwise XOR: C_i = P_i ⊕ E_K(Y_i), where Y_i = IV || Counter_i with a unique 12-byte IV.",
      aesMath3: "• GHASH Authentication: Computes tag over Galois Field GF(2^128): Tag = GHASH_H(A, C) ⊕ E_K(Y_0) mod (x^128 + x^7 + x^2 + x + 1).",
      aesMath4: "• Integrity Check: Any modification in transit changes the GHASH Tag, forcing the decryption to fail and instantly discard tampered payloads.",
      whatIsCsprngTitle: "🎲 Understanding CSPRNG (Secure Random Number Generator)",
      whatIsCsprngDesc: "CSPRNG (Cryptographically Secure Pseudo-Random Number Generator) is a random number generation algorithm engineered specifically for high-security cryptographic requirements. Unlike ordinary random generators (like Math.random) which are predictable, a CSPRNG gathers physical entropy from the operating system (e.g., hardware noise, CPU interrupt timings) to yield a high-entropy 256-bit random sequence that is mathematically impossible for an adversary to predict or reverse-engineer.",
      csprngFlowStep1: "1. Collect system physical entropy (such as mouse movements, hardware noise, and CPU timings) into an entropy pool.",
      csprngFlowStep2: "2. Mix the gathered entropy using a cryptographically secure one-way hash function (SHA-256) to establish a high-entropy seed.",
      csprngFlowStep3: "3. Generate unpredictable random bits continuously and transform them into a secure 64-character hexadecimal string (256-bit Salt).",
      csprngMathTitle: "🧮 Mathematical Formulas & Unpredictability Property of CSPRNG",
      csprngMath1: "• Entropy Pooling: Aggregates variant entropy inputs E_i to build the initial seed state: S_0 = SHA-256(E_1 || E_2 || ... || E_k).",
      csprngMath2: "• State Transition: Generator's internal transition at iteration i using a secure mixing function: S_{i+1} = SHA-256(S_i || entropy_new).",
      csprngMath3: "• Next-Bit Unpredictability: Pr[b_{i+1} = 1 | b_1, b_2, ..., b_i] ≈ 1/2. The probability of guessing the next bit is identical to a random coin flip.",
      csprngMath4: "• Hex Output Formatting: The output bit stream is truncated to 256-bit and converted: Salt = Hex(b_1, b_2, ..., b_256) ∈ {0..9, a..f}^64."
    },
    ms: {
      generateSaltBtn: "Jana Salt Automatik",
      copySaltBtn: "Salin Salt",
      copied: "Tersalin!",
      strengthLabel: "Kekuatan Kriptografi:",
      strengthStrong: "Kuat (Standard CSPRNG)",
      strengthVeryStrong: "Sangat Kuat (Chaos Dynamics)",
      strengthQuantum: "Rintangan Kuantum (ML-KEM-768 Post-Quantum)",
      strongerThanSaltTitle: "Adakah terdapat yang lebih kuat daripada Salt?",
      strongerThanSaltDesc: "Ya! Selain daripada Salt rawak standard (256-bit), sistem ini mempunyai Penyulitan Chaos Bukan Linear dan Benih Kunci Post-Quantum (ML-KEM-768). Ini menggunakan dinamik kekacauan matematik Sundar dan kriptografi berasaskan kekisi untuk mengalahkan serangan penyahsulitan pengkomputeran kuantum masa depan.",
      autoGeneratedLabel: "Salt Aktif (Pratonton Langsung):",
      standardSaltDesc: "Salt heks 256-bit acak selamat secara kriptografi (CSPRNG) untuk menyekat Rainbow Tables.",
      chaosSaltDesc: "Salt entropi dinamik tinggi yang disimulasikan dari persamaan pembezaan Sundar Chaos Map bukan linear.",
      kyberSaltDesc: "Rahsia berkongsi 256-bit yang dinyahsapsulkan daripada ML-KEM-768, piawai post-quantum NIST terbaharu.",
      selectSaltType: "Jenis Salt Keselamatan:",
      chaosLockActive: "Penyulitan Chaos Automatik Aktif",
      chaosLockDesc: "Deterministic Chaos Lock aktif. Payload disulitkan secara langsung menggunakan kunci entropi Sundar Chaos Map daripada keadaan awal (X0, Y0, Z0, Iterasi). Tiada kata laluan manual diperlukan!",
      csprngLabel: "CSPRNG Standard",
      kyberLabel: "Post-Quantum ML-KEM",
      whatIsMlkemTitle: "🔐 Mengenal Kriptografi Post-Quantum (ML-KEM)",
      whatIsMlkemDesc: "ML-KEM (Modular Lattice Key Encapsulation Mechanism) ialah piawaian antarabangsa NIST (FIPS 203) berasaskan matematik kisi berdimensi tinggi. Ia direka khusus untuk melindungi pertukaran kunci kriptografi daripada ancaman penyahsulitan komputer kuantum masa depan (Algoritma Shor) yang boleh dengan mudah memecah algoritma tradisional RSA atau ECC.",
      mlkemFlowStep1: "1. Mulakan parameter matematik kekisi berdimensi tinggi untuk menghasilkan pasangan Kunci Awam & Kunci Peribadi.",
      mlkemFlowStep2: "2. Penghantar menyapsulkan benih rawak dengan Kunci Awam penerima untuk menghasilkan ciphertext kunci.",
      mlkemFlowStep3: "3. Penerima menyahsapsul ciphertext menggunakan Kunci Peribadi mereka untuk menyepakati Salt 256-bit berkeselamatan mutlak.",
      whatIsAesTitle: "🛡️ Mengenal Penyulitan Autentikasi AES-GCM",
      whatIsAesDesc: "AES-GCM (Advanced Encryption Standard - Galois/Counter Mode) ialah piawaian penyulitan simetri premium bertaraf tentera. GCM menggabungkan penyulitan mod CTR dengan Galois Message Authentication Code (GMAC) untuk menjamin kedua-dua kerahsiaan data (Confidentiality) dan perlindungan daripada pengubahsuaian haram (Integrity).",
      aesFlowStep1: "1. Sistem memperoleh Kunci Kriptografi 256-bit daripada kata laluan anda dikombinasikan dengan Salt melalui scrypt KDF.",
      aesFlowStep2: "2. Sistem menghasilkan IV (Initialization Vector) 12-bait unik untuk memastikan hasil penyulitan sentiasa rawak.",
      aesFlowStep3: "3. Payload disulitkan dan sistem menyematkan Tag Autentikasi GMAC untuk menghalang sebarang manipulasi fail.",
      flowTitle: "📊 ALUR KERJA SISTEM KRIPTOGRAFI",
      closeBtn: "Tutup Penjelasan",
      nextBtn: "Seterusnya: Rumus & Alur",
      prevBtn: "Kembali ke Penjelasan",
      mlkemMathTitle: "🧮 Rumus Matematik ML-KEM-768 (Kyber)",
      mlkemMath1: "• Gelang Polinomial: R_q = Z_q[X] / (X^256 + 1) dengan modulus perdana q = 3329 dan dimensi n = 256. Parameter rank k = 3 (Kyber-768).",
      mlkemMath2: "• Key Gen: Matrix A ∈ R_q^{3x3}. Vektor s, e ∈ R_q^3 disampel daripada taburan binomial berpusat. Kunci Awam: b = A·s + e mod q.",
      mlkemMath3: "• Penyapsulan: Menghasilkan ciphertext u = A^T·r + e_1 mod q dan v = b^T·r + e_2 + ⌈q/2⌉·m mod q, di mana m ialah benih mesej rahsia.",
      mlkemMath4: "• Penyahsapsulan: Penerima menyahsapsul ciphertext menggunakan Kunci Peribadi mereka untuk mendapatkan semula benih mesej rahsia: m' = v - s^T·u mod q.",
      aesMathTitle: "🧮 Rumus Matematik & Alur AES-GCM",
      aesMath1: "• scrypt Derivasi: Kunci 256-bit diperoleh melalui: K = scrypt(Password, Salt, N=65536, r=8, p=1, dkLen=32) yang memerlukan memori fizikal 64MB RAM.",
      aesMath2: "• Penyulitan CTR: Ciphertext dihitung melalui XOR: C_i = P_i ⊕ E_K(Y_i), di mana Y_i = IV || Counter_i dengan 12-bait IV rawak.",
      aesMath3: "• Autentikasi GHASH: Pengiraan Tag dalam Galois Field GF(2^128): Tag = GHASH_H(A, C) ⊕ E_K(Y_0) mod (x^128 + x^7 + x^2 + x + 1).",
      aesMath4: "• Semakan Integriti: Sebarang perubahan pada ciphertext akan merosakkan Tag GMAC, menyebabkan kegagalan penyahsulitan automatik.",
      whatIsCsprngTitle: "🎲 Mengenal CSPRNG (Secure Random Number Generator)",
      whatIsCsprngDesc: "CSPRNG (Cryptographically Secure Pseudo-Random Number Generator) ialah algoritma penjana nombor rawak yang direka khusus untuk keperluan kriptografi berkeselamatan tinggi. Tidak seperti penjana rawak biasa (seperti Math.random) yang boleh diramal, CSPRNG mengumpul entropi fizikal daripada sistem operasi (seperti hingar perkakasan, pemasaan gangguan CPU) untuk menghasilkan jujukan rawak 256-bit entropi tinggi yang mustahil secara matematik untuk diramal atau disongsangkan.",
      csprngFlowStep1: "1. Mengumpul entropi fizikal sistem (seperti pergerakan tetikus, hingar perkakasan dan pemasaan CPU) ke dalam kolam entropi.",
      csprngFlowStep2: "2. Campurkan entropi yang dikumpul menggunakan fungsi hash satu hala yang selamat (SHA-256) untuk membina benih rawak entropi tinggi.",
      csprngFlowStep3: "3. Menghasilkan bit rawak yang tidak boleh diramal secara berterusan dan menukarkannya kepada rentetan perenambelasan 64-aksara (Salt 256-bit).",
      csprngMathTitle: "🧮 Rumus Matematik & Sifat Ketidakramalan CSPRNG",
      csprngMath1: "• Pengumpulan Entropi: Mengagregat input entropi varian E_i untuk membina keadaan benih awal: S_0 = SHA-256(E_1 || E_2 || ... || E_k).",
      csprngMath2: "• State Transition: Transisi internal generator pada iterasi i menggunakan fungsi mixing aman: S_{i+1} = SHA-256(S_i || entropy_new).",
      csprngMath3: "• Ketidakramalan Bit Seterusnya: Pr[b_{i+1} = 1 | b_1, b_2, ..., b_i] ≈ 1/2. Kebarangkalian meneka bit seterusnya adalah sama dengan lambungan syiling rawak.",
      csprngMath4: "• Pemformatan Output Heks: Aliran bit output dipotong kepada 256-bit dan ditukar: Salt = Hex(b_1, b_2, ..., b_256) ∈ {0..9, a..f}^64."
    },
    ko: {
      generateSaltBtn: "솔트 자동 생성",
      copySaltBtn: "솔트 복사",
      copied: "복사됨!",
      strengthLabel: "암호화 강도:",
      strengthStrong: "강함 (표준 CSPRNG)",
      strengthVeryStrong: "매우 강함 (카오스 역학)",
      strengthQuantum: "양자 내성 (ML-KEM-768 포스트 양자)",
      strongerThanSaltTitle: "솔트보다 더 강력한 것이 있습니까?",
      strongerThanSaltDesc: "예! 표준 무작위 솔트(256비트) 외에도 비선형 카오스 암호화 및 포스트 양자 키 시드(ML-KEM-768)를 갖추고 있습니다. 이는 미래의 양자 컴퓨터 복호화 공격을 무력화하기 위해 순다르 수학적 카오스 역학 및 격자 기반 암호화를 사용합니다.",
      autoGeneratedLabel: "활성 솔트 (실시간 미리보기):",
      standardSaltDesc: "레인보우 테이블을 차단하기 위한 암호화 방식으로 보호된(CSPRNG) 임의의 256비트 16진수 솔트.",
      chaosSaltDesc: "비선형 순다르 카오스 맵 미분 방정식에서 시뮬레이션된 고동적 엔트로피 솔트.",
      kyberSaltDesc: "최신 NIST 포스트 양자 표준인 ML-KEM-768에서 캡슐화 해제된 256비트 공유 비밀 키.",
      selectSaltType: "보안 솔트 유형:",
      chaosLockActive: "자동 카오스 암호화 활성화됨",
      chaosLockDesc: "결정론적 카오스 잠금이 활성화되었습니다. 페이로드는 초기 상태(X0, Y0, Z0, 반복 횟수)에서 파생된 순다르 카오스 맵 엔트로피 키를 사용하여 직접 암호화됩니다. 수동 비밀번호가 필요하지 않습니다!",
      csprngLabel: "표준 CSPRNG",
      kyberLabel: "포스트 양자 ML-KEM",
      whatIsMlkemTitle: "🔐 포스트 양자 암호화 (ML-KEM)의 이해",
      whatIsMlkemDesc: "ML-KEM (격자 기반 키 캡슐화 매커니즘)은 고차원 수학 격자 구조를 기반으로 하는 NIST 국제 표준(FIPS 203)입니다. 기존의 RSA나 ECC 알고리즘을 손쉽게 무력화할 수 있는 미래의 양자 컴퓨터 복호화 공격(쇼어 알고리즘)으로부터 암호 키 교환을 완벽하게 보호하도록 설계되었습니다.",
      mlkemFlowStep1: "1. 고차원 격자 수학 매개변수를 초기화하여 안전한 공개 키 및 개인 키 쌍을 생성합니다.",
      mlkemFlowStep2: "2. 송신자는 수신자의 공개 키로 고도 난수 시드를 캡슐화하여 암호화된 키 암호문을 생성합니다.",
      mlkemFlowStep3: "3. 수신자는 자신의 개인 키를 사용하여 암호문을 캡슐화 해제하여 절대적인 보안의 256비트 합의 솔트를 확립합니다.",
      whatIsAesTitle: "🛡️ AES-GCM 인증 암호화의 이해",
      whatIsAesDesc: "AES-GCM (갈루아/카운터 모드 고급 암호화 표준)은 군사 등급의 대칭 키 암호화 표준입니다. 일반 AES와 달리 GCM은 CTR 모드 암호화와 갈루아 메시지 인증 코드(GMAC)를 융합하여 데이터 기밀성(Confidentiality)과 변조 방지 무결성(Integrity)을 동시에 보장합니다.",
      aesFlowStep1: "1. 시스템은 scrypt KDF를 사용하여 사용자가 선택한 비밀번호와 솔트를 결합하여 안전한 256비트 암호화 키를 파생합니다.",
      aesFlowStep2: "2. 암호문 결과가 매번 달라지도록 12바이트의 고유한 초기화 벡터(IV)를 생성합니다.",
      aesFlowStep3: "3. 페이로드를 암호화하고 데이터 변조를 차단하기 위해 GMAC 인증 태그를 첨부합니다.",
      flowTitle: "📊 암호화 시스템 워크플로우",
      closeBtn: "설명 닫기",
      nextBtn: "다음: 공식 및 워크플로우",
      prevBtn: "설명으로 돌아가기",
      mlkemMathTitle: "🧮 ML-KEM-768 (Kyber) 수학적 공식",
      mlkemMath1: "• 다항식 링 구조: R_q = Z_q[X] / (X^256 + 1) (소수 q = 3329, 다항식 차원 n = 256). 모듈 랭크 k = 3 (Kyber-768).",
      mlkemMath2: "• 키 쌍 생성: 행렬 A ∈ R_q^{3x3}. 비밀 벡터 s, e ∈ R_q^3는 이항 분포(CBD)로 샘플링됨. 공개 키: b = A·s + e mod q.",
      mlkemMath3: "• 키 캡슐화: 암호문 u = A^T·r + e_1 mod q 및 v = b^T·r + e_2 + ⌈q/2⌉·m mod q를 산출 (m은 공유 비밀 시드).",
      mlkemMath4: "• 키 캡슐화 해제: 수신자는 암호문을 개인 키로 풀어 합의된 비밀 시드 복원: m' = v - s^T·u mod q.",
      aesMathTitle: "🧮 AES-GCM 공식 및 암호화 흐름",
      aesMath1: "• scrypt 키 파생: K = scrypt(비밀번호, 솔트, N=65536, r=8, p=1, dkLen=32)을 거쳐 64MB 물리적 RAM 요구 및 256비트 대칭 키 생성.",
      aesMath2: "• CTR 모드 암호화: 비트별 XOR 연산 수행: C_i = P_i ⊕ E_K(Y_i) (Y_i = 12바이트 무작위 IV || Counter_i).",
      aesMath3: "• GHASH 인증 태그 산출: 갈루아 필드 GF(2^128) 계산: Tag = GHASH_H(A, C) ⊕ E_K(Y_0) mod (x^128 + x^7 + x^2 + x + 1).",
      aesMath4: "• 무결성 검증: 암호문 유통 중 아주 미세한 변조라도 발생하면 GHASH 인증 태그가 불일치하여 복호화가 원천 차단됩니다.",
      whatIsCsprngTitle: "🎲 CSPRNG (보안 난수 생성기)의 이해",
      whatIsCsprngDesc: "CSPRNG (암호학적으로 안전한 의사 난수 생성기)는 높은 보안 암호화 요구 사항을 위해 특별히 설계된 난수 생성 알고리즘입니다. 예측 가능한 일반 난수 생성기(예: Math.random)와 달리, CSPRNG는 운영 체제(예: 하드웨어 노이즈, CPU 인터럽트 타이밍)로부터 물리적 엔트로피를 수집하여 공격자가 수학적으로 예측하거나 역설계하는 것이 불가능한 고엔트로피 256비트 난수 시퀀스를 생성합니다.",
      csprngFlowStep1: "1. 마우스 움직임, 하드웨어 노이즈, CPU 타이밍과 같은 시스템 물리적 엔트로피를 엔트로피 풀에 수집합니다.",
      csprngFlowStep2: "2. 수집된 엔트로피를 암호학적으로 안전한 일방향 해시 함수(SHA-256)를 사용하여 혼합하여 고엔트로피 시드를 수립합니다.",
      csprngFlowStep3: "3. 예측 불가능한 난수 비트를 연속적으로 생성하고 이를 안전한 64자의 16진수 문자열(256비트 솔트)로 변환합니다.",
      csprngMathTitle: "🧮 CSPRNG의 수학적 공식 및 예측 불가능성(Unpredictability) 특성",
      csprngMath1: "• 엔트로피 풀링: 다양한 엔트로피 입력 E_i를 집계하여 초기 시드 상태를 구성합니다: S_0 = SHA-256(E_1 || E_2 || ... || E_k).",
      csprngMath2: "• 상태 전이: 안전한 믹싱 함수를 사용한 반복 i에서의 생성기 내부 전이: S_{i+1} = SHA-256(S_i || entropy_new).",
      csprngMath3: "• 다음 비트 예측 불가능성: Pr[b_{i+1} = 1 | b_1, b_2, ..., b_i] ≈ 1/2. 다음 비트를 맞출 확률은 무작위 동전 던지기와 동일합니다.",
      csprngMath4: "• 16진수 출력 포맷팅: 출력 비트 스트림이 256비트로 잘리고 변환됩니다: Salt = Hex(b_1, b_2, ..., b_256) ∈ {0..9, a..f}^64."
    },
    zh: {
      generateSaltBtn: "自动生成盐值 (Salt)",
      copySaltBtn: "复制盐值",
      copied: "已复制！",
      strengthLabel: "密码学强度:",
      strengthStrong: "强 (标准 CSPRNG)",
      strengthVeryStrong: "极强 (混沌动力学 Chaos)",
      strengthQuantum: "抗量子破解 (ML-KEM-768 后量子)",
      strongerThanSaltTitle: "有什么比普通的盐值更强大吗？",
      strongerThanSaltDesc: "是的！除了标准的随机盐值 (256位) 之外，该系统还集成了非线性混沌加密和后量子密钥种子 (ML-KEM-768)。这些技术利用 Sundar 数学混沌动力学和基于格的密码学，以抵御未来的量子计算机破解攻击。",
      autoGeneratedLabel: "当前盐值 (实时预览):",
      standardSaltDesc: "加密安全 (CSPRNG) 的随机 256 位十六进制盐，用以阻止彩虹表攻击。",
      chaosSaltDesc: "模拟自非线性 Sundar 混沌映射微分方程的高动态熵盐值。",
      kyberSaltDesc: "从最新的 NIST 后量子标准 ML-KEM-768 中解封装的 256 位共享密钥。",
      selectSaltType: "安全盐值类型:",
      chaosLockActive: "自动混沌加密已激活",
      chaosLockDesc: "确定性混沌锁已启用。数据负载将直接使用从初始状态 (X0, Y0, Z0, 迭代次数) 派生的 Sundar 混沌映射熵密钥进行加密。无需手动输入密码！",
      csprngLabel: "标准 CSPRNG",
      kyberLabel: "后量子 ML-KEM",
      whatIsMlkemTitle: "🔐 了解后量子密码学 (ML-KEM)",
      whatIsMlkemDesc: "ML-KEM（基于模格的密钥封装机制）是基于高维数学格（Lattices）的 NIST 国际标准（FIPS 203）。它专门设计用于保护密码密钥交换，以抵御未来量子计算机（Shor 算法）的破解攻击，这种攻击可以轻松破解传统的 RSA 或 ECC 算法。",
      mlkemFlowStep1: "1. 初始化高维格数学参数以生成安全的公钥和私钥对。",
      mlkemFlowStep2: "2. 发送方使用接收方的公钥封装高随机性种子，生成加密 of 密钥密文。",
      mlkemFlowStep3: "3. 接收方使用其私钥对密文进行解封装，以建立绝对安全的 256 位共识盐值。",
      whatIsAesTitle: "🛡️ 了解 AES-GCM 认证加密",
      whatIsAesDesc: "AES-GCM（高级加密标准 - 伽罗瓦/计数器模式）是军工级的对称加密标准。与标准 AES 不同，GCM 将 CTR 模式加密与伽罗瓦消息认证码（GMAC）相融合。这同时保证了数据绝对机密性（Confidentiality）和防止篡改的完整性（Integrity）。",
      aesFlowStep1: "1. 系统使用 scrypt KDF，将您选择的密码与盐值结合，派生出安全的 256 位加密密钥。",
      aesFlowStep2: "2. 生成唯一的 12 字节初始化向量（IV），以保证每次的加密密文结果都是高度随机和独特的。",
      aesFlowStep3: "3. 加密数据负载，并附加 GMAC 认证标签以防止任何数据篡改。",
      flowTitle: "📊 密码学系统工作流",
      closeBtn: "关闭说明",
      nextBtn: "下一步: 公式与工作流",
      prevBtn: "返回介绍",
      mlkemMathTitle: "🧮 ML-KEM-768 (Kyber) 数学公式与计算",
      mlkemMath1: "• 多项式环代数结构: R_q = Z_q[X] / (X^256 + 1)，其中素数模数 q = 3329，维度 n = 256。模秩参数 k = 3 (Kyber-768)。",
      mlkemMath2: "• 密钥生成: 矩阵 A ∈ R_q^{3x3}。从中心二项分布(CBD)采样私钥向量 s, e ∈ R_q^3。公钥为: b = A·s + e mod q。",
      mlkemMath3: "• 密钥封装: 产生密文 u = A^T·r + e_1 mod q 和 v = b^T·r + e_2 + ⌈q/2⌉·m mod q，其中 m 为高熵秘密种子信息。",
      mlkemMath4: "• 密钥解封装: 接收方利用私钥解密并重构出秘密种子: m' = v - s^T·u mod q。",
      aesMathTitle: "🧮 AES-GCM 数学公式与工作流",
      aesMath1: "• scrypt 密钥派生: 派生出 256 位高强度密钥 K = scrypt(密码, 盐值, N=65536, r=8, p=1, dkLen=32)，需要 64MB 物理内存限制。",
      aesMath2: "• CTR 模式加密: 通过异或实现流加密: C_i = P_i ⊕ E_K(Y_i)，其中 Y_i = 12字节随机初始向量 IV || Counter_i。",
      aesMath3: "• GHASH 认证校验: 在伽罗瓦有限域 GF(2^128) 进行乘法计算: Tag = GHASH_H(A, C) ⊕ E_K(Y_0) mod (x^128 + x^7 + x^2 + x + 1)。",
      aesMath4: "• 完整性校验机制: 传输中任何微小比特篡改都将导致 GHASH 校验标签不匹配，解密系统会自动拦截并抛出错误。",
      whatIsCsprngTitle: "🎲 了解 CSPRNG (安全随机数生成器)",
      whatIsCsprngDesc: "CSPRNG（密码学安全伪随机数生成器）是专门为高安全性密码学需求设计的随机数生成算法。与可以被预测的普通随机数生成器（如 Math.random）不同，CSPRNG 从操作系统中收集物理熵源（如鼠标移动、硬件噪声和 CPU 中断时序），以产生高熵的 256 位随机序列，这在数学上是攻击者完全无法预测或反向推导的。",
      csprngFlowStep1: "1. 将系统的物理熵源（如鼠标移动、硬件噪声和 CPU 时序）收集到熵池中。",
      csprngFlowStep2: "2. 使用密码学安全的单向哈希函数（SHA-256）对收集的熵进行混合，以建立高熵种子。",
      csprngFlowStep3: "3. 连续生成不可预测的随机比特流，并将其转换为安全的 64 字符十六进制字符串（256 位盐值）。",
      csprngMathTitle: "🧮 CSPRNG 的数学公式与不可预测性 (Unpredictability)",
      csprngMath1: "• 熵池聚合: 聚合多源变体熵输入 E_i 以构建初始种子状态: S_0 = SHA-256(E_1 || E_2 || ... || E_k)。",
      csprngMath2: "• 状态转换: 生成器在迭代 i 时使用安全混合函数进行内部状态转换: S_{i+1} = SHA-256(S_i || entropy_new)。",
      csprngMath3: "• 下一比特不可预测性: Pr[b_{i+1} = 1 | b_1, b_2, ..., b_i] ≈ 1/2。预测下一比特的概率与随机抛硬币完全相同。",
      csprngMath4: "• 十六进制输出格式化: 将输出比特流截断为 256 位并进行转换: Salt = Hex(b_1, b_2, ..., b_256) ∈ {0..9, a..f}^64。"
    },
    ar: {
      generateSaltBtn: "توليد الملح تلقائيًا",
      copySaltBtn: "نسخ الملح",
      copied: "تم النسخ!",
      strengthLabel: "قوة التشفير:",
      strengthStrong: "قوي (CSPRNG قياسي)",
      strengthVeryStrong: "قوي جدًا (ديناميكيات الفوضى)",
      strengthQuantum: "مقاوم للحوسبة الكمومية (ML-KEM-768)",
      strongerThanSaltTitle: "هل هناك ما هو أقوى من الملح (Salt)؟",
      strongerThanSaltDesc: "نعم! بالإضافة إلى الملح العشوائي القياسي (256 بت)، يتميز هذا النظام بتشفير الفوضى غير الخطي وبذور مفاتيح ما بعد الكم (ML-KEM-768). تستخدم هذه التقنيات ديناميكيات الفوضى الرياضية لـ Sundar والتشفير المستند إلى الشبكة Lattice لهزيمة هجمات فك التشفير المستندة إلى الكم في المستقبل.",
      autoGeneratedLabel: "الملح النشط (معاينة حية):",
      standardSaltDesc: "ملح عشوائي آمن تشفيريًا (CSPRNG) بحجم 256 بت لمنع هجمات جداول قوس قزح (Rainbow Tables).",
      chaosSaltDesc: "ملح ديناميكي ذو إنتروبيا عالية محاكى من معادلات Sundar Chaos Map غير الخطية.",
      kyberSaltDesc: "سر مشترك بحجم 256 بت مفكوك التغليف من ML-KEM-768، وهو أحدث معيار لما بعد الكم من NIST.",
      selectSaltType: "نوع ملح الحماية:",
      chaosLockActive: "تشفير الفوضى التلقائي نشط",
      chaosLockDesc: "قفل الفوضى الحتمي نشط. يتم تشفير الحمولة مباشرة باستخدام مفتاح إنتروبيا Sundar Chaos Map المشتق من الحالات الأولية (X0, Y0, Z0, التكرارات). لا يلزم إدخال كلمة مرور يدوية!",
      csprngLabel: "CSPRNG قياسي",
      kyberLabel: "ML-KEM ما بعد الكم",
      whatIsMlkemTitle: "🔐 فهم تشفير ما بعد الكم (ML-KEM)",
      whatIsMlkemDesc: "ML-KEM (آلية تغليف مفتاح الشبكة المعيارية) هو معيار دولي من NIST (FIPS 203) يعتمد على الشبكات الرياضية عالية الأبعاد. تم تصميمه خصيصًا لتأمين تبادل المفاتيح التشفيرية ضد هجمات فك التشفير بواسطة الحواسب الكمومية المستقبلية (خوارزمية شور) التي يمكنها بسهولة كسر خوارزميات RSA أو ECC التقليدية.",
      mlkemFlowStep1: "1. تهيئة معلمات رياضيات الشبكة عالية الأبعاد لتوليد زوج مفاتيح عام وخاص آمن.",
      mlkemFlowStep2: "2. يقوم المرسل بتغليف بذرة عشوائية للغاية باستخدام المفتاح العام للمستلم، مما ينتج عنه نص مفتاح مشفر.",
      mlkemFlowStep3: "3. يقوم المستلم بفك تغليف النص المشفر باستخدام مفتاحه الخاص لإنشاء ملح توافقي آمن للغاية بحجم 256 بت.",
      whatIsAesTitle: "🛡️ فهم تشفير AES-GCM الموثق",
      whatIsAesDesc: "معيار التشفير المتقدم في وضع Galois/Counter (AES-GCM) هو معيار تشفير متماثل ذو درجة عسكرية. يدمج وضع GCM تشفير وضع CTR مع كود موثوقية رسائل Galois (GMAC). يوفر هذا سرية مطلقة للبيانات (Confidentiality) وحماية ضد التلاعب (Integrity) في آن واحد.",
      aesFlowStep1: "1. يشتق النظام مفتاح تشفير آمن بحجم 256 بت من كلمة المرور المحددة مع الملح باستخدام خوارزمية scrypt KDF.",
      aesFlowStep2: "2. يتم توليد ناقل تهيئة (IV) فريد بحجم 12 بايت لضمان عشوائية واختلاف النص المشفر الناتج دائمًا.",
      aesFlowStep3: "3. يتم تشفير الحمولة، ويتم إلحاق علامة موثوقية GMAC لمنع أي تلاعب بالبيانات.",
      flowTitle: "📊 سير عمل نظام التشفير",
      closeBtn: "إغلاق التوضيح",
      nextBtn: "التالي: الصيغ وسير العمل",
      prevBtn: "العودة إلى الوصف",
      mlkemMathTitle: "🧮 الصيغ الرياضية لـ ML-KEM-768 (Kyber)",
      mlkemMath1: "• حلقة متعدد الحدود: R_q = Z_q[X] / (X^256 + 1) مع المعامل الأولي q = 3329 والبعد n = 256. رتبة المعيار k = 3 (Kyber-768).",
      mlkemMath2: "• إنشاء المفتاح: مصفوفة A ∈ R_q^{3x3}. متجهات السر s, e ∈ R_q^3 مأخوذة من توزيع ثنائي الحدين المركزي. المفتاح العام: b = A·s + e mod q.",
      mlkemMath3: "• التغليف: ينتج نص مشفر u = A^T·r + e_1 mod q و v = b^T·r + e_2 + ⌈q/2⌉·m mod q، حيث m هي بذرة المفتاح السري.",
      mlkemMath4: "• فك التغليف: يسترد المستلم البذرة السرية باستخدام مفتاحه الخاص: m' = v - s^T·u mod q.",
      aesMathTitle: "🧮 الصيغ الرياضية وسير العمل لـ AES-GCM",
      aesMath1: "• اشتقاق scrypt: يتم اشتقاق مفتاح 256 بت عبر: K = scrypt(Password, Salt, N=65536, r=8, p=1, dkLen=32) بمتطلبات ذاكرة عشوائية فعلية تبلغ 64 ميجابايت.",
      aesMath2: "• تشفير CTR: يتم حساب النص المشفر عبر XOR: C_i = P_i ⊕ E_K(Y_i)، حيث Y_i = IV || Counter_i مع IV عشوائي 12 بايت.",
      aesMath3: "• موثوقية GHASH: حساب العلامة في حقل غالوا GF(2^128): Tag = GHASH_H(A, C) ⊕ E_K(Y_0) mod (x^128 + x^7 + x^2 + x + 1).",
      aesMath4: "• فحص السلامة: أي تغيير طفيف في البيانات المشفرة سيؤدي إلى فشل مطابقة علامة GMAC، مما يرفض فك التشفير فورًا.",
      whatIsCsprngTitle: "🎲 فهم CSPRNG (مولد أرقام عشوائية آمن تشفيريا)",
      whatIsCsprngDesc: "CSPRNG هو خوارزمية توليد أرقام عشوائية مصممة خصيصا للتشفير عالي الأمان. على عكس Math.random القابل للتنبؤ، يجمع CSPRNG الانتروبيا الفيزيائية من نظام التشغيل لإنتاج أرقام 256 بت يستحيل رياضيا على المهاجم التنبؤ بها.",
      csprngFlowStep1: "1. جمع الانتروبيا الفيزيائية (حركات الماوس، ضوضاء الأجهزة، توقيتات وحدة المعالجة المركزية) في مجمع الانتروبيا.",
      csprngFlowStep2: "2. مزج الانتروبيا المجمعة باستخدام دالة تجزئة أحادية الاتجاه (SHA-256) لإنشاء بذرة عشوائية عالية الانتروبيا.",
      csprngFlowStep3: "3. توليد بتات عشوائية غير قابلة للتنبؤ وتحويلها إلى سلسلة سداسية عشرية آمنة من 64 حرفا (ملح 256 بت).",
      csprngMathTitle: "🧮 الصيغ الرياضية وخاصية عدم قابلية التنبؤ في CSPRNG",
      csprngMath1: "• تجميع الانتروبيا: S_0 = SHA-256(E_1 || E_2 || ... || E_k).",
      csprngMath2: "• انتقال الحالة: S_{i+1} = SHA-256(S_i || entropy_new).",
      csprngMath3: "• عدم قابلية التنبؤ بالبت التالي: Pr[b_{i+1} = 1 | b_1...b_i] = 1/2.",
      csprngMath4: "• تنسيق الإخراج: Salt = Hex(b_1, b_2, ..., b_256) ∈ {0..9, a..f}^64."
    }
  };

  const getLocalT = (): typeof localT.en => {
    const lang = language as 'id' | 'en' | 'ms' | 'ko' | 'zh' | 'ar';
    return localT[lang] || localT.en;
  };

  const handleGenerateSalt = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const newSalt = generateChaosSalt(iterations, x0, y0, z0);
    setChaosSalt(newSalt);
    return newSalt;
  };

  const handleGenerateStandardSalt = (type: 'CSPRNG' | 'KYBER' = saltType) => {
    if (type === 'CSPRNG') {
      const bytes = new Uint8Array(32);
      if (typeof window !== 'undefined' && window.crypto) {
        window.crypto.getRandomValues(bytes);
      }
      const newSalt = Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
      setSalt(newSalt);
      return newSalt;
    } else {
      try {
        const keys = generateKEMKeyPair();
        const { sharedSecret } = encapsulateKeyKEM(keys.publicKey);
        setSalt(sharedSecret);
        return sharedSecret;
      } catch (e) {
        console.error("Gagal generate Kyber Seed:", e);
        return "";
      }
    }
  };

  const handleRandomizeChaosParams = () => {

    const randInts = new Uint32Array(4);
    globalThis.crypto.getRandomValues(randInts);
    const rx = (randInts[0] / 0xFFFFFFFF) * 20 - 10;
    const ry = (randInts[1] / 0xFFFFFFFF) * 20 - 10;
    const rz = (randInts[2] / 0xFFFFFFFF) * 20 - 10;
    const rIterations = 1500 + Math.floor((randInts[3] / 0xFFFFFFFF) * 1000);
    setX0(parseFloat(rx.toFixed(4)));
    setY0(parseFloat(ry.toFixed(4)));
    setZ0(parseFloat(rz.toFixed(4)));
    setIterations(rIterations);

    const newSalt = generateChaosSalt(rIterations, rx, ry, rz);
    setChaosSalt(newSalt);
    return newSalt;
  };

  const handleGenerateChaosPassword = () => {
    const array = new Uint8Array(16);
    globalThis.crypto.getRandomValues(array);
    const hex = Array.from(array).map(b => b.toString(16).padStart(2, '0')).join('');
    const pass = `chaos_${hex}`;
    setChaosPassword(pass);
    return pass;
  };

  const getChaosPasswordT = () => {
    const dicts: Record<string, {
      title: string;
      btn: string;
      placeholder: string;
      errNoPass: string;
    }> = {
      id: {
        title: "🔒 Kunci Sandi File Chaos (Berbeda dari Salt)",
        btn: "Generate Sandi",
        placeholder: "Klik 'Generate Sandi' untuk membuat kunci pengunci file...",
        errNoPass: "Silakan generate Kunci Sandi File Chaos terlebih dahulu."
      },
      en: {
        title: "🔒 Chaos File Password (Distinct from Salt)",
        btn: "Generate Password",
        placeholder: "Click 'Generate Password' to create the file locking key...",
        errNoPass: "Please generate the Chaos File Password first."
      },
      ms: {
        title: "🔒 Kata Laluan Fail Chaos (Berbeza dari Salt)",
        btn: "Generate Laluan",
        placeholder: "Klik 'Generate Laluan' untuk membina kunci pengunci fail...",
        errNoPass: "Sila generate Kata Laluan Fail Chaos terlebih dahulu."
      },
      ko: {
        title: "🔒 카오스 파일 비밀번호 (솔트와 상이함)",
        btn: "비밀번호 생성",
        placeholder: "파일 잠금 키를 생성하려면 '비밀번호 생성'을 클릭하세요...",
        errNoPass: "먼저 카오스 파일 비밀번호를 생성해 주세요."
      },
      zh: {
        title: "🔒 混沌文件密码 (与盐值不同)",
        btn: "生成密码",
        placeholder: "点击 '生成密码' 来创建文件锁密匙...",
        errNoPass: "请先生成混沌文件密码。"
      },
      ar: {
        title: "🔒 كلمة مرور ملف الفوضى (مختلفة عن الملح)",
        btn: "إنشاء كلمة المرور",
        placeholder: "انقر على 'إنشاء كلمة المرور' لإنشاء مفتاح قفل الملف...",
        errNoPass: "يرجى إنشاء كلمة مرور ملف الفوضى أولاً."
      }
    };
    return dicts[language] || dicts.en;
  };

  const handleCopyText = (text: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleAutoGenerateNiks = () => {
    setError('');
    setSuccess('');
    const count = Number(numNiks);
    if (isNaN(count) || count < 1 || count > 2000) {
      const errMsgs: Record<string, string> = {
        id: "Jumlah NIK harus antara 1 sampai 2000.",
        en: "Number of NIKs must be between 1 and 2000.",
        ms: "Jumlah NIK mestilah antara 1 hingga 2000.",
        ko: "NIK 수는 1에서 2000 사이여야 합니다.",
        zh: "NIK 数量必须在 1 到 2000 之间。",
        ar: "يجب أن يكون عدد NIK بين 1 و 2000."
      };
      setError(errMsgs[language] || errMsgs.en);
      return;
    }

    const generated: Array<{ nik: string; salt: string }> = [];
    const basePrefix = "317101";

    for (let i = 0; i < count; i++) {
      const suffix = String(i + 1).padStart(4, '0');

      const randBuffer = new Uint32Array(1);
      globalThis.crypto.getRandomValues(randBuffer);
      const middleRandom = 100000 + (randBuffer[0] % 900000);
      const nik = basePrefix + middleRandom + suffix;

      const saltBytes = new Uint8Array(32);
      globalThis.crypto.getRandomValues(saltBytes);
      const salt = Array.from(saltBytes).map(b => b.toString(16).padStart(2, '0')).join('');

      generated.push({ nik, salt });
    }

    setNikList(generated);
    const successMsgs: Record<string, string> = {
      id: `Berhasil men-generate ${count} NIK otomatis!`,
      en: `Successfully generated ${count} NIKs automatically!`,
      ms: `Berjaya menjana ${count} NIK secara automatik!`,
      ko: `${count}개의 NIK가 성공적으로 자동 생성되었습니다!`,
      zh: `成功自动生成 ${count} 个 NIK！`,
      ar: `تم توليد ${count} NIK تلقائيًا بنجاح!`
    };
    setSuccess(successMsgs[language] || successMsgs.en);
  };

  const handlePrintPdf = async () => {
    setIsGeneratingPdf(true);
    try {
      const tpsNumeric = parseInt(tpsId) || 1;
      const voterIds = nikList.map(item => hashNIK(item.nik, item.salt));
      const { tree } = buildMerkleTree(voterIds);

      const printWindow = window.open("", "_blank");
      if (!printWindow) {
        alert("Popup blocker aktif! Harap izinkan popup untuk mencetak PDF.");
        setIsGeneratingPdf(false);
        return;
      }

      const cardsHtmlPromises = nikList.map(async (item, idx) => {
        const nik = item.nik;
        const voterId = voterIds[idx];
        const voterLeaf = getVoterLeaf(voterId);
        const voterLeafHex = "0x" + voterLeaf.toString("hex");
        const proof = getMerkleProof(tree, voterLeaf);
        const activeUniqueCode = uniqueCode || generateUniqueTpsCode(tpsNumeric);
        const qrPayload = JSON.stringify({ u: activeUniqueCode, l: voterLeafHex, p: proof });

        const qrDataUrl = await QRCode.toDataURL(qrPayload, {
          width: 180,
          margin: 1,
          color: {
            dark: "#000000",
            light: "#FFFFFF"
          }
        });

        const locText = [targetVillage, targetDistrict, targetCity, targetProvince].filter(Boolean).join(", ");

        const maskedNik = nik.length >= 10
          ? nik.slice(0, 6) + '****' + nik.slice(-4)
          : nik.replace(/.(?=.{4})/g, '*');

        return `
          <div class="barcode-card">
            <div class="card-header">
              <span class="badge">${activeUniqueCode}</span>
              <span class="test-label">DOKUMEN UJI COBA</span>
            </div>
            <div class="qr-container">
              <img src="${qrDataUrl}" alt="QR Code" />
            </div>
            <div class="nik-text">${maskedNik}</div>
            <div class="card-footer">
              <div class="loc-text">${locText || "LOKASI UJI COBA"}</div>
              <div class="index-tag">#${idx + 1}</div>
            </div>
          </div>
        `;
      });

      const cardsHtmls = await Promise.all(cardsHtmlPromises);
      const gridHtml = cardsHtmls.join("");

      printWindow.document.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>Cetak Barcode Uji Coba - ${uniqueCode || `TPS-${tpsId}`}</title>
            <style>
              @import url('https://fonts.googleapis.com/css2?family=Courier+Prime:wght@700&family=Outfit:wght@400;600;800;900&display=swap');

              * {
                box-sizing: border-box;
                margin: 0;
                padding: 0;
              }

              body {
                font-family: 'Outfit', sans-serif;
                background-color: #ffffff;
                color: #1e293b;
                padding: 20px;
              }

              .header-print {
                display: flex;
                align-items: center;
                justify-content: space-between;
                border-bottom: 2px solid #e2e8f0;
                padding-bottom: 15px;
                margin-bottom: 30px;
              }

              .header-print h1 {
                font-weight: 900;
                font-size: 24px;
                color: #047857;
                letter-spacing: -0.5px;
              }

              .header-print p {
                font-size: 12px;
                color: #64748b;
                font-weight: 600;
                margin-top: 4px;
              }

              .meta-print {
                text-align: right;
                font-size: 11px;
                color: #475569;
                font-weight: 700;
                line-height: 1.6;
              }

              .barcode-grid {
                display: grid;
                grid-template-columns: repeat(3, 1fr);
                gap: 20px;
              }

              .barcode-card {
                border: 1.5px solid #cbd5e1;
                border-radius: 16px;
                padding: 16px;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: space-between;
                background-color: #ffffff;
                page-break-inside: avoid;
                height: 310px;
                position: relative;
              }

              .card-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                width: 100%;
                border-bottom: 1px dashed #cbd5e1;
                padding-bottom: 8px;
                margin-bottom: 8px;
              }

              .badge {
                background-color: #047857;
                color: #ffffff;
                font-size: 10px;
                font-weight: 900;
                padding: 3px 8px;
                border-radius: 6px;
              }

              .test-label {
                color: #e11d48;
                font-size: 9px;
                font-weight: 800;
                letter-spacing: 0.5px;
              }

              .qr-container {
                display: flex;
                align-items: center;
                justify-content: center;
                margin: 10px 0;
              }

              .qr-container img {
                width: 150px;
                height: 150px;
              }

              .nik-text {
                font-family: 'Courier Prime', monospace;
                font-size: 15px;
                font-weight: 700;
                letter-spacing: 1px;
                color: #0f172a;
                margin: 8px 0;
                padding: 4px 10px;
                background-color: #f1f5f9;
                border-radius: 6px;
                border: 1px solid #e2e8f0;
              }

              .card-footer {
                display: flex;
                align-items: center;
                justify-content: space-between;
                width: 100%;
                border-top: 1px dashed #cbd5e1;
                padding-top: 8px;
                margin-top: 4px;
              }

              .loc-text {
                font-size: 9px;
                color: #64748b;
                font-weight: 700;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
                max-width: 150px;
              }

              .index-tag {
                font-size: 10px;
                font-weight: 900;
                color: #94a3b8;
              }

              @media print {
                body {
                  padding: 0;
                }

                .header-print {
                  margin-bottom: 20px;
                }

                @page {
                  size: A4;
                  margin: 15mm;
                }
              }
            </style>
          </head>
          <body>
            <div class="header-print">
              <div>
                <h1>LEMBAR BARCODE UJI COBA</h1>
                <p>Sesi Simulasi Pencetakan QR Code TPS & Verifikasi Merkle Proof</p>
              </div>
              <div class="meta-print">
                <div>Total Data: ${nikList.length} Pemilih</div>
                <div>Tanggal Cetak: ${new Date().toLocaleDateString("id-ID", { day: 'numeric', month: 'long', year: 'numeric' })}</div>
              </div>
            </div>

            <div class="barcode-grid">
              ${gridHtml}
            </div>

            <script>
              window.onload = function() {
                setTimeout(function() {
                  window.print();
                }, 500);
              };
            </script>
          </body>
        </html>
      `);

      printWindow.document.close();
    } catch (err: any) {
      alert("Gagal memproses print barcode: " + err.message);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handlePrintReport = async () => {
    setIsGeneratingReport(true);
    try {
      const tpsNumeric = parseInt(tpsId) || 1;

      const voterIds = nikList.map(item => hashNIK(item.nik, item.salt));

      const printWindow = window.open("", "_blank");
      if (!printWindow) {
        alert("Popup blocker aktif! Harap izinkan popup untuk mencetak laporan.");
        setIsGeneratingReport(false);
        return;
      }

      const tableRowsHtml = nikList.map((item, idx) => {
        const nik = item.nik;
        const hashHex = "0x" + voterIds[idx].toString("hex");
        const hashDisplay = hashHex.slice(0, 10) + "..." + hashHex.slice(-8);

        const maskedNik = nik.length >= 10
          ? nik.slice(0, 6) + '****' + nik.slice(-4)
          : nik.replace(/.(?=.{4})/g, '*');
        return `
          <tr>
            <td style="text-align: center;">${idx + 1}</td>
            <td class="nik-cell">${maskedNik}</td>
            <td class="hash-cell">${hashDisplay}</td>
            <td class="status-cell" style="text-align: center;"><span class="badge-status">VALID</span></td>
          </tr>
        `;
      }).join("");

      const locText = [targetVillage, targetDistrict, targetCity, targetProvince].filter(Boolean).join(", ");

      printWindow.document.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>Laporan Daftar NIK - ${uniqueCode || `TPS-${tpsId}`}</title>
            <style>
              @import url('https://fonts.googleapis.com/css2?family=Courier+Prime:wght@700&family=Outfit:wght@400;500;600;700;800;900&display=swap');

              * {
                box-sizing: border-box;
                margin: 0;
                padding: 0;
              }

              body {
                font-family: 'Outfit', sans-serif;
                background-color: #ffffff;
                color: #1e293b;
                padding: 40px;
                font-size: 14px;
                line-height: 1.5;
              }

              .report-header {
                border-bottom: 3px double #cbd5e1;
                padding-bottom: 20px;
                margin-bottom: 25px;
                display: flex;
                justify-content: space-between;
                align-items: flex-end;
              }

              .report-title h1 {
                font-size: 22px;
                font-weight: 900;
                color: #0f172a;
                text-transform: uppercase;
                letter-spacing: 0.5px;
              }

              .report-title p {
                font-size: 12px;
                color: #64748b;
                font-weight: 600;
                margin-top: 5px;
              }

              .report-meta {
                text-align: right;
                font-size: 11px;
                color: #475569;
                font-weight: 600;
              }

              .meta-grid {
                display: grid;
                grid-template-columns: repeat(2, 1fr);
                gap: 15px;
                background-color: #f8fafc;
                border: 1px solid #e2e8f0;
                border-radius: 12px;
                padding: 15px;
                margin-bottom: 30px;
              }

              .meta-item {
                font-size: 12px;
              }

              .meta-label {
                color: #64748b;
                font-weight: 700;
                text-transform: uppercase;
                font-size: 10px;
                margin-bottom: 2px;
              }

              .meta-value {
                color: #0f172a;
                font-weight: 600;
              }

              .meta-value.mono {
                font-family: 'Courier Prime', monospace;
                font-size: 11px;
                word-break: break-all;
              }

              table {
                width: 100%;
                border-collapse: collapse;
                margin-top: 10px;
                page-break-inside: auto;
              }

              tr {
                page-break-inside: avoid;
                page-break-after: auto;
              }

              th {
                background-color: #0f172a;
                color: #ffffff;
                font-weight: 700;
                font-size: 11px;
                text-transform: uppercase;
                letter-spacing: 0.5px;
                padding: 10px 14px;
                text-align: left;
                border: 1px solid #0f172a;
              }

              td {
                padding: 10px 14px;
                border: 1px solid #e2e8f0;
                font-size: 13px;
                color: #334155;
              }

              tr:nth-child(even) td {
                background-color: #f8fafc;
              }

              .nik-cell {
                font-family: 'Courier Prime', monospace;
                font-weight: 700;
                font-size: 14px;
                letter-spacing: 0.5px;
                color: #0f172a;
              }

              .hash-cell {
                font-family: 'Courier Prime', monospace;
                font-size: 12px;
                color: #64748b;
              }

              .badge-status {
                background-color: #dcfce7;
                color: #15803d;
                font-size: 10px;
                font-weight: 800;
                padding: 2px 8px;
                border-radius: 9999px;
              }

              .report-footer {
                margin-top: 40px;
                border-top: 1px solid #e2e8f0;
                padding-top: 15px;
                display: flex;
                justify-content: space-between;
                align-items: center;
                font-size: 11px;
                color: #94a3b8;
                font-weight: 600;
              }

              @media print {
                body {
                  padding: 0;
                }

                thead {
                  display: table-header-group;
                }

                @page {
                  size: A4 portrait;
                  margin: 20mm;
                }
              }
            </style>
          </head>
          <body>
            <div class="report-header">
              <div class="report-title">
                <h1>Laporan Daftar NIK Pemilih</h1>
                <p>Sesi Verifikasi Dokumen & Merkle Root Whitelist Pemilu Digital</p>
              </div>
              <div class="report-meta">
                <div>Tanggal Cetak: ${new Date().toLocaleDateString("id-ID", { day: 'numeric', month: 'long', year: 'numeric' })}</div>
                <div>Waktu: ${new Date().toLocaleTimeString("id-ID", { hour: '2-digit', minute: '2-digit' })} WIB</div>
              </div>
            </div>

            <div class="meta-grid">
              <div class="meta-item">
                <div class="meta-label">Nomor TPS</div>
                <div class="meta-value">${uniqueCode || `TPS-${tpsId}`}</div>
              </div>
              <div class="meta-item">
                <div class="meta-label">Total Data Pemilih</div>
                <div class="meta-value">${nikList.length} Orang</div>
              </div>
              <div class="meta-item" style="grid-column: span 2;">
                <div class="meta-label">Wilayah Penugasan</div>
                <div class="meta-value">${locText || "LOKASI SIMULASI UJI COBA"}</div>
              </div>
              <div class="meta-item" style="grid-column: span 2;">
                <div class="meta-label">Merkle Root Whitelist (PQC Signed)</div>
                <div class="meta-value mono">${merkleRoot || "BELUM DI-GENERATE"}</div>
              </div>
            </div>

            <table>
              <thead>
                <tr>
                  <th style="width: 80px; text-align: center;">No</th>
                  <th>Nomor Induk Kependudukan (NIK)</th>
                  <th>Voter Hash (Leaf)</th>
                  <th style="width: 100px; text-align: center;">Status</th>
                </tr>
              </thead>
              <tbody>
                ${tableRowsHtml}
              </tbody>
            </table>

            <div class="report-footer">
              <div>Sistem Pemilu Digital Monad - Post-Quantum Secured</div>
              <div>Simulasi Resmi Pemilu</div>
            </div>

            <script>
              window.onload = function() {
                setTimeout(function() {
                  window.print();
                }, 500);
              };
            </script>
          </body>
        </html>
      `);

      printWindow.document.close();
    } catch (err: any) {
      alert("Gagal mencetak laporan: " + err.message);
    } finally {
      setIsGeneratingReport(false);
    }
  };

  const handleDownloadNikPdf = async () => {
    setIsGeneratingNikPdf(true);
    try {

      const activePassword = (inputMode === 'STANDARD' || inputMode === 'TESTING') ? password : chaosPassword;
      if (!activePassword) {
        const pwdErr: Record<string, string> = {
          id: "Password AES wajib diisi sebelum men-download PDF terproteksi!",
          en: "AES password is required before downloading the protected PDF!",
          ms: "Kata laluan AES diperlukan sebelum memuat turun PDF yang dilindungi!",
          ko: "보호된 PDF를 다운로드하기 전에 AES 비밀번호가 필요합니다!",
          zh: "下载受保护的 PDF 前必须填写 AES 密码！",
          ar: "كلمة مرور AES مطلوبة قبل تنزيل ملف PDF المحمي!"
        };
        alert(pwdErr[language] || pwdErr.en);
        setIsGeneratingNikPdf(false);
        return;
      }

      const tpsNumeric = parseInt(tpsId) || 1;
      const dateStr = new Date().toLocaleDateString('id-ID', {
        day: 'numeric', month: 'long', year: 'numeric'
      });

      const pdfDoc = await PDFDocument.create();
      const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
      const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

      const ROWS_PER_PAGE = 40;
      const totalPages = Math.ceil(nikList.length / ROWS_PER_PAGE);

      for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
        const page = pdfDoc.addPage([595, 842]);
        const { width, height } = page.getSize();
        const margin = 40;

        page.drawText('DAFTAR NIK PEMILIH — TEST MODE', {
          x: margin, y: height - 50,
          size: 11, font, color: rgb(0.06, 0.09, 0.28)
        });
        page.drawLine({
          start: { x: margin, y: height - 58 }, end: { x: width - margin, y: height - 58 },
          thickness: 1.5, color: rgb(0.06, 0.09, 0.28)
        });

        const metaY = height - 78;
        const metaItems = [
          `TPS: ${uniqueCode || `TPS-${tpsId}`}`,
          `Mode: ${inputMode}`,
          `Total: ${nikList.length} NIK`,
          `Tanggal: ${dateStr}`,
          `Halaman: ${pageIdx + 1}/${totalPages}`
        ];
        let metaX = margin;
        for (const item of metaItems) {
          page.drawText(item, { x: metaX, y: metaY, size: 7.5, font: fontRegular, color: rgb(0.3, 0.3, 0.3) });
          metaX += 110;
        }

        page.drawText(`Merkle Root: ${merkleRoot || 'N/A'}`, {
          x: margin, y: height - 94,
          size: 6.5, font: fontRegular, color: rgb(0.2, 0.5, 0.2)
        });

        page.drawLine({
          start: { x: margin, y: height - 103 }, end: { x: width - margin, y: height - 103 },
          thickness: 0.5, color: rgb(0.7, 0.7, 0.7)
        });

        const tableTop = height - 118;
        const colNo = margin;
        const colNik = margin + 45;
        const colHash = margin + 185;
        const colStatus = width - margin - 42;

        page.drawRectangle({
          x: margin, y: tableTop - 3,
          width: width - 2 * margin, height: 16,
          color: rgb(0.06, 0.09, 0.28)
        });
        page.drawText('No', { x: colNo + 2, y: tableTop + 1, size: 8, font, color: rgb(1, 1, 1) });
        page.drawText('NIK (Lengkap)', { x: colNik + 2, y: tableTop + 1, size: 8, font, color: rgb(1, 1, 1) });
        page.drawText('Voter Hash (Leaf)', { x: colHash + 2, y: tableTop + 1, size: 8, font, color: rgb(1, 1, 1) });
        page.drawText('Status', { x: colStatus + 2, y: tableTop + 1, size: 8, font, color: rgb(1, 1, 1) });

        const startIdx = pageIdx * ROWS_PER_PAGE;
        const endIdx = Math.min(startIdx + ROWS_PER_PAGE, nikList.length);
        const pageNiks = nikList.slice(startIdx, endIdx);

        for (let i = 0; i < pageNiks.length; i++) {
          const item = pageNiks[i];
          const globalIdx = startIdx + i;
          const rowY = tableTop - 16 - i * 14;
          const isEven = i % 2 === 0;

          if (isEven) {
            page.drawRectangle({
              x: margin, y: rowY - 3,
              width: width - 2 * margin, height: 14,
              color: rgb(0.95, 0.97, 1)
            });
          }

          const voterLeaf = getVoterLeaf(hashNIK(item.nik, item.salt));
          const leafHex = voterLeaf.toString('hex');
          const shortHash = `0x${leafHex.slice(0, 8)}...${leafHex.slice(-6)}`;

          page.drawText(`${globalIdx + 1}`, { x: colNo + 2, y: rowY, size: 7.5, font: fontRegular, color: rgb(0.2, 0.2, 0.2) });
          page.drawText(item.nik, { x: colNik + 2, y: rowY, size: 7.5, font: fontRegular, color: rgb(0.05, 0.05, 0.05) });
          page.drawText(shortHash, { x: colHash + 2, y: rowY, size: 6.5, font: fontRegular, color: rgb(0.1, 0.4, 0.1) });
          page.drawText('VALID', { x: colStatus + 2, y: rowY, size: 7, font, color: rgb(0.1, 0.6, 0.1) });
        }

        page.drawLine({
          start: { x: margin, y: 45 }, end: { x: width - margin, y: 45 },
          thickness: 0.5, color: rgb(0.7, 0.7, 0.7)
        });
        page.drawText(
          `DOKUMEN RAHASIA — Hanya untuk keperluan audit internal. Dilindungi enkripsi AES-256.`,
          { x: margin, y: 32, size: 6.5, font: fontRegular, color: rgb(0.5, 0.5, 0.5) }
        );
        page.drawText(`Halaman ${pageIdx + 1} dari ${totalPages}`, {
          x: width - margin - 80, y: 32, size: 6.5, font: fontRegular, color: rgb(0.5, 0.5, 0.5)
        });
      }

      const pdfBytes = await pdfDoc.save();

      const pdfArrayBuffer: ArrayBuffer = pdfBytes.buffer.slice(
        pdfBytes.byteOffset,
        pdfBytes.byteOffset + pdfBytes.byteLength
      ) as ArrayBuffer;

      const enc = new TextEncoder();
      const pwdKey = await crypto.subtle.importKey(
        'raw', enc.encode(activePassword),
        { name: 'PBKDF2' }, false,
        ['deriveKey']
      );

      const aesSalt = crypto.getRandomValues(new Uint8Array(16)).buffer as ArrayBuffer;
      const aesIv = crypto.getRandomValues(new Uint8Array(12)).buffer as ArrayBuffer;
      const derivedKey = await crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt: aesSalt, iterations: 100000, hash: 'SHA-256' },
        pwdKey,
        { name: 'AES-GCM', length: 256 },
        false, ['encrypt']
      );
      const cipherBuf = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv: aesIv }, derivedKey, pdfArrayBuffer
      );

      const magic = new Uint8Array([0x4E, 0x49, 0x4B, 0x50]);
      const aesSaltU8 = new Uint8Array(aesSalt);
      const aesIvU8 = new Uint8Array(aesIv);
      const cipher = new Uint8Array(cipherBuf);
      const payload = new Uint8Array(4 + 16 + 12 + cipher.length);
      payload.set(magic, 0);
      payload.set(aesSaltU8, 4);
      payload.set(aesIvU8, 20);
      payload.set(cipher, 32);

      const blob = new Blob([payload], { type: 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const safeCode = (uniqueCode || `TPS-${tpsId}`).replace(/[^a-zA-Z0-9]/g, "-");
      a.download = `NIK_${safeCode}_${inputMode}_${Date.now()}.nikpdf`;
      a.click();
      URL.revokeObjectURL(url);

    } catch (err: any) {
      alert('Gagal generate PDF NIK: ' + err.message);
    } finally {
      setIsGeneratingNikPdf(false);
    }
  };

  const handleGenerate = async () => {
    setError('');
    setSuccess('');
    setMerkleRoot(null);
    setIsGenerating(true);
    setGenerateDone(false);
    setGenerateProgress(0);

    // Animate progress bar while work is running
    let prog = 0;
    const tick = () => {
      prog += Math.random() * 8 + 2;
      if (prog > 88) prog = 88; // hold near end until actually done
      setGenerateProgress(prog);
    };
    const interval = setInterval(tick, 180);
    const stopInterval = () => clearInterval(interval);


    if (nikList.length < 10) {
      setError(t.minNikRequired);
      stopInterval();
      setIsGenerating(false);
      setGenerateProgress(0);
      return;
    }

    let activePassword = '';

    if (inputMode === 'STANDARD' || inputMode === 'TESTING') {
      if (!password) {
        setError(t.aesPasswordLabel + " " + t.error);
        stopInterval();
        setIsGenerating(false);
        setGenerateProgress(0);
        return;
      }
      activePassword = password;
    } else {
      if (!chaosPassword) {
        setError(getChaosPasswordT().errNoPass);
        stopInterval();
        setIsGenerating(false);
        setGenerateProgress(0);
        return;
      }
      activePassword = chaosPassword;
    }

    try {
      stopInterval();
      const voterIds = nikList.map(item => hashNIK(item.nik, item.salt));
      const voterLeaves = voterIds.map(voterId => getVoterLeaf(voterId));
      const authAddresses = voterLeaves.map((voterLeaf, idx) => {
        const voterLeafHex = "0x" + voterLeaf.toString("hex");
        const pseudoNik = voterLeafHex.slice(2, 18);
        return deriveVoterAuthAddress(
          pseudoNik,
          voterLeafHex,
          nikList[idx].salt
        );
      });
      const combinedLeaves = voterLeaves.map((voterLeaf, idx) => {
        const voterLeafHex = "0x" + voterLeaf.toString("hex");
        return getCombinedLeaf(voterLeafHex, authAddresses[idx]);
      });
      const { tree, root } = buildCombinedMerkleTree(combinedLeaves);
      const rootHex = "0x" + root.toString("hex");
      const tpsNumeric = parseInt(tpsId) || 1;

      // Fase 1: Bangun whitelist secara sinkron (tanpa VC dulu)
      const whitelist = nikList.map((item, idx) => {
        const voterId = voterIds[idx];
        const voterLeaf = voterLeaves[idx];
        const voterLeafHex = "0x" + voterLeaf.toString("hex");
        const authAddress = authAddresses[idx];
        const combinedLeaf = combinedLeaves[idx];
        const proof = tree.getHexProof(combinedLeaf);
        const activeUniqueCode = uniqueCode || generateUniqueTpsCode(tpsNumeric);
        const qrPayload = JSON.stringify({ u: activeUniqueCode, l: voterLeafHex, a: authAddress, p: proof });
        return {
          nik: item.nik,
          salt: item.salt,
          voterId: "0x" + voterId.toString("hex"),
          tpsId: tpsNumeric,
          uniqueCode: activeUniqueCode,
          voterLeaf: voterLeafHex,
          authAddress,
          proof,
          qrPayload,
          zkDid: null as any,  // VC diisi di fase 2 via batch API
          targetLokasi: [targetVillage, targetDistrict, targetCity, targetProvince].filter(Boolean).join(", ")
        };
      });

      // Fase 2: Batch Issue ZK-DID VC (1 API call untuk semua voter)
      // VC disimpan HANYA di file terenkripsi — tidak di QR code
      try {
        const batchPayload = whitelist.map(v => ({
          nik: v.nik, salt: v.salt, voterLeaf: v.voterLeaf, tpsId: v.tpsId
        }));
        const issueRes = await fetch('/api/zkdid/issue-credential', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ voters: batchPayload }),
        });
        if (issueRes.ok) {
          const { credentials } = await issueRes.json();
          credentials.forEach((vc: any, i: number) => { whitelist[i].zkDid = vc; });
          console.log(`\x1b[92m[ZK-DID Authority] ✅ ${credentials.length} VC diterbitkan.\x1b[0m`);
        } else if (issueRes.status === 503) {
          console.warn('[ZK-DID] ⚠️ Master keypair belum dikonfigurasi. Buka halaman ZK-DID Authority untuk setup.');
        }
      } catch (zkErr) {
        console.warn('[ZK-DID] Batch VC issuance gagal:', zkErr);
      }


      setMerkleRoot(rootHex);

      const sessionKeys = generatePQCKeyPair();
      const signature = signDataPQC(whitelist, sessionKeys.secretKey);
      const signedPayload = {
        data: whitelist,
        signature,
        publicKey: sessionKeys.publicKey,
        merkleRoot: rootHex,
        timestamp: Date.now(),
        mode: inputMode,
      };

      const encryptedData = await encryptData(signedPayload, activePassword);

      const blob = new Blob([encryptedData], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const locTag = targetVillage
        ? `_${targetVillage.toLowerCase().replace(/\s+/g, '_')}`
        : (targetCity ? `_${targetCity.toLowerCase().replace(/\s+/g, '_')}` : "");
      const activeUniqueCode2 = uniqueCode || generateUniqueTpsCode(tpsNumeric);
      a.download = `${activeUniqueCode2}${locTag}_data.enc`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setSuccess(t.success + "!");

      // Save Merkle Root metadata locally (include uniqueCode for Register TPS page)
      const activeUniqueCode3 = uniqueCode || generateUniqueTpsCode(tpsNumeric);
      const newRootMeta = {
        merkleRoot: rootHex,
        province: targetProvince || "",
        city: targetCity || "",
        district: targetDistrict || "",
        village: targetVillage || "",
        locationType: locationType,
        overseasCountry: selectedOverseasCountry || "",
        overseasEmbassy: selectedOverseasEmbassy || "",
        createdAt: new Date().toISOString(),
        tpsId: tpsNumeric,
        uniqueCode: activeUniqueCode3,
        registeredVoters: nikList.length
      };

      try {
        const existingRoots = JSON.parse(localStorage.getItem("generatedMerkleRoots") || "[]");
        existingRoots.push(newRootMeta);
        localStorage.setItem("generatedMerkleRoots", JSON.stringify(existingRoots));
        setShowSavedToast(true);
        setTimeout(() => {
          setShowSavedToast(false);
        }, 5000);
      } catch (e) {
        console.error("Gagal menyimpan generatedMerkleRoots", e);
      }
    } catch (err: any) {
      setError(t.error + ": " + err.message);
    } finally {
      // Animate to 100% then mark done
      setGenerateProgress(100);
      await new Promise(res => setTimeout(res, 350));
      setIsGenerating(false);
      setGenerateDone(true);
      setTimeout(() => { setGenerateDone(false); setGenerateProgress(0); }, 3000);
    }
  };

  const resetAll = () => {
    setInputMode(null);
    setNikList([]);
    setSalt('');
    setChaosSalt('');
    setChaosPassword('');
    setMerkleRoot(null);
    setError('');
    setSuccess('');
  };

  const visibleCount = 1 + (devMode && devChaosActive ? 1 : 0) + (devMode && devTestingActive ? 1 : 0);

  return (
    <SidebarLayout title={t.inputData}>
      <div className="max-w-6xl mx-auto px-4 space-y-6">
        <AnimatePresence mode="wait">
          {!inputMode ? (
            <motion.div
              key="mode-selection"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="flex flex-col items-center justify-center py-12"
            >
              <h2 className="text-3xl font-black text-slate-800 dark:text-white mb-2 text-center">{t.chooseEncryptionSystem}</h2>
              <p className="text-slate-500 dark:text-slate-400 text-center mb-10 font-medium max-w-lg">
                {t.chooseEncryptionDesc}
              </p>

              <div className={`grid grid-cols-1 ${visibleCount === 3 ? 'md:grid-cols-3 max-w-5xl' : visibleCount === 2 ? 'md:grid-cols-2 max-w-3xl' : 'max-w-md'} gap-6 w-full mx-auto`}>
                { }
                <motion.div
                  whileHover={{ y: -8, scale: 1.02 }}
                  onClick={() => setInputMode('STANDARD')}
                  className="group cursor-pointer relative bg-white dark:bg-[#151515] border border-slate-200 dark:border-white/10 rounded-[32px] p-8 flex flex-col items-center text-center shadow-lg hover:shadow-blue-500/10 dark:hover:shadow-blue-500/20 transition-all duration-300 overflow-hidden"
                >
                  <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                  <div className="w-20 h-20 rounded-3xl bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center text-blue-600 dark:text-blue-400 mb-6 shadow-inner transition-transform group-hover:scale-110">
                    <ShieldCheck size={40} strokeWidth={1.5} />
                  </div>
                  <h3 className="text-xl font-bold text-slate-800 dark:text-white mb-2">{t.standardEncryption}</h3>
                  <p className="text-sm text-slate-500 dark:text-slate-400 font-medium leading-relaxed mb-2 flex-grow">
                    {t.standardEncryptionDesc}
                  </p>
                </motion.div>

                {devMode && devChaosActive && (
                  <motion.div
                    whileHover={{ y: -8, scale: 1.02 }}
                    onClick={() => setInputMode('CHAOS')}
                    className="group cursor-pointer relative bg-white dark:bg-[#151515] border border-slate-200 dark:border-white/10 rounded-[32px] p-8 flex flex-col items-center text-center shadow-lg hover:shadow-purple-500/10 dark:hover:shadow-purple-500/20 transition-all duration-300 overflow-hidden"
                  >
                    <div className="absolute inset-0 bg-gradient-to-br from-purple-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                    <div className="w-20 h-20 rounded-3xl bg-purple-50 dark:bg-purple-900/20 flex items-center justify-center text-purple-600 dark:text-purple-400 mb-6 shadow-inner transition-transform group-hover:scale-110">
                      <Cpu size={40} strokeWidth={1.5} />
                    </div>
                    <h3 className="text-xl font-bold text-slate-800 dark:text-white mb-2">{t.chaosEncryption}</h3>
                    <p className="text-sm text-slate-500 dark:text-slate-400 font-medium leading-relaxed mb-2 flex-grow">
                      {t.chaosEncryptionDesc}
                    </p>
                  </motion.div>
                )}

                {devMode && devTestingActive && (
                  <motion.div
                    whileHover={{ y: -8, scale: 1.02 }}
                    onClick={() => setInputMode('TESTING')}
                    className="group cursor-pointer relative bg-white dark:bg-[#151515] border border-slate-200 dark:border-white/10 rounded-[32px] p-8 flex flex-col items-center text-center shadow-lg hover:shadow-emerald-500/10 dark:hover:shadow-emerald-500/20 transition-all duration-300 overflow-hidden"
                  >
                    <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                    <div className="w-20 h-20 rounded-3xl bg-emerald-50 dark:bg-emerald-900/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400 mb-6 shadow-inner transition-transform group-hover:scale-110">
                      <Shuffle size={40} strokeWidth={1.5} />
                    </div>
                    <h3 className="text-xl font-bold text-slate-800 dark:text-white mb-2">{t.testingEncryption}</h3>
                    <p className="text-sm text-slate-500 dark:text-slate-400 font-medium leading-relaxed mb-2 flex-grow">
                      {t.testingEncryptionDesc}
                    </p>
                  </motion.div>
                )}
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="form-body"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <div className="flex items-center justify-between">
                <button
                  onClick={resetAll}
                  className="flex items-center gap-1 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 text-sm font-bold transition-all cursor-pointer border border-transparent hover:border-slate-200 dark:hover:border-white/10"
                >
                  <ChevronLeft size={16} /> {t.backToSelection}
                </button>
                <span className="px-4 py-1.5 rounded-full text-xs font-extrabold uppercase tracking-wider bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400 border dark:border-white/5 flex items-center gap-2">
                  {inputMode === 'STANDARD' ? (
                    <><ShieldCheck size={12} className="text-blue-500" /> {t.standardSystem}</>
                  ) : inputMode === 'CHAOS' ? (
                    <><Cpu size={12} className="text-purple-500" /> {t.chaosSystemBeta}</>
                  ) : (
                    <><Shuffle size={12} className="text-emerald-500" /> {t.testingSystem}</>
                  )}
                </span>
              </div>

              <div className="grid-container !mt-2">
                { }
                <div className="card shadow-sm dark:bg-[#151515] border dark:border-white/10">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
                    <h2 className="page-title" style={{ fontSize: '1.5rem', margin: 0 }}>
                      {t.inputData}
                    </h2>
                    {inputMode === 'CHAOS' && (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black tracking-wide uppercase bg-violet-500 text-white shadow-sm">
                        Chaos Beta
                      </span>
                    )}
                  </div>
                  <p className="page-subtitle" style={{ marginBottom: '1.5rem' }}>
                    {t.inputVoterDesc}
                  </p>

                  {error && (
                    <div className="alert alert-error">
                      <AlertCircle size={20} />
                      <span>{error}</span>
                    </div>
                  )}

                  {inputMode === 'TESTING' ? (
                    <div className="space-y-4 p-5 bg-emerald-50/50 dark:bg-emerald-900/10 rounded-2xl border border-emerald-200/50 dark:border-emerald-900/30 mb-6 animate-slideIn">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Shuffle className="text-emerald-500" size={18} />
                          <h3 className="text-sm font-bold text-slate-800 dark:text-white">{t.generateTestingNiksTitle}</h3>
                        </div>
                        <span className="text-[10px] font-bold text-emerald-500 uppercase tracking-wider bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                          Bulk Mode
                        </span>
                      </div>

                      <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                        {t.generateTestingNiksDesc}
                      </p>

                      <div className="form-group mb-0">
                        <label className="form-label text-[11px] text-slate-500 dark:text-slate-400">{t.numNiksToGenerate}</label>
                        <div className="flex gap-2">
                          <input
                            type="number"
                            min={1}
                            max={2000}
                            className="form-input flex-1 bg-white dark:bg-black/30 dark:text-slate-300 font-bold"
                            placeholder="Contoh: 1000"
                            value={numNiks}
                            onChange={(e) => setNumNiks(Number(e.target.value))}
                          />
                          <button
                            type="button"
                            onClick={handleAutoGenerateNiks}
                            className="btn btn-secondary !bg-emerald-600 hover:!bg-emerald-700 !text-white text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer shadow-md hover:shadow-emerald-500/20 transition-all"
                          >
                            <Plus size={14} />
                            {t.generateNiksBtn}
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleAddNik} className="form-group">
                      <label className="form-label">{t.addNik}</label>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <input
                          type="text"
                          className="form-input"
                          placeholder={t.nikExamplePlaceholder}
                          value={nikInput}
                          onChange={(e) => setNikInput(e.target.value)}
                        />
                        <button type="submit" className="btn btn-secondary">
                          <Plus size={20} />
                        </button>
                      </div>
                    </form>
                  )}

                  { }
                  {inputMode === 'CHAOS' && (
                    <div className="p-5 bg-violet-50 dark:bg-violet-900/10 rounded-2xl border border-violet-200 dark:border-violet-900/40 mb-6 space-y-4">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <Cpu size={18} color="var(--accent)" />
                        <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--accent)' }}>{t.chaosSaltConfig}</h3>
                      </div>

                      { }
                      <div style={{
                        background: 'rgba(234, 179, 8, 0.08)',
                        border: '1px solid rgba(234, 179, 8, 0.35)',
                        borderRadius: '10px',
                        padding: '0.65rem 0.9rem',
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '0.6rem',
                      }}>
                        <span style={{ fontSize: '1rem', flexShrink: 0, marginTop: '1px' }}>⚠️</span>
                        <div>
                          <p style={{ fontSize: '0.72rem', fontWeight: 700, color: '#ca8a04', marginBottom: '0.2rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                            Parameter Manual = Deterministik
                          </p>
                          <p style={{ fontSize: '0.72rem', color: '#a16207', lineHeight: 1.5 }}>
                            Nilai X0, Y0, Z0 yang sama selalu menghasilkan salt yang sama.
                            Gunakan tombol <strong>Generate Salt</strong> untuk salt baru, atau isi parameter secara acak.
                            Jangan gunakan nilai default untuk pemilu sungguhan.
                          </p>
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '0.5rem' }}>
                        <div>
                          <label className="form-label" style={{ fontSize: '0.75rem' }}>X0</label>
                          <input type="number" step="any" className="form-input bg-white dark:bg-[#222] dark:text-white" value={x0} onChange={e => setX0(Number(e.target.value))} style={{ padding: '0.5rem' }} />
                        </div>
                        <div>
                          <label className="form-label" style={{ fontSize: '0.75rem' }}>Y0</label>
                          <input type="number" step="any" className="form-input bg-white dark:bg-[#222] dark:text-white" value={y0} onChange={e => setY0(Number(e.target.value))} style={{ padding: '0.5rem' }} />
                        </div>
                        <div>
                          <label className="form-label" style={{ fontSize: '0.75rem' }}>Z0</label>
                          <input type="number" step="any" className="form-input bg-white dark:bg-[#222] dark:text-white" value={z0} onChange={e => setZ0(Number(e.target.value))} style={{ padding: '0.5rem' }} />
                        </div>
                        <div>
                          <label className="form-label" style={{ fontSize: '0.75rem' }}>{t.iterations}</label>
                          <input type="number" className="form-input bg-white dark:bg-[#222] dark:text-white" value={iterations} onChange={e => setIterations(Number(e.target.value))} style={{ padding: '0.5rem' }} />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <button
                            type="button"
                            className="btn btn-secondary !bg-violet-600 hover:!bg-violet-700 !text-white text-xs font-bold px-3 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer shadow-md hover:shadow-purple-500/20"
                            onClick={handleGenerateSalt}
                            style={{ flexShrink: 0 }}
                          >
                            <Cpu size={14} />
                            {getLocalT().generateSaltBtn}
                          </button>
                        </div>

                        <div className="relative">
                          <input
                            type="text"
                            className="form-input bg-white dark:bg-[#222] dark:text-white font-mono text-xs w-full !pr-10"
                            readOnly
                            placeholder={t.clickPreviewOrGenerate}
                            value={chaosSalt}
                            style={{ padding: '0.5rem' }}
                          />
                          {chaosSalt && (
                            <button
                              type="button"
                              onClick={() => handleCopyText(chaosSalt)}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 hover:bg-slate-100 dark:hover:bg-white/5 rounded-lg text-slate-500 dark:text-slate-400 cursor-pointer transition"
                              title={getLocalT().copySaltBtn}
                            >
                              {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                            </button>
                          )}
                        </div>
                      </div>

                    </div>
                  )}

                  <div className="form-group" style={{ borderTop: '1px dashed var(--border)', paddingTop: '1.5rem', marginTop: '1.5rem' }}>
                    <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '0.75rem' }}>
                      {t.chooseTargetLocationDesc}
                    </p>

                    { }
                    <div className="flex bg-slate-100 dark:bg-white/5 p-1 rounded-xl mb-4 max-w-xs border dark:border-white/5">
                      <button
                        type="button"
                        onClick={() => {
                          setLocationType('DOMESTIC');

                          setSelectedOverseasCountry("");
                          setSelectedOverseasEmbassy("");
                          setIsCustomCountry(false);
                          setIsCustomEmbassy(false);
                          setCustomCountry("");
                          setCustomEmbassy("");

                          setTargetProvince("");
                          setTargetCity("");
                          setTargetDistrict("");
                          setTargetVillage("");

                          setSelProvId("");
                          setSelCityId("");
                          setSelDistId("");
                          setSelVillageId("");
                        }}
                        className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer text-center ${locationType === 'DOMESTIC'
                          ? 'bg-white dark:bg-[#333] text-slate-800 dark:text-white shadow-sm'
                          : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                          }`}
                      >
                        {t.domesticTps ? t.domesticTps.split(" ")[0] : "Lokal"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setLocationType('OVERSEAS');

                          setSelProvId("");
                          setSelCityId("");
                          setSelDistId("");
                          setSelVillageId("");

                          setTargetProvince("");
                          setTargetCity("");
                          setTargetDistrict("");
                          setTargetVillage("");

                          setSelectedOverseasCountry("");
                          setSelectedOverseasEmbassy("");
                          setIsCustomCountry(false);
                          setIsCustomEmbassy(false);
                          setCustomCountry("");
                          setCustomEmbassy("");
                        }}
                        className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer text-center ${locationType === 'OVERSEAS'
                          ? 'bg-white dark:bg-[#333] text-slate-800 dark:text-white shadow-sm'
                          : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                          }`}
                      >
                        {t.overseasTps ? t.overseasTps.split(" ")[0] : "Luar Negeri"}
                      </button>
                    </div>

                    {locationType === 'DOMESTIC' ? (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '0.5rem' }}>
                        <select
                          value={selProvId}
                          onChange={e => {
                            const sel = provinces.find(p => p.id === e.target.value);
                            setSelProvId(e.target.value);
                            setTargetProvince(sel?.name ?? "");
                            setSelCityId(""); setTargetCity("");
                            setSelDistId(""); setTargetDistrict("");
                            setSelVillageId(""); setTargetVillage("");
                          }}
                          className="form-input !text-[12px] bg-white dark:bg-[#222] dark:text-white cursor-pointer"
                          style={{ padding: '0.4rem' }}
                        >
                          <option value="" className="bg-white dark:bg-[#1a1a1a] text-slate-800 dark:text-slate-100">{t.selectProvince}</option>
                          {provinces.map((p: any) => (
                            <option key={p.id} value={p.id} className="bg-white dark:bg-[#1a1a1a] text-slate-800 dark:text-slate-100">{p.name}</option>
                          ))}
                        </select>

                        <select
                          value={selCityId}
                          onChange={e => {
                            const sel = cities.find(c => c.id === e.target.value);
                            setSelCityId(e.target.value);
                            setTargetCity(sel?.name ?? "");
                            setSelDistId(""); setTargetDistrict("");
                            setSelVillageId(""); setTargetVillage("");
                          }}
                          disabled={!selProvId}
                          className="form-input !text-[12px] bg-white dark:bg-[#222] dark:text-white cursor-pointer disabled:opacity-50"
                          style={{ padding: '0.4rem' }}
                        >
                          <option value="" className="bg-white dark:bg-[#1a1a1a] text-slate-800 dark:text-slate-100">{t.selectCity}</option>
                          {cities.map((cOpt: any) => (
                            <option key={cOpt.id} value={cOpt.id} className="bg-white dark:bg-[#1a1a1a] text-slate-800 dark:text-slate-100">{cOpt.name}</option>
                          ))}
                        </select>

                        <select
                          value={selDistId}
                          onChange={e => {
                            const sel = districts.find(d => d.id === e.target.value);
                            setSelDistId(e.target.value);
                            setTargetDistrict(sel?.name ?? "");
                            setSelVillageId(""); setTargetVillage("");
                          }}
                          disabled={!selCityId}
                          className="form-input !text-[12px] bg-white dark:bg-[#222] dark:text-white cursor-pointer disabled:opacity-50"
                          style={{ padding: '0.4rem' }}
                        >
                          <option value="" className="bg-white dark:bg-[#1a1a1a] text-slate-800 dark:text-slate-100">{t.selectDistrict}</option>
                          {districts.map((dOpt: any) => (
                            <option key={dOpt.id} value={dOpt.id} className="bg-white dark:bg-[#1a1a1a] text-slate-800 dark:text-slate-100">{dOpt.name}</option>
                          ))}
                        </select>

                        <select
                          value={selVillageId}
                          onChange={e => {
                            const sel = villages.find(v => v.id === e.target.value);
                            setSelVillageId(e.target.value);
                            setTargetVillage(sel?.name ?? "");
                          }}
                          disabled={!selDistId}
                          className="form-input !text-[12px] bg-white dark:bg-[#222] dark:text-white cursor-pointer disabled:opacity-50"
                          style={{ padding: '0.4rem' }}
                        >
                          <option value="" className="bg-white dark:bg-[#1a1a1a] text-slate-800 dark:text-slate-100">{t.selectVillage}</option>
                          {villages.map((vOpt: any) => (
                            <option key={vOpt.id} value={vOpt.id} className="bg-white dark:bg-[#1a1a1a] text-slate-800 dark:text-slate-100">{vOpt.name}</option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 animate-fadeIn">
                          <div>
                            <select
                              value={selectedOverseasCountry}
                              onChange={e => {
                                const val = e.target.value;
                                setSelectedOverseasCountry(val);
                                setSelectedOverseasEmbassy("");
                                setIsCustomEmbassy(false);
                                setCustomEmbassy("");
                                if (val === "CUSTOM") {
                                  setIsCustomCountry(true);
                                  setTargetProvince("");
                                  setTargetCity("");
                                } else {
                                  setIsCustomCountry(false);
                                  setTargetProvince(val);
                                  setTargetCity("");
                                }
                              }}
                              className="form-input !text-[12px] bg-white dark:bg-[#222] dark:text-white cursor-pointer w-full"
                              style={{ padding: '0.4rem' }}
                            >
                              <option value="" className="bg-white dark:bg-[#1a1a1a] text-slate-800 dark:text-slate-100">-- {t.countryName || "Pilih Negara"} --</option>
                              {OVERSEAS_REGIONS.map(r => (
                                <option key={r.country} value={r.country} className="bg-white dark:bg-[#1a1a1a] text-slate-800 dark:text-slate-100">{r.country}</option>
                              ))}
                              <option value="CUSTOM" className="bg-white dark:bg-[#1a1a1a] text-slate-800 dark:text-slate-100">Lainnya (Tulis Manual)</option>
                            </select>
                            {isCustomCountry && (
                              <input
                                placeholder="Tulis nama negara..."
                                value={customCountry}
                                onChange={e => {
                                  setCustomCountry(e.target.value);
                                  setTargetProvince(e.target.value);
                                }}
                                className="form-input !text-[12px] mt-2 bg-white dark:bg-[#222] dark:text-white w-full animate-fadeIn"
                                style={{ padding: '0.4rem' }}
                              />
                            )}
                          </div>

                          <div>
                            <select
                              value={selectedOverseasEmbassy}
                              onChange={e => {
                                const val = e.target.value;
                                setSelectedOverseasEmbassy(val);
                                if (val === "CUSTOM") {
                                  setIsCustomEmbassy(true);
                                  setTargetCity("");
                                } else {
                                  setIsCustomEmbassy(false);
                                  setTargetCity(val);
                                }
                              }}
                              disabled={!selectedOverseasCountry}
                              className="form-input !text-[12px] bg-white dark:bg-[#222] dark:text-white cursor-pointer w-full disabled:opacity-50"
                              style={{ padding: '0.4rem' }}
                            >
                              <option value="" className="bg-white dark:bg-[#1a1a1a] text-slate-800 dark:text-slate-100">-- {t.embassyName ? t.embassyName.split(" / ")[0] : "Pilih Perwakilan"} --</option>
                              {selectedOverseasCountry && selectedOverseasCountry !== "CUSTOM" && (
                                OVERSEAS_REGIONS.find(r => r.country === selectedOverseasCountry)?.embassies.map(emb => (
                                  <option key={emb} value={emb} className="bg-white dark:bg-[#1a1a1a] text-slate-800 dark:text-slate-100">{emb}</option>
                                ))
                              )}
                              <option value="CUSTOM" className="bg-white dark:bg-[#1a1a1a] text-slate-800 dark:text-slate-100">Lainnya (Tulis Manual)</option>
                            </select>
                            {isCustomEmbassy && (
                              <input
                                placeholder="Tulis nama perwakilan (KBRI/KJRI)..."
                                value={customEmbassy}
                                onChange={e => {
                                  setCustomEmbassy(e.target.value);
                                  setTargetCity(e.target.value);
                                }}
                                className="form-input !text-[12px] mt-2 bg-white dark:bg-[#222] dark:text-white w-full animate-fadeIn"
                                style={{ padding: '0.4rem' }}
                              />
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* ── Kode Unik TPS Banner ─────────────────────────── */}
                  <div className="rounded-2xl border border-amber-400/30 bg-amber-50/60 dark:bg-amber-950/20 p-4 mt-4 animate-fadeIn">
                    <div className="flex items-start gap-3">
                      <span className="text-amber-500 text-lg mt-0.5">⛓</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] font-black text-amber-700 dark:text-amber-400 uppercase tracking-wide mb-1">
                          {language === 'id' ? "Kode Unik TPS (Auto-Generate)" : "Unique TPS Code (Auto-Generated)"}
                        </p>
                        <div className="flex items-center gap-3 mb-2 flex-wrap">
                          {isLoadingCount || (hasSelectedRegion && isLoadingRegionCount) ? (
                            <span className="text-xs text-amber-600 dark:text-amber-400 animate-pulse">
                              {language === 'id' ? "Membaca data blockchain..." : "Reading blockchain data..."}
                            </span>
                          ) : (
                            <>
                              <span className="text-xl font-black text-amber-600 dark:text-amber-300 font-mono tracking-wider">
                                {uniqueCode || `TPS-${tpsId}-????`}
                              </span>
                              <span className="text-[10px] text-amber-600/80 dark:text-amber-400/70 leading-snug">
                                {language === 'id'
                                  ? `Nomor lokal: ${tpsId} · Wilayah ini memiliki ${regionTpsCount != null ? Number(regionTpsCount) : 0} TPS terdaftar · Index blockchain: #${currentCount != null ? Number(currentCount) + 1 : "?"}`
                                  : `Local num: ${tpsId} · This region has ${regionTpsCount != null ? Number(regionTpsCount) : 0} registered TPS · Blockchain index: #${currentCount != null ? Number(currentCount) + 1 : "?"}`}
                              </span>
                            </>
                          )}
                        </div>
                        <p className="text-[10px] text-amber-700/80 dark:text-amber-400/70 leading-relaxed">
                          {language === 'id'
                            ? "✅ Kode ini akan di-embed di barcode pemilih. Kode sama tidak bisa dipakai TPS lain. Deploy segera setelah generate."
                            : "✅ This code will be embedded in voter barcodes. No other TPS can use the same code. Deploy immediately after generating."}
                        </p>

                        <div className="mt-3 pt-3 border-t border-amber-500/10 flex flex-col sm:flex-row sm:items-center gap-3">
                          <div className="flex items-center gap-2">
                            <label className="text-[10px] font-black text-amber-700 dark:text-amber-400 uppercase tracking-wide">
                              {language === 'id' ? "Nomor TPS Lokal:" : "Local TPS Number:"}
                            </label>
                            <input
                              type="number"
                              readOnly
                              className="form-input !text-[11px] w-20 bg-amber-500/10 border-amber-500/20 text-amber-700 dark:text-amber-300 font-mono cursor-not-allowed"
                              value={tpsId}
                              style={{ padding: '0.25rem 0.4rem' }}
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => setUniqueCode(generateUniqueTpsCode(Number(tpsId)))}
                            className="text-[10px] font-bold text-amber-600 dark:text-amber-400 underline hover:no-underline flex items-center gap-1"
                          >
                            <span>🔄</span> {language === 'id' ? "Acak Ulang Suffix" : "Re-randomize Suffix"}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* ──────────────────────────────────────────────────────────────────── */}

                  {inputMode === 'STANDARD' || inputMode === 'TESTING' ? (
                    <div className="form-group animate-slideIn" style={{ marginTop: '1.5rem' }}>

                      <label
                        className="form-label flex items-center gap-1.5"
                        style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}
                      >
                        <span>{t.aesPasswordLabel}</span>
                      </label>
                      <input
                        type="password"
                        className="form-input"
                        placeholder={t.aesPasswordPlaceholder}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                    </div>
                  ) : (
                    <div className="form-group animate-slideIn" style={{ marginTop: '1.5rem' }}>
                      <label
                        className="form-label flex items-center gap-1.5"
                        style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}
                      >
                        <LockKeyhole size={14} className="text-violet-500" />
                        <span>{getChaosPasswordT().title}</span>
                      </label>
                      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
                        <button
                          type="button"
                          onClick={handleGenerateChaosPassword}
                          className="btn btn-secondary !bg-violet-600 hover:!bg-violet-700 !text-white text-xs font-bold px-3 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer shadow-md hover:shadow-purple-500/20"
                          style={{ flexShrink: 0 }}
                        >
                          <KeyRound size={14} />
                          {getChaosPasswordT().btn}
                        </button>
                      </div>
                      <div className="relative">
                        <input
                          type="text"
                          className="form-input bg-white dark:bg-[#222] dark:text-white font-mono text-xs w-full !pr-10"
                          readOnly
                          placeholder={getChaosPasswordT().placeholder}
                          value={chaosPassword}
                          style={{ padding: '0.5rem' }}
                        />
                        {chaosPassword && (
                          <button
                            type="button"
                            onClick={() => handleCopyText(chaosPassword)}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 hover:bg-slate-100 dark:hover:bg-white/5 rounded-lg text-slate-500 dark:text-slate-400 cursor-pointer transition"
                            title="Copy Password"
                          >
                            {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleGenerate}
                    disabled={nikList.length < 10 || isGenerating}
                    style={{
                      position: 'relative',
                      overflow: 'hidden',
                      border: 'none',
                      cursor: nikList.length < 10 || isGenerating ? 'not-allowed' : 'pointer',
                      opacity: nikList.length < 10 ? 0.5 : 1,
                    }}
                    className={`btn btn-full mt-4 py-3.5 text-white font-black flex items-center justify-center gap-2 rounded-xl shadow-md transition-all duration-500 ${generateDone
                      ? 'bg-emerald-600 shadow-emerald-500/20'
                      : isGenerating
                        ? (inputMode === 'STANDARD' ? 'bg-blue-700' : inputMode === 'CHAOS' ? 'bg-violet-700' : 'bg-emerald-700')
                        : inputMode === 'STANDARD'
                          ? 'bg-blue-600 hover:bg-blue-700 shadow-blue-500/10'
                          : inputMode === 'CHAOS'
                            ? 'bg-violet-600 hover:bg-violet-700 shadow-violet-500/10'
                            : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/10'
                      }`}
                  >
                    {/* Cyan progress bar fill overlay */}
                    {isGenerating && !generateDone && (
                      <span
                        style={{
                          position: 'absolute',
                          left: 0,
                          top: 0,
                          bottom: 0,
                          width: `${generateProgress}%`,
                          background: 'linear-gradient(90deg, rgba(6,182,212,0.55) 0%, rgba(34,211,238,0.75) 100%)',
                          transition: 'width 0.18s cubic-bezier(0.4,0,0.2,1)',
                          borderRadius: 'inherit',
                          pointerEvents: 'none',
                          boxShadow: '2px 0 18px 0 rgba(6,182,212,0.5)',
                        }}
                      />
                    )}
                    {/* Done green flash overlay */}
                    {generateDone && (
                      <span
                        style={{
                          position: 'absolute',
                          inset: 0,
                          background: 'rgba(16,185,129,0.3)',
                          borderRadius: 'inherit',
                          pointerEvents: 'none',
                          animation: 'pulse 0.5s ease-out',
                        }}
                      />
                    )}
                    <span style={{ position: 'relative', zIndex: 1, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      {isGenerating && !generateDone ? (
                        <Loader2 size={20} className="animate-spin" />
                      ) : generateDone ? (
                        <ShieldCheck size={20} />
                      ) : (
                        <ShieldCheck size={20} />
                      )}
                      {isGenerating && !generateDone
                        ? `${Math.round(generateProgress)}%`
                        : t.generateRootEncryptBtn}
                    </span>
                  </button>
                </div>

                { }
                <div className="card shadow-sm dark:bg-[#151515] border dark:border-white/10">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                    <h3 style={{ fontSize: '1.25rem', fontWeight: 600 }}>{t.listNikTitle}</h3>
                    <span className="badge badge-count">{nikList.length} / 10 Min</span>
                  </div>

                  {merkleRoot && success && (
                    <div className="space-y-4 w-full">
                      <div className="alert alert-success" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '0.75rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <Check size={20} className="text-emerald-500" strokeWidth={3} />
                          <strong>{success}</strong>
                        </div>
                        <div style={{ width: '100%' }} className="space-y-2">
                          <div className="flex items-start gap-2 bg-emerald-500/10 dark:bg-emerald-950/20 p-3 rounded-xl border border-emerald-500/20">
                            <MapPin size={16} className="text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                            <div>
                              <p className="text-[10px] font-black text-emerald-700 dark:text-emerald-400 uppercase tracking-wide">
                                {language === 'id' ? "Wilayah Terdaftar" : "Registered Region"}
                              </p>
                              <p className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-0.5 leading-relaxed">
                                {locationType === 'DOMESTIC'
                                  ? `${targetProvince}, ${targetCity}, ${targetDistrict}, ${targetVillage} | TPS #${tpsId}`
                                  : `${selectedOverseasCountry || targetProvince}, ${selectedOverseasEmbassy || targetCity} | TPS #${tpsId}`}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-400 pl-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                            {language === 'id' ? "Merkle Root berhasil disimpan ke penyimpanan lokal." :
                              language === 'ms' ? "Merkle Root telah berjaya disimpan ke penyimpanan tempatan." :
                                language === 'ko' ? "머클 루트가 로컬 저장소에 성공적으로 저장되었습니다." :
                                  language === 'zh' ? "默克尔根已成功保存至本地存储。" :
                                    language === 'ar' ? "تم حفظ جذر ميركل بنجاح في التخزين المحلي." :
                                      "Merkle Root successfully saved to local storage."}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3">
                        { }
                        <button
                          id="btn-download-nik-pdf"
                          type="button"
                          onClick={handleDownloadNikPdf}
                          disabled={isGeneratingNikPdf}
                          className="w-full btn btn-secondary !bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-700 hover:to-violet-700 !text-white font-black text-sm py-4 rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-md hover:shadow-purple-500/20 transition-all duration-300 disabled:opacity-50"
                        >
                          {isGeneratingNikPdf ? (
                            <>
                              <Loader2 className="animate-spin shrink-0" size={20} />
                              <span>Generating Encrypted PDF...</span>
                            </>
                          ) : (
                            <>
                              <Download className="shrink-0" size={20} />
                              <span>📄 Download PDF NIK (Protected)</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {nikList.length === 0 ? (
                    <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)', border: '1px dashed var(--border)', borderRadius: '8px' }}>
                      {t.noNikAddedYet}
                    </div>
                  ) : (
                    <div className="table-container" style={{ maxHeight: '400px', overflowY: 'auto' }}>
                      <table className="dark:text-white">
                        <thead>
                          <tr>
                            <th style={{ width: '50px' }}>{t.no}</th>
                            <th>{t.nik}</th>
                            <th>Post-Quantum ML-KEM</th>
                            <th style={{ width: '80px', textAlign: 'center' }}>{t.action}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {nikList.map((item, idx) => {
                            const maskedSalt = item.salt.length > 16
                              ? `${item.salt.slice(0, 8)}...****...${item.salt.slice(-8)}`
                              : item.salt;
                            return (
                              <tr key={idx} className="border-b dark:border-white/5 last:border-0">
                                <td>{idx + 1}</td>
                                <td style={{ fontFamily: 'monospace' }}>{item.nik}</td>
                                <td style={{ fontFamily: 'monospace', fontSize: '0.75rem', color: '#8b5cf6' }}>
                                  {maskedSalt}
                                </td>
                                <td style={{ textAlign: 'center' }}>
                                  <button
                                    onClick={() => removeNik(idx)}
                                    className="text-red-500 hover:underline cursor-pointer"
                                    style={{ background: 'none', border: 'none', padding: '4px', fontSize: '0.875rem', fontWeight: 'bold' }}
                                  >
                                    {t.deleteBtn}
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {activeModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center z-[999] p-4 animate-fadeIn">
          <div className="bg-white dark:bg-[#151515] rounded-3xl border border-slate-200 dark:border-white/10 p-5 md:p-7 max-w-[90vw] lg:max-w-6xl w-full shadow-2xl relative overflow-hidden space-y-4 max-h-[92vh] overflow-y-auto">
            { }
            <div className="absolute -right-16 -top-16 w-36 h-36 bg-blue-500/10 rounded-full blur-2xl pointer-events-none" />
            <div className="absolute -left-16 -bottom-16 w-36 h-36 bg-amber-500/10 rounded-full blur-2xl pointer-events-none" />

            { }
            <div className="flex items-center gap-3">
              <div className={`p-3 rounded-xl ${activeModal === 'MLKEM'
                ? 'bg-amber-500/10 text-amber-500'
                : activeModal === 'CSPRNG'
                  ? 'bg-emerald-500/10 text-emerald-500'
                  : 'bg-blue-500/10 text-blue-500'
                }`}>
                {activeModal === 'MLKEM' ? (
                  <ShieldCheck size={28} />
                ) : activeModal === 'CSPRNG' ? (
                  <Shuffle size={28} />
                ) : (
                  <KeyRound size={28} />
                )}
              </div>
              <div className="space-y-0.5">
                <h3 className="text-lg md:text-2xl font-black dark:text-white leading-tight">
                  {activeModal === 'MLKEM'
                    ? getLocalT().whatIsMlkemTitle
                    : activeModal === 'CSPRNG'
                      ? getLocalT().whatIsCsprngTitle
                      : getLocalT().whatIsAesTitle}
                </h3>
                <div className="flex items-center gap-2">
                  <p className="text-[10px] md:text-xs text-slate-400 font-extrabold uppercase tracking-widest">
                    {activeModal === 'MLKEM'
                      ? 'Lattice-Based NIST FIPS 203'
                      : activeModal === 'CSPRNG'
                        ? 'Secure Random Generation'
                        : 'Authenticated Encryption'}
                  </p>
                  <span className="px-3 py-1 rounded-full bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400 text-[10px] md:text-xs font-bold">
                    Step {modalStep} of 2
                  </span>
                </div>
              </div>
            </div>

            {modalStep === 1 ? (
              <div className="space-y-4 animate-slideIn">
                { }
                <div className="p-4 md:p-5 bg-slate-50 dark:bg-black/25 rounded-3xl border dark:border-white/5">
                  <p className="page-subtitle text-[12px] md:text-sm leading-relaxed">
                    {activeModal === 'MLKEM'
                      ? getLocalT().whatIsMlkemDesc
                      : activeModal === 'CSPRNG'
                        ? getLocalT().whatIsCsprngDesc
                        : getLocalT().whatIsAesDesc}
                  </p>
                </div>

                { }
                <button
                  type="button"
                  onClick={() => setModalStep(2)}
                  className={`w-full py-4 px-6 rounded-2xl text-white text-sm md:text-base font-black transition-all shadow-md active:scale-95 cursor-pointer flex items-center justify-center gap-2 ${activeModal === 'MLKEM'
                    ? 'bg-amber-500 hover:bg-amber-600 shadow-amber-500/10'
                    : activeModal === 'CSPRNG'
                      ? 'bg-emerald-500 hover:bg-emerald-600 shadow-emerald-500/10'
                      : 'bg-blue-500 hover:bg-blue-600 shadow-blue-500/10'
                    }`}
                >
                  <span>{getLocalT().nextBtn}</span>
                  <span>→</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4 animate-slideIn">
                { }
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                  { }
                  <div className="p-4 md:p-5 bg-slate-50 dark:bg-black/35 rounded-3xl border dark:border-white/5 space-y-3 flex flex-col justify-between">
                    <div>
                      <div className="text-[10px] md:text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b dark:border-white/5 pb-1.5 mb-3">
                        {activeModal === 'MLKEM'
                          ? getLocalT().mlkemMathTitle
                          : activeModal === 'CSPRNG'
                            ? getLocalT().csprngMathTitle
                            : getLocalT().aesMathTitle}
                      </div>

                      <div className="space-y-2 font-semibold text-[10px] md:text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {activeModal === 'MLKEM' ? (
                          <>
                            <div className="p-2 py-1.5 bg-amber-500/5 rounded-xl border border-amber-500/10 font-mono text-[10px] md:text-[11px] text-amber-600 dark:text-amber-400 select-all">
                              {getLocalT().mlkemMath1}
                            </div>
                            <div className="p-2 py-1.5 bg-amber-500/5 rounded-xl border border-amber-500/10 font-mono text-[10px] md:text-[11px] text-amber-600 dark:text-amber-400 select-all">
                              {getLocalT().mlkemMath2}
                            </div>
                            <div className="p-2 py-1.5 bg-amber-500/5 rounded-xl border border-amber-500/10 font-mono text-[10px] md:text-[11px] text-amber-600 dark:text-amber-400 select-all">
                              {getLocalT().mlkemMath3}
                            </div>
                            <div className="p-2 py-1.5 bg-amber-500/5 rounded-xl border border-amber-500/10 font-mono text-[10px] md:text-[11px] text-amber-600 dark:text-amber-400 select-all">
                              {getLocalT().mlkemMath4}
                            </div>
                          </>
                        ) : activeModal === 'CSPRNG' ? (
                          <>
                            <div className="p-2 py-1.5 bg-emerald-500/5 rounded-xl border border-emerald-500/10 font-mono text-[10px] md:text-[11px] text-emerald-600 dark:text-emerald-400 select-all">
                              {getLocalT().csprngMath1}
                            </div>
                            <div className="p-2 py-1.5 bg-emerald-500/5 rounded-xl border border-emerald-500/10 font-mono text-[10px] md:text-[11px] text-emerald-600 dark:text-emerald-400 select-all">
                              {getLocalT().csprngMath2}
                            </div>
                            <div className="p-2 py-1.5 bg-emerald-500/5 rounded-xl border border-emerald-500/10 font-mono text-[10px] md:text-[11px] text-emerald-600 dark:text-emerald-400 select-all">
                              {getLocalT().csprngMath3}
                            </div>
                            <div className="p-2 py-1.5 bg-emerald-500/5 rounded-xl border border-emerald-500/10 font-mono text-[10px] md:text-[11px] text-emerald-600 dark:text-emerald-400 select-all">
                              {getLocalT().csprngMath4}
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="p-2 py-1.5 bg-blue-500/5 rounded-xl border border-blue-500/10 font-mono text-[10px] md:text-[11px] text-blue-600 dark:text-blue-400 select-all">
                              {getLocalT().aesMath1}
                            </div>
                            <div className="p-2 py-1.5 bg-blue-500/5 rounded-xl border border-blue-500/10 font-mono text-[10px] md:text-[11px] text-blue-600 dark:text-blue-400 select-all">
                              {getLocalT().aesMath2}
                            </div>
                            <div className="p-2 py-1.5 bg-blue-500/5 rounded-xl border border-blue-500/10 font-mono text-[10px] md:text-[11px] text-blue-600 dark:text-blue-400 select-all">
                              {getLocalT().aesMath3}
                            </div>
                            <div className="p-2 py-1.5 bg-blue-500/5 rounded-xl border border-blue-500/10 font-mono text-[10px] md:text-[11px] text-blue-600 dark:text-blue-400 select-all">
                              {getLocalT().aesMath4}
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  { }
                  <div className="p-4 md:p-5 bg-slate-50 dark:bg-black/35 rounded-3xl border dark:border-white/5 space-y-3 flex flex-col justify-between">
                    <div>
                      <div className="text-[10px] md:text-xs font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-2 border-b dark:border-white/5 pb-1.5 mb-3">
                        <span>{getLocalT().flowTitle}</span>
                      </div>

                      <div className="space-y-2">
                        {activeModal === 'MLKEM' ? (
                          <>
                            <div className="p-2 py-1.5 bg-slate-100/50 dark:bg-black/10 rounded-2xl border dark:border-white/5 flex items-start gap-2.5">
                              <span className="flex items-center justify-center w-5.5 h-5.5 rounded-full bg-amber-500/10 text-amber-500 text-[10px] md:text-xs font-black shrink-0">1</span>
                              <p className="text-[10px] md:text-xs text-slate-600 dark:text-slate-300 font-semibold leading-relaxed">{getLocalT().mlkemFlowStep1}</p>
                            </div>
                            <div className="flex justify-center my-0.5">
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="text-amber-500 animate-bounce" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                <line x1="12" y1="5" x2="12" y2="19"></line>
                                <polyline points="19 12 12 19 5 12"></polyline>
                              </svg>
                            </div>
                            <div className="p-2 py-1.5 bg-slate-100/50 dark:bg-black/10 rounded-2xl border dark:border-white/5 flex items-start gap-2.5">
                              <span className="flex items-center justify-center w-5.5 h-5.5 rounded-full bg-amber-500/10 text-amber-500 text-[10px] md:text-xs font-black shrink-0">2</span>
                              <p className="text-[10px] md:text-xs text-slate-600 dark:text-slate-300 font-semibold leading-relaxed">{getLocalT().mlkemFlowStep2}</p>
                            </div>
                            <div className="flex justify-center my-0.5">
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="text-amber-500 animate-bounce" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                <line x1="12" y1="5" x2="12" y2="19"></line>
                                <polyline points="19 12 12 19 5 12"></polyline>
                              </svg>
                            </div>
                            <div className="p-2 py-1.5 bg-slate-100/50 dark:bg-black/10 rounded-2xl border dark:border-white/5 flex items-start gap-2.5">
                              <span className="flex items-center justify-center w-5.5 h-5.5 rounded-full bg-amber-500/10 text-amber-500 text-[10px] md:text-xs font-black shrink-0">3</span>
                              <p className="text-[10px] md:text-xs text-slate-600 dark:text-slate-300 font-semibold leading-relaxed">{getLocalT().mlkemFlowStep3}</p>
                            </div>
                          </>
                        ) : activeModal === 'CSPRNG' ? (
                          <>
                            <div className="p-2 py-1.5 bg-slate-100/50 dark:bg-black/10 rounded-2xl border dark:border-white/5 flex items-start gap-2.5">
                              <span className="flex items-center justify-center w-5.5 h-5.5 rounded-full bg-emerald-500/10 text-emerald-500 text-[10px] md:text-xs font-black shrink-0">1</span>
                              <p className="text-[10px] md:text-xs text-slate-600 dark:text-slate-300 font-semibold leading-relaxed">{getLocalT().csprngFlowStep1}</p>
                            </div>
                            <div className="flex justify-center my-0.5">
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="text-emerald-500 animate-bounce" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                <line x1="12" y1="5" x2="12" y2="19"></line>
                                <polyline points="19 12 12 19 5 12"></polyline>
                              </svg>
                            </div>
                            <div className="p-2 py-1.5 bg-slate-100/50 dark:bg-black/10 rounded-2xl border dark:border-white/5 flex items-start gap-2.5">
                              <span className="flex items-center justify-center w-5.5 h-5.5 rounded-full bg-emerald-500/10 text-emerald-500 text-[10px] md:text-xs font-black shrink-0">2</span>
                              <p className="text-[10px] md:text-xs text-slate-600 dark:text-slate-300 font-semibold leading-relaxed">{getLocalT().csprngFlowStep2}</p>
                            </div>
                            <div className="flex justify-center my-0.5">
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="text-emerald-500 animate-bounce" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                <line x1="12" y1="5" x2="12" y2="19"></line>
                                <polyline points="19 12 12 19 5 12"></polyline>
                              </svg>
                            </div>
                            <div className="p-2 py-1.5 bg-slate-100/50 dark:bg-black/10 rounded-2xl border dark:border-white/5 flex items-start gap-2.5">
                              <span className="flex items-center justify-center w-5.5 h-5.5 rounded-full bg-emerald-500/10 text-emerald-500 text-[10px] md:text-xs font-black shrink-0">3</span>
                              <p className="text-[10px] md:text-xs text-slate-600 dark:text-slate-300 font-semibold leading-relaxed">{getLocalT().csprngFlowStep3}</p>
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="p-2 py-1.5 bg-slate-100/50 dark:bg-black/10 rounded-2xl border dark:border-white/5 flex items-start gap-2.5">
                              <span className="flex items-center justify-center w-5.5 h-5.5 rounded-full bg-blue-500/10 text-blue-500 text-[10px] md:text-xs font-black shrink-0">1</span>
                              <p className="text-[10px] md:text-xs text-slate-600 dark:text-slate-300 font-semibold leading-relaxed">{getLocalT().aesFlowStep1}</p>
                            </div>
                            <div className="flex justify-center my-0.5">
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="text-blue-500 animate-bounce" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                <line x1="12" y1="5" x2="12" y2="19"></line>
                                <polyline points="19 12 12 19 5 12"></polyline>
                              </svg>
                            </div>
                            <div className="p-2 py-1.5 bg-slate-100/50 dark:bg-black/10 rounded-2xl border dark:border-white/5 flex items-start gap-2.5">
                              <span className="flex items-center justify-center w-5.5 h-5.5 rounded-full bg-blue-500/10 text-blue-500 text-[10px] md:text-xs font-black shrink-0">2</span>
                              <p className="text-[10px] md:text-xs text-slate-600 dark:text-slate-300 font-semibold leading-relaxed">{getLocalT().aesFlowStep2}</p>
                            </div>
                            <div className="flex justify-center my-0.5">
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="text-blue-500 animate-bounce" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                <line x1="12" y1="5" x2="12" y2="19"></line>
                                <polyline points="19 12 12 19 5 12"></polyline>
                              </svg>
                            </div>
                            <div className="p-2 py-1.5 bg-slate-100/50 dark:bg-black/10 rounded-2xl border dark:border-white/5 flex items-start gap-2.5">
                              <span className="flex items-center justify-center w-5.5 h-5.5 rounded-full bg-blue-500/10 text-blue-500 text-[10px] md:text-xs font-black shrink-0">3</span>
                              <p className="text-[10px] md:text-xs text-slate-600 dark:text-slate-300 font-semibold leading-relaxed">{getLocalT().aesFlowStep3}</p>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                </div>

                { }
                <div className="grid grid-cols-2 gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setModalStep(1)}
                    className="py-3 px-5 rounded-2xl text-slate-500 dark:text-slate-400 text-xs md:text-sm font-black bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    <span>←</span>
                    <span>{getLocalT().prevBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    className={`py-3 px-5 rounded-2xl text-white text-xs md:text-sm font-black transition-all shadow-md active:scale-95 cursor-pointer flex items-center justify-center gap-2 ${activeModal === 'MLKEM'
                      ? 'bg-amber-500 hover:bg-amber-600 shadow-amber-500/10'
                      : activeModal === 'CSPRNG'
                        ? 'bg-emerald-500 hover:bg-emerald-600 shadow-emerald-500/10'
                        : 'bg-blue-500 hover:bg-blue-600 shadow-blue-500/10'
                      }`}
                  >
                    {getLocalT().closeBtn}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <AnimatePresence>
        {showSavedToast && (
          <motion.div
            initial={{ opacity: 0, y: -24, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.95 }}
            className="fixed top-6 right-6 z-[9999] flex items-center gap-3 px-5 py-4 rounded-2xl shadow-xl border"
            style={{
              background: 'rgba(30, 30, 34, 0.96)',
              borderColor: 'rgba(255,255,255,0.08)',
              backdropFilter: 'blur(12px)',
              WebkitBackdropFilter: 'blur(12px)',
              boxShadow: '0 8px 32px rgba(0,0,0,0.45)',
              color: '#e2e8f0',
            }}
          >
            {/* Circular progress ring with green checkmark */}
            <div style={{ position: 'relative', width: '38px', height: '38px', flexShrink: 0 }}>
              <svg
                width="38" height="38"
                viewBox="0 0 38 38"
                style={{ position: 'absolute', top: 0, left: 0 }}
              >
                {/* Track ring */}
                <circle
                  cx="19" cy="19" r="16"
                  fill="none"
                  stroke="rgba(255,255,255,0.07)"
                  strokeWidth="2.5"
                />
                {/* Filled ring — animates from 0 to full circumference */}
                <motion.circle
                  cx="19" cy="19" r="16"
                  fill="none"
                  stroke="#22c55e"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeDasharray={`${2 * Math.PI * 16}`}
                  initial={{ strokeDashoffset: 2 * Math.PI * 16 }}
                  animate={{ strokeDashoffset: 0 }}
                  transition={{ duration: 0.7, ease: 'easeOut', delay: 0.1 }}
                  style={{ transformOrigin: 'center', rotate: '-90deg' }}
                />
              </svg>
              {/* Green checkmark centered */}
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <motion.div
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.3, delay: 0.5, type: 'spring', stiffness: 260, damping: 18 }}
                >
                  <Check size={16} style={{ color: '#22c55e' }} strokeWidth={3} />
                </motion.div>
              </div>
            </div>

            <div>
              <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: '#64748b' }}>Storage Saved</p>
              <p className="text-[11px] font-semibold mt-0.5" style={{ color: '#cbd5e1' }}>
                {language === 'id' ? "Merkle Root berhasil disimpan ke penyimpanan lokal." :
                  language === 'ms' ? "Merkle Root telah berjaya disimpan ke penyimpanan tempatan." :
                    language === 'ko' ? "머클 루트가 로컬 저장소에 성공적으로 저장되었습니다." :
                      language === 'zh' ? "默克尔根已成功保存至本地存储。" :
                        language === 'ar' ? "تم حفظ جذر ميركل بنجاح في التخزين المحلي." :
                          "Merkle Root successfully saved to local storage."}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>


    </SidebarLayout>
  );
}
