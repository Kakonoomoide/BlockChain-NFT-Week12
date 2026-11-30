// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// NFT + marketplace sederhana (tanpa library).
/// Peran: admin (atur fee, tarik fee), pemilik NFT (list/delist), pembeli (beli).
/// Pembayaran pakai koin native chain. Riwayat kepemilikan tiap NFT tersimpan on-chain.
contract NFTMarket {
    struct Item {
        uint256 id;
        address creator;
        address owner;
        string name;
        string description;
        uint256 price;   // 0 jika tidak dijual
        bool forSale;
        uint256 createdAt;
    }

    struct Record {
        address from;    // address(0) = dicetak (mint)
        address to;
        uint256 price;   // 0 untuk mint
        uint256 timestamp;
    }

    address public admin;
    uint256 public feeBps;        // fee platform, basis points (250 = 2.5%)
    uint256 public accruedFees;
    uint256 public nextId;
    bool private locked;

    mapping(uint256 => Item) private items;
    mapping(uint256 => Record[]) private records;

    event Minted(uint256 indexed id, address indexed creator, string name);
    event Listed(uint256 indexed id, address indexed owner, uint256 price);
    event Delisted(uint256 indexed id, address indexed owner);
    event Sold(uint256 indexed id, address indexed from, address indexed to, uint256 price);
    event FeeChanged(uint256 feeBps);

    modifier onlyAdmin() {
        require(msg.sender == admin, "Hanya admin");
        _;
    }

    modifier exists(uint256 id) {
        require(id < nextId, "NFT tidak ada");
        _;
    }

    modifier onlyOwnerOf(uint256 id) {
        require(items[id].owner == msg.sender, "Bukan pemilik NFT");
        _;
    }

    modifier nonReentrant() {
        require(!locked, "Reentrancy");
        locked = true;
        _;
        locked = false;
    }

    constructor(uint256 _feeBps) {
        require(_feeBps <= 1000, "Fee max 10%");
        admin = msg.sender;
        feeBps = _feeBps;
    }

    // ===== Pengguna =====
    function mint(string calldata name, string calldata description) external returns (uint256 id) {
        require(bytes(name).length > 0 && bytes(name).length <= 60, "Nama 1-60 karakter");
        require(bytes(description).length <= 200, "Deskripsi max 200 karakter");
        id = nextId++;
        items[id] = Item(id, msg.sender, msg.sender, name, description, 0, false, block.timestamp);
        records[id].push(Record(address(0), msg.sender, 0, block.timestamp));
        emit Minted(id, msg.sender, name);
    }

    function list(uint256 id, uint256 price) external exists(id) onlyOwnerOf(id) {
        require(price > 0, "Harga harus > 0");
        items[id].price = price;
        items[id].forSale = true;
        emit Listed(id, msg.sender, price);
    }

    function delist(uint256 id) external exists(id) onlyOwnerOf(id) {
        require(items[id].forSale, "NFT tidak sedang dijual");
        items[id].price = 0;
        items[id].forSale = false;
        emit Delisted(id, msg.sender);
    }

    function buy(uint256 id) external payable exists(id) nonReentrant {
        Item storage it = items[id];
        require(it.forSale, "NFT tidak dijual");
        require(msg.sender != it.owner, "Tidak boleh beli NFT sendiri");
        require(msg.value == it.price, "Nominal harus sama dengan harga");

        address seller = it.owner;
        uint256 price = it.price;
        uint256 fee = (price * feeBps) / 10000;

        // Effects dulu, baru kirim uang (cegah reentrancy)
        it.owner = msg.sender;
        it.forSale = false;
        it.price = 0;
        accruedFees += fee;
        records[id].push(Record(seller, msg.sender, price, block.timestamp));
        emit Sold(id, seller, msg.sender, price);

        (bool ok, ) = payable(seller).call{value: price - fee}("");
        require(ok, "Pembayaran ke penjual gagal");
    }

    // ===== Baca =====
    function getItem(uint256 id) external view exists(id) returns (Item memory) {
        return items[id];
    }

    function getAll() external view returns (Item[] memory) {
        Item[] memory all = new Item[](nextId);
        for (uint256 i = 0; i < nextId; i++) all[i] = items[i];
        return all;
    }

    function getHistory(uint256 id) external view exists(id) returns (Record[] memory) {
        return records[id];
    }

    // ===== Admin =====
    function setFee(uint256 _feeBps) external onlyAdmin {
        require(_feeBps <= 1000, "Fee max 10%");
        feeBps = _feeBps;
        emit FeeChanged(_feeBps);
    }

    function withdrawFees() external onlyAdmin nonReentrant {
        uint256 amount = accruedFees;
        require(amount > 0, "Belum ada fee");
        accruedFees = 0;
        (bool ok, ) = payable(admin).call{value: amount}("");
        require(ok, "Penarikan gagal");
    }
}
