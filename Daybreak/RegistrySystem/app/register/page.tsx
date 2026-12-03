"use client";

import { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import { readContract, prepareContractCall, sendTransaction, waitForReceipt } from "thirdweb";
import { encodeFunctionData } from "viem";
import { TransactionButton, useActiveAccount } from "thirdweb/react";
import { votingContract, CANDIDATE_TYPE_LABELS, CandidateTypeValue, KPU_COLORS, VOTING_ABI } from "../../constants/contract";

import SidebarLayout from "@/components/SidebarLayout";
import { useLanguage } from "@/components/LanguageProvider";
import { LayoutTemplate, Copy, MapPin, Globe, ChevronLeft, ArrowRight, Check, Users, ShieldCheck, FileSpreadsheet, AlertCircle, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { DEFAULT_PRESETS, CandidateInput, Template } from "@/constants/presets";
import { BoothWalletGenerator, BoothWallet, DownloadMeta } from "@/components/BoothWalletGenerator";

interface Province { id: string; name: string; }
interface City { id: string; name: string; }
interface District { id: string; name: string; }
interface Village { id: string; name: string; }

const EMPTY_CANDIDATE: CandidateInput = {
  firstName: "", lastName: "", description: "", photoIPFS: "", cType: 0,
};

const EMPTY_TPS = {
  merkleRoot: "", provinsi: "", kotaDesa: "",
  alamatLengkap: "", startTime: "", endTime: "",
  registeredVoters: "",
  relayerAddress: "",
};

const CREATE_TPS_ABI = [
  {
    name: "createTPSWithCandidates",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "_merkleRoot", type: "bytes32" },
      { name: "_provinsi", type: "string" },
      { name: "_kotaDesa", type: "string" },
      { name: "_alamatLengkap", type: "string" },
      { name: "_startTime", type: "uint256" },
      { name: "_endTime", type: "uint256" },
      { name: "_registeredVoters", type: "uint256" },
      {
        name: "_candidateList",
        type: "tuple[]",
        components: [
          { name: "firstName", type: "string" },
          { name: "lastName", type: "string" },
          { name: "description", type: "string" },
          { name: "photoIPFS", type: "string" },
          { name: "cType", type: "uint8" },
        ],
      },
      { name: "_tpsRelayers", type: "address[]" },
    ],
    outputs: [{ name: "tpsId", type: "uint256" }],
  },
] as const;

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

const localTranslationsRegister = {
  id: {
    merkleRootSelected: "Merkle Root Terpilih",
    merkleRootDesc: "* Wilayah terkunci berdasarkan data Merkle Root terpilih. Untuk mengubah wilayah, ubah pilihan Merkle Root di atas.",
    province: "Provinsi",
    city: "Kabupaten/Kota",
    district: "Kecamatan",
    village: "Kelurahan/Desa",
    country: "Negara",
    embassy: "Perwakilan/Kedutaan",
    locationDetail: "Detail Lokasi",
    tpsNumber: "Nomor TPS",
    registeredVoters: "Jumlah Pemilih Terdaftar",
    registeredVotersLabel: "Jumlah Pemilih Terdaftar (DPT) *",
    registeredVotersDesc: "Jumlah pemilih di DPT yang berhak mencoblos. Digunakan untuk menghitung persentase partisipasi di dashboard.",
    candidateTypeIndividu: "👤 Caleg Individu",
    candidateTypeParty: "🚩 Partai Politik",
    fullNameParty: "Nama Lengkap Partai *",
    fullNamePartyExample: "contoh: Partai Demokrasi Indonesia Perjuangan",
    acronymNumberLabel: "Akronim / Nomor Urut *",
    acronymNumberExample: "contoh: PDI-P [Nomor 3]",
    ipfsHint: "ipfs://Qm... (biarkan kosong jika tidak memiliki foto digital)",
    partyVoteDesc: "Deskripsi pencoblosan gambar partai politik...",
    candidateProfileDesc: "Tuliskan deskripsi singkat profil kandidat atau visi misi...",
    selectMerkleRootPlaceholder: "-- Pilih Merkle Root (Lokasi) --",
    selectCountryPlaceholder: "-- Pilih Negara --",
    selectEmbassyPlaceholder: "-- Pilih Perwakilan --",
    customCountryPlaceholder: "Contoh: Jerman, Prancis, Mesir",
    customEmbassyPlaceholder: "Contoh: KBRI Berlin, KJRI Frankfurt",
    deployingTpsTitle: "Mendaftarkan TPS",
    deployingTpsDesc: "Transaksi pendaftaran sedang dikirimkan ke blockchain Monad Testnet...",
    step1AuthTitle: "Step 1: Autentikasi 2FA",
    step1AuthOk: "Autentikasi 2FA valid & disetujui",
    step1AuthLoading: "Sedang memverifikasi token keamanan 2FA...",
    step2SignTitle: "Step 2: Validasi Tanda Tangan Kunci Privat",
    step2SignOk: "Kunci privat tervalidasi & disetujui",
    step2SignLoading: "Menunggu tanda tangan kunci privat dari dompet KPU...",
    step2SignWait: "Menunggu autentikasi 2FA selesai",
    step3MonadTitle: "Step 3: Pengiriman Data Merkle ke Blockchain",
    step3MonadOk: "Data Merkle berhasil dikonfirmasi",
    step3MonadLoading: "Menyebarkan data Merkle ke Monad Testnet...",
    step3MonadWait: "Menunggu tanda tangan kunci privat selesai",
    tpsDomestic: "TPS Dalam Negeri",
    tpsOverseas: "TPS Luar Negeri",
    tpsLocationSetup: "Tentukan Lokasi",
    candidatesRegisteredDesc: "Calon Terdaftar",
    confirmAndDeploy: "Konfirmasi & Deploy",
    locationGuideTitle: "PANDUAN LOKASI",
    locationGuideDesc: "Tentukan tipe wilayah TPS (Dalam Negeri atau Luar Negeri), pilih Whitelist Merkle Root, lalu atur waktu mulai dan selesai pemilihan suara.",
    statusLabel: "Status",
    formValid: "🟢 Form Valid",
    formIncomplete: "🟡 Form Belum Lengkap",
    draftCandidatesTitle: "DRAFT KANDIDAT",
    noDraftCandidatesDesc: "Belum ada kandidat di draft. Impor dari preset di atas atau tambahkan calon baru secara manual di panel kiri.",
    partyLabel: "PARTAI",
    pemilihLabel: "Pemilih",
    selectMerkleRootLabel: "Pilih Merkle Root DPT *",
    noMerkleRootAlert: "⚠️ Belum ada Merkle Root yang terbuat di sistem lokal. Harap lakukan \"Input Data\" DPT terlebih dahulu.",
    tpsDeploySuccessSub: "TPS Anda sudah terdaftar secara permanen di Monad Testnet",
    merkleRootDptLabel: "Merkle Root DPT",
    targetTpsRegionLabel: "Target Wilayah TPS",
    fullTpsAddressLabel: "Alamat Lengkap Lokasi TPS",
    votingScheduleLabel: "Jadwal Pemilihan Suara",
    maxVoterCapacityLabel: "Kapasitas Maksimal Pemilih (DPT)",
    transactionHashLabel: "Transaksi Hash (Monad Tx)",
    blockNumberLabel: "Block Number",
    registeredElectionCandidatesLabel: "Kandidat Pemilu Terdaftar",
    domesticText: "DALAM NEGERI",
    overseasText: "LUAR NEGERI",
    votersUnit: "Pemilih",
    copied: "Tersalin!",
    closeTooltip: "Tutup & Kembali",
    verify2faAndDeploy: "Verifikasi 2FA & Deploy",
    securityVerification: "Verifikasi Keamanan (2FA)",
    otpHint: "Masukkan 6-digit kode OTP dari aplikasi Google Authenticator Anda untuk melanjutkan otorisasi pembuatan TPS baru.",
    cancelBtn: "Batal",
    verifyBtn: "Verifikasi",
    otpRequired: "Masukkan 6 digit kode OTP.",
    otpMismatch: "Kode OTP tidak cocok.",
    errorOccurred: "Terjadi kesalahan.",
    deploySuccessful: "Deploy Berhasil",
  },
  en: {
    merkleRootSelected: "Merkle Root Selected",
    merkleRootDesc: "* Region locked based on selected Merkle Root. To change the region, modify the Merkle Root selection above.",
    province: "Province",
    city: "City/Regency",
    district: "District",
    village: "Village",
    country: "Country",
    embassy: "Embassy/Consulate",
    locationDetail: "Location Detail",
    tpsNumber: "TPS Number",
    registeredVoters: "Registered Voters",
    registeredVotersLabel: "Registered Voters Count (DPT) *",
    registeredVotersDesc: "Number of registered voters in DPT who have voting rights. Used to calculate participation rate in dashboard.",
    candidateTypeIndividu: "👤 Individual Candidate",
    candidateTypeParty: "🚩 Political Party",
    fullNameParty: "Party Full Name *",
    fullNamePartyExample: "example: Democratic Party",
    acronymNumberLabel: "Acronym / Ballot Number *",
    acronymNumberExample: "example: DEM [Number 3]",
    ipfsHint: "ipfs://Qm... (leave empty if no digital photo)",
    partyVoteDesc: "Description for voting the political party symbol...",
    candidateProfileDesc: "Write a short description of the candidate's profile or vision/mission...",
    selectMerkleRootPlaceholder: "-- Select Merkle Root (Location) --",
    selectCountryPlaceholder: "-- Select Country --",
    selectEmbassyPlaceholder: "-- Select Embassy --",
    customCountryPlaceholder: "Example: Germany, France, Egypt",
    customEmbassyPlaceholder: "Example: Embassy Berlin, Consulate Frankfurt",
    deployingTpsTitle: "Registering TPS",
    deployingTpsDesc: "Registration transaction is being sent to Monad Testnet blockchain...",
    step1AuthTitle: "Step 1: 2FA Authentication",
    step1AuthOk: "2FA authentication valid & approved",
    step1AuthLoading: "Verifying security 2FA token...",
    step2SignTitle: "Step 2: Signature Private Key Validation Request",
    step2SignOk: "Private key validated & approved",
    step2SignLoading: "Waiting for private key signature from KPU wallet...",
    step2SignWait: "Waiting for 2FA authentication to complete",
    step3MonadTitle: "Step 3: Sending Merkle Data to Blockchain",
    step3MonadOk: "Merkle data successfully confirmed",
    step3MonadLoading: "Propagating Merkle data to Monad Testnet...",
    step3MonadWait: "Waiting for private key signature completion",
    tpsDomestic: "Domestic TPS",
    tpsOverseas: "Overseas TPS",
    tpsLocationSetup: "Setup Location",
    candidatesRegisteredDesc: "Candidates Registered",
    confirmAndDeploy: "Confirm & Deploy",
    locationGuideTitle: "LOCATION GUIDE",
    locationGuideDesc: "Determine the TPS region type (Domestic or Overseas), select Whitelist Merkle Root, and set the voting start and end times.",
    statusLabel: "Status",
    formValid: "🟢 Form Valid",
    formIncomplete: "🟡 Form Incomplete",
    draftCandidatesTitle: "CANDIDATES DRAFT",
    noDraftCandidatesDesc: "No candidates in the draft yet. Import from the preset above or add a new candidate manually on the left panel.",
    partyLabel: "PARTY",
    pemilihLabel: "Voters",
    selectMerkleRootLabel: "Select Merkle Root DPT *",
    noMerkleRootAlert: "⚠️ No Merkle Root has been created in the local system. Please perform \"Input Data\" DPT first.",
    tpsDeploySuccessSub: "Your TPS has been permanently registered on the Monad Testnet",
    merkleRootDptLabel: "Voter Merkle Root",
    targetTpsRegionLabel: "Target TPS Region",
    fullTpsAddressLabel: "Full TPS Address",
    votingScheduleLabel: "Voting Schedule",
    maxVoterCapacityLabel: "Max Voter Capacity (DPT)",
    transactionHashLabel: "Transaction Hash (Monad Tx)",
    blockNumberLabel: "Block Number",
    registeredElectionCandidatesLabel: "Registered Election Candidates",
    domesticText: "DOMESTIC",
    overseasText: "OVERSEAS",
    votersUnit: "Voters",
    copied: "Copied!",
    closeTooltip: "Close & Go Back",
    verify2faAndDeploy: "Verify 2FA & Deploy",
    securityVerification: "Security Verification (2FA)",
    otpHint: "Enter the 6-digit OTP code from your Google Authenticator app to authorize the creation of the new TPS.",
    cancelBtn: "Cancel",
    verifyBtn: "Verify",
    otpRequired: "Please enter the 6-digit OTP code.",
    otpMismatch: "OTP code does not match.",
    errorOccurred: "An error occurred.",
    deploySuccessful: "Deploy Successful",
  },
  ms: {
    merkleRootSelected: "Merkle Root Terpilih",
    merkleRootDesc: "* Wilayah dikunci berdasarkan data Merkle Root yang dipilih. Untuk mengubah wilayah, tukar pilihan Merkle Root di atas.",
    province: "Negeri",
    city: "Daerah/Bandar",
    district: "Mukim",
    village: "Kampung/Taman",
    country: "Negara",
    embassy: "Kedutaan/Perwakilan",
    locationDetail: "Perincian Lokasi",
    tpsNumber: "Nomor TPS",
    registeredVoters: "Jumlah Pengundi Berdaftar",
    registeredVotersLabel: "Jumlah Pemilih Berdaftar (DPT) *",
    registeredVotersDesc: "Jumlah pemilih berdaftar dalam DPT yang berhak mengundi. Digunakan untuk mengira kadar penyertaan di papan pemuka.",
    candidateTypeIndividu: "👤 Calon Individu",
    candidateTypeParty: "🚩 Parti Politik",
    fullNameParty: "Nama Penuh Parti *",
    fullNamePartyExample: "contoh: Parti Tindakan Demokratik",
    acronymNumberLabel: "Akronim / Nombor Undi *",
    acronymNumberExample: "contoh: DAP [Nombor 3]",
    ipfsHint: "ipfs://Qm... (biarkan kosong jika tiada foto digital)",
    partyVoteDesc: "Penerangan untuk mengundi logo parti politik...",
    candidateProfileDesc: "Tulis huraian ringkas profil calon atau visi/misi...",
    selectMerkleRootPlaceholder: "-- Pilih Merkle Root (Lokasi) --",
    selectCountryPlaceholder: "-- Pilih Negara --",
    selectEmbassyPlaceholder: "-- Pilih Perwakilan --",
    customCountryPlaceholder: "Contoh: Jerman, Perancis, Mesir",
    customEmbassyPlaceholder: "Contoh: KBRI Berlin, KJRI Frankfurt",
    deployingTpsTitle: "Mendaftarkan TPS",
    deployingTpsDesc: "Transaksi pendaftaran sedang dihantar ke blockchain Monad Testnet...",
    step1AuthTitle: "Langkah 1: Autentikasi 2FA",
    step1AuthOk: "Autentikasi 2FA sah & diluluskan",
    step1AuthLoading: "Mengesahkan token keselamatan 2FA...",
    step2SignTitle: "Langkah 2: Validasi Tandatangan Kunci Peribadi",
    step2SignOk: "Kunci peribadi disahkan & diluluskan",
    step2SignLoading: "Menunggu tandatangan kunci peribadi daripada dompet KPU...",
    step2SignWait: "Menunggu autentikasi 2FA selesai",
    step3MonadTitle: "Langkah 3: Penghantaran Data Merkle ke Blockchain",
    step3MonadOk: "Data Merkle berjaya disahkan",
    step3MonadLoading: "Menyebarkan data Merkle ke Monad Testnet...",
    step3MonadWait: "Menunggu tandatangan kunci peribadi selesai",
    tpsDomestic: "TPS Dalam Negeri",
    tpsOverseas: "TPS Luar Negeri",
    tpsLocationSetup: "Tetapkan Lokasi",
    candidatesRegisteredDesc: "Calon Terdaftar",
    confirmAndDeploy: "Sahkan & Deploy",
    locationGuideTitle: "PANDUAN LOKASI",
    locationGuideDesc: "Tetapkan jenis wilayah TPS (Dalam Negeri atau Luar Negeri), pilih Whitelist Merkle Root, lalu tetapkan masa mula dan tamat undian.",
    statusLabel: "Status",
    formValid: "🟢 Borang Valid",
    formIncomplete: "🟡 Borang Belum Lengkap",
    draftCandidatesTitle: "DRAFT CALON",
    noDraftCandidatesDesc: "Tiada calon dalam draf lagi. Import dari preset di atas atau tambah calon baru secara manual di panel kiri.",
    partyLabel: "PARTI",
    pemilihLabel: "Pengundi",
    selectMerkleRootLabel: "Pilih Merkle Root DPT *",
    noMerkleRootAlert: "⚠️ Tiada Merkle Root yang dicipta pada sistem tempatan. Sila lakukan \"Input Data\" DPT terlebih dahulu.",
    tpsDeploySuccessSub: "TPS Anda telah berdaftar secara kekal di Monad Testnet",
    merkleRootDptLabel: "Merkle Root DPT",
    targetTpsRegionLabel: "Sasaran Wilayah TPS",
    fullTpsAddressLabel: "Alamat Lengkap Lokasi TPS",
    votingScheduleLabel: "Jadual Pemungutan Suara",
    maxVoterCapacityLabel: "Kapasiti Maksimum Pengundi (DPT)",
    transactionHashLabel: "Hash Transaksi (Monad Tx)",
    blockNumberLabel: "Nombor Blok",
    registeredElectionCandidatesLabel: "Calon Pilihan Raya Terdaftar",
    domesticText: "DALAM NEGERI",
    overseasText: "LUAR NEGERI",
    votersUnit: "Pengundi",
    copied: "Disalin!",
    closeTooltip: "Tutup & Kembali",
    verify2faAndDeploy: "Sahkan 2FA & Deploy",
    securityVerification: "Pengesahan Keselamatan (2FA)",
    otpHint: "Masukkan kod OTP 6 digit daripada aplikasi Google Authenticator anda untuk membenarkan pembuatan TPS baharu.",
    cancelBtn: "Batal",
    verifyBtn: "Sahkan",
    otpRequired: "Sila masukkan kod OTP 6 digit.",
    otpMismatch: "Kod OTP tidak sepadan.",
    errorOccurred: "Berlaku ralat.",
    deploySuccessful: "Selesai Deploy",
  },
  ko: {
    merkleRootSelected: "선택된 머클 루트 (Merkle Root Selected)",
    merkleRootDesc: "* 선택한 머클 루트 데이터를 기반으로 지역이 잠겼습니다. 지역을 변경하려면 위의 머클 루트 선택을 변경하세요.",
    province: "도/주",
    city: "시/군/구",
    district: "읍/면/동",
    village: "리/동",
    country: "국가",
    embassy: "대사관/영사관",
    locationDetail: "상세 위치",
    tpsNumber: "TPS 번호",
    registeredVoters: "등록된 유권자",
    registeredVotersLabel: "등록된 유권자 수 (DPT) *",
    registeredVotersDesc: "투표권이 있는 DPT의 등록된 유권자 수입니다. 대시보드의 참여율 계산에 사용됩니다.",
    candidateTypeIndividu: "👤 개별 후보자",
    candidateTypeParty: "🚩 정당",
    fullNameParty: "정당 전체 이름 *",
    fullNamePartyExample: "예: 민주당",
    acronymNumberLabel: "약어 / 기호 번호 *",
    acronymNumberExample: "예: 민주 [기호 3번]",
    ipfsHint: "ipfs://Qm... (디지털 사진이 없는 경우 비워 둠)",
    partyVoteDesc: "정당 상징 투표에 대한 설명...",
    candidateProfileDesc: "후보자 프로필 또는 비전/사명에 대한 짧은 설명을 작성하세요...",
    selectMerkleRootPlaceholder: "-- 머클 루트 (위치) 선택 --",
    selectCountryPlaceholder: "-- 국가 선택 --",
    selectEmbassyPlaceholder: "-- 공관 선택 --",
    customCountryPlaceholder: "예: 독일, 프랑스, 이집트",
    customEmbassyPlaceholder: "예: 베를린 대사관, 프랑크푸르트 영사관",
    deployingTpsTitle: "TPS 등록 중",
    deployingTpsDesc: "등록 트랜잭션이 Monad Testnet 블록체인으로 전송되는 중입니다...",
    step1AuthTitle: "1단계: 2FA 인증",
    step1AuthOk: "2FA 인증 유효 및 승인됨",
    step1AuthLoading: "보안 2FA 토큰 확인 중...",
    step2SignTitle: "2단계: 개인 키 서명 유효성 검사 요청",
    step2SignOk: "개인 키 검증 및 승인됨",
    step2SignLoading: "KPU 지갑의 개인 키 서명 대기 중...",
    step2SignWait: "2FA 인증 완료 대기 중",
    step3MonadTitle: "3단계: 블록체인으로 머클 데이터 전송",
    step3MonadOk: "머클 데이터가 성공적으로 확인되었습니다",
    step3MonadLoading: "머클 데이터를 Monad Testnet으로 전송 중...",
    step3MonadWait: "개인 키 서명 완료 대기 중",
    tpsDomestic: "국내 TPS",
    tpsOverseas: "해외 TPS",
    tpsLocationSetup: "위치 설정",
    candidatesRegisteredDesc: "등록된 후보자 수",
    confirmAndDeploy: "확인 및 배포",
    locationGuideTitle: "위치 가이드",
    locationGuideDesc: "TPS 지역 유형(국내 또는 해외)을 결정하고, 화이트리스트 머클 루트를 선택한 다음 투표 시작 및 종료 시간을 설정하세요.",
    statusLabel: "상태",
    formValid: "🟢 양식 유효",
    formIncomplete: "🟡 양식 미완성",
    draftCandidatesTitle: "후보자 초안",
    noDraftCandidatesDesc: "초안에 후보자가 아직 없습니다. 위의 프리셋에서 가져오거나 왼쪽 패널에서 수동으로 새 후보자를 추가하십시오.",
    partyLabel: "정당",
    pemilihLabel: "유권자",
    selectMerkleRootLabel: "DPT 머클 루트 선택 *",
    noMerkleRootAlert: "⚠️ 로컬 시스템에 생성된 머클 루트가 없습니다. 먼저 DPT \"데이터 입력\"을 수행하세요.",
    tpsDeploySuccessSub: "TPS가 Monad Testnet에 영구적으로 등록되었습니다",
    merkleRootDptLabel: "DPT 머클 루트",
    targetTpsRegionLabel: "대상 TPS 지역",
    fullTpsAddressLabel: "TPS 상세 주소",
    votingScheduleLabel: "투표 일정",
    maxVoterCapacityLabel: "최대 유권자 정원 (DPT)",
    transactionHashLabel: "트랜잭션 해시 (Monad Tx)",
    blockNumberLabel: "블록 번호",
    registeredElectionCandidatesLabel: "등록된 선거 후보",
    domesticText: "국내",
    overseasText: "해외",
    votersUnit: "유권자",
    copied: "복사됨!",
    closeTooltip: "닫기 및 돌아가기",
    verify2faAndDeploy: "2FA 인증 및 배포",
    securityVerification: "보안 인증 (2FA)",
    otpHint: "새 TPS 생성을 승인하려면 Google Authenticator 앱의 6자리 OTP 코드를 입력하세요.",
    cancelBtn: "취소",
    verifyBtn: "인증",
    otpRequired: "6자리 OTP 코드를 입력하세요.",
    otpMismatch: "OTP 코드가 일치하지 않습니다.",
    errorOccurred: "오류가 발생했습니다.",
    deploySuccessful: "배포 완료",
  },
  zh: {
    merkleRootSelected: "已选择默克尔根 (Merkle Root Selected)",
    merkleRootDesc: "* 区域已根据所选默克尔根锁定。如需更改区域，请修改上方的默克尔根选择。",
    province: "省份",
    city: "城市/区县",
    district: "街道/乡镇",
    village: "社区/村庄",
    country: "国家",
    embassy: "使领馆",
    locationDetail: "详细位置",
    tpsNumber: "TPS 编号",
    registeredVoters: "已登记选民",
    registeredVotersLabel: "已登记选民人数 (DPT) *",
    registeredVotersDesc: "DPT 中拥有投票权的已登记选民人数。用于计算仪表板中的投票参与率。",
    candidateTypeIndividu: "👤 个人候选人",
    candidateTypeParty: "🚩 政党",
    fullNameParty: "政党全称 *",
    fullNamePartyExample: "例如：民主党",
    acronymNumberLabel: "缩写 / 选票序号 *",
    acronymNumberExample: "例如：民调 [3号]",
    ipfsHint: "ipfs://Qm... (如果没有数码照片请留空)",
    partyVoteDesc: "政党标志投票说明...",
    candidateProfileDesc: "写下候选人简介或愿景/使命的简短描述...",
    selectMerkleRootPlaceholder: "-- 选择默克尔根 (位置) --",
    selectCountryPlaceholder: "-- 选择国家 --",
    selectEmbassyPlaceholder: "-- 选择使领馆 --",
    customCountryPlaceholder: "例如：德国、法国、埃及",
    customEmbassyPlaceholder: "例如：柏林大使馆、法兰克福领事馆",
    deployingTpsTitle: "正在注册 TPS",
    deployingTpsDesc: "注册交易正在发送到 Monad Testnet 区块链...",
    step1AuthTitle: "第 1 步：2FA 身份验证",
    step1AuthOk: "2FA 身份验证有效并已批准",
    step1AuthLoading: "正在验证安全 2FA 令牌...",
    step2SignTitle: "第 2 步：私钥签名验证请求",
    step2SignOk: "私钥已验证并批准",
    step2SignLoading: "等待来自 KPU 钱包 of 私钥签名...",
    step2SignWait: "等待 2FA 身份验证完成",
    step3MonadTitle: "第 3 步：向区块链发送默克尔 data",
    step3MonadOk: "默克尔数据成功确认",
    step3MonadLoading: "正在将默克尔数据传播 to Monad Testnet...",
    step3MonadWait: "等待私钥签名完成",
    tpsDomestic: "国内 TPS",
    tpsOverseas: "海外 TPS",
    tpsLocationSetup: "设定位置",
    candidatesRegisteredDesc: "已登记候选人",
    confirmAndDeploy: "确认并部署",
    locationGuideTitle: "位置指南",
    locationGuideDesc: "确定 TPS 地区类型（国内或国外），选择白名单默克尔根，然后设置投票的开始和结束时间。",
    statusLabel: "状态",
    formValid: "🟢 表单有效",
    formIncomplete: "🟡 表单未完成",
    draftCandidatesTitle: "候选人草稿",
    noDraftCandidatesDesc: "草稿中尚无候选人。请从上方预设导入或在左侧面板中手动添加新候选人。",
    partyLabel: "政党",
    pemilihLabel: "选民",
    selectMerkleRootLabel: "选择 DPT 默克尔根 *",
    noMerkleRootAlert: "⚠️ 本地系统中尚未创建默克尔根。请先进行 DPT \"输入数据\"。",
    tpsDeploySuccessSub: "您的 TPS 已永久注册在 Monad Testnet 上",
    merkleRootDptLabel: "DPT 默克尔根",
    targetTpsRegionLabel: "目标 TPS 区域",
    fullTpsAddressLabel: "TPS 详细地址",
    votingScheduleLabel: "投票日程",
    maxVoterCapacityLabel: "最大选民容量 (DPT)",
    transactionHashLabel: "交易哈希 (Monad Tx)",
    blockNumberLabel: "区块编号",
    registeredElectionCandidatesLabel: "已登记选举候选人",
    domesticText: "国内",
    overseasText: "海外",
    votersUnit: "选民",
    copied: "已复制!",
    closeTooltip: "关闭并返回",
    verify2faAndDeploy: "验证 2FA 并部署",
    securityVerification: "安全验证 (2FA)",
    otpHint: "输入您 Google Authenticator 应用程序中的 6 位 OTP 代码，以授权创建新 TPS。",
    cancelBtn: "取消",
    verifyBtn: "验证",
    otpRequired: "请输入 6 位 OTP 代码。",
    otpMismatch: "OTP 代码不匹配。",
    errorOccurred: "发生错误。",
    deploySuccessful: "部署成功",
  },
  ar: {
    merkleRootSelected: "تم اختيار جذر ميركل (Merkle Root Selected)",
    merkleRootDesc: "* تم قفل المنطقة بناءً على بيانات جذر ميركل المحدد. لتغيير المنطقة، قم بتعديل اختيار جذر ميركل أعلاه.",
    province: "المحافظة",
    city: "المدينة/المنطقة",
    district: "المنطقة الفرعية",
    village: "القرية/الحي",
    country: "الدولة",
    embassy: "السفارة/القنصلية",
    locationDetail: "تفاصيل الموقع",
    tpsNumber: "رقم TPS",
    registeredVoters: "الناخبين المسجلين",
    registeredVotersLabel: "عدد الناخبين المسجلين (DPT) *",
    registeredVotersDesc: "عدد الناخبين المسجلين في DPT والذين لهم حق التصويت. يستخدم لحساب معدل المشاركة في لوحة القيادة.",
    candidateTypeIndividu: "👤 مرشح فردي",
    candidateTypeParty: "🚩 حزب سياسي",
    fullNameParty: "الاسم الكامل للحزب *",
    fullNamePartyExample: "مثال: الحزب الديمقراطي",
    acronymNumberLabel: "الاسم المختصر / رقم الاقتراع *",
    acronymNumberExample: "مثال: الحزب [رقم 3]",
    ipfsHint: "ipfs://Qm... (اتركه فارغًا إذا لم تكن هناك صورة رقمية)",
    partyVoteDesc: "وصف للتصويت على رمز الحزب السياسي...",
    candidateProfileDesc: "اكتب وصفًا قصيرًا لملف المرشح أو الرؤية/المهمة...",
    selectMerkleRootPlaceholder: "-- اختر جذر ميركل (الموقع) --",
    selectCountryPlaceholder: "-- اختر الدولة --",
    selectEmbassyPlaceholder: "-- اختر السفارة/القنصلية --",
    customCountryPlaceholder: "مثال: ألمانيا، فرنسا، مصر",
    customEmbassyPlaceholder: "مثال: السفارة في برلين، القنصلية في فرانكفورت",
    deployingTpsTitle: "جاري تسجيل TPS",
    deployingTpsDesc: "يتم إرسال معاملة التسجيل إلى سلسلة بلوكشين Monad Testnet...",
    step1AuthTitle: "الخطوة 1: مصادقة 2FA",
    step1AuthOk: "مصادقة 2FA صالحة ومعتمدة",
    step1AuthLoading: "جاري التحقق من رمز أمان 2FA...",
    step2SignTitle: "الخطوة 2: طلب التحقق من توقيع المفتاح الخاص",
    step2SignOk: "تم التحقق من المفتاح الخاص والموافقة عليه",
    step2SignLoading: "في انتظار توقيع المفتاح الخاص من محفظة KPU...",
    step2SignWait: "في انتظار اكتمال مصادقة 2FA",
    step3MonadTitle: "الخطوة 3: إرسال بيانات ميركل إلى البلوكشين",
    step3MonadOk: "تم تأكيد بيانات ميركل بنجاح",
    step3MonadLoading: "جاري نشر بيانات ميركل إلى Monad Testnet...",
    step3MonadWait: "في انتظار اكتمال توقيع المفتاح الخاص",
    tpsDomestic: "TPS داخل الدولة",
    tpsOverseas: "TPS خارج الدولة",
    tpsLocationSetup: "تحديد الموقع",
    candidatesRegisteredDesc: "المرشحين المسجلين",
    confirmAndDeploy: "تأكيد ونشر",
    locationGuideTitle: "دليل الموقع",
    locationGuideDesc: "حدد نوع منطقة TPS (داخلية أو خارجية)، واختر جذر ميركل للقائمة البيضاء، ثم اضبط أوقات بدء وانتهاء التصويت.",
    statusLabel: "الحالة",
    formValid: "🟢 النموذج صالح",
    formIncomplete: "🟡 النموذج غير مكتمل",
    draftCandidatesTitle: "مسودة المرشحين",
    noDraftCandidatesDesc: "لا يوجد مرشحون في مسودة بعد. قم بالاستيراد من القالب الجاهز أعلاه أو أضف مرشحًا جديدًا يدويًا في اللوحة اليسرى.",
    partyLabel: "الحزب",
    pemilihLabel: "ناخب",
    selectMerkleRootLabel: "اختر جذر ميركل لـ DPT *",
    noMerkleRootAlert: "⚠️ لم يتم إنشاء جذر ميركل في النظام المحلي. يرجى إجراء \"إدخال البيانات\" لـ DPT أولاً.",
    tpsDeploySuccessSub: "تم تسجيل TPS الخاص بك بشكل دائم على Monad Testnet",
    merkleRootDptLabel: "جذر ميركل DPT",
    targetTpsRegionLabel: "منطقة TPS المستهدفة",
    fullTpsAddressLabel: "عنوان TPS الكامل",
    votingScheduleLabel: "جدول التصويت",
    maxVoterCapacityLabel: "الحد الأقصى لسعة الناخبين (DPT)",
    transactionHashLabel: "هاش المعاملة (Monad Tx)",
    blockNumberLabel: "رقم الكتلة",
    registeredElectionCandidatesLabel: "المرشحون المسجلون للانتخابات",
    domesticText: "داخل الدولة",
    overseasText: "خارج الدولة",
    votersUnit: "ناخب",
    copied: "نسخ!",
    closeTooltip: "إغلاق والرجوع",
    verify2faAndDeploy: "التحقق من 2FA والنشر",
    securityVerification: "التحقق الأمني (2FA)",
    otpHint: "أدخل رمز OTP المكون من 6 أرقام من تطبيق Google Authenticator لتفويض إنشاء TPS الجديد.",
    cancelBtn: "إلغاء",
    verifyBtn: "تحقق",
    otpRequired: "يرجى إدخال رمز OTP المكون من 6 أرقام.",
    otpMismatch: "رمز OTP غير متطابق.",
    errorOccurred: "حدث خطأ.",
    deploySuccessful: "تم النشر بنجاح",
  }
};

export default function RegisterTPS() {
  const { t, language } = useLanguage();
  const regT = localTranslationsRegister[language] || localTranslationsRegister.en;
  const [selectedRootMetadata, setSelectedRootMetadata] = useState<any | null>(null);

  const account = useActiveAccount();

  const [tpsData, setTpsData] = useState(EMPTY_TPS);
  const [candidates, setCandidates] = useState<CandidateInput[]>([]);
  const [currentCandidate, setCurrentCandidate] = useState<CandidateInput>(EMPTY_CANDIDATE);
  const [detailTPS, setDetailTPS] = useState("");
  const [tpsType, setTpsType] = useState<'DOMESTIC' | 'OVERSEAS' | null>(null);
  const [country, setCountry] = useState("");
  const [embassy, setEmbassy] = useState("");
  const [selectedOverseasCountry, setSelectedOverseasCountry] = useState("");
  const [selectedOverseasEmbassy, setSelectedOverseasEmbassy] = useState("");
  const [isCustomCountry, setIsCustomCountry] = useState(false);
  const [isCustomEmbassy, setIsCustomEmbassy] = useState(false);
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);
  const [legislativeInputType, setLegislativeInputType] = useState<'PARTY' | 'CANDIDATE'>('CANDIDATE');
  const [nomorTpsAdmin, setNomorTpsAdmin] = useState("");
  const [existingTpsList, setExistingTpsList] = useState<{ provinsi: string, kotaDesa: string }[]>([]);
  const [loadTrigger, setLoadTrigger] = useState(0);

  const [provinces, setProvinces] = useState<Province[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [districts, setDistricts] = useState<District[]>([]);
  const [villages, setVillages] = useState<Village[]>([]);

  const [selectedProvinceId, setSelectedProvinceId] = useState("");
  const [selectedCityId, setSelectedCityId] = useState("");
  const [selectedDistrictId, setSelectedDistrictId] = useState("");
  const [selectedVillageName, setSelectedVillageName] = useState("");
  const [selectedDistrictName, setSelectedDistrictName] = useState("");
  const [selectedCityName, setSelectedCityName] = useState("");

  const [isLoadingProvinces, setIsLoadingProvinces] = useState(false);
  const [isLoadingCities, setIsLoadingCities] = useState(false);
  const [isLoadingDistricts, setIsLoadingDistricts] = useState(false);
  const [isLoadingVillages, setIsLoadingVillages] = useState(false);

  const [storedTemplates, setStoredTemplates] = useState<{ id: string, name: string, candidates: CandidateInput[] }[]>([]);
  const [boothWallet, setBoothWallet] = useState<BoothWallet | null>(null);
  const [boothWalletConfirmed, setBoothWalletConfirmed] = useState(false);
  // true when address was restored from localStorage (no private key available)
  const [boothWalletRestoredFromStorage, setBoothWalletRestoredFromStorage] = useState(false);
  /** Metadata of the last .env download for the selected TPS (persisted to localStorage) */
  const [boothWalletDownloadMeta, setBoothWalletDownloadMeta] = useState<DownloadMeta | null>(null);

  /** localStorage key for relayer address per TPS */
  const relayerStorageKey = (uniqueCode: string) => `relayerAddr_${uniqueCode}`;
  /** localStorage key for relayer download metadata per TPS */
  const relayerMetaStorageKey = (uniqueCode: string) => `relayerMeta_${uniqueCode}`;

  /** Called when address is generated and .env downloaded — persists address + metadata to localStorage */
  const handleAddressGenerated = (address: string) => {
    const uniqueCode = selectedRootMetadata?.uniqueCode;
    const fileName = `booth-wallet-${address.slice(0, 8)}.env`;
    const meta: DownloadMeta = {
      downloadedAt: new Date().toISOString(),
      fileName,
    };
    if (uniqueCode) {
      localStorage.setItem(relayerStorageKey(uniqueCode), address);
      localStorage.setItem(relayerMetaStorageKey(uniqueCode), JSON.stringify(meta));
    }
    setBoothWalletDownloadMeta(meta);
    setTpsData(prev => ({ ...prev, relayerAddress: address }));
    setBoothWalletRestoredFromStorage(false);
  };

  /** Called when user wants to regenerate (clears stored address + metadata) */
  const handleClearRestoredWallet = () => {
    const uniqueCode = selectedRootMetadata?.uniqueCode;
    if (uniqueCode) {
      localStorage.removeItem(relayerStorageKey(uniqueCode));
      localStorage.removeItem(relayerMetaStorageKey(uniqueCode));
    }
    setBoothWallet(null);
    setBoothWalletConfirmed(false);
    setBoothWalletRestoredFromStorage(false);
    setBoothWalletDownloadMeta(null);
    setTpsData(prev => ({ ...prev, relayerAddress: '' }));
  };

  // 2FA States
  const [is2faVerified, setIs2faVerified] = useState(false);
  const [is2faEnabled, setIs2faEnabled] = useState(false);
  const [show2faModal, setShow2faModal] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpError, setOtpError] = useState('');

  // Network state (read from localStorage, synced with networkChanged event)
  const [activeNetwork, setActiveNetwork] = useState<'mainnet' | 'testnet'>('testnet');
  useEffect(() => {
    const getNet = () => 'testnet' as const;
    setActiveNetwork(getNet());
    const handler = () => setActiveNetwork(getNet());
    window.addEventListener('networkChanged', handler);
    return () => window.removeEventListener('networkChanged', handler);
  }, []);

  // Backend Deploy States
  const [isDeploying, setIsDeploying] = useState(false);
  const [deployError, setDeployError] = useState('');
  const [deployStep, setDeployStep] = useState(1);
  const [deployPhase, setDeployPhase] = useState<'idle' | 'deploying' | 'check-gif' | 'success-details'>('idle');
  const [deployedTpsInfo, setDeployedTpsInfo] = useState<any | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [candidatesOpen, setCandidatesOpen] = useState(false);

  const handleCopyText = (text: string, fieldName: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(null), 2000);
  };

  useEffect(() => {
    // Periksa status 2FA
    fetch('/api/admin/2fa/status')
      .then(r => r.json())
      .then(data => {
        if (data.success) {
          setIs2faEnabled(data.enabled);
        }
      })
      .catch(err => console.error("Gagal memeriksa status 2FA", err));
  }, []);

  // Reset status verifikasi 2FA jika pengguna keluar dari halaman akhir (Step 3)
  useEffect(() => {
    if (currentStep !== 3) {
      setIs2faVerified(false);
      setOtpCode('');
      setOtpError('');
    }
  }, [currentStep]);

  const [storedMerkleRoots, setStoredMerkleRoots] = useState<any[]>([]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const roots = JSON.parse(localStorage.getItem("generatedMerkleRoots") || "[]");
        setStoredMerkleRoots(roots);
      } catch (e) {
        console.error("Gagal memuat generatedMerkleRoots", e);
      }
    }
  }, []);

  const handleSelectMerkleRoot = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selectedRoot = e.target.value;
    if (!selectedRoot) {
      setTpsData(EMPTY_TPS);
      setNomorTpsAdmin("");
      setSelectedRootMetadata(null);
      setBoothWallet(null);
      setBoothWalletConfirmed(false);
      setBoothWalletRestoredFromStorage(false);
      return;
    }
    const found = storedMerkleRoots.find(r => r.merkleRoot === selectedRoot);
    if (found) {
      setSelectedRootMetadata(found);
      setTpsData(prev => ({
        ...prev,
        merkleRoot: found.merkleRoot,
        provinsi: found.locationType === 'DOMESTIC' ? found.province : found.overseasCountry,
        kotaDesa: found.locationType === 'DOMESTIC' ? found.village : found.overseasEmbassy,
        registeredVoters: String(found.registeredVoters),
      }));
      setTpsType(found.locationType);

      if (found.locationType === 'DOMESTIC') {
        setSelectedProvinceId("");
        setSelectedCityName(found.city);
        setSelectedDistrictName(found.district);
        setSelectedVillageName(found.village);
        setTpsData(prev => ({
          ...prev,
          alamatLengkap: `Kel. ${found.village}, Kec. ${found.district}, Kab/Kota ${found.city}, Prov. ${found.province}`
        }));
      } else {
        setCountry(found.overseasCountry);
        setEmbassy(found.overseasEmbassy);
        setTpsData(prev => ({
          ...prev,
          alamatLengkap: `${found.overseasEmbassy}, ${found.overseasCountry}`
        }));
      }
      setNomorTpsAdmin(String(found.tpsId));

      // Restore relayer address + download metadata from localStorage if previously generated
      const savedAddr = localStorage.getItem(relayerStorageKey(found.uniqueCode));
      if (savedAddr) {
        setBoothWallet({ address: savedAddr, privateKey: '' });
        setBoothWalletConfirmed(true);
        setBoothWalletRestoredFromStorage(true);
        setTpsData(prev => ({ ...prev, relayerAddress: savedAddr }));
        // Restore download metadata (timestamp + filename)
        try {
          const rawMeta = localStorage.getItem(relayerMetaStorageKey(found.uniqueCode));
          setBoothWalletDownloadMeta(rawMeta ? JSON.parse(rawMeta) : null);
        } catch {
          setBoothWalletDownloadMeta(null);
        }
      } else {
        // No saved address for this TPS — reset wallet state
        setBoothWallet(null);
        setBoothWalletConfirmed(false);
        setBoothWalletRestoredFromStorage(false);
        setBoothWalletDownloadMeta(null);
        setTpsData(prev => ({ ...prev, relayerAddress: '' }));
      }
    }
  };

  const handleBackendDeploy = async () => {
    setIsDeploying(true);
    setDeployStep(1);
    setDeployError('');
    setDeployPhase('deploying');
    setCandidatesOpen(false);

    // Step 2: Signature Validation starts after 1.5s
    const step2Timer = setTimeout(() => {
      setDeployStep(2);
    }, 1500);

    try {
      if (!account) {
        throw new Error(
          language === 'id' 
            ? 'Dompet KPU belum terhubung! Silakan hubungkan dompet KPU di sidebar terlebih dahulu.' 
            : 'KPU Wallet not connected! Please connect the KPU wallet in the sidebar first.'
        );
      }

      const startUnix = Math.floor(new Date(tpsData.startTime).getTime() / 1000);
      const endUnix = Math.floor(new Date(tpsData.endTime).getTime() / 1000);

      if (endUnix <= startUnix) {
        const errMsgs: Record<string, string> = {
          id: "Waktu selesai harus setelah waktu mulai!",
          ms: "Waktu tamat mesti selepas waktu mula!",
          en: "End time must be after start time!",
          ko: "종료 시간은 시작 시간 setelah waktu mulai!",
          zh: "结束时间必须在开始时间之后！",
          ar: "يجب أن يكون waktu selesai harus setelah waktu mulai!"
        };
        throw new Error(errMsgs[language] || errMsgs.en);
      }

      // startTime tidak boleh di masa lalu (harus setelah atau sama dengan waktu sekarang)
      const nowUnix = Math.floor(Date.now() / 1000);
      if (startUnix < nowUnix) {
        const minsAgo = Math.round((nowUnix - startUnix) / 60);
        const errMsgs: Record<string, string> = {
          id: `Waktu mulai TPS sudah lewat (${minsAgo} menit yang lalu)! Waktu mulai tidak boleh di masa lalu. Silakan ubah waktu mulai.`,
          ms: `Waktu mula TPS sudah berlalu! Waktu mula tidak boleh di masa lalu.`,
          en: `TPS start time is in the past (${minsAgo} minutes ago)! Start time cannot be in the past. Please update the start time.`,
          ko: `TPS 시작 시간이 과거입니다! 시작 시간은 과거일 수 없습니다.`,
          zh: `TPS开始时间已过期！开始时间不能为过去时间。`,
          ar: `وقت بدء TPS في الماضي! لا يمكن أن يكون وقت البدء في الماضي.`,
        };
        throw new Error(errMsgs[language] || errMsgs.en);
      }

      // Kontrak mensyaratkan durasi minimal 1 jam (MIN_TPS_DURATION = 3600 detik)
      const duration = endUnix - startUnix;
      if (duration < 3600) {
        const errMsgs: Record<string, string> = {
          id: `Durasi waktu TPS terlalu singkat! Minimal 1 jam (saat ini: ${Math.round(duration / 60)} menit). Kontrak blockchain akan menolak transaksi ini.`,
          ms: `Tempoh masa TPS terlalu singkat! Minimum 1 jam (kini: ${Math.round(duration / 60)} minit). Kontrak blockchain akan menolak transaksi ini.`,
          en: `TPS duration is too short! Minimum 1 hour (currently: ${Math.round(duration / 60)} minutes). The blockchain contract will reject this transaction.`,
          ko: `TPS 기간이 너무 짧습니다! 최소 1시간 (현재: ${Math.round(duration / 60)}분). 블록체인 계약이 이 거래를 거부합니다.`,
          zh: `TPS持续时间太短！最少1小时（当前：${Math.round(duration / 60)}分钟）。区块链合约将拒绝此交易。`,
          ar: `مدة TPS قصيرة جداً! الحد الأدنى ساعة واحدة (الحالي: ${Math.round(duration / 60)} دقيقة). سيرفض عقد البلوكشين هذه المعاملة.`
        };
        throw new Error(errMsgs[language] || errMsgs.en);
      }

      const uniqueCode = selectedRootMetadata?.uniqueCode;
      if (!uniqueCode) {
        throw new Error('Kode unik TPS tidak ditemukan dalam data whitelist. Silakan generate ulang whitelist dari halaman Input Data.');
      }

      // 1. Prepare contract call
      const transaction = prepareContractCall({
        contract: votingContract,
        method: "createTPSWithCandidates",
        params: [
          tpsData.merkleRoot as `0x${string}`,
          uniqueCode,
          tpsData.provinsi,
          tpsData.kotaDesa,
          `[${uniqueCode}] ${tpsData.alamatLengkap}`,
          BigInt(startUnix),
          BigInt(endUnix),
          BigInt(parseInt(tpsData.registeredVoters, 10) || 0),
          candidates.map(c => ({
            firstName: c.firstName,
            lastName: c.lastName,
            description: c.description,
            photoIPFS: c.photoIPFS,
            cType: c.cType,
          })),
          tpsData.relayerAddress.split(",")
            .map(r => r.trim())
            .filter(Boolean),
        ],
        // Gas di-estimasi otomatis oleh ThirdWeb/wallet (tidak di-hardcode)
        // agar wallet menampilkan biaya yang akurat dan tidak OOG
      });

      // 2. Send transaction on client side (opens wallet popup)
      const txResult = await sendTransaction({
        transaction,
        account
      });

      // 2.1 Once wallet signature is confirmed, go to Step 3 (sending/mining)
      setDeployStep(3);

      // 2.2 Wait for transaction receipt
      const receipt = await waitForReceipt({
        client: votingContract.client,
        chain: votingContract.chain,
        transactionHash: txResult.transactionHash
      });

      // 2.3 Cek apakah transaksi benar-benar sukses (status=1) atau di-revert (status=0)
      // ThirdWeb receipt.status: 'success' | 'reverted'
      if ((receipt as any).status === 'reverted' || (receipt as any).status === 0) {
        const revertMsgs: Record<string, string> = {
          id: `Transaksi ditolak oleh kontrak blockchain! TxHash: ${txResult.transactionHash}. Kemungkinan penyebab: (1) durasi kurang dari 1 jam, (2) gas habis, (3) merkle root sudah terdaftar, atau (4) wallet bukan admin kontrak.`,
          en: `Transaction was reverted by the blockchain contract! TxHash: ${txResult.transactionHash}. Possible causes: (1) duration less than 1 hour, (2) out of gas, (3) merkle root already registered, or (4) wallet is not the contract admin.`,
          ms: `Transaksi ditolak oleh kontrak blockchain! TxHash: ${txResult.transactionHash}.`,
        };
        throw new Error(revertMsgs[language] || revertMsgs.en);
      }

      // 3. Parse receipt logs for TPSCreated event
      let assignedTpsId: number | null = null;
      try {
        const iface = new ethers.Interface(VOTING_ABI);
        for (const log of receipt.logs) {
          try {
            const parsed = iface.parseLog({
              topics: Array.from(log.topics),
              data: log.data
            });
            if (parsed?.name === 'TPSCreated') {
              assignedTpsId = Number(parsed.args[0]);
              break;
            }
          } catch {
            // skip
          }
        }
      } catch (parseErr) {
        console.warn('Gagal parse event TPSCreated dari receipt:', parseErr);
      }

      clearTimeout(step2Timer);
      setDeployStep(4); // Completed!
      // Wait a brief moment to let user see all steps are done
      await new Promise(r => setTimeout(r, 700));

      // Save deployed TPS info dengan uniqueCode dari whitelist metadata
      setDeployedTpsInfo({
        tpsId: assignedTpsId != null ? String(assignedTpsId) : (nomorTpsAdmin || "1"),
        uniqueCode: uniqueCode,
        tpsType: tpsType || 'DOMESTIC',
        merkleRoot: tpsData.merkleRoot,
        provinsi: tpsData.provinsi,
        kotaDesa: tpsData.kotaDesa,
        alamatLengkap: `[${uniqueCode}] ${tpsData.alamatLengkap}`,
        startTime: tpsData.startTime,
        endTime: tpsData.endTime,
        registeredVoters: tpsData.registeredVoters,
        relayerAddress: tpsData.relayerAddress,
        candidates: [...candidates],
        txHash: receipt.transactionHash || "0x...",
        blockNumber: Number(receipt.blockNumber) || 0
      });

      // Show check.gif inside the card
      setDeployPhase('check-gif');

      try {
        const deployedRoot = tpsData.merkleRoot;
        const roots = JSON.parse(localStorage.getItem("generatedMerkleRoots") || "[]");
        const remainingRoots = roots.filter((r: any) => r.merkleRoot !== deployedRoot);
        localStorage.setItem("generatedMerkleRoots", JSON.stringify(remainingRoots));
        setStoredMerkleRoots(remainingRoots);
      } catch (e) {
        console.error("Gagal menghapus Merkle Root yang sudah di-deploy dari local storage:", e);
      }

      // Clear stored relayer address + download metadata for this TPS (auto-cleanup after blockchain submission)
      try {
        const deployedUniqueCode = selectedRootMetadata?.uniqueCode;
        if (deployedUniqueCode) {
          localStorage.removeItem(relayerStorageKey(deployedUniqueCode));
          localStorage.removeItem(relayerMetaStorageKey(deployedUniqueCode));
        }
      } catch (e) {
        console.error("Gagal menghapus relayer address dari local storage:", e);
      }


      // Clear forms
      setCandidates([]);
      setTpsData(EMPTY_TPS);
      setSelectedRootMetadata(null);
      setBoothWallet(null);
      setBoothWalletConfirmed(false);
      setBoothWalletRestoredFromStorage(false);
      setBoothWalletDownloadMeta(null);
      setLoadTrigger(prev => prev + 1);
      setCurrentCandidate(EMPTY_CANDIDATE);
      setSelectedProvinceId("");
      setCities([]);
      setCountry("");
      setEmbassy("");
      setIs2faVerified(false);

      // After gif plays, transition to success details
      await new Promise(r => setTimeout(r, 2200));
      setDeployPhase('success-details');
      setIsDeploying(false);
    } catch (err: any) {
      setDeployError(err.message || 'Terjadi kesalahan saat memproses deploy.');
      setDeployPhase('idle');
      setIsDeploying(false);
    } finally {
      clearTimeout(step2Timer);
    }
  };

  const handleVerifyOTP = async () => {
    setOtpError('');
    if (!otpCode || otpCode.length !== 6) {
      setOtpError(regT.otpRequired);
      return;
    }
    try {
      const res = await fetch('/api/admin/2fa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify', token: otpCode })
      });
      const data = await res.json();
      if (data.success) {
        setIs2faVerified(true);
        setShow2faModal(false);
        setOtpError('');
        
        // Mulai proses deploy langsung setelah 2FA berhasil
        setTimeout(() => {
          handleBackendDeploy();
        }, 100);
      } else {
        setOtpError(data.message || regT.otpMismatch);
      }
    } catch (err: any) {
      setOtpError(err.message || regT.errorOccurred);
    }
  };

  useEffect(() => {
    const st = localStorage.getItem("tps_candidate_templates");
    if (st) {
      try {
        setStoredTemplates(JSON.parse(st));
      } catch (e) {
        console.error(e);
      }
    } else {
      setStoredTemplates(DEFAULT_PRESETS);
      localStorage.setItem("tps_candidate_templates", JSON.stringify(DEFAULT_PRESETS));
    }
  }, [loadTrigger]);

  const handleLoadTemplate = (tplId: string) => {
    if (!tplId) return;
    const found = storedTemplates.find(t => t.id === tplId);
    if (found) {
      const overwriteMsg: Record<string, string> = {
        id: "Timpa kandidat yang ada dengan isi template ini?",
        ms: "Tindih calon sedia ada dengan kandungan templat ini?",
        en: "Overwrite existing candidates with the contents of this template?",
        ko: "기존 후보를 이 템플릿의 내용으로 덮어쓰시겠습니까?",
        zh: "用此模板的内容覆盖现有候选人吗？",
        ar: "هل تريد استبدال المرشحين الحاليين بمحتويات هذا القالب؟"
      };
      if (candidates.length > 0 && !confirm(overwriteMsg[language] || overwriteMsg.en)) return;
      setCandidates(found.candidates.map(c => ({ ...c })));
    }
  };

  useEffect(() => {
    setIsLoadingProvinces(true);
    fetch("https://www.emsifa.com/api-wilayah-indonesia/api/provinces.json")
      .then(r => r.json()).then(setProvinces).catch(() => setProvinces([]))
      .finally(() => setIsLoadingProvinces(false));
  }, []);

  useEffect(() => {
    if (!selectedProvinceId) { setCities([]); setDistricts([]); setVillages([]); return; }
    setIsLoadingCities(true);
    setCities([]); setDistricts([]); setVillages([]);
    setSelectedCityId(""); setSelectedDistrictId("");
    setSelectedVillageName(""); setSelectedDistrictName("");
    setTpsData(prev => ({ ...prev, kotaDesa: "" }));
    fetch(`https://www.emsifa.com/api-wilayah-indonesia/api/regencies/${selectedProvinceId}.json`)
      .then(r => r.json()).then(setCities).catch(() => setCities([]))
      .finally(() => setIsLoadingCities(false));
  }, [selectedProvinceId]);

  useEffect(() => {
    if (!selectedCityId) { setDistricts([]); setVillages([]); return; }
    setIsLoadingDistricts(true);
    setDistricts([]); setVillages([]);
    setSelectedDistrictId(""); setSelectedVillageName(""); setSelectedDistrictName("");
    fetch(`https://www.emsifa.com/api-wilayah-indonesia/api/districts/${selectedCityId}.json`)
      .then(r => r.json()).then(setDistricts).catch(() => setDistricts([]))
      .finally(() => setIsLoadingDistricts(false));
  }, [selectedCityId]);

  useEffect(() => {
    if (!selectedDistrictId) { setVillages([]); return; }
    setIsLoadingVillages(true);
    setVillages([]); setSelectedVillageName("");
    fetch(`https://www.emsifa.com/api-wilayah-indonesia/api/villages/${selectedDistrictId}.json`)
      .then(r => r.json()).then(setVillages).catch(() => setVillages([]))
      .finally(() => setIsLoadingVillages(false));
  }, [selectedDistrictId]);

  useEffect(() => {
    async function loadExistingTps() {
      try {
        const count = await readContract({
          contract: votingContract,
          method: "getTpsCount",
          params: [],
        });

        const numericCount = Number(count);
        if (numericCount === 0) {
          setExistingTpsList([]);
          return;
        }

        const fetchPromises = Array.from({ length: numericCount }, (_, i) =>
          readContract({
            contract: votingContract,
            method: "tpsEvents",
            params: [BigInt(i + 1)],
          }).catch(() => null)
        );

        const results = await Promise.all(fetchPromises);

        const validRegions = results
          .filter(Boolean)
          .map(r => ({
            provinsi: String((r as any)[2] ?? "").toLowerCase().trim(),
            kotaDesa: String((r as any)[3] ?? "").toLowerCase().trim(),
          }));

        setExistingTpsList(validRegions);
      } catch (err) {
        console.error("Gagal memuat cache wilayah TPS:", err);
      }
    }

    loadExistingTps();
  }, [loadTrigger]);

  useEffect(() => {
    if (!tpsData.provinsi || !tpsData.kotaDesa) return;

    const currentProv = tpsData.provinsi.toLowerCase().trim();
    const currentKota = tpsData.kotaDesa.toLowerCase().trim();

    const matchedCount = existingTpsList.filter(t =>
      t.provinsi === currentProv &&
      t.kotaDesa === currentKota
    ).length;

    setNomorTpsAdmin(String(matchedCount + 1));
  }, [tpsData.provinsi, tpsData.kotaDesa, existingTpsList]);

  useEffect(() => {
    if (tpsType === 'DOMESTIC') {
      const parts = [
        detailTPS.trim() ? detailTPS.trim() : "",
        selectedVillageName ? `Kel. ${selectedVillageName}` : "",
        selectedDistrictName ? `Kec. ${selectedDistrictName}` : "",
        selectedCityName ? `Kab/Kota ${selectedCityName}` : "",
      ].filter(Boolean);
      setTpsData(prev => ({ ...prev, alamatLengkap: parts.join(", ") }));
    } else if (tpsType === 'OVERSEAS') {
      setTpsData(prev => ({
        ...prev,
        provinsi: country.trim(),
        kotaDesa: embassy.trim(),
        alamatLengkap: detailTPS.trim()
      }));
    }
  }, [detailTPS, selectedVillageName, selectedDistrictName, selectedCityName, country, embassy, tpsType]);

  const handleTpsChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setTpsData({ ...tpsData, [e.target.name]: e.target.value });
  };

  const addCandidateToDraft = () => {
    const isPair = [0, 5, 6, 7].includes(currentCandidate.cType);
    if (!currentCandidate.firstName.trim() || !currentCandidate.description.trim()) {
      return alert(t.nameDescRequired);
    }
    if (isPair && !currentCandidate.lastName.trim()) {
      return alert(t.viceNameRequired);
    }
    setCandidates([...candidates, currentCandidate]);
    setCurrentCandidate(EMPTY_CANDIDATE);
  };

  const removeCandidate = (index: number) => {
    setCandidates(candidates.filter((_, i) => i !== index));
  };

  const isStep1Valid = () => {
    const dpt = parseInt(tpsData.registeredVoters, 10);
    const relayers = tpsData.relayerAddress.split(",")
      .map(r => r.trim())
      .filter(Boolean);
    const allValidRelayers = relayers.length > 0 && relayers.every(r => r.startsWith("0x") && r.length === 42);

    return (
      tpsData.merkleRoot.startsWith("0x") &&
      tpsData.provinsi.trim() !== "" &&
      tpsData.kotaDesa.trim() !== "" &&
      tpsData.alamatLengkap.trim() !== "" &&
      nomorTpsAdmin.trim() !== "" &&
      tpsData.startTime !== "" &&
      tpsData.endTime !== "" &&
      !isNaN(dpt) && dpt > 0 &&
      allValidRelayers
    );
  };

  const isStep2Valid = () => {
    return candidates.length > 0;
  };

  const getCandidateCounts = () => {
    const summary: Record<number, number> = {};
    candidates.forEach(c => {
      summary[c.cType] = (summary[c.cType] || 0) + 1;
    });
    return summary;
  };

  return (
    <SidebarLayout title={t.registerTitle}>
      {}
      <AnimatePresence mode="wait">
        {deployPhase === 'idle' && (
          <motion.div
            key="form-layout"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            className="max-w-6xl mx-auto px-4 h-[calc(100vh-175px)] flex flex-col lg:flex-row gap-6 text-slate-900 dark:text-slate-100 overflow-hidden w-full"
          >

        {}
        {(deployPhase === 'idle') && (
        <div className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto pr-3 pb-6 space-y-6 scrollbar-thin">
            <AnimatePresence mode="wait">

              {}
              {currentStep === 1 && (
                <motion.div
                  key="step1"
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  {!tpsType ? (
                    <div className="flex flex-col items-center justify-center py-12">
                      <h2 className="text-2xl font-black text-slate-800 dark:text-white mb-2 text-center">{t.step1Title}</h2>
                      <p className="text-slate-500 dark:text-slate-400 text-center mb-8 font-medium text-sm">{t.useCandidatePresetDesc}</p>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-2xl">
                        {}
                        <motion.div
                          whileHover={{ y: -6, scale: 1.01 }}
                          onClick={() => setTpsType('DOMESTIC')}
                          className="group cursor-pointer relative bg-white dark:bg-[#151515] border border-slate-200 dark:border-white/5 rounded-[28px] p-8 flex flex-col items-center text-center shadow-md hover:shadow-blue-500/5 dark:hover:shadow-blue-500/10 transition-all duration-300 overflow-hidden"
                        >
                          <div className="w-16 h-16 rounded-2xl bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center text-blue-600 dark:text-blue-400 mb-5 shadow-inner transition-transform group-hover:scale-105">
                            <MapPin size={32} strokeWidth={1.5} />
                          </div>
                          <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-2">{t.domesticTps}</h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium leading-relaxed mb-4 flex-grow">
                            {t.useCandidatePresetDesc}
                          </p>
                          <span className="text-[10px] font-black tracking-wider uppercase text-blue-600 dark:text-blue-400 mt-auto flex items-center gap-1 bg-blue-50 dark:bg-blue-900/20 px-3 py-1.5 rounded-xl">
                            {t.selectSystem || "CHOOSE LOKASI ➜"}
                          </span>
                        </motion.div>

                        {}
                        <motion.div
                          whileHover={{ y: -6, scale: 1.01 }}
                          onClick={() => setTpsType('OVERSEAS')}
                          className="group cursor-pointer relative bg-white dark:bg-[#151515] border border-slate-200 dark:border-white/5 rounded-[28px] p-8 flex flex-col items-center text-center shadow-md hover:shadow-purple-500/5 dark:hover:shadow-purple-500/10 transition-all duration-300 overflow-hidden"
                        >
                          <div className="w-16 h-16 rounded-2xl bg-purple-50 dark:bg-purple-900/20 flex items-center justify-center text-purple-600 dark:text-purple-400 mb-5 shadow-inner transition-transform group-hover:scale-105">
                            <Globe size={32} strokeWidth={1.5} />
                          </div>
                          <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-2">{t.overseasTps}</h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium leading-relaxed mb-4 flex-grow">
                            {t.useCandidatePresetDesc}
                          </p>
                          <span className="text-[10px] font-black tracking-wider uppercase text-purple-600 dark:text-purple-400 mt-auto flex items-center gap-1 bg-purple-50 dark:bg-purple-900/20 px-3 py-1.5 rounded-xl">
                            {t.selectSystem || "CHOOSE LOKASI ➜"}
                          </span>
                        </motion.div>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-white dark:bg-[#151515] shadow-sm border dark:border-white/5 rounded-3xl p-4 md:p-5 relative overflow-hidden">
                      {}
                      <div className="flex items-center justify-between mb-4 pb-4 border-b dark:border-white/5">
                        <button
                          onClick={() => {
                            setTpsType(null);
                            setTpsData(EMPTY_TPS);
                            setCountry("");
                            setEmbassy("");
                            setSelectedOverseasCountry("");
                            setSelectedOverseasEmbassy("");
                            setIsCustomCountry(false);
                            setIsCustomEmbassy(false);
                          }}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 text-xs font-bold transition-all cursor-pointer border dark:border-none"
                        >
                          <ChevronLeft size={14} /> {t.backToSelection}
                        </button>
                        <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400 border dark:border-white/5 flex items-center gap-2">
                          {tpsType === 'DOMESTIC' ? (
                            <><MapPin size={12} className="text-blue-500" /> {t.domesticTps}</>
                          ) : (
                            <><Globe size={12} className="text-purple-500" /> {t.overseasTps}</>
                          )}
                        </span>
                      </div>

                      {}
                      <div className="space-y-4">
                        <div className="p-3 bg-blue-50/50 dark:bg-blue-950/10 rounded-2xl border border-blue-100 dark:border-blue-900/30">
                          <label className="block text-[10px] font-black text-blue-700 dark:text-blue-400 uppercase mb-1.5 tracking-wider">
                            {regT.selectMerkleRootLabel}
                          </label>
                          {storedMerkleRoots.filter(r => r.locationType === tpsType).length === 0 ? (
                            <div className="text-xs text-red-500 font-bold p-2 bg-red-50 dark:bg-red-950/20 rounded-xl mt-1 border border-red-200 dark:border-red-900/30">
                              {regT.noMerkleRootAlert}
                            </div>
                          ) : (
                            <select
                              value={tpsData.merkleRoot}
                              onChange={handleSelectMerkleRoot}
                              className="w-full p-2.5 rounded-xl border-none font-semibold text-xs outline-none bg-white dark:bg-[#222] dark:text-white shadow-sm cursor-pointer mt-1"
                              required
                            >
                              <option value="">{regT.selectMerkleRootPlaceholder}</option>
                              {storedMerkleRoots
                                .filter(r => r.locationType === tpsType)
                                .map((r, idx) => {
                                  const dateStr = new Date(r.createdAt).toLocaleDateString(t.language === 'id' ? 'id-ID' : 'en-US', {
                                    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
                                  });
                                  const locName = r.locationType === 'DOMESTIC'
                                    ? `${r.province}, ${r.city}, ${r.district}, ${r.village}`
                                    : `${r.overseasCountry}, ${r.overseasEmbassy}`;
                                  return (
                                    <option key={idx} value={r.merkleRoot}>
                                      {locName} | TPS #{r.tpsId} | ({dateStr})
                                    </option>
                                  );
                                })}
                            </select>
                          )}
                        </div>

                        {tpsData.merkleRoot && selectedRootMetadata ? (
                          <div className="p-4 bg-emerald-500/5 dark:bg-emerald-500/10 border border-emerald-500/20 rounded-2xl space-y-3 animate-fadeIn">
                            <div className="flex items-center gap-2">
                              <span className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0 animate-pulse mt-0.5" />
                              <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-wide">
                                {regT.merkleRootSelected}
                              </span>
                            </div>

                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-white/40 dark:bg-black/20 p-3.5 rounded-xl border dark:border-white/5">
                              {selectedRootMetadata.locationType === 'DOMESTIC' ? (
                                <>
                                  <div>
                                    <span className="block text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase">{regT.province}</span>
                                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{selectedRootMetadata.province}</span>
                                  </div>
                                  <div>
                                    <span className="block text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase">{regT.city}</span>
                                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{selectedRootMetadata.city}</span>
                                  </div>
                                  <div>
                                    <span className="block text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase">{regT.district}</span>
                                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{selectedRootMetadata.district}</span>
                                  </div>
                                  <div>
                                    <span className="block text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase">{regT.village}</span>
                                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{selectedRootMetadata.village}</span>
                                  </div>
                                </>
                              ) : (
                                <>
                                  <div className="col-span-2">
                                    <span className="block text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase">{regT.country}</span>
                                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{selectedRootMetadata.overseasCountry}</span>
                                  </div>
                                  <div className="col-span-2">
                                    <span className="block text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase">{regT.embassy}</span>
                                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{selectedRootMetadata.overseasEmbassy}</span>
                                  </div>
                                </>
                              )}
                            </div>

                            <div className="grid grid-cols-2 gap-3 bg-white/40 dark:bg-black/20 p-3.5 rounded-xl border dark:border-white/5">
                              <div>
                                <span className="block text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase">{regT.tpsNumber}</span>
                                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">TPS #{selectedRootMetadata.tpsId}</span>
                              </div>
                              <div>
                                <span className="block text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase">{regT.registeredVoters}</span>
                                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                                  {parseInt(selectedRootMetadata.registeredVoters, 10).toLocaleString(t.language === 'id' ? 'id-ID' : 'en-US')} {regT.pemilihLabel}
                                </span>
                              </div>
                            </div>

                            <div className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">
                              {regT.merkleRootDesc}
                            </div>
                          </div>
                        ) : (
                          <div className="p-4 bg-slate-50 dark:bg-black/20 border border-dashed dark:border-white/5 rounded-2xl text-center text-slate-400 dark:text-slate-500 font-bold text-xs py-6">
                            {language === 'id' ? "Silakan pilih Merkle Root di atas untuk memuat detail wilayah secara otomatis." :
                             language === 'ms' ? "Sila pilih Merkle Root di atas untuk memuatkan butiran wilayah secara automatik." :
                             language === 'ko' ? "지역 세부 정보를 자동으로 로드하려면 위의 머클 루트를 선택하십시오." :
                             language === 'zh' ? "请选择上方的默克尔根以自动加载区域详细信息。" :
                             language === 'ar' ? "يرجى تحديد جذر ميركل أعلاه لتحميل تفاصيل المنطقة تلقائيًا." :
                             "Please select a Merkle Root above to automatically load region details."}
                          </div>
                        )}

                        <div className="w-full">
                          <label className="block text-[10px] font-bold text-slate-400 mb-1 ml-1 uppercase">{t.geoAddress} *</label>
                          <input
                            placeholder={t.tpsAddressPlaceholder}
                            value={detailTPS}
                            onChange={e => setDetailTPS(e.target.value)}
                            className="w-full p-2.5 bg-slate-50 dark:bg-[#222] border dark:border-white/5 dark:text-white rounded-xl outline-none text-xs font-medium"
                          />
                        </div>



                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[10px] font-bold text-slate-400 mb-1 ml-1 uppercase">{t.startElection} *</label>
                            <input
                              name="startTime"
                              type="datetime-local"
                              value={tpsData.startTime}
                              onChange={handleTpsChange}
                              className="w-full p-2.5 bg-slate-50 dark:bg-[#222] border dark:border-white/5 dark:text-white rounded-xl outline-none text-xs [color-scheme:light] dark:[color-scheme:dark] cursor-pointer font-medium"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-slate-400 mb-1 ml-1 uppercase">{t.endElection} *</label>
                            <input
                              name="endTime"
                              type="datetime-local"
                              value={tpsData.endTime}
                              onChange={handleTpsChange}
                              className="w-full p-2.5 bg-slate-50 dark:bg-[#222] border dark:border-white/5 dark:text-white rounded-xl outline-none text-xs [color-scheme:light] dark:[color-scheme:dark] cursor-pointer font-medium"
                            />
                          </div>
                        </div>



                        <BoothWalletGenerator
                          wallet={boothWallet}
                          setWallet={setBoothWallet}
                          confirmed={boothWalletConfirmed}
                          setConfirmed={setBoothWalletConfirmed}
                          onAddressGenerated={handleAddressGenerated}
                          restoredFromStorage={boothWalletRestoredFromStorage}
                          onClearRestored={handleClearRestoredWallet}
                          downloadMeta={boothWalletDownloadMeta}
                        />


                      </div>
                    </div>
                  )}
                </motion.div>
              )}

              {}
              {currentStep === 2 && (
                <motion.div
                  key="step2"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  <div className="bg-white dark:bg-[#151515] shadow-sm border dark:border-white/5 rounded-3xl p-6 md:p-8">

                    {}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 border-b dark:border-white/5 pb-4">
                      <div>
                        <h2 className="text-xl font-black text-slate-800 dark:text-white">{t.registeredCandidatesList}</h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-1">{t.setScheduleInfoDesc}</p>
                      </div>

                      {}
                      <div className="flex items-center gap-2 bg-slate-50 dark:bg-white/5 border dark:border-white/5 p-2 rounded-xl">
                        <LayoutTemplate size={14} className="text-blue-500 ml-1" />
                        <select
                          onChange={(e) => handleLoadTemplate(e.target.value)}
                          defaultValue=""
                          className="bg-transparent text-slate-700 dark:text-slate-300 text-xs font-bold outline-none border-none cursor-pointer pr-4"
                        >
                          <option value="" disabled>{t.importFromTemplate}</option>
                          {storedTemplates.map(t => (
                            <option key={t.id} value={t.id} className="dark:bg-[#222]">{t.name} ({t.candidates.length})</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50/50 dark:bg-white/[0.02] border dark:border-white/5 p-5 rounded-3xl relative">

                      {}
                      <div className="col-span-full">
                        <label className="block text-[10px] font-bold text-slate-400 mb-1 ml-1 uppercase">{t.category}</label>
                        <select
                          value={currentCandidate.cType}
                          onChange={e => {
                            const selectedType = Number(e.target.value);
                            setCurrentCandidate({ ...currentCandidate, cType: selectedType, description: "" });
                            setLegislativeInputType('CANDIDATE');
                          }}
                          className="w-full p-3 bg-white dark:bg-[#222] border dark:border-white/10 dark:text-white rounded-xl outline-none cursor-pointer font-semibold text-sm shadow-sm"
                        >
                          {(Object.entries(CANDIDATE_TYPE_LABELS) as [string, string][]).map(([val]) => (
                            <option key={val} value={Number(val)}>{t[`candidateTypeLabel${val}` as keyof typeof t]}</option>
                          ))}
                        </select>
                      </div>

                      {}
                      {[1, 3, 4].includes(currentCandidate.cType) && (
                        <div className="col-span-full grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-black/20 rounded-xl border border-slate-200/20 dark:border-white/5 mt-1">
                          <button
                            onClick={() => {
                              setLegislativeInputType('CANDIDATE');
                              setCurrentCandidate(prev => ({ ...prev, description: "" }));
                            }}
                            className={`py-2 rounded-lg text-xs font-extrabold uppercase tracking-wide flex items-center justify-center gap-2 cursor-pointer transition-all duration-200 ${legislativeInputType === 'CANDIDATE'
                                ? 'bg-white dark:bg-[#333] text-blue-600 dark:text-blue-400 shadow-md'
                                : 'text-slate-400 dark:text-slate-500 hover:text-slate-600'
                              }`}
                          >
                            {regT.candidateTypeIndividu}
                          </button>
                          <button
                            onClick={() => {
                              setLegislativeInputType('PARTY');
                              setCurrentCandidate(prev => ({ ...prev, description: "Coblos Gambar Partai Politik" }));
                            }}
                            className={`py-2 rounded-lg text-xs font-extrabold uppercase tracking-wide flex items-center justify-center gap-2 cursor-pointer transition-all duration-200 ${legislativeInputType === 'PARTY'
                                ? 'bg-white dark:bg-[#333] text-amber-600 dark:text-amber-400 shadow-md'
                                : 'text-slate-400 dark:text-slate-500 hover:text-slate-600'
                              }`}
                          >
                            {regT.candidateTypeParty}
                          </button>
                        </div>
                      )}

                      {/* Input fields */}
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 mb-1 ml-1 uppercase">
                          {[0, 5, 6, 7].includes(currentCandidate.cType)
                            ? t.candidateNamePresPlaceholder
                            : [1, 3, 4].includes(currentCandidate.cType) && legislativeInputType === 'PARTY'
                              ? regT.fullNameParty
                              : t.firstNamePlaceholder}
                        </label>
                        <input
                          value={currentCandidate.firstName}
                          onChange={e => setCurrentCandidate({ ...currentCandidate, firstName: e.target.value })}
                          placeholder={
                            [0, 5, 6, 7].includes(currentCandidate.cType)
                              ? (t.language === 'id' ? "contoh: H. Prabowo Subianto" : "example: H. Prabowo Subianto")
                              : [1, 3, 4].includes(currentCandidate.cType) && legislativeInputType === 'PARTY'
                                ? regT.fullNamePartyExample
                                : (t.language === 'id' ? "contoh: Budi" : "example: John")
                          }
                          className="w-full p-3 bg-white dark:bg-[#222] border dark:border-white/10 dark:text-white rounded-xl outline-none text-sm shadow-sm font-medium"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 mb-1 ml-1 uppercase">
                          {[0, 5, 6, 7].includes(currentCandidate.cType)
                            ? t.candidateNameVicePlaceholder
                            : [1, 3, 4].includes(currentCandidate.cType) && legislativeInputType === 'PARTY'
                              ? regT.acronymNumberLabel
                              : t.lastNamePlaceholder}
                        </label>
                        <input
                          value={currentCandidate.lastName}
                          onChange={e => setCurrentCandidate({ ...currentCandidate, lastName: e.target.value })}
                          placeholder={
                            [0, 5, 6, 7].includes(currentCandidate.cType)
                              ? (t.language === 'id' ? "contoh: Gibran Rakabuming" : "example: Gibran Rakabuming")
                              : [1, 3, 4].includes(currentCandidate.cType) && legislativeInputType === 'PARTY'
                                ? regT.acronymNumberExample
                                : (t.language === 'id' ? "contoh: Santoso" : "example: Doe")
                          }
                          className="w-full p-3 bg-white dark:bg-[#222] border dark:border-white/10 dark:text-white rounded-xl outline-none text-sm shadow-sm font-medium"
                        />
                      </div>

                      {/* Photo IPFS Hash */}
                      <div className="col-span-full">
                        <label className="block text-[10px] font-bold text-slate-400 mb-1 ml-1 uppercase">{t.ipfsHashPlaceholder}</label>
                        <input
                          value={currentCandidate.photoIPFS}
                          onChange={e => setCurrentCandidate({ ...currentCandidate, photoIPFS: e.target.value })}
                          placeholder={regT.ipfsHint}
                          className="w-full p-3 bg-white dark:bg-[#222] border dark:border-white/10 dark:text-white rounded-xl outline-none text-xs font-mono shadow-sm"
                        />
                      </div>

                      {/* Description */}
                      <div className="col-span-full">
                        <label className="block text-[10px] font-bold text-slate-400 mb-1 ml-1 uppercase">{t.visionMissionPlaceholder}</label>
                        <textarea
                          value={currentCandidate.description}
                          onChange={e => setCurrentCandidate({ ...currentCandidate, description: e.target.value })}
                          placeholder={
                            [1, 3, 4].includes(currentCandidate.cType) && legislativeInputType === 'PARTY'
                              ? regT.partyVoteDesc
                              : regT.candidateProfileDesc
                          }
                          className="w-full p-3 bg-white dark:bg-[#222] border dark:border-white/10 dark:text-white rounded-xl h-20 outline-none text-sm shadow-sm font-medium"
                        />
                      </div>

                      <button
                        onClick={addCandidateToDraft}
                        className="col-span-full py-3.5 bg-slate-800 dark:bg-blue-600 hover:bg-slate-900 dark:hover:bg-blue-500 text-white rounded-xl font-black text-xs tracking-wider uppercase transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer border-none"
                      >
                        {t.addToDraftBtn}
                      </button>
                    </div>

                    {}
                    {candidates.length > 0 && (
                      <div className="mt-6 overflow-hidden border dark:border-white/5 rounded-2xl shadow-sm bg-white dark:bg-[#111]">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-50 dark:bg-[#1a1a1a] border-b dark:border-white/5">
                            <tr>
                              <th className="p-4 font-extrabold text-slate-500 dark:text-slate-400 tracking-wider uppercase w-16">{t.no}</th>
                              <th className="p-4 font-extrabold text-slate-500 dark:text-slate-400 tracking-wider uppercase">{t.candidate}</th>
                              <th className="p-4 font-extrabold text-slate-500 dark:text-slate-400 tracking-wider uppercase">{t.category}</th>
                              <th className="p-4 font-extrabold text-slate-500 dark:text-slate-400 tracking-wider uppercase text-right">{t.action}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {candidates.map((can, idx) => {
                              const kpu = KPU_COLORS[can.cType as CandidateTypeValue];
                              const isPair = [0, 5, 6, 7].includes(can.cType);
                              const isPartyEntity = [1, 3, 4].includes(can.cType) && can.description.toLowerCase().includes("coblos gambar");

                              return (
                                <tr key={idx} className="border-b dark:border-white/5 last:border-0 hover:bg-slate-50/50 dark:hover:bg-white/[0.01] transition">
                                  <td className="p-4 text-slate-400 font-mono">
                                    <div className="flex items-center gap-3">
                                      <span className="w-1 h-5 rounded-full" style={{ backgroundColor: kpu.accent }} />
                                      {String(idx + 1).padStart(2, '0')}
                                    </div>
                                  </td>
                                  <td className="p-4 font-semibold">
                                    <div className="flex items-center gap-2">
                                      {isPartyEntity && <span className="text-amber-500 bg-amber-500/10 px-1.5 py-0.5 rounded text-[9px] font-black uppercase border border-amber-500/20">PARTAI</span>}
                                      <span className="text-slate-800 dark:text-slate-200 font-bold">
                                        {isPair
                                          ? `${can.firstName} & ${can.lastName}`
                                          : `${can.firstName} ${can.lastName}`.trim()}
                                      </span>
                                    </div>
                                  </td>
                                  <td className="p-4">
                                    <span className={`px-2.5 py-1 border rounded-lg text-[9px] font-black tracking-wide uppercase ${kpu.badge}`}>
                                      {t[`candidateTypeBadge${can.cType}` as keyof typeof t]}
                                    </span>
                                  </td>
                                  <td className="p-4 text-right">
                                    <button onClick={() => removeCandidate(idx)} className="text-red-500 hover:text-red-600 font-black cursor-pointer transition hover:underline border-none bg-transparent">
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
                </motion.div>
              )}

              {}
              {currentStep === 3 && (
                <motion.div
                  key="step3"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  {}
                  <div className="bg-white dark:bg-[#151515] border dark:border-white/5 rounded-3xl p-6 shadow-sm space-y-4">
                    <div className="flex items-center gap-2 text-blue-600 font-black text-sm uppercase tracking-wider border-b dark:border-white/5 pb-3">
                      <FileSpreadsheet size={18} /> {t.confirmTpsRegistration}
                    </div>
                    <div className="space-y-3 text-sm font-medium">
                      <div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase">{t.merkleRootLabel}</p>
                        <p className="font-mono text-xs text-slate-800 dark:text-slate-300 bg-slate-50 dark:bg-black/20 p-2 rounded-lg truncate border dark:border-white/5 mt-0.5">
                          {tpsData.merkleRoot}
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-[10px] font-bold text-slate-400 uppercase">{t.tpsRegionType}</p>
                          <p className="text-slate-800 dark:text-slate-200 flex items-center gap-1.5 mt-0.5">
                            {tpsType === 'DOMESTIC' ? <><MapPin size={14} className="text-blue-500" /> {t.domesticTps}</> : <><Globe size={14} className="text-purple-500" /> {t.overseasTps}</>}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-bold text-slate-400 uppercase">{t.selectProvince} / {t.countryName}</p>
                          <p className="text-slate-800 dark:text-slate-200 font-bold mt-0.5">{tpsData.provinsi}</p>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-[10px] font-bold text-slate-400 uppercase">{t.selectCity} / {t.embassyName}</p>
                          <p className="text-slate-800 dark:text-slate-200 font-bold mt-0.5">{tpsData.kotaDesa}</p>
                        </div>
                        <div>
                          <p className="text-[10px] font-bold text-slate-400 uppercase">{t.geoAddress}</p>
                          <p className="text-slate-600 dark:text-slate-400 truncate text-xs mt-0.5" title={tpsData.alamatLengkap}>{tpsData.alamatLengkap}</p>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4 pt-2">
                        <div>
                          <p className="text-[10px] font-bold text-slate-400 uppercase">{t.startElection}</p>
                          <p className="text-slate-800 dark:text-slate-300 text-xs mt-0.5">{new Date(tpsData.startTime).toLocaleString(t.language === 'id' ? 'id-ID' : t.language === 'ms' ? 'ms-MY' : t.language === 'ko' ? 'ko-KR' : t.language === 'zh' ? 'zh-CN' : t.language === 'ar' ? 'ar-SA' : 'en-US')}</p>
                        </div>
                        <div>
                          <p className="text-[10px] font-bold text-slate-400 uppercase">{t.endElection}</p>
                          <p className="text-slate-800 dark:text-slate-300 text-xs mt-0.5">{new Date(tpsData.endTime).toLocaleString(t.language === 'id' ? 'id-ID' : t.language === 'ms' ? 'ms-MY' : t.language === 'ko' ? 'ko-KR' : t.language === 'zh' ? 'zh-CN' : t.language === 'ar' ? 'ar-SA' : 'en-US')}</p>
                        </div>
                      </div>
                      {}
                      <div className="pt-2 p-3 bg-blue-50/50 dark:bg-blue-950/10 border border-blue-100 dark:border-blue-900/30 rounded-xl">
                        <p className="text-[9px] font-black text-blue-600 dark:text-blue-400 uppercase tracking-wider mb-0.5">{regT.registeredVoters}</p>
                        <p className="text-slate-800 dark:text-slate-200 font-black text-sm">
                          {parseInt(tpsData.registeredVoters, 10).toLocaleString(t.language === 'id' ? 'id-ID' : 'en-US')} {regT.pemilihLabel}
                        </p>
                      </div>
                    </div>
                  </div>

                  {}
                </motion.div>
              )}

            </AnimatePresence>
          </div>
        </div>
        )}

        {}
        <AnimatePresence>
          {tpsType && (
            <motion.div
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 30 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="w-full lg:w-[320px] xl:w-[350px] flex-shrink-0 h-full flex flex-col justify-between bg-white dark:bg-[#151515] border dark:border-white/5 rounded-[28px] p-6 shadow-sm relative z-10 overflow-hidden"
            >

              {isDeploying ? (
                <div className="flex-1 flex flex-col justify-center items-center py-8 text-center space-y-6 animate-fadeIn h-full">
                  <div className="w-16 h-16 rounded-3xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center relative">
                    <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="font-black text-sm text-slate-800 dark:text-white uppercase tracking-wider">
                      {regT.deployingTpsTitle}
                    </h4>
                    <p className="text-[10px] text-slate-450 dark:text-slate-500 font-bold leading-relaxed px-4">
                      {regT.deployingTpsDesc}
                    </p>
                  </div>

                  <div className="w-full bg-slate-50 dark:bg-black/10 border dark:border-white/5 rounded-2xl p-4 text-left space-y-4">
                    {/* Step 1 */}
                    <div className="flex items-center gap-3">
                      <div className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-black border transition-all duration-300 ${
                        deployStep > 1 
                          ? "bg-emerald-500 border-emerald-500 text-white" 
                          : "bg-blue-50 dark:bg-blue-950/30 border-blue-600 text-blue-600"
                      }`}>
                        {deployStep > 1 ? <Check size={12} strokeWidth={3} /> : "1"}
                      </div>
                      <div>
                        <p className={`text-[10px] font-black uppercase tracking-wider ${deployStep >= 1 ? 'text-slate-800 dark:text-slate-200' : 'text-slate-400'}`}>
                          {regT.step1AuthTitle}
                        </p>
                        <p className="text-[9px] text-slate-400 dark:text-slate-550 font-bold">
                          {deployStep > 1 ? regT.step1AuthOk : regT.step1AuthLoading}
                        </p>
                      </div>
                    </div>
 
                    {/* Step 2 */}
                    <div className="flex items-center gap-3">
                      <div className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-black border transition-all duration-300 ${
                        deployStep > 2 
                          ? "bg-emerald-500 border-emerald-500 text-white" 
                          : deployStep === 2
                            ? "bg-blue-50 dark:bg-blue-950/30 border-blue-600 text-blue-600 animate-pulse"
                            : "bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/5 text-slate-400"
                      }`}>
                        {deployStep > 2 ? <Check size={12} strokeWidth={3} /> : "2"}
                      </div>
                      <div>
                        <p className={`text-[10px] font-black uppercase tracking-wider ${deployStep >= 2 ? 'text-slate-800 dark:text-slate-200' : 'text-slate-400'}`}>
                          {regT.step2SignTitle}
                        </p>
                        <p className="text-[9px] text-slate-400 dark:text-slate-550 font-bold">
                          {deployStep > 2 ? regT.step2SignOk : deployStep === 2 ? regT.step2SignLoading : regT.step2SignWait}
                        </p>
                      </div>
                    </div>

                    {/* Step 3 */}
                    <div className="flex items-center gap-3">
                      <div className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-black border transition-all duration-300 ${
                        deployStep > 3 
                          ? "bg-emerald-500 border-emerald-500 text-white" 
                          : deployStep === 3
                            ? "bg-blue-50 dark:bg-blue-950/30 border-blue-600 text-blue-600 animate-pulse"
                            : "bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/5 text-slate-400"
                      }`}>
                        {deployStep > 3 ? <Check size={12} strokeWidth={3} /> : "3"}
                      </div>
                      <div>
                        <p className={`text-[10px] font-black uppercase tracking-wider ${deployStep >= 3 ? 'text-slate-800 dark:text-slate-200' : 'text-slate-400'}`}>
                          {regT.step3MonadTitle}
                        </p>
                        <p className="text-[9px] text-slate-400 dark:text-slate-555 font-bold">
                          {deployStep > 3 ? regT.step3MonadOk : deployStep === 3 ? regT.step3MonadLoading : regT.step3MonadWait}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {/* Step Indicators */}
                  <div className="space-y-6">
                    <h3 className="text-xs font-black tracking-widest text-slate-400 uppercase">{language === 'id' ? 'LANGKAH INPUT' : 'INPUT STEPS'}</h3>

                    <div className="space-y-4">
                      {[
                        { step: 1, label: t.step1Label, desc: tpsType === 'DOMESTIC' ? regT.tpsDomestic : tpsType === 'OVERSEAS' ? regT.tpsOverseas : regT.tpsLocationSetup },
                        { step: 2, label: t.step2Label, desc: `${candidates.length} ${regT.candidatesRegisteredDesc}` },
                        { step: 3, label: t.step3Label, desc: regT.confirmAndDeploy }
                      ].map((s, idx) => {
                        const isActive = currentStep === s.step;
                        const isCompleted = currentStep > s.step;
                        return (
                          <div key={s.step} className="flex gap-3 items-start">
                            <div className="flex flex-col items-center">
                              <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black border transition-all duration-300 ${isCompleted
                                  ? "bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-500/10 scale-105"
                                  : isActive
                                    ? "bg-blue-50 dark:bg-blue-950/30 border-blue-600 text-blue-600 dark:text-blue-400 font-extrabold ring-4 ring-blue-500/5 scale-105"
                                    : "bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/5 text-slate-400 dark:text-slate-600"
                                }`}>
                                {isCompleted ? <Check size={14} strokeWidth={3} /> : s.step}
                              </div>
                              {idx < 2 && (
                                <div className={`w-0.5 h-6 my-1 transition-all duration-500 ${isCompleted ? 'bg-blue-600' : 'bg-slate-100 dark:bg-white/5'}`} />
                              )}
                            </div>
                            <div>
                              <p className={`text-[11px] font-black uppercase tracking-wider ${isActive ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'}`}>
                                {s.label}
                              </p>
                              <p className="text-[10px] text-slate-400 dark:text-slate-500 font-medium mt-0.5">{s.desc}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Sidebar Panel Contents based on Steps */}
                  <div className="flex-1 my-4 flex flex-col justify-start border-y border-dashed dark:border-white/5 py-3 min-h-[120px]">
                    {currentStep === 1 && (
                      <div className="text-xs space-y-2 text-slate-500 dark:text-slate-400">
                        <p className="font-bold text-slate-700 dark:text-slate-300 uppercase text-[9px] tracking-wider">{regT.locationGuideTitle}</p>
                        <p className="leading-relaxed">{regT.locationGuideDesc}</p>
                        {tpsType && (
                          <div className="mt-3 p-3 rounded-xl bg-slate-50 dark:bg-black/10 border dark:border-white/5 font-semibold text-[10px] text-slate-600 dark:text-slate-400">
                            {regT.statusLabel}: {isStep1Valid() ? regT.formValid : regT.formIncomplete}
                          </div>
                        )}
                      </div>
                    )}

                    {currentStep === 2 && (
                      <div className="text-xs space-y-3 text-slate-500 dark:text-slate-400">
                        <p className="font-bold text-slate-700 dark:text-slate-300 uppercase text-[9px] tracking-wider">{regT.draftCandidatesTitle} ({candidates.length})</p>
                        {candidates.length === 0 ? (
                          <p className="leading-relaxed text-[11px]">{regT.noDraftCandidatesDesc}</p>
                        ) : (
                          <div className="space-y-1.5 overflow-y-auto max-h-[260px] pr-1 scrollbar-thin">
                            {Object.entries(getCandidateCounts()).map(([typeStr, count]) => {
                              const type = Number(typeStr) as CandidateTypeValue;
                              const kpu = KPU_COLORS[type];
                              return (
                                <div key={typeStr} className="flex items-center justify-between text-[10px] bg-slate-50 dark:bg-black/20 p-1.5 rounded-lg border dark:border-white/5">
                                  <div className="flex items-center gap-1.5">
                                    <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: kpu.accent }} />
                                    <span className="font-bold uppercase">{t[`candidateTypeBadge${type}` as keyof typeof t]}</span>
                                  </div>
                                  <span className="font-black">{count}</span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {currentStep === 3 && (
                      <div className="text-xs space-y-3 text-slate-500 dark:text-slate-400">
                        <p className="font-bold text-slate-700 dark:text-slate-300 uppercase text-[9px] tracking-wider">{regT.draftCandidatesTitle} ({candidates.length})</p>
                        {candidates.length === 0 ? (
                          <p className="leading-relaxed text-[11px]">{regT.noDraftCandidatesDesc}</p>
                        ) : (
                          <div className="space-y-1.5 overflow-y-auto max-h-[260px] pr-1 scrollbar-thin">
                            {Object.entries(getCandidateCounts()).map(([typeStr, count]) => {
                              const type = Number(typeStr) as CandidateTypeValue;
                              const kpu = KPU_COLORS[type];
                              return (
                                <div key={typeStr} className="flex items-center justify-between text-[10px] bg-slate-50 dark:bg-black/20 p-1.5 rounded-lg border dark:border-white/5">
                                  <div className="flex items-center gap-1.5">
                                    <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: kpu.accent }} />
                                    <span className="font-bold uppercase">{t[`candidateTypeBadge${type}` as keyof typeof t]}</span>
                                  </div>
                                  <span className="font-black">{count}</span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                        <div className="p-2 rounded-xl bg-slate-50 dark:bg-black/10 border dark:border-white/5 flex items-center justify-between mt-2">
                          <span className="font-bold text-[9px] tracking-wider uppercase text-slate-400">NETWORK</span>
                          <span
                            className="px-2 py-0.5 rounded-full font-black text-[8px] border"
                            style={{
                              background: activeNetwork === 'mainnet' ? 'rgba(131,110,249,0.10)' : 'rgba(245,158,11,0.10)',
                              borderColor: activeNetwork === 'mainnet' ? 'rgba(131,110,249,0.25)' : 'rgba(245,158,11,0.25)',
                              color: activeNetwork === 'mainnet' ? '#a78bfa' : '#fbbf24',
                            }}
                          >
                            {activeNetwork === 'mainnet' ? 'MONAD MAINNET' : 'MONAD TESTNET'}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {}
                  <div className="space-y-3 text-center">
                    {currentStep === 1 && (
                      <button
                        onClick={() => {
                          if (!isStep1Valid()) {
                            alert(t.step1Required || "Please complete all administrative, location, and TPS relayer fields.");
                            return;
                          }
                          setCurrentStep(2);
                        }}
                        disabled={!tpsType}
                        className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:hover:bg-blue-600 text-white rounded-2xl font-black text-sm transition-all shadow-md hover:shadow-blue-500/25 flex items-center justify-center gap-2 cursor-pointer border-none"
                      >
                        {t.nextStepBtn} <ArrowRight size={16} strokeWidth={2.5} />
                      </button>
                    )}

                    {currentStep === 2 && (
                      <div className="flex gap-3">
                        <button
                          onClick={() => setCurrentStep(1)}
                          className="flex-1 py-3 text-slate-500 dark:text-slate-400 font-bold text-xs hover:bg-slate-100 dark:hover:bg-white/5 rounded-2xl transition-all flex items-center justify-center gap-1 cursor-pointer border dark:border-white/5 bg-white dark:bg-[#151515]"
                        >
                          <ChevronLeft size={14} /> {t.backBtn}
                        </button>
                        <button
                          onClick={() => {
                            if (!isStep2Valid()) {
                              alert(t.minOneCandidateRequired || "Please add at least one candidate.");
                              return;
                            }
                            setCurrentStep(3);
                          }}
                          className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-black text-xs transition-all shadow-md hover:shadow-blue-500/25 flex items-center justify-center gap-1 cursor-pointer border-none"
                        >
                          {t.nextStepBtn} <ArrowRight size={14} strokeWidth={2.5} />
                        </button>
                      </div>
                    )}

                    {currentStep === 3 && (
                      <div className="space-y-3">
                        <button
                          onClick={() => setCurrentStep(2)}
                          className="w-full py-3 text-slate-500 dark:text-slate-400 font-bold text-xs hover:bg-slate-100 dark:hover:bg-white/5 rounded-2xl transition-all flex items-center justify-center gap-1.5 cursor-pointer border dark:border-white/5 bg-white dark:bg-[#151515]"
                        >
                          <ChevronLeft size={14} /> {t.backBtn}
                        </button>

                        {deployError && (
                          <div className="p-3 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800/40 rounded-2xl text-rose-600 dark:text-rose-400 text-xs font-bold text-center">
                            {deployError}
                          </div>
                        )}

                        <div className="w-full">
                          {is2faEnabled && !is2faVerified ? (
                            <button
                              onClick={() => {
                                setOtpCode('');
                                setOtpError('');
                                setShow2faModal(true);
                              }}
                              className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-black text-[12px] tracking-[0.1em] uppercase transition-all shadow-md hover:shadow-blue-500/25 border-none cursor-pointer"
                            >
                              {regT.verify2faAndDeploy}
                            </button>
                          ) : (
                            <button
                              onClick={handleBackendDeploy}
                              disabled={isDeploying}
                              className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-black text-[12px] tracking-[0.1em] uppercase transition-all shadow-md hover:shadow-emerald-500/25 border-none cursor-pointer flex items-center justify-center gap-2"
                            >
                              {isDeploying ? (
                                <>
                                  <Loader2 size={16} className="animate-spin" />
                                  <span>{regT.deployingTpsTitle}...</span>
                                </>
                              ) : (
                                <span>{t.deployTpsBtn}</span>
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>

          </motion.div>
        )}

        {/* Deploying — centered max-w-4xl card */}
        {deployPhase === 'deploying' && (
          <motion.div
            key="deploying-card"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
            className="max-w-4xl mx-auto h-[calc(100vh-175px)] w-full flex flex-col justify-center items-center bg-white dark:bg-[#151515] border dark:border-white/5 rounded-[28px] p-10 shadow-2xl relative overflow-hidden text-slate-900 dark:text-slate-100"
          >
            <div className="flex flex-col justify-center items-center text-center space-y-8 w-full max-w-md">
              <div className="w-20 h-20 rounded-3xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center shadow-inner">
                <Loader2 className="w-10 h-10 text-blue-500 animate-spin" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-black text-lg text-slate-800 dark:text-white uppercase tracking-wider">
                  {regT.deployingTpsTitle}
                </h3>
                <p className="text-xs text-slate-400 dark:text-slate-550 font-bold leading-relaxed">
                  {regT.deployingTpsDesc}
                </p>
              </div>
              <div className="w-full bg-slate-50 dark:bg-black/10 border dark:border-white/5 rounded-2xl p-6 text-left space-y-6">
                {/* Step 1 */}
                <div className="flex items-center gap-4">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-black border transition-all duration-300 ${
                    deployStep > 1
                      ? 'bg-emerald-500 border-emerald-500 text-white'
                      : 'bg-blue-50 dark:bg-blue-950/30 border-blue-600 text-blue-600'
                  }`}>
                    {deployStep > 1 ? <Check size={16} strokeWidth={3} /> : '1'}
                  </div>
                  <div>
                    <p className={`text-xs font-black uppercase tracking-wider ${deployStep >= 1 ? 'text-slate-800 dark:text-slate-200' : 'text-slate-400'}`}>
                      {regT.step1AuthTitle}
                    </p>
                    <p className="text-[10px] text-slate-400 font-bold">
                      {deployStep > 1 ? regT.step1AuthOk : regT.step1AuthLoading}
                    </p>
                  </div>
                </div>
                {/* Step 2 */}
                <div className="flex items-center gap-4">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-black border transition-all duration-300 ${
                    deployStep > 2
                      ? 'bg-emerald-500 border-emerald-500 text-white'
                      : deployStep === 2
                        ? 'bg-blue-50 dark:bg-blue-950/30 border-blue-600 text-blue-600 animate-pulse'
                        : 'bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/5 text-slate-400'
                  }`}>
                    {deployStep > 2 ? <Check size={16} strokeWidth={3} /> : '2'}
                  </div>
                  <div>
                    <p className={`text-xs font-black uppercase tracking-wider ${deployStep >= 2 ? 'text-slate-800 dark:text-slate-200' : 'text-slate-400'}`}>
                      {regT.step2SignTitle}
                    </p>
                    <p className="text-[10px] text-slate-400 font-bold">
                      {deployStep > 2 ? regT.step2SignOk : deployStep === 2 ? regT.step2SignLoading : regT.step2SignWait}
                    </p>
                  </div>
                </div>
                {/* Step 3 */}
                <div className="flex items-center gap-4">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-black border transition-all duration-300 ${
                    deployStep > 3
                      ? 'bg-emerald-500 border-emerald-500 text-white'
                      : deployStep === 3
                        ? 'bg-blue-50 dark:bg-blue-950/30 border-blue-600 text-blue-600 animate-pulse'
                        : 'bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/5 text-slate-400'
                  }`}>
                    {deployStep > 3 ? <Check size={16} strokeWidth={3} /> : '3'}
                  </div>
                  <div>
                    <p className={`text-xs font-black uppercase tracking-wider ${deployStep >= 3 ? 'text-slate-800 dark:text-slate-200' : 'text-slate-400'}`}>
                      {regT.step3MonadTitle}
                    </p>
                    <p className="text-[10px] text-slate-400 font-bold">
                      {deployStep > 3 ? regT.step3MonadOk : deployStep === 3 ? regT.step3MonadLoading : regT.step3MonadWait}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* Check GIF — centered max-w-4xl card */}
        {deployPhase === 'check-gif' && (
          <motion.div
            key="check-gif-card"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            className="max-w-4xl mx-auto h-[calc(100vh-175px)] w-full flex flex-col justify-center items-center bg-white dark:bg-[#151515] border dark:border-white/5 rounded-[28px] shadow-2xl overflow-hidden"
          >
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.4, delay: 0.1, ease: 'easeOut' }}
              className="flex flex-col items-center gap-5"
            >
              <img src="/check.gif" alt="Success" className="w-48 h-48 object-contain" />
              <p className="text-sm font-black text-emerald-500 uppercase tracking-widest animate-pulse">{regT.deploySuccessful}</p>
            </motion.div>
          </motion.div>
        )}

        {deployPhase === 'success-details' && deployedTpsInfo && (
          <motion.div
            key="success-details"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="max-w-4xl mx-auto h-[calc(100vh-175px)] w-full flex flex-col bg-white dark:bg-[#151515] border dark:border-white/5 rounded-[28px] p-8 shadow-2xl relative overflow-hidden text-slate-900 dark:text-slate-100"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b dark:border-white/5 pb-4 mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500">
                  <Check size={20} strokeWidth={3} />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-800 dark:text-white uppercase tracking-wider">
                    {t.tpsDeploySuccess || "TPS BERHASIL DI-DEPLOY"}
                  </h3>
                  <p className="text-[10px] text-slate-400 dark:text-slate-555 font-bold">
                    {regT.tpsDeploySuccessSub}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {/* X close button */}
                <button
                  onClick={() => {
                    setDeployPhase('idle');
                    setDeployedTpsInfo(null);
                    setTpsType(null);
                    setCurrentStep(1);
                  }}
                  className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white transition-all cursor-pointer border-none"
                  title={regT.closeTooltip}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            </div>

            {/* ── Kode Unik TPS Banner ──────────────────────────────────────── */}
            <div className="rounded-2xl border-2 border-emerald-500/40 bg-emerald-50/60 dark:bg-emerald-950/20 p-4 mb-4 flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="flex-1">
                <p className="text-[10px] font-black text-emerald-700 dark:text-emerald-400 uppercase tracking-widest mb-1">
                  ⛓ Kode Unik TPS (Terverifikasi Blockchain)
                </p>
                <div className="flex items-baseline gap-3 flex-wrap">
                  <span className="text-3xl font-black text-emerald-600 dark:text-emerald-300 font-mono leading-none tracking-wider">
                    {deployedTpsInfo.uniqueCode || `TPS-${deployedTpsInfo.tpsId}`}
                  </span>
                  {deployedTpsInfo.tpsId && (
                    <span className="text-[10px] text-emerald-600/80 dark:text-emerald-400/60 font-mono">
                      Internal ID #{deployedTpsInfo.tpsId}
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-emerald-700/70 dark:text-emerald-400/60 mt-1">
                  Kode ini sudah tertanam di barcode pemilih. Barcode lama (kode berbeda) tidak akan diterima di bilik ini.
                </p>
              </div>
              <div className="shrink-0 bg-white dark:bg-black/30 border border-emerald-500/20 rounded-xl p-3 min-w-[180px]">
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">URL Bilik Voting</p>
                <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-300 font-mono break-all">
                  /voting/{deployedTpsInfo.uniqueCode || deployedTpsInfo.tpsId}
                </p>
                <p className="text-[9px] text-slate-400 mt-1">
                  Kirim URL ini ke operator bilik suara
                </p>
              </div>
            </div>
            {/* ─────────────────────────────────────────────────────────────────── */}


            {/* Content Details (Scrollable) */}
            <div className="flex-1 overflow-y-auto space-y-5 pr-2 scrollbar-thin pb-4">
              {/* Grid Details */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Merkle Root */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-black/10 border dark:border-white/5 space-y-1">
                  <p className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">{regT.merkleRootDptLabel}</p>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300 truncate select-all">
                      {deployedTpsInfo.merkleRoot}
                    </p>
                    <button
                      onClick={() => handleCopyText(deployedTpsInfo.merkleRoot, 'merkle')}
                      className="p-1 hover:bg-slate-200 dark:hover:bg-white/5 rounded transition-all text-slate-400 hover:text-slate-600 dark:hover:text-white border-none bg-transparent cursor-pointer"
                      title={t.copyBtn || "Copy"}
                    >
                      <Copy size={14} />
                    </button>
                  </div>
                  {copiedField === 'merkle' && (
                    <p className="text-[8px] text-emerald-500 font-bold animate-fadeIn">{regT.copied}</p>
                  )}
                </div>

                {/* Region */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-black/10 border dark:border-white/5 space-y-1">
                  <p className="text-[9px] font-bold text-slate-400 dark:text-slate-550 uppercase tracking-widest">{regT.targetTpsRegionLabel}</p>
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {deployedTpsInfo.tpsType === 'DOMESTIC' ? regT.domesticText : regT.overseasText} — {deployedTpsInfo.provinsi}, {deployedTpsInfo.kotaDesa}
                  </p>
                </div>

                {/* Address */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-black/10 border dark:border-white/5 space-y-1 md:col-span-2">
                  <p className="text-[9px] font-bold text-slate-400 dark:text-slate-550 uppercase tracking-widest">{regT.fullTpsAddressLabel}</p>
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 leading-relaxed">
                    {deployedTpsInfo.alamatLengkap}
                  </p>
                </div>
                {/* Time & Capacity */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-black/10 border dark:border-white/5 space-y-1">
                  <p className="text-[9px] font-bold text-slate-400 dark:text-slate-550 uppercase tracking-widest">{regT.votingScheduleLabel}</p>
                  <p className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                    {new Date(deployedTpsInfo.startTime).toLocaleString(t.language === 'id' ? 'id-ID' : t.language === 'ms' ? 'ms-MY' : t.language === 'ko' ? 'ko-KR' : t.language === 'zh' ? 'zh-CN' : t.language === 'ar' ? 'ar-SA' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })} s/d {new Date(deployedTpsInfo.endTime).toLocaleString(t.language === 'id' ? 'id-ID' : t.language === 'ms' ? 'ms-MY' : t.language === 'ko' ? 'ko-KR' : t.language === 'zh' ? 'zh-CN' : t.language === 'ar' ? 'ar-SA' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-black/10 border dark:border-white/5 space-y-1">
                  <p className="text-[9px] font-bold text-slate-400 dark:text-slate-555 uppercase tracking-widest">{regT.maxVoterCapacityLabel}</p>
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {parseInt(deployedTpsInfo.registeredVoters, 10).toLocaleString(t.language === 'id' ? 'id-ID' : 'en-US')} {regT.votersUnit}
                  </p>
                </div>

                {/* Blockchain Info */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-black/10 border dark:border-white/5 space-y-1">
                  <p className="text-[9px] font-bold text-slate-400 dark:text-slate-550 uppercase tracking-widest">{regT.transactionHashLabel}</p>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-mono font-bold text-slate-700 dark:text-slate-300 truncate select-all">
                      {deployedTpsInfo.txHash}
                    </p>
                    <button
                      onClick={() => handleCopyText(deployedTpsInfo.txHash, 'tx')}
                      className="p-1 hover:bg-slate-200 dark:hover:bg-white/5 rounded transition-all text-slate-400 hover:text-slate-600 dark:hover:text-white border-none bg-transparent cursor-pointer"
                      title={t.copyBtn || "Copy"}
                    >
                      <Copy size={14} />
                    </button>
                  </div>
                  {copiedField === 'tx' && (
                    <p className="text-[8px] text-emerald-500 font-bold animate-fadeIn">{regT.copied}</p>
                  )}
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-black/10 border dark:border-white/5 space-y-1">
                  <p className="text-[9px] font-bold text-slate-400 dark:text-slate-555 uppercase tracking-widest">{regT.blockNumberLabel}</p>
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    #{deployedTpsInfo.blockNumber}
                  </p>
                </div>
              </div>

              {/* Candidates — Collapsible Accordion */}
              <div className="rounded-2xl border dark:border-white/5 overflow-hidden">
                <button
                  onClick={() => setCandidatesOpen(prev => !prev)}
                  className="w-full flex items-center justify-between px-4 py-3 bg-slate-50 dark:bg-black/20 hover:bg-slate-100 dark:hover:bg-white/5 transition-all cursor-pointer border-none"
                >
                  <div className="flex items-center gap-2">
                    <Users size={14} className="text-blue-500" />
                    <p className="text-[10px] font-black text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                      {regT.registeredElectionCandidatesLabel}
                    </p>
                    <span className="px-2 py-0.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-500 text-[9px] font-black">
                      {deployedTpsInfo.candidates.length}
                    </span>
                  </div>
                  <motion.div
                    animate={{ rotate: candidatesOpen ? 180 : 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="text-slate-400">
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </motion.div>
                </button>

                <AnimatePresence>
                  {candidatesOpen && (
                    <motion.div
                      key="candidates-list"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3, ease: 'easeInOut' }}
                      className="overflow-hidden"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 p-3 bg-white dark:bg-black/10">
                        {deployedTpsInfo.candidates.map((c: any, idx: number) => {
                          const kpu = KPU_COLORS[c.cType as CandidateTypeValue] || { accent: "#3b82f6" };
                          return (
                            <div key={idx} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-black/20 border dark:border-white/5 gap-2">
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-7 h-7 rounded-lg bg-blue-500/10 flex items-center justify-center font-black text-xs text-blue-500 border border-blue-500/20 flex-shrink-0">
                                  {idx + 1}
                                </div>
                                <div className="min-w-0">
                                  <p className="text-xs font-black text-slate-800 dark:text-white leading-tight truncate">
                                    {c.firstName} {c.lastName}
                                  </p>
                                  <p className="text-[9px] text-slate-400 dark:text-slate-500 font-medium truncate max-w-[150px]">
                                    {c.description}
                                  </p>
                                </div>
                              </div>
                              <span className="px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-wider text-white flex-shrink-0 ml-2" style={{ backgroundColor: kpu.accent }}>
                                {t[`candidateTypeBadge${c.cType}` as keyof typeof t] || "Kandidat"}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

          </motion.div>
        )}
      </AnimatePresence>

      {show2faModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center z-[999] p-4 animate-fadeIn">
          <div className="bg-white dark:bg-[#151515] rounded-3xl border border-slate-200 dark:border-white/10 p-6 max-w-md w-full shadow-2xl space-y-4">
            <h3 className="text-lg font-black dark:text-white flex items-center gap-2">
              <ShieldCheck size={24} className="text-blue-500" />
              <span>{regT.securityVerification}</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              {regT.otpHint}
            </p>

            {otpError && (
              <div className="p-2.5 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800/40 rounded-xl text-rose-600 dark:text-rose-400 text-xs font-bold">
                {otpError}
              </div>
            )}

            <input
              type="text"
              placeholder="000000"
              maxLength={6}
              className="w-full text-center text-2xl font-mono tracking-[8px] bg-slate-50 border border-slate-200 text-slate-900 dark:bg-[#1e293b] dark:border-[#475569] dark:text-white rounded-2xl py-3 px-4 outline-none focus:border-blue-500 transition-all placeholder-slate-300 dark:placeholder-slate-600"
              value={otpCode}
              onChange={e => setOtpCode(e.target.value.replace(/\D/g, ''))}
            />

            <div className="flex gap-2">
              <button
                className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-bold cursor-pointer"
                onClick={() => setShow2faModal(false)}
              >
                {regT.cancelBtn}
              </button>
              <button
                className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black uppercase tracking-wider cursor-pointer"
                onClick={handleVerifyOTP}
              >
                {regT.verifyBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </SidebarLayout>
  );
}
