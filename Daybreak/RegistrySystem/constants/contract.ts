import { getContract, createThirdwebClient, defineChain } from "thirdweb";

export const client = createThirdwebClient({
  clientId: process.env.NEXT_PUBLIC_THIRDWEB_CLIENT_ID || "3ccf93ca316eed7eb3f50339d251effa",
});

const RPC_ENDPOINTS = [
  process.env.NEXT_PUBLIC_RPC_URL,
  "https://testnet-rpc.monad.xyz",
  "https://testnet-rpc2.monad.xyz"
].filter(Boolean) as string[];

export const monadChain = defineChain({
  id: 10143,
  rpc: RPC_ENDPOINTS[0] || "https://testnet-rpc.monad.xyz",
});

export const monadTestnetChain = monadChain;
export const monadMainnetChain = monadChain;

export const fallbackChains = RPC_ENDPOINTS.map(url => defineChain({
  id: 10143,
  rpc: url
}));

export const CONTRACT_ADDRESS = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x591255dbf467C4CEa55ecCd5789Bf177b01F7D5d";

export const CANDIDATE_TYPE = {
  PRESIDEN: 0,
  DPR_RI: 1,
  DPD_RI: 2,
  DPRD_PROV: 3,
  DPRD_KAB_KOTA: 4,
  GUBERNUR: 5,
  BUPATI: 6,
  WALIKOTA: 7,
  KADES: 8,
} as const;

export type CandidateTypeValue = typeof CANDIDATE_TYPE[keyof typeof CANDIDATE_TYPE];

export const CANDIDATE_TYPE_LABELS: Record<CandidateTypeValue, string> = {
  0: "Calon Presiden & Wakil Presiden",
  1: "Calon Anggota DPR RI / Partai",
  2: "Calon Anggota DPD RI",
  3: "Calon Anggota DPRD Provinsi",
  4: "Calon Anggota DPRD Kabupaten/Kota",
  5: "Calon Gubernur & Wakil Gubernur",
  6: "Calon Bupati & Wakil Bupati",
  7: "Calon Walikota & Wakil Walikota",
  8: "Calon Kepala Desa",
};

export const CANDIDATE_TYPE_ICONS: Record<CandidateTypeValue, string> = {
  0: "🗳️",
  1: "🏛️",
  2: "📜",
  3: "🏢",
  4: "🏙️",
  5: "🌍",
  6: "🏡",
  7: "🏙️",
  8: "🌾",
};

export interface KPUStyle {
  bg: string;
  border: string;
  text: string;
  accent: string;
  badge: string;
  label: string;
}

export const KPU_COLORS: Record<CandidateTypeValue, KPUStyle> = {
  0: {
    bg: "bg-slate-50 dark:bg-slate-900/20",
    border: "border-slate-200 dark:border-slate-700/50",
    text: "text-slate-700 dark:text-slate-300",
    accent: "#64748b",
    badge: "bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700",
    label: "ABU-ABU"
  },
  1: {
    bg: "bg-amber-50/70 dark:bg-amber-950/10",
    border: "border-amber-200 dark:border-amber-900/30",
    text: "text-amber-800 dark:text-amber-400",
    accent: "#d97706",
    badge: "bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-900/50",
    label: "KUNING"
  },
  2: {
    bg: "bg-red-50 dark:bg-red-950/10",
    border: "border-red-200 dark:border-red-900/30",
    text: "text-red-800 dark:text-red-400",
    accent: "#dc2626",
    badge: "bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-400 border-red-200 dark:border-red-900/50",
    label: "MERAH"
  },
  3: {
    bg: "bg-blue-50 dark:bg-blue-950/10",
    border: "border-blue-200 dark:border-blue-900/30",
    text: "text-blue-800 dark:text-blue-400",
    accent: "#2563eb",
    badge: "bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-900/50",
    label: "BIRU"
  },
  4: {
    bg: "bg-emerald-50 dark:bg-emerald-950/10",
    border: "border-emerald-200 dark:border-emerald-900/30",
    text: "text-emerald-800 dark:text-emerald-400",
    accent: "#059669",
    badge: "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/50",
    label: "HIJAU"
  },
  5: {
    bg: "bg-violet-50 dark:bg-violet-950/10",
    border: "border-violet-200 dark:border-violet-900/30",
    text: "text-violet-800 dark:text-violet-400",
    accent: "#7c3aed",
    badge: "bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-400 border-violet-200 dark:border-violet-900/50",
    label: "UNGU"
  },
  6: {
    bg: "bg-orange-50 dark:bg-orange-950/10",
    border: "border-orange-200 dark:border-orange-900/30",
    text: "text-orange-800 dark:text-orange-400",
    accent: "#ea580c",
    badge: "bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-400 border-orange-200 dark:border-orange-900/50",
    label: "JINGGA"
  },
  7: {
    bg: "bg-teal-50 dark:bg-teal-950/10",
    border: "border-teal-200 dark:border-teal-900/30",
    text: "text-teal-800 dark:text-teal-400",
    accent: "#0d9488",
    badge: "bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-400 border-teal-200 dark:border-teal-900/50",
    label: "TOSCA"
  },
  8: {
    bg: "bg-rose-50 dark:bg-rose-950/10",
    border: "border-rose-200 dark:border-rose-900/30",
    text: "text-rose-800 dark:text-rose-400",
    accent: "#e11d48",
    badge: "bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-900/50",
    label: "MERAH MUDA"
  },
};

export const VOTING_ABI = [
  {
    "inputs": [],
    "stateMutability": "nonpayable",
    "type": "constructor"
  },
  {
    "inputs": [],
    "name": "ECDSAInvalidSignature",
    "type": "error"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "length",
        "type": "uint256"
      }
    ],
    "name": "ECDSAInvalidSignatureLength",
    "type": "error"
  },
  {
    "inputs": [
      {
        "internalType": "bytes32",
        "name": "s",
        "type": "bytes32"
      }
    ],
    "name": "ECDSAInvalidSignatureS",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "InvalidShortString",
    "type": "error"
  },
  {
    "inputs": [
      {
        "internalType": "string",
        "name": "str",
        "type": "string"
      }
    ],
    "name": "StringTooLong",
    "type": "error"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "currentAdmin",
        "type": "address"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "proposedAdmin",
        "type": "address"
      }
    ],
    "name": "AdminTransferProposed",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "oldAdmin",
        "type": "address"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "newAdmin",
        "type": "address"
      }
    ],
    "name": "AdminTransferred",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [],
    "name": "EIP712DomainChanged",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tpsId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "relayer",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "bool",
        "name": "status",
        "type": "bool"
      }
    ],
    "name": "RelayerStatusUpdated",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tpsId",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "string",
        "name": "uniqueTPS",
        "type": "string"
      },
      {
        "indexed": false,
        "internalType": "bytes32",
        "name": "merkleRoot",
        "type": "bytes32"
      }
    ],
    "name": "TPSCreated",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tpsId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "bytes32",
        "name": "voterLeaf",
        "type": "bytes32"
      },
      {
        "indexed": false,
        "internalType": "uint256[]",
        "name": "candidateIds",
        "type": "uint256[]"
      }
    ],
    "name": "VoteBatchCast",
    "type": "event"
  },
  {
    "inputs": [],
    "name": "MIN_TPS_DURATION",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "acceptAdmin",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "admin",
    "outputs": [
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "name": "allTpsIds",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "name": "candidates",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "id",
        "type": "uint256"
      },
      {
        "internalType": "string",
        "name": "firstName",
        "type": "string"
      },
      {
        "internalType": "string",
        "name": "lastName",
        "type": "string"
      },
      {
        "internalType": "string",
        "name": "description",
        "type": "string"
      },
      {
        "internalType": "string",
        "name": "photoIPFS",
        "type": "string"
      },
      {
        "internalType": "enum Glasslink.CandidateType",
        "name": "candidateType",
        "type": "uint8"
      },
      {
        "internalType": "uint256",
        "name": "voteCount",
        "type": "uint256"
      },
      {
        "internalType": "bool",
        "name": "exists",
        "type": "bool"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "_tpsId",
        "type": "uint256"
      },
      {
        "internalType": "bytes32[]",
        "name": "_proof",
        "type": "bytes32[]"
      },
      {
        "internalType": "bytes32",
        "name": "_voterLeaf",
        "type": "bytes32"
      },
      {
        "internalType": "address",
        "name": "_voterAuthAddress",
        "type": "address"
      },
      {
        "internalType": "uint256[]",
        "name": "_candidateIds",
        "type": "uint256[]"
      },
      {
        "internalType": "uint256",
        "name": "_deadline",
        "type": "uint256"
      },
      {
        "internalType": "bytes",
        "name": "_voterSignature",
        "type": "bytes"
      }
    ],
    "name": "castVoteBatch",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "string",
        "name": "",
        "type": "string"
      }
    ],
    "name": "codeToTpsId",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "string",
        "name": "_provinsi",
        "type": "string"
      },
      {
        "internalType": "string",
        "name": "_kotaDesa",
        "type": "string"
      }
    ],
    "name": "getTpsCountByRegion",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "count",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "bytes32",
        "name": "_merkleRoot",
        "type": "bytes32"
      },
      {
        "internalType": "string",
        "name": "_uniqueCode",
        "type": "string"
      },
      {
        "internalType": "string",
        "name": "_provinsi",
        "type": "string"
      },
      {
        "internalType": "string",
        "name": "_kotaDesa",
        "type": "string"
      },
      {
        "internalType": "string",
        "name": "_alamatLengkap",
        "type": "string"
      },
      {
        "internalType": "uint256",
        "name": "_startTime",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "_endTime",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "_registeredVoters",
        "type": "uint256"
      },
      {
        "components": [
          {
            "internalType": "string",
            "name": "firstName",
            "type": "string"
          },
          {
            "internalType": "string",
            "name": "lastName",
            "type": "string"
          },
          {
            "internalType": "string",
            "name": "description",
            "type": "string"
          },
          {
            "internalType": "string",
            "name": "photoIPFS",
            "type": "string"
          },
          {
            "internalType": "enum Glasslink.CandidateType",
            "name": "cType",
            "type": "uint8"
          }
        ],
        "internalType": "struct Glasslink.CandidateInput[]",
        "name": "_candidateList",
        "type": "tuple[]"
      },
      {
        "internalType": "address[]",
        "name": "_tpsRelayers",
        "type": "address[]"
      }
    ],
    "name": "createTPSWithCandidates",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "tpsId",
        "type": "uint256"
      }
    ],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "eip712Domain",
    "outputs": [
      {
        "internalType": "bytes1",
        "name": "fields",
        "type": "bytes1"
      },
      {
        "internalType": "string",
        "name": "name",
        "type": "string"
      },
      {
        "internalType": "string",
        "name": "version",
        "type": "string"
      },
      {
        "internalType": "uint256",
        "name": "chainId",
        "type": "uint256"
      },
      {
        "internalType": "address",
        "name": "verifyingContract",
        "type": "address"
      },
      {
        "internalType": "bytes32",
        "name": "salt",
        "type": "bytes32"
      },
      {
        "internalType": "uint256[]",
        "name": "extensions",
        "type": "uint256[]"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "getAllTpsIds",
    "outputs": [
      {
        "internalType": "uint256[]",
        "name": "",
        "type": "uint256[]"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "_tpsId",
        "type": "uint256"
      },
      {
        "internalType": "enum Glasslink.CandidateType",
        "name": "_cType",
        "type": "uint8"
      }
    ],
    "name": "getCandidatesByType",
    "outputs": [
      {
        "components": [
          {
            "internalType": "uint256",
            "name": "id",
            "type": "uint256"
          },
          {
            "internalType": "string",
            "name": "firstName",
            "type": "string"
          },
          {
            "internalType": "string",
            "name": "lastName",
            "type": "string"
          },
          {
            "internalType": "string",
            "name": "description",
            "type": "string"
          },
          {
            "internalType": "string",
            "name": "photoIPFS",
            "type": "string"
          },
          {
            "internalType": "enum Glasslink.CandidateType",
            "name": "candidateType",
            "type": "uint8"
          },
          {
            "internalType": "uint256",
            "name": "voteCount",
            "type": "uint256"
          },
          {
            "internalType": "bool",
            "name": "exists",
            "type": "bool"
          }
        ],
        "internalType": "struct Glasslink.Candidate[]",
        "name": "",
        "type": "tuple[]"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "getTpsCount",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "offset",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "limit",
        "type": "uint256"
      }
    ],
    "name": "getTpsIdsPaged",
    "outputs": [
      {
        "internalType": "uint256[]",
        "name": "",
        "type": "uint256[]"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      },
      {
        "internalType": "bytes32",
        "name": "",
        "type": "bytes32"
      }
    ],
    "name": "hasParticipated",
    "outputs": [
      {
        "internalType": "bool",
        "name": "",
        "type": "bool"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      },
      {
        "internalType": "bytes32",
        "name": "",
        "type": "bytes32"
      },
      {
        "internalType": "uint8",
        "name": "",
        "type": "uint8"
      }
    ],
    "name": "hasVoted",
    "outputs": [
      {
        "internalType": "bool",
        "name": "",
        "type": "bool"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      },
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "name": "isTpsRelayer",
    "outputs": [
      {
        "internalType": "bool",
        "name": "",
        "type": "bool"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "pendingAdmin",
    "outputs": [
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "_tpsId",
        "type": "uint256"
      },
      {
        "internalType": "address",
        "name": "_relayer",
        "type": "address"
      },
      {
        "internalType": "bool",
        "name": "_status",
        "type": "bool"
      }
    ],
    "name": "setTpsRelayer",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "name": "tpsEvents",
    "outputs": [
      {
        "internalType": "string",
        "name": "uniqueTPS",
        "type": "string"
      },
      {
        "internalType": "bytes32",
        "name": "merkleRoot",
        "type": "bytes32"
      },
      {
        "internalType": "string",
        "name": "provinsi",
        "type": "string"
      },
      {
        "internalType": "string",
        "name": "kotaDesa",
        "type": "string"
      },
      {
        "internalType": "string",
        "name": "alamatLengkap",
        "type": "string"
      },
      {
        "internalType": "uint256",
        "name": "startTime",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "endTime",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "registeredVoters",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "totalVoters",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "_newAdmin",
        "type": "address"
      }
    ],
    "name": "transferAdmin",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  }
] as const;

export const votingContract = getContract({
  client,
  chain: monadChain,
  address: CONTRACT_ADDRESS,
  abi: VOTING_ABI,
});
