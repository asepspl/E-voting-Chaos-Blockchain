// SPDX-License-Identifier: MIT
//
// PENTING — konfigurasi compiler wajib (hardhat.config.ts):
//   solidity: { settings: { viaIR: true, optimizer: { enabled: true, runs: 200 } } }
// Tanpa viaIR: true, compile akan GAGAL dengan "Stack too deep" di
// createTPSWithCandidates dan castVoteBatch (lihat PRD_Glasslink_RegionDetection_v1.md, bagian 6.3).
//
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/cryptography/EIP712.sol";

library MerkleProof {
    function verify(bytes32[] memory proof, bytes32 root, bytes32 leaf) internal pure returns (bool) {
        bytes32 computedHash = leaf;
        for (uint256 i = 0; i < proof.length; i++) {
            bytes32 proofElement = proof[i];
            if (computedHash <= proofElement)
                computedHash = keccak256(abi.encodePacked(computedHash, proofElement));
            else
                computedHash = keccak256(abi.encodePacked(proofElement, computedHash));
        }
        return computedHash == root;
    }
}

contract Glasslink is EIP712 {
    using MerkleProof for bytes32[];

    enum CandidateType {
        PRESIDEN, DPR_RI, DPD_RI, DPRD_PROV, DPRD_KAB_KOTA,
        GUBERNUR, BUPATI, WALIKOTA, KADES
    }

    struct Candidate {
        uint256 id;
        string firstName;
        string lastName;
        string description;
        string photoIPFS;
        CandidateType candidateType;
        uint256 voteCount;
        bool exists;
    }

    struct CandidateInput {
        string firstName;
        string lastName;
        string description;
        string photoIPFS;
        CandidateType cType;
    }

    struct TPSEvent {
        string uniqueTPS;
        bytes32 merkleRoot;
        string provinsi;
        string kotaDesa;
        string alamatLengkap;
        uint256 startTime;
        uint256 endTime;
        uint256 registeredVoters;
        uint256 totalVoters;
    }

    address public admin;
    address public pendingAdmin;

    mapping(uint256 => mapping(address => bool)) public isTpsRelayer;

    uint256 private _tpsCounter;
    uint256 public constant MIN_TPS_DURATION = 1 hours;

    mapping(uint256 => uint256) private _tpsCandidateCounter;
    mapping(uint256 => TPSEvent) public tpsEvents;
    mapping(uint256 => mapping(uint256 => Candidate)) public candidates;
    mapping(uint256 => mapping(uint8 => uint256[])) private tpsCandidateIds;
    mapping(uint256 => mapping(bytes32 => mapping(uint8 => bool))) public hasVoted;
    mapping(uint256 => mapping(bytes32 => bool)) public hasParticipated;

    mapping(string => uint256) public codeToTpsId;
    mapping(bytes32 => uint256) public regionTpsCount;

    uint256[] public allTpsIds;

    bytes32 private constant VOTE_TYPEHASH = keccak256(
        "CastVote(uint256 tpsId,bytes32 voterLeaf,uint256[] candidateIds,uint256 deadline)"
    );

    event TPSCreated(uint256 indexed tpsId, string uniqueTPS, bytes32 merkleRoot);
    event VoteBatchCast(uint256 indexed tpsId, bytes32 indexed voterLeaf, uint256[] candidateIds);
    event AdminTransferProposed(address indexed currentAdmin, address indexed proposedAdmin);
    event AdminTransferred(address indexed oldAdmin, address indexed newAdmin);

    event RelayerStatusUpdated(uint256 indexed tpsId, address indexed relayer, bool status);

    modifier onlyAdmin() {
        require(msg.sender == admin, "Caller bukan admin");
        _;
    }

    modifier onlyTpsRelayer(uint256 _tpsId) {
        require(isTpsRelayer[_tpsId][msg.sender], "Caller bukan relayer resmi TPS ini");
        _;
    }

    constructor() EIP712("Glasslink", "1") {
        admin = msg.sender;
    }

    function transferAdmin(address _newAdmin) external onlyAdmin {
        require(_newAdmin != address(0), "Admin baru tidak boleh zero address");
        require(_newAdmin != admin, "Sudah menjadi admin");
        pendingAdmin = _newAdmin;
        emit AdminTransferProposed(admin, _newAdmin);
    }

    function acceptAdmin() external {
        require(msg.sender == pendingAdmin, "Bukan pending admin");
        emit AdminTransferred(admin, pendingAdmin);
        admin = pendingAdmin;
        pendingAdmin = address(0);
    }

    function setTpsRelayer(uint256 _tpsId, address _relayer, bool _status) external onlyAdmin {
        require(_relayer != address(0), "Relayer tidak boleh zero address");
        require(tpsEvents[_tpsId].startTime != 0, "TPS belum dibuat");
        isTpsRelayer[_tpsId][_relayer] = _status;
        emit RelayerStatusUpdated(_tpsId, _relayer, _status);
    }

    function createTPSWithCandidates(
        bytes32 _merkleRoot,
        string calldata _uniqueCode,
        string calldata _provinsi,
        string calldata _kotaDesa,
        string calldata _alamatLengkap,
        uint256 _startTime,
        uint256 _endTime,
        uint256 _registeredVoters,
        CandidateInput[] calldata _candidateList,
        address[] calldata _tpsRelayers
    ) external onlyAdmin returns (uint256 tpsId) {
        require(_merkleRoot != bytes32(0), "Merkle root kosong");
        require(bytes(_uniqueCode).length >= 6, "Kode unik TPS terlalu pendek (min 6 karakter)");
        require(bytes(_uniqueCode).length <= 32, "Kode unik TPS terlalu panjang (maks 32 karakter)");
        require(codeToTpsId[_uniqueCode] == 0, "Kode unik TPS sudah digunakan");
        require(_startTime < _endTime, "Waktu tidak valid");
        require(_startTime >= block.timestamp, "Waktu mulai tidak boleh di masa lalu");
        require(_endTime - _startTime >= MIN_TPS_DURATION, "Durasi TPS minimal 1 jam");
        require(_candidateList.length > 0, "Harus ada minimal 1 kandidat");
        require(_registeredVoters > 0, "Jumlah pemilih terdaftar (DPT) harus lebih dari 0");
        require(_tpsRelayers.length > 0, "Harus ada minimal 1 relayer");

        _tpsCounter++;
        tpsId = _tpsCounter;

        codeToTpsId[_uniqueCode] = tpsId;
        regionTpsCount[keccak256(abi.encodePacked(_provinsi, _kotaDesa))]++;

        for (uint256 i = 0; i < _tpsRelayers.length; i++) {
            require(_tpsRelayers[i] != address(0), "Relayer tidak boleh zero address");
            isTpsRelayer[tpsId][_tpsRelayers[i]] = true;
            emit RelayerStatusUpdated(tpsId, _tpsRelayers[i], true);
        }

        TPSEvent storage t = tpsEvents[tpsId];
        t.uniqueTPS        = _uniqueCode;
        t.merkleRoot       = _merkleRoot;
        t.provinsi         = _provinsi;
        t.kotaDesa         = _kotaDesa;
        t.alamatLengkap    = _alamatLengkap;
        t.startTime        = _startTime;
        t.endTime          = _endTime;
        t.registeredVoters = _registeredVoters;

        allTpsIds.push(tpsId);

        for (uint256 i = 0; i < _candidateList.length; i++) {
            _addCandidateInternal(tpsId, _candidateList[i]);
        }

        emit TPSCreated(tpsId, _uniqueCode, _merkleRoot);
    }

    function _addCandidateInternal(uint256 _tpsId, CandidateInput calldata _input) internal {
        _tpsCandidateCounter[_tpsId]++;
        uint256 cId = _tpsCandidateCounter[_tpsId];

        candidates[_tpsId][cId] = Candidate({
            id: cId,
            firstName: _input.firstName,
            lastName: _input.lastName,
            description: _input.description,
            photoIPFS: _input.photoIPFS,
            candidateType: _input.cType,
            voteCount: 0,
            exists: true
        });

        tpsCandidateIds[_tpsId][uint8(_input.cType)].push(cId);
    }

    function castVoteBatch(
        uint256 _tpsId,
        bytes32[] calldata _proof,
        bytes32 _voterLeaf,
        address _voterAuthAddress,
        uint256[] calldata _candidateIds,
        uint256 _deadline,
        bytes calldata _voterSignature
    ) external onlyTpsRelayer(_tpsId) {
        TPSEvent storage t = tpsEvents[_tpsId];

        require(block.timestamp >= t.startTime, "Voting belum dimulai");
        require(block.timestamp <= t.endTime, "Voting sudah selesai");
        require(block.timestamp <= _deadline, "Signature kedaluwarsa");
        require(_candidateIds.length > 0, "Tidak ada kandidat dipilih");

        require(_voterAuthAddress != address(0), "Auth address tidak valid");
        bytes32 combinedLeaf = keccak256(abi.encodePacked(_voterLeaf, _voterAuthAddress));
        require(_proof.verify(t.merkleRoot, combinedLeaf), "Bukti Merkle tidak valid");

        bytes32 structHash = keccak256(
            abi.encode(
                VOTE_TYPEHASH,
                _tpsId,
                _voterLeaf,
                keccak256(abi.encodePacked(_candidateIds)),
                _deadline
            )
        );
        bytes32 digest = _hashTypedDataV4(structHash);
        address recovered = ECDSA.recover(digest, _voterSignature);
        require(recovered != address(0), "Signature gagal di-recover");
        require(recovered == _voterAuthAddress, "Signature voter tidak valid");

        bool[9] memory categoryUsedThisCall;
        for (uint256 i = 0; i < _candidateIds.length; i++) {
            uint256 cId = _candidateIds[i];
            require(candidates[_tpsId][cId].exists, "Kandidat tidak ditemukan");
            uint8 cType = uint8(candidates[_tpsId][cId].candidateType);
            require(!hasVoted[_tpsId][_voterLeaf][cType], "Sudah memilih untuk kategori ini");
            require(!categoryUsedThisCall[cType], "Kategori duplikat dalam satu transaksi");
            categoryUsedThisCall[cType] = true;
        }

        for (uint256 i = 0; i < _candidateIds.length; i++) {
            uint256 cId = _candidateIds[i];
            uint8 cType = uint8(candidates[_tpsId][cId].candidateType);
            hasVoted[_tpsId][_voterLeaf][cType] = true;
            candidates[_tpsId][cId].voteCount++;
        }

        if (!hasParticipated[_tpsId][_voterLeaf]) {
            hasParticipated[_tpsId][_voterLeaf] = true;
            t.totalVoters++;
        }

        emit VoteBatchCast(_tpsId, _voterLeaf, _candidateIds);
    }

    function getCandidatesByType(uint256 _tpsId, CandidateType _cType) external view returns (Candidate[] memory) {
        uint256[] storage ids = tpsCandidateIds[_tpsId][uint8(_cType)];
        Candidate[] memory result = new Candidate[](ids.length);
        for (uint256 i = 0; i < ids.length; i++) {
            result[i] = candidates[_tpsId][ids[i]];
        }
        return result;
    }

    function getAllTpsIds() external view returns (uint256[] memory) {
        return allTpsIds;
    }

    function getTpsIdsPaged(uint256 offset, uint256 limit) external view returns (uint256[] memory) {
        uint256 total = allTpsIds.length;
        if (offset >= total) return new uint256[](0);
        uint256 end = offset + limit > total ? total : offset + limit;
        uint256[] memory result = new uint256[](end - offset);
        for (uint256 i = offset; i < end; i++) {
            result[i - offset] = allTpsIds[i];
        }
        return result;
    }

    function getTpsCount() external view returns (uint256) {
        return _tpsCounter;
    }

    function getTpsCountByRegion(string calldata _provinsi, string calldata _kotaDesa) external view returns (uint256) {
        return regionTpsCount[keccak256(abi.encodePacked(_provinsi, _kotaDesa))];
    }


    function _toString(uint256 value) internal pure returns (string memory) {
        if (value == 0) return "0";
        uint256 temp = value;
        uint256 digits;
        while (temp != 0) { digits++; temp /= 10; }
        bytes memory buffer = new bytes(digits);
        while (value != 0) {
            digits--;
            buffer[digits] = bytes1(uint8(48 + uint256(value % 10)));
            value /= 10;
        }
        return string(buffer);
    }
}
