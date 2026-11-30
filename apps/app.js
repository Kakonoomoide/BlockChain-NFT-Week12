"use strict";

const express = require("express");
const path = require("node:path");
const marketplace = require("./services/marketplace");

const PORT = 3000;
const {
  provider,
  users,
  symbol,
  short,
  who,
  errText,
  formatBalance,
  getMarketplace,
  getItemWithHistory,
  getAdminStats,
} = marketplace;

const app = express();
app.set("view engine", "ejs");
app.set("views", path.resolve(__dirname, "views"));
app.use(express.urlencoded({ extended: false }));
app.use("/js", express.static(path.resolve(__dirname, "public", "js")));

const readCookies = (req) =>
  Object.fromEntries(
    (req.headers.cookie || "")
      .split(";")
      .map((cookie) => cookie.trim().split("="))
      .filter((parts) => parts[0]),
  );

app.use(async (req, res, next) => {
  const idx = Number(readCookies(req).uid);
  req.user = Number.isInteger(idx) && users[idx] ? users[idx] : null;
  Object.assign(res.locals, {
    me: req.user,
    balance: null,
    symbol,
    who,
    short,
    currentPath: req.path,
    ok: req.query.ok || null,
    err: req.query.err || null,
  });
  if (req.user && req.path !== "/login") {
    try {
      res.locals.balance = formatBalance(
        await provider.getBalance(req.user.address),
      );
    } catch {
      // The marketplace stays available if the balance endpoint is temporarily down.
    }
  }
  next();
});

const requireLogin = (req, res, next) =>
  req.user ? next() : res.redirect("/login");

const act =
  (fn, back = () => "/") =>
  async (req, res) => {
    try {
      const message = await fn(req);
      res.redirect(`${back(req)}?ok=${encodeURIComponent(message)}`);
    } catch (error) {
      res.redirect(`${back(req)}?err=${encodeURIComponent(errText(error))}`);
    }
  };

app.get("/login", (req, res) => res.render("login", { users }));
app.post("/login", (req, res) => {
  const idx = Number(req.body.uid);
  if (!users[idx]) {
    return res.redirect(
      "/login?err=" + encodeURIComponent("Pengguna tidak valid"),
    );
  }
  res.cookie("uid", String(idx), { httpOnly: true, sameSite: "lax" });
  res.redirect("/");
});
app.get("/logout", (req, res) => {
  res.clearCookie("uid");
  res.redirect("/login");
});

app.get("/", requireLogin, async (req, res) => {
  try {
    const { items, feeBps } = await getMarketplace();
    res.render("index", { items, feeBps });
  } catch (error) {
    res.status(500).send("Gagal membaca contract: " + errText(error));
  }
});

app.get("/nft/:id", requireLogin, async (req, res) => {
  try {
    const { item, history } = await getItemWithHistory(Number(req.params.id));
    res.render("nft", { item, history });
  } catch (error) {
    res.status(404).send("NFT tidak ditemukan: " + errText(error));
  }
});

app.post(
  "/mint",
  requireLogin,
  act((req) =>
    marketplace.mint(
      req.user,
      (req.body.name || "").trim(),
      (req.body.description || "").trim(),
    ),
  ),
);

app.post(
  "/list/:id",
  requireLogin,
  act((req) =>
    marketplace.list(req.user, Number(req.params.id), req.body.price),
  ),
);

app.post(
  "/delist/:id",
  requireLogin,
  act((req) => marketplace.delist(req.user, Number(req.params.id))),
);

app.post(
  "/buy/:id",
  requireLogin,
  act((req) => marketplace.buy(req.user, Number(req.params.id))),
);

app.get("/admin", requireLogin, async (req, res) => {
  try {
    res.render("admin", await getAdminStats());
  } catch (error) {
    res.status(500).send(errText(error));
  }
});

app.post(
  "/admin/fee",
  requireLogin,
  act(
    (req) => marketplace.setFee(req.user, req.body.bps),
    () => "/admin",
  ),
);
app.post(
  "/admin/withdraw",
  requireLogin,
  act(
    (req) => marketplace.withdrawFees(req.user),
    () => "/admin",
  ),
);

app.listen(PORT, () =>
  console.log(`dApp jalan di http://localhost:${PORT}`),
);
