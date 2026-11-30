// Skenario: A bikin NFT -> B beli -> A beli lagi -> B beli lagi, lalu cetak riwayat.
// Jalankan SETELAH seed (wallet demo butuh saldo).
const { ethers } = require("ethers");
const fs = require("node:fs");
const path = require("node:path");

// ===== KONFIGURASI =====
const RPC_URL = "http://10.64.24.101:8585";
const CHAIN_ID = 1912;
const CONTRACT_ADDRESS = "0xGantiDenganAlamatKontrakNFTMarketAnda"; // Ganti dengan alamat kontrak NFTMarket Anda
const ABI_PATH = path.resolve("artifacts", "NFTMarket.json");
// =======================

try {
  process.loadEnvFile(".env");
} catch {}
const abi = (() => {
  const j = JSON.parse(fs.readFileSync(ABI_PATH, "utf8"));
  return Array.isArray(j) ? j : j.abi;
})();

async function main() {
  const demoKeys = (process.env.DEMO_KEYS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (demoKeys.length < 2) throw new Error("Butuh minimal 2 DEMO_KEYS di .env");

  const provider = new ethers.JsonRpcProvider(RPC_URL, CHAIN_ID, {
    cacheTimeout: -1,
    staticNetwork: true,
  });
  const A = new ethers.Wallet(demoKeys[0], provider);
  const B = new ethers.Wallet(demoKeys[1], provider);
  const market = new ethers.Contract(CONTRACT_ADDRESS, abi, provider);
  const name = (addr) =>
    addr === A.address
      ? "A (Demo 1)"
      : addr === B.address
        ? "B (Demo 2)"
        : addr === ethers.ZeroAddress
          ? "-"
          : addr;
  const send = async (label, p) => {
    const tx = await p;
    await tx.wait();
    console.log("  ok:", label);
  };

  console.log("A:", A.address, "\nB:", B.address, "\n");

  await send(
    "A mint NFT",
    market.connect(A).mint("NFT Estafet", "Dipindah-tangankan A dan B"),
  );
  const id = Number(await market.nextId()) - 1;
  console.log("  id NFT =", id);

  const steps = [
    [A, B, "1"],
    [B, A, "2"],
    [A, B, "3"],
  ]; // [penjual, pembeli, harga]
  for (const [seller, buyer, price] of steps) {
    const p = ethers.parseEther(price);
    await send(
      `${name(seller.address)} list ${price}`,
      market.connect(seller).list(id, p),
    );
    await send(
      `${name(buyer.address)} beli ${price}`,
      market.connect(buyer).buy(id, { value: p }),
    );
  }

  console.log("\nRiwayat kepemilikan NFT #" + id);
  for (const r of await market.getHistory(id)) {
    console.log(
      `  ${new Date(Number(r.timestamp) * 1000).toLocaleString()}  ${name(r.from)} -> ${name(r.to)}  harga ${ethers.formatEther(r.price)}`,
    );
  }
  console.log("Pemilik sekarang:", name((await market.getItem(id)).owner));
}

main().catch((e) => {
  console.error(e.reason || e.message || e);
  process.exitCode = 1;
});
