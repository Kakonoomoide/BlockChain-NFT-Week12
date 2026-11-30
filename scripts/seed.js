const { ethers } = require("ethers");
const fs = require("node:fs");
const path = require("node:path");

// ===== KONFIGURASI (edit bagian ini saja) =====
const RPC_URL = "http://10.64.24.101:8585"; // server: 'http://10.64.24.101:8585'
const CHAIN_ID = 1912;
const CONTRACT_ADDRESS = "0xGantiDenganAlamatKontrakNFTMarketAnda"; // Ganti dengan alamat kontrak NFTMarket Anda
const ABI_PATH = path.resolve("artifacts", "NFTMarket.json");

const FUND_PER_WALLET = "5"; // saldo native yang dikirim ke tiap wallet demo (buat beli NFT + gas)

// NFT awal milik Demo 1: [nama, deskripsi, harga jual atau null]
const SEED_NFTS = [
  ["Lukisan Digital #1", "Karya pertama Demo 1", "1"],
  ["Kucing Pixel", "Belum dijual", null],
];
// ==============================================

try {
  process.loadEnvFile(".env");
} catch {}
const abi = (() => {
  const j = JSON.parse(fs.readFileSync(ABI_PATH, "utf8"));
  return Array.isArray(j) ? j : j.abi;
})();

async function main() {
  if (!ethers.isAddress(CONTRACT_ADDRESS))
    throw new Error("CONTRACT_ADDRESS belum diisi di seed.js");
  if (!process.env.PRIVATE_KEY)
    throw new Error("PRIVATE_KEY belum diisi di .env");
  const demoKeys = (process.env.DEMO_KEYS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (demoKeys.length < 2)
    throw new Error(
      "Butuh minimal 2 DEMO_KEYS. Jalankan: node scripts/newkeys.js 2",
    );

  const provider = new ethers.JsonRpcProvider(RPC_URL, CHAIN_ID, {
    cacheTimeout: -1,
    staticNetwork: true,
  });
  if ((await provider.getCode(CONTRACT_ADDRESS)) === "0x")
    throw new Error(`Tidak ada contract di ${CONTRACT_ADDRESS}`);

  const admin = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
  const demo = demoKeys.map((k) => new ethers.Wallet(k, provider));

  console.log("Admin :", admin.address);
  for (const [i, w] of demo.entries()) {
    const tx = await admin.sendTransaction({
      to: w.address,
      value: ethers.parseEther(FUND_PER_WALLET),
    });
    await tx.wait();
    console.log(
      `+ Demo ${i + 1} (${w.address}) diberi ${FUND_PER_WALLET} native`,
    );
  }

  const market = new ethers.Contract(CONTRACT_ADDRESS, abi, demo[0]);
  for (const [name, desc, price] of SEED_NFTS) {
    let tx = await market.mint(name, desc);
    await tx.wait();
    const id = Number(await market.nextId()) - 1;
    console.log(`+ NFT #${id} "${name}" dicetak oleh Demo 1`);
    if (price) {
      tx = await market.list(id, ethers.parseEther(price));
      await tx.wait();
      console.log(`  dijual ${price}`);
    }
  }
}

main().catch((e) => {
  console.error(e.reason || e.message || e);
  process.exitCode = 1;
});
