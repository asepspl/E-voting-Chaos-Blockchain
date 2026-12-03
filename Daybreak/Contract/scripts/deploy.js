const { ethers } = require("hardhat");

async function main() {
  console.log("Memulai deployment smart contract Glasslink...");

  const [deployer] = await ethers.getSigners();
  console.log("Deployer address:", deployer.address);
  
  const balance = await ethers.provider.getBalance(deployer.address);
  console.log("Deployer balance:", ethers.formatEther(balance), "MON");

  // Get the contract factory
  const Glasslink = await ethers.getContractFactory("Glasslink");
  
  // Deploy the contract
  const contract = await Glasslink.deploy();
  await contract.waitForDeployment();

  const contractAddress = await contract.getAddress();
  console.log("=========================================");
  console.log("Glasslink BERHASIL DI-DEPLOY!");
  console.log("Contract Address:", contractAddress);
  console.log("=========================================");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Error during deployment:", error);
    process.exit(1);
  });
