import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getRewardRule, routeTransaction } from "@onecard/rewards-engine";
import type { CardProduct, RewardCategory, RoutingDecision } from "@onecard/shared-types";
import { getCardById } from "./cards";

function mustCard(id: string): CardProduct {
  const card = getCardById(id);
  assert.ok(card, `missing catalog card ${id}`);
  return card;
}

function route(
  merchantId: string,
  merchantName: string,
  mcc: string,
  category: RewardCategory,
  amount = 80,
  spendThisPeriod = 0,
): RoutingDecision {
  return routeTransaction({
    mode: "virtual_provisioning",
    transaction: {
      amount,
      merchantName,
      mcc,
      merchantId,
      category,
    },
    portfolio: {
      cards: [mustCard("rbc_ion_plus"), mustCard("rbc_avion_infinite")],
      usage:
        spendThisPeriod > 0
          ? [
              {
                cardId: "rbc_ion_plus",
                category: "groceries",
                spendThisPeriod,
              },
            ]
          : [],
      preferences: { preferCashback: false },
    },
  });
}

describe("RBC ION+ everyday 3x rates", () => {
  it("pays 3x on an $80 restaurant instead of the 1x base that loses to Avion", () => {
    const ion = mustCard("rbc_ion_plus");
    assert.equal(getRewardRule(ion, "dining", "tim_hortons").multiplier, 3);
    assert.equal(getRewardRule(ion, "dining", "tim_hortons").capMonthly, undefined);

    const decision = route("tim_hortons", "Tim Hortons", "5814", "dining");
    assert.equal(decision.selectedCardId, "rbc_ion_plus");
    assert.equal(decision.estimatedRewardValueCents, 336);
    const avion = decision.alternatives.find((alt) => alt.cardId === "rbc_avion_infinite");
    assert.equal(avion?.estimatedRewardValueCents, 140);
  });

  it("pays 3x on food delivery", () => {
    for (const merchantId of ["uber_eats", "doordash", "skip"] as const) {
      const decision = route(merchantId, merchantId, "5812", "dining");
      assert.equal(decision.selectedCardId, "rbc_ion_plus", merchantId);
      assert.equal(decision.multiplier, 3, merchantId);
    }
  });

  it("pays 3x on catalog transit merchants stored as other", () => {
    for (const merchantId of ["uber", "lyft", "ttc", "presto", "go_transit", "sector_transport"] as const) {
      const decision = route(merchantId, merchantId, "4121", "other");
      assert.equal(decision.selectedCardId, "rbc_ion_plus", merchantId);
      assert.equal(decision.estimatedRewardValueCents, 336, merchantId);
    }
  });

  it("pays 3x when the extension passes category transportation", () => {
    const decision = route("uber", "Uber", "4121", "transportation");
    assert.equal(decision.selectedCardId, "rbc_ion_plus");
    assert.equal(decision.multiplier, 3);
    assert.equal(decision.estimatedRewardValueCents, 336);
  });

  it("does not pay 3x on intercity bus, parking, or VIA", () => {
    for (const merchantId of ["greyhound", "megabus", "parkwhiz", "spothero"] as const) {
      const decision = route(merchantId, merchantId, "4131", "transportation");
      assert.equal(decision.selectedCardId, "rbc_avion_infinite", merchantId);
      const ion = decision.alternatives.find((alt) => alt.cardId === "rbc_ion_plus");
      assert.equal(ion?.multiplier, 1, merchantId);
    }

    const via = route("via_rail", "VIA Rail", "4112", "travel");
    assert.equal(via.selectedCardId, "rbc_avion_infinite");
    const ion = via.alternatives.find((alt) => alt.cardId === "rbc_ion_plus");
    assert.equal(ion?.estimatedRewardValueCents, 112);
  });

  it("pays 3x on digital games the catalog files under other or entertainment", () => {
    for (const [merchantId, category] of [
      ["steam", "other"],
      ["xbox", "entertainment"],
      ["playstation", "entertainment"],
      ["ea", "other"],
    ] as const) {
      const decision = route(merchantId, merchantId, "5816", category);
      assert.equal(decision.selectedCardId, "rbc_ion_plus", merchantId);
      assert.equal(decision.multiplier, 3, merchantId);
    }
  });

  it("keeps grocery and gas at 3x with no monthly cap, and keeps base shopping and bills at 1x", () => {
    const metro = route("metro", "Metro", "5411", "groceries", 80, 500);
    assert.equal(metro.selectedCardId, "rbc_ion_plus");
    assert.equal(metro.estimatedRewardValueCents, 336);

    const shell = route("shell", "Shell", "5541", "gas");
    assert.equal(shell.selectedCardId, "rbc_ion_plus");
    assert.equal(shell.multiplier, 3);

    const netflix = route("netflix", "Netflix", "5815", "streaming");
    assert.equal(netflix.selectedCardId, "rbc_ion_plus");
    assert.equal(netflix.multiplier, 3);

    const amazon = route("amazon", "Amazon.ca", "5399", "other");
    assert.equal(amazon.selectedCardId, "rbc_avion_infinite");

    const hydro = route("sector_utilities", "Utility bill", "4900", "recurring_bills");
    assert.equal(hydro.selectedCardId, "rbc_avion_infinite");
    const ion = hydro.alternatives.find((alt) => alt.cardId === "rbc_ion_plus");
    assert.equal(ion?.multiplier, 1);
  });
});
