const hre = require("hardhat");

async function main() {
  console.log("🚀 开始部署 PrivacyCreditScoring 合约...\n");

  // 获取部署账户
  const [deployer] = await hre.ethers.getSigners();
  console.log("📍 部署账户:", deployer.address);

  // 检查账户余额
  const balance = await hre.ethers.provider.getBalance(deployer.address);
  console.log("💰 账户余额:", hre.ethers.formatEther(balance), "ETH\n");

  if (balance === 0n) {
    console.error("❌ 错误: 账户余额为 0，请先充值 Sepolia 测试网 ETH");
    console.log("💡 获取测试 ETH: https://sepoliafaucet.com/");
    process.exit(1);
  }

  // 部署合约
  console.log("📝 编译合约...");
  const PrivacyCreditScoring = await hre.ethers.getContractFactory("PrivacyCreditScoring");

  console.log("🔄 部署中...");
  const creditScoring = await PrivacyCreditScoring.deploy();

  await creditScoring.waitForDeployment();

  const contractAddress = await creditScoring.getAddress();

  console.log("\n✅ 合约部署成功!");
  console.log("📍 合约地址:", contractAddress);
  console.log("🔗 区块浏览器:", `https://sepolia.etherscan.io/address/${contractAddress}`);
  console.log("👤 所有者地址:", deployer.address);

  // 等待几个区块确认
  console.log("\n⏳ 等待区块确认...");
  await creditScoring.deploymentTransaction().wait(5);

  console.log("\n✅ 部署完成！");

  // 如果有 Etherscan API Key，验证合约
  if (process.env.ETHERSCAN_API_KEY) {
    console.log("\n🔍 验证合约中...");
    try {
      await hre.run("verify:verify", {
        address: contractAddress,
        constructorArguments: [],
      });
      console.log("✅ 合约验证成功!");
    } catch (error) {
      console.log("⚠️  合约验证失败:", error.message);
    }
  }

  // 保存部署信息
  const deploymentInfo = {
    network: hre.network.name,
    contractAddress: contractAddress,
    deployer: deployer.address,
    deploymentTime: new Date().toISOString(),
    blockNumber: await hre.ethers.provider.getBlockNumber(),
  };

  console.log("\n📋 部署信息:");
  console.log(JSON.stringify(deploymentInfo, null, 2));

  // 将部署信息写入文件
  const fs = require("fs");
  const path = require("path");
  const deploymentPath = path.join(__dirname, "..", "deployment.json");
  fs.writeFileSync(deploymentPath, JSON.stringify(deploymentInfo, null, 2));
  console.log("\n💾 部署信息已保存到 deployment.json");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ 部署失败:", error);
    process.exit(1);
  });
