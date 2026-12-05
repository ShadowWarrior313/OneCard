import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  categoryForDomain,
  getCardsByIds,
  recommendCard,
} from "./src/index.ts";

describe("categoryForDomain", () => {
  it("recognizes Esso and does not treat Nespresso as a gas station", () => {
    for (const host of ["esso.ca", "www.esso.ca", "secure.esso.ca"]) {
      const merchant = categoryForDomain(host);
      assert.equal(merchant.merchantId, "esso", host);
      assert.equal(merchant.category, "gas", host);
    }

    for (const host of ["nespresso.com", "www.nespresso.com", "order.nespresso.com"]) {
      const merchant = categoryForDomain(host);
      assert.equal(merchant.category, "other", host);
      assert.notEqual(merchant.merchantId, "esso", host);
    }

    assert.notEqual(categoryForDomain("espresso.com").category, "gas");
  });

  it("recognizes hydro utilities and does not treat bottle and fitness brands as bills", () => {
    for (const host of [
      "bchydro.com",
      "www.hydroquebec.com",
      "hydro-quebec.com",
      "hydroone.com",
      "hydro.mb.ca",
      "torontohydro.com",
      "hydroottawa.com",
      "londonhydro.com",
      "nlhydro.com",
    ]) {
      const merchant = categoryForDomain(host);
      assert.equal(merchant.category, "recurring_bills", host);
      assert.equal(merchant.merchantId, "sector_utilities", host);
    }

    for (const host of ["hydroflask.com", "www.hydroflask.com", "hydrow.com", "hydrojug.com"]) {
      const merchant = categoryForDomain(host);
      assert.equal(merchant.category, "other", host);
      assert.notEqual(merchant.merchantId, "sector_utilities", host);
    }
  });
});

describe("recommendCard", () => {
  it("does not spend the Ion gas bonus on a Nespresso checkout", () => {
    const cards = getCardsByIds(["amex_cobalt", "amex_gold", "cibc_dividend", "rbc_ion"]);
    const result = recommendCard({ hostname: "nespresso.com", cards, amount: 80 });
    assert.ok(result);
    assert.equal(result.merchant.category, "other");
    assert.equal(result.winner.cardId, "amex_cobalt");
    assert.equal(result.winner.estimatedRewardValueCents, 160);
    assert.notEqual(result.winner.cardId, "rbc_ion");
  });

  it("routes an Esso fill-up to the Ion gas bonus", () => {
    const cards = getCardsByIds(["amex_cobalt", "amex_gold", "cibc_dividend", "rbc_ion"]);
    const result = recommendCard({ hostname: "esso.ca", cards, amount: 80 });
    assert.ok(result);
    assert.equal(result.merchant.category, "gas");
    assert.equal(result.winner.cardId, "rbc_ion");
    assert.equal(result.winner.estimatedRewardValueCents, 336);
  });

  it("does not spend Momentum's bill rate at Hydro Flask", () => {
    const cards = getCardsByIds(["scotia_momentum", "ws_credit_infinite"]);
    const flask = recommendCard({ hostname: "hydroflask.com", cards, amount: 80 });
    assert.ok(flask);
    assert.equal(flask.merchant.category, "other");
    assert.equal(flask.winner.cardId, "ws_credit_infinite");
    assert.equal(flask.winner.estimatedRewardValueCents, 160);

    const bill = recommendCard({ hostname: "bchydro.com", cards, amount: 80 });
    assert.ok(bill);
    assert.equal(bill.merchant.category, "recurring_bills");
    assert.equal(bill.winner.cardId, "scotia_momentum");
    assert.equal(bill.winner.estimatedRewardValueCents, 320);
  });
});
