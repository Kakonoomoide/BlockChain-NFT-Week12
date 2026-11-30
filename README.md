# Praktikum 12: Blockchain dalam Industri - Marketplace NFT

Jual-beli NFT dengan pembayaran koin native, peran (RBAC), dan riwayat kepemilikan on-chain.

## Peran
- **Admin** (deployer): atur fee platform, tarik fee.
- **Pemilik NFT**: hanya dia yang boleh menjual (`list`) atau menarik (`delist`).
- **Pembeli**: siapa pun selain pemilik; membayar tepat sesuai harga. Pembayaran otomatis ke penjual (dikurangi fee).
Semua aturan ditegakkan oleh contract, bukan oleh tampilan web.

## Isi
`contracts/NFTMarket.sol`, `deploy/01_deploy.js`, `scripts/{newkeys,seed,scenario}.js`, `apps/app.js`, `apps/services/`, `apps/views/`, `apps/public/js/`.
`cmu.config.js` tidak disertakan: salin ke project hasil `cmu create`, hapus contract/deploy contoh lain.

## Langkah
```bash
npm install
node scripts/newkeys.js 2        # tempel DEMO_KEYS ke .env (PRIVATE_KEY = wallet deployer)
cmu wallet use main && cmu compile && cmu deploy
```
Samakan `CONTRACT_ADDRESS`, `RPC_URL`, `CHAIN_ID`, dan `SYMBOL` di `apps/services/marketplace.js`, `scripts/seed.js`, dan `scripts/scenario.js`, lalu:
```bash
node scripts/seed.js        # beri saldo ke wallet demo + 2 NFT contoh
node scripts/scenario.js    # (opsional) otomatis: A bikin, B beli, A beli, B beli
npm start          # menjalankan apps/app.js; buka http://localhost:3000
```

## Praktik dua browser (wajib 2 browser)
Pakai Chrome + Edge, atau Chrome biasa + jendela Incognito (cookie terpisah).
1. Browser 1: login **Demo 1**, Mint NFT, klik **Jual** dengan harga 1.
2. Browser 2: login **Demo 2**, klik **Beli**. Cek saldo kedua user berubah.
3. Browser 2: **Jual** NFT itu harga 2. Browser 1: **Beli**.
4. Browser 1: **Jual** harga 3. Browser 2: **Beli**.
5. Buka halaman NFT (klik namanya): riwayat menampilkan Demo 1 -> Demo 2 -> Demo 1 -> Demo 2 dengan harga dan waktu.
6. Uji penolakan: Demo 2 coba menjual NFT milik Demo 1; beli NFT sendiri; buka /admin sebagai Demo 1 lalu ubah fee.

## Bahan diskusi
- Kenapa riwayat on-chain sulit dipalsukan dibanding database biasa?
- Di mana blockchain membantu marketplace (bukti kepemilikan, pembayaran atomik) dan di mana tidak perlu?
- Fee dan peran admin: seberapa terpusat sistem ini?

## Keterbatasan
- Belum diuji di jaringan CointMU (dibuat tanpa akses node).
- Login hanya memilih identitas lewat cookie (simulasi), wallet dipegang server (custodial). Jalankan di localhost/jaringan lab, jangan di-expose.
- Saldo wallet demo harus cukup untuk harga + gas (ubah `FUND_PER_WALLET` di seed.js bila kurang; admin harus punya saldo cukup).
- Bukan ERC-721 penuh (tanpa `safeTransferFrom`, `tokenURI`, dll): cukup untuk praktikum, jangan diklaim sebagai standar penuh.
- `.env` jangan di-commit atau dibagikan.
