"use strict";

const { ethers } = require("ethers");
const fs = require("node:fs");
const path = require("node:path");

const RPC_URL = "http://10.64.24.101:8585";
const CHAIN_ID = 1912;
const CONTRACT_ADDRESS = "0xGantiDenganAlamatKontrakNFTMarketAnda"; // Ganti dengan alamat kontrak NFTMarket Anda
const ABI_PATH = path.resolve("artifacts", "NFTMarket.json");
const SYMBOL = "CMU";

try {
  process.loadEnvFile(".env");
} catch {}

if (!ethers.isAddress(CONTRACT_ADDRESS)) {
  throw new Error(
    "CONTRACT_ADDRESS belum diisi di apps/services/marketplace.js",
  );
}
if (!process.env.PRIVATE_KEY) {
  throw new Error("PRIVATE_KEY belum diisi di .env");
}

const json = JSON.parse(fs.readFileSync(ABI_PATH, "utf8"));
const abi = Array.isArray(json) ? json : json.abi;
const provider = new ethers.JsonRpcProvider(RPC_URL, CHAIN_ID, {
  cacheTimeout: -1,
  staticNetwork: true,
});

const keys = [
  process.env.PRIVATE_KEY,
  ...(process.env.DEMO_KEYS || "")
    .split(",")
    .map((key) => key.trim())
    .filter(Boolean),
];
const users = keys.map((key, idx) => ({
  idx,
  label: idx === 0 ? "Admin" : `Demo ${idx}`,
  wallet: new ethers.Wallet(key, provider),
}));
users.forEach((user) => {
  user.address = user.wallet.address;
});

const market = new ethers.Contract(CONTRACT_ADDRESS, abi, provider);
const connect = (user) => market.connect(user.wallet);
const formatDate = (timestamp) =>
  new Date(Number(timestamp) * 1000).toLocaleString("id-ID");
const short = (address) => `${address.slice(0, 6)}...${address.slice(-4)}`;
const who = (address) => {
  if (address === ethers.ZeroAddress) return "-";
  const user = users.find((candidate) => candidate.address === address);
  return user ? `${user.label} (${short(address)})` : short(address);
};
const shape = (item) => ({
  id: Number(item.id),
  creator: item.creator,
  owner: item.owner,
  name: item.name,
  description: item.description,
  price: ethers.formatEther(item.price),
  forSale: item.forSale,
  createdAt: formatDate(item.createdAt),
});
const errText = (error) => error.reason || error.shortMessage || error.message;
const formatBalance = (value) => ethers.formatEther(value);

async function getMarketplace() {
  const [allItems, feeBps] = await Promise.all([
    market.getAll(),
    market.feeBps(),
  ]);
  return {
    items: allItems.map(shape).reverse(),
    feeBps: Number(feeBps),
  };
}

async function getItemWithHistory(id) {
  const [item, records] = await Promise.all([
    market.getItem(id),
    market.getHistory(id),
  ]);
  return {
    item: shape(item),
    history: records.map((record) => ({
      kind: record.from === ethers.ZeroAddress ? "MINT" : "JUAL-BELI",
      from: record.from,
      to: record.to,
      price: ethers.formatEther(record.price),
      time: formatDate(record.timestamp),
    })),
  };
}

async function getAdminStats() {
  const [admin, feeBps, accrued, held] = await Promise.all([
    market.admin(),
    market.feeBps(),
    market.accruedFees(),
    provider.getBalance(CONTRACT_ADDRESS),
  ]);
  return {
    admin,
    feeBps: Number(feeBps),
    accrued: ethers.formatEther(accrued),
    held: ethers.formatEther(held),
  };
}

async function mint(user, name, description) {
  const tx = await connect(user).mint(name, description);
  await tx.wait();
  return "NFT berhasil dicetak";
}

async function list(user, id, rawPrice) {
  let price;
  try {
    price = ethers.parseEther(String(rawPrice).trim());
  } catch {
    throw new Error("Harga tidak valid");
  }
  const tx = await connect(user).list(id, price);
  await tx.wait();
  return `NFT #${id} dijual seharga ${rawPrice} ${SYMBOL}`;
}

async function delist(user, id) {
  const tx = await connect(user).delist(id);
  await tx.wait();
  return `NFT #${id} ditarik dari penjualan`;
}

async function buy(user, id) {
  const item = await market.getItem(id);
  const tx = await connect(user).buy(id, { value: item.price });
  await tx.wait();
  return `Berhasil membeli NFT #${id} seharga ${ethers.formatEther(item.price)} ${SYMBOL}`;
}

async function setFee(user, bps) {
  const tx = await connect(user).setFee(Number(bps));
  await tx.wait();
  return `Fee diubah menjadi ${bps} bps`;
}

async function withdrawFees(user) {
  const tx = await connect(user).withdrawFees();
  await tx.wait();
  return "Fee berhasil ditarik ke admin";
}

module.exports = {
  provider,
  users,
  symbol: SYMBOL,
  short,
  who,
  shape,
  errText,
  formatBalance,
  getMarketplace,
  getItemWithHistory,
  getAdminStats,
  mint,
  list,
  delist,
  buy,
  setFee,
  withdrawFees,
};
