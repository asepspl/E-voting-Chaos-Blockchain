const { expect } = require("chai");
const { ethers } = require("hardhat");
const { MerkleTree } = require("merkletreejs");

describe("Glasslink", function () {
  let contract;
  let admin;
  let relayer;
  let proposedAdmin;
  let voterWallet;
  let attackerWallet;

  beforeEach(async function () {
    [admin, relayer, proposedAdmin, attackerWallet] = await ethers.getSigners();
    voterWallet = ethers.Wallet.createRandom();

    // Deploy Glasslink
    const Glasslink = await ethers.getContractFactory("Glasslink");
    contract = await Glasslink.deploy();
    await contract.waitForDeployment();
  });

  it("Should set the correct admin on deploy and revert setTpsRelayer if TPS not created", async function () {
    expect(await contract.admin()).to.equal(admin.address);
    await expect(
      contract.connect(admin).setTpsRelayer(1, relayer.address, true)
    ).to.be.revertedWith("TPS belum dibuat");
  });

  describe("Voting with on-chain auth & relayer", function () {
    let tpsId;
    let voterLeaf;
    let authAddress;
    let combinedLeaf;
    let tree;
    let proof;
    let root;

    beforeEach(async function () {
      tpsId = 1;
      voterLeaf = ethers.keccak256(ethers.toUtf8Bytes("voter-identity-12345"));
      authAddress = voterWallet.address;

      // combinedLeaf = keccak256(abi.encodePacked(voterLeaf, voterAuthAddress))
      // In JS, abi.encodePacked is solidityPacked
      combinedLeaf = ethers.solidityPackedKeccak256(
        ["bytes32", "address"],
        [voterLeaf, authAddress]
      );

      // Build Merkle tree with hashLeaves: false (since combinedLeaf is already the leaf hash)
      tree = new MerkleTree([combinedLeaf], ethers.keccak256, {
        sortPairs: true,
        hashLeaves: false,
      });

      root = tree.getHexRoot();
      proof = tree.getHexProof(combinedLeaf);

      // Create TPS
      const candidateList = [
        {
          firstName: "Jokowi",
          lastName: "Amin",
          description: "Paslon 01",
          photoIPFS: "Qm1",
          cType: 0, // CandidateType.PRESIDEN
        },
        {
          firstName: "Prabowo",
          lastName: "Gibran",
          description: "Paslon 02",
          photoIPFS: "Qm2",
          cType: 0, // CandidateType.PRESIDEN
        }
      ];

      const latestBlock = await ethers.provider.getBlock("latest");
      const startTime = latestBlock.timestamp + 10;
      const endTime = startTime + 3600 * 2; // 2 hours from now

      await contract.connect(admin).createTPSWithCandidates(
        root,
        "TPS-1-A3F7", // uniqueCode
        "DKI Jakarta",
        "Jakarta Pusat",
        "Kec. Gambir, Kel. Gambir",
        startTime,
        endTime,
        1, // 1 registered voter
        candidateList,
        [relayer.address]
      );

      // Advance time so that voting starts
      await ethers.provider.send("evm_increaseTime", [10]);
      await ethers.provider.send("evm_mine");
    });

    it("Should allow valid vote via relayer with correct EIP-712 signature", async function () {
      const deadline = Math.floor(Date.now() / 1000) + 600; // 10 minutes from now
      const candidateIds = [1];

      // Sign EIP-712
      const domain = {
        name: "Glasslink",
        version: "1",
        chainId: (await ethers.provider.getNetwork()).chainId,
        verifyingContract: await contract.getAddress(),
      };

      const types = {
        CastVote: [
          { name: "tpsId", type: "uint256" },
          { name: "voterLeaf", type: "bytes32" },
          { name: "candidateIds", type: "uint256[]" },
          { name: "deadline", type: "uint256" },
        ],
      };

      const message = {
        tpsId: tpsId,
        voterLeaf: voterLeaf,
        candidateIds: candidateIds,
        deadline: deadline,
      };

      const signature = await voterWallet.signTypedData(domain, types, message);

      // Verify that relayer can cast the vote
      await expect(
        contract.connect(relayer).castVoteBatch(
          tpsId,
          proof,
          voterLeaf,
          authAddress,
          candidateIds,
          deadline,
          signature
        )
      ).to.emit(contract, "VoteBatchCast").withArgs(tpsId, voterLeaf, candidateIds);

      // Verify voteCount of the candidate has increased
      const candidate = await contract.candidates(tpsId, 1);
      expect(candidate.voteCount).to.equal(1);
    });

    it("Should revert if called by non-relayer", async function () {
      const deadline = Math.floor(Date.now() / 1000) + 600;
      const candidateIds = [1];
      const signature = "0x" + "00".repeat(65); // Dummy signature

      await expect(
        contract.connect(attackerWallet).castVoteBatch(
          tpsId,
          proof,
          voterLeaf,
          authAddress,
          candidateIds,
          deadline,
          signature
        )
      ).to.be.revertedWith("Caller bukan relayer resmi TPS ini");
    });

    it("Should revert if relayer of TPS 1 tries to submit vote on TPS 2", async function () {
      const deadline = Math.floor(Date.now() / 1000) + 600;
      const candidateIds = [1];
      const signature = "0x" + "00".repeat(65); // Dummy signature

      await expect(
        contract.connect(relayer).castVoteBatch(
          2, // Different tpsId
          proof,
          voterLeaf,
          authAddress,
          candidateIds,
          deadline,
          signature
        )
      ).to.be.revertedWith("Caller bukan relayer resmi TPS ini");
    });

    it("Should revert if relayer status is revoked", async function () {
      // Revoke relayer
      await contract.connect(admin).setTpsRelayer(tpsId, relayer.address, false);

      const deadline = Math.floor(Date.now() / 1000) + 600;
      const candidateIds = [1];
      const signature = "0x" + "00".repeat(65); // Dummy signature

      await expect(
        contract.connect(relayer).castVoteBatch(
          tpsId,
          proof,
          voterLeaf,
          authAddress,
          candidateIds,
          deadline,
          signature
        )
      ).to.be.revertedWith("Caller bukan relayer resmi TPS ini");
    });

    it("Should revert createTPSWithCandidates if relayer list is empty", async function () {
      const candidateList = [
        {
          firstName: "Jokowi",
          lastName: "Amin",
          description: "Paslon 01",
          photoIPFS: "Qm1",
          cType: 0,
        }
      ];
      const latestBlock = await ethers.provider.getBlock("latest");
      const startTime = latestBlock.timestamp + 10;
      const endTime = startTime + 3600 * 2;

      await expect(
        contract.connect(admin).createTPSWithCandidates(
          root,
          "TPS-1-EMPTY", // uniqueCode
          "DKI Jakarta",
          "Jakarta Pusat",
          "Kec. Gambir, Kel. Gambir",
          startTime,
          endTime,
          1,
          candidateList,
          [] // Empty relayer list
        )
      ).to.be.revertedWith("Harus ada minimal 1 relayer");
    });

    it("Should revert createTPSWithCandidates if uniqueCode is duplicate", async function () {
      const candidateList = [
        { firstName: "Jokowi", lastName: "Amin", description: "Paslon 01", photoIPFS: "Qm1", cType: 0 }
      ];
      const latestBlock = await ethers.provider.getBlock("latest");
      const startTime = latestBlock.timestamp + 10;
      const endTime = startTime + 3600 * 2;

      // "TPS-1-A3F7" is already created in the beforeEach hook.
      // Trying to create another TPS with SAME uniqueCode should revert immediately.
      await expect(
        contract.connect(admin).createTPSWithCandidates(
          root, "TPS-1-A3F7", "Jawa Barat", "Bogor",
          "Kec. Ciawi", startTime, endTime, 1, candidateList, [relayer.address]
        )
      ).to.be.revertedWith("Kode unik TPS sudah digunakan");
    });

    it("Should allow TPS-1 Bojong Gede and TPS-1 Citayam with different uniqueCodes", async function () {
      const candidateList = [
        { firstName: "Jokowi", lastName: "Amin", description: "Paslon 01", photoIPFS: "Qm1", cType: 0 }
      ];

      // Build merkle trees for each TPS
      const leaf1 = ethers.solidityPackedKeccak256(["bytes32", "address"], [ethers.keccak256(ethers.toUtf8Bytes("voter-1")), relayer.address]);
      const tree1 = new MerkleTree([leaf1], ethers.keccak256, { sortPairs: true, hashLeaves: false });
      const leaf2 = ethers.solidityPackedKeccak256(["bytes32", "address"], [ethers.keccak256(ethers.toUtf8Bytes("voter-2")), relayer.address]);
      const tree2 = new MerkleTree([leaf2], ethers.keccak256, { sortPairs: true, hashLeaves: false });

      const latestBlock = await ethers.provider.getBlock("latest");
      const s = latestBlock.timestamp + 10;
      const e = s + 3600 * 2;

      // TPS 1 Bojong Gede (will be internal tpsId = 2)
      const tx1 = await contract.connect(admin).createTPSWithCandidates(
        tree1.getHexRoot(), "TPS-1-B2K9", "Jawa Barat", "Bojong Gede",
        "Kel. Bojong Gede", s, e, 1, candidateList, [relayer.address]
      );
      await tx1.wait();

      // TPS 1 Citayam (will be internal tpsId = 3, local number same, uniqueCode berbeda)
      const latestBlock2 = await ethers.provider.getBlock("latest");
      const s2 = latestBlock2.timestamp + 10;
      const e2 = s2 + 3600 * 2;
      const tx2 = await contract.connect(admin).createTPSWithCandidates(
        tree2.getHexRoot(), "TPS-1-X7QR", "Jawa Barat", "Citayam",
        "Kel. Citayam", s2, e2, 1, candidateList, [relayer.address]
      );
      await tx2.wait();

      // Verify codeToTpsId reverse lookup
      expect(await contract.codeToTpsId("TPS-1-B2K9")).to.equal(2);
      expect(await contract.codeToTpsId("TPS-1-X7QR")).to.equal(3);

      // Verify uniqueTPS stored in tpsEvents
      const tps2 = await contract.tpsEvents(2);
      const tps3 = await contract.tpsEvents(3);
      expect(tps2[0]).to.equal("TPS-1-B2K9"); // uniqueTPS = index 0
      expect(tps3[0]).to.equal("TPS-1-X7QR");

      // Both kotaDesa are different
      expect(tps2[3]).to.equal("Bojong Gede");
      expect(tps3[3]).to.equal("Citayam");

      // Verify regional counts
      expect(await contract.getTpsCountByRegion("Jawa Barat", "Bojong Gede")).to.equal(1);
      expect(await contract.getTpsCountByRegion("Jawa Barat", "Citayam")).to.equal(1);
      expect(await contract.getTpsCountByRegion("DKI Jakarta", "Jakarta Pusat")).to.equal(1);
      expect(await contract.getTpsCountByRegion("Jawa Barat", "NonExistent")).to.equal(0);
    });

    it("Should revert on invalid EIP-712 signature", async function () {
      const deadline = Math.floor(Date.now() / 1000) + 600;
      const candidateIds = [1];

      // Sign with attackerWallet instead of voterWallet
      const domain = {
        name: "Glasslink",
        version: "1",
        chainId: (await ethers.provider.getNetwork()).chainId,
        verifyingContract: await contract.getAddress(),
      };

      const types = {
        CastVote: [
          { name: "tpsId", type: "uint256" },
          { name: "voterLeaf", type: "bytes32" },
          { name: "candidateIds", type: "uint256[]" },
          { name: "deadline", type: "uint256" },
        ],
      };

      const message = {
        tpsId: tpsId,
        voterLeaf: voterLeaf,
        candidateIds: candidateIds,
        deadline: deadline,
      };

      // Attacker signs but it tries to pass voterAuthAddress
      const invalidSignature = await attackerWallet.signTypedData(domain, types, message);

      await expect(
        contract.connect(relayer).castVoteBatch(
          tpsId,
          proof,
          voterLeaf,
          authAddress,
          candidateIds,
          deadline,
          invalidSignature
        )
      ).to.be.revertedWith("Signature voter tidak valid");
    });

    it("Should revert if signature has expired", async function () {
      const deadline = Math.floor(Date.now() / 1000) - 10; // Already expired 10 seconds ago
      const candidateIds = [1];

      const domain = {
        name: "Glasslink",
        version: "1",
        chainId: (await ethers.provider.getNetwork()).chainId,
        verifyingContract: await contract.getAddress(),
      };

      const types = {
        CastVote: [
          { name: "tpsId", type: "uint256" },
          { name: "voterLeaf", type: "bytes32" },
          { name: "candidateIds", type: "uint256[]" },
          { name: "deadline", type: "uint256" },
        ],
      };

      const message = {
        tpsId: tpsId,
        voterLeaf: voterLeaf,
        candidateIds: candidateIds,
        deadline: deadline,
      };

      const signature = await voterWallet.signTypedData(domain, types, message);

      await expect(
        contract.connect(relayer).castVoteBatch(
          tpsId,
          proof,
          voterLeaf,
          authAddress,
          candidateIds,
          deadline,
          signature
        )
      ).to.be.revertedWith("Signature kedaluwarsa");
    });

    it("Should prevent double voting for the same candidate category", async function () {
      const deadline = Math.floor(Date.now() / 1000) + 600;
      const candidateIds = [1];

      const domain = {
        name: "Glasslink",
        version: "1",
        chainId: (await ethers.provider.getNetwork()).chainId,
        verifyingContract: await contract.getAddress(),
      };

      const types = {
        CastVote: [
          { name: "tpsId", type: "uint256" },
          { name: "voterLeaf", type: "bytes32" },
          { name: "candidateIds", type: "uint256[]" },
          { name: "deadline", type: "uint256" },
        ],
      };

      const message = {
        tpsId: tpsId,
        voterLeaf: voterLeaf,
        candidateIds: candidateIds,
        deadline: deadline,
      };

      const signature = await voterWallet.signTypedData(domain, types, message);

      // First vote succeeds
      await contract.connect(relayer).castVoteBatch(
        tpsId,
        proof,
        voterLeaf,
        authAddress,
        candidateIds,
        deadline,
        signature
      );

      // Second vote fails
      const newDeadline = Math.floor(Date.now() / 1000) + 600;
      const newMessage = { ...message, deadline: newDeadline };
      const newSignature = await voterWallet.signTypedData(domain, types, newMessage);

      await expect(
        contract.connect(relayer).castVoteBatch(
          tpsId,
          proof,
          voterLeaf,
          authAddress,
          candidateIds,
          newDeadline,
          newSignature
        )
      ).to.be.revertedWith("Sudah memilih untuk kategori ini");
    });

    it("Should prevent duplicate categories in a single transaction", async function () {
      const deadline = Math.floor(Date.now() / 1000) + 600;
      const candidateIds = [1, 2]; // Both candidate 1 and 2 are PRESIDEN (CandidateType 0)

      const domain = {
        name: "Glasslink",
        version: "1",
        chainId: (await ethers.provider.getNetwork()).chainId,
        verifyingContract: await contract.getAddress(),
      };

      const types = {
        CastVote: [
          { name: "tpsId", type: "uint256" },
          { name: "voterLeaf", type: "bytes32" },
          { name: "candidateIds", type: "uint256[]" },
          { name: "deadline", type: "uint256" },
        ],
      };

      const message = {
        tpsId: tpsId,
        voterLeaf: voterLeaf,
        candidateIds: candidateIds,
        deadline: deadline,
      };

      const signature = await voterWallet.signTypedData(domain, types, message);

      await expect(
        contract.connect(relayer).castVoteBatch(
          tpsId,
          proof,
          voterLeaf,
          authAddress,
          candidateIds,
          deadline,
          signature
        )
      ).to.be.revertedWith("Kategori duplikat dalam satu transaksi");
    });
  });
});
