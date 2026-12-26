import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_WALLET_CARD_IDS,
  categoryForDomain,
  getCardsByIds,
  recommendCard,
} from "./dist/index.js";

const LOBLAW_HOSTS = [
  ["www.zehrs.ca", "zehrs", "Zehrs"],
  ["www.provigo.ca", "provigo", "Provigo"],
  ["www.maxi.ca", "maxi", "Maxi"],
  ["www.atlanticsuperstore.ca", "atlantic_superstore", "Atlantic Superstore"],
  ["www.yourindependentgrocer.ca", "independent_grocer", "Your Independent Grocer"],
  ["www.independentcitymarket.ca", "independent_city_market", "Independent City Market"],
  ["www.valumart.ca", "valumart", "Valu-mart"],
  ["www.wholesaleclub.ca", "wholesale_club", "Wholesale Club"],
  ["www.newfoundlandgrocerystores.ca", "dominion", "Dominion"],
  ["www.pcexpress.ca", "pc_express", "PC Express"],
  ["www.fortinos.ca", "fortinos", "Fortinos"],
] as const;

describe("Loblaw banner checkout routing", () => {
  it("classifies Loblaw banner checkouts as grocery merchants", () => {
    for (const [host, merchantId, merchantName] of LOBLAW_HOSTS) {
      const merchant = categoryForDomain(host);
      assert.equal(merchant.category, "groceries");
      assert.equal(merchant.mcc, "5411");
      assert.equal(merchant.merchantId, merchantId);
      assert.equal(merchant.merchantName, merchantName);
    }
  });

  it("does not recommend Amex on a Zehrs checkout", () => {
    const rec = recommendCard({
      hostname: "www.zehrs.ca",
      cards: getCardsByIds([...DEFAULT_WALLET_CARD_IDS]),
      amount: 80,
    });
    assert.ok(rec);
    assert.equal(rec.merchant.merchantId, "zehrs");
    assert.equal(rec.winner.cardId, "rbc_ion");
    assert.equal(rec.winner.estimatedRewardValueCents, 336);
    assert.equal(
      rec.decision.alternatives.some((alt) => alt.cardId.startsWith("amex_")),
      false,
    );
  });

  it("does not recommend Cobalt 5x at Fortinos", () => {
    const rec = recommendCard({
      hostname: "www.fortinos.ca",
      cards: getCardsByIds(["amex_cobalt", "scotia_momentum"]),
      amount: 80,
    });
    assert.ok(rec);
    assert.equal(rec.winner.cardId, "scotia_momentum");
    assert.equal(rec.winner.estimatedRewardValueCents, 320);
  });

  it("pays the PC World Elite banner grocery rate at Zehrs", () => {
    const rec = recommendCard({
      hostname: "www.zehrs.ca",
      cards: getCardsByIds(["pc_world_elite_mc", "scotia_momentum"]),
      amount: 80,
    });
    assert.ok(rec);
    assert.equal(rec.winner.cardId, "pc_world_elite_mc");
    assert.equal(rec.winner.estimatedRewardValueCents, 360);
  });

  it("still drops Amex at Loblaws and keeps Metro grocery earn", () => {
    const loblaws = recommendCard({
      hostname: "www.loblaws.ca",
      cards: getCardsByIds([...DEFAULT_WALLET_CARD_IDS]),
      amount: 80,
    });
    assert.ok(loblaws);
    assert.equal(loblaws.winner.cardId, "rbc_ion");

    const metro = recommendCard({
      hostname: "www.metro.ca",
      cards: getCardsByIds([...DEFAULT_WALLET_CARD_IDS]),
      amount: 80,
    });
    assert.ok(metro);
    assert.equal(metro.winner.cardId, "amex_cobalt");
    assert.equal(metro.winner.estimatedRewardValueCents, 800);
  });
});
