import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { routeTransaction } from "@onecard/rewards-engine";
import type {
  CardProduct,
  CategoryUsage,
  RewardCategory,
  TransactionInput,
} from "@onecard/shared-types";
import { getCardById } from "./cards.ts";

function card(id: string): CardProduct {
  const found = getCardById(id);
  assert.ok(found, `missing card ${id}`);
  return found;
}

function route(
  cardIds: string[],
  transaction: TransactionInput,
  usage: CategoryUsage[] = [],
) {
  return routeTransaction({
    mode: "virtual_provisioning",
    transaction,
    portfolio: {
      cards: cardIds.map(card),
      usage,
      preferences: { preferCashback: false },
    },
  });
}

function purchase(
  amount: number,
  merchantName: string,
  merchantId: string,
  category: RewardCategory,
  mcc: string,
): TransactionInput {
  return { amount, merchantName, merchantId, category, mcc };
}

describe("Triangle earn rates", () => {
  it("pays 4% CT Money at Canadian Tire instead of losing the tie to Momentum", () => {
    const decision = route(
      ["scotia_momentum", "triangle_world_elite"],
      purchase(80, "Canadian Tire", "canadian_tire", "retail", "5533"),
    );
    assert.equal(decision.selectedCardId, "triangle_world_elite");
    // $80 * 4% CT Money, redeemable at $1 = $1.
    assert.equal(decision.estimatedRewardValueCents, 320);
    assert.equal(decision.estimatedRewardValueNextBestCents, 80);
  });

  it("pays 4% at Sport Chek and Atmosphere, and not at Canadian Tire Gas+", () => {
    for (const merchantId of ["sport_chek", "atmosphere"]) {
      const decision = route(
        ["rbc_avion_infinite", "triangle_mastercard"],
        purchase(80, merchantId, merchantId, "adventure", "5941"),
      );
      assert.equal(decision.selectedCardId, "triangle_mastercard");
      assert.equal(decision.estimatedRewardValueCents, 320);
    }

    const gas = route(
      ["rbc_avion_infinite", "triangle_world_elite"],
      purchase(80, "Canadian Tire Gas+", "canadian_tire_gas", "gas", "5541"),
    );
    assert.equal(gas.selectedCardId, "rbc_avion_infinite");
    const triangle = gas.alternatives.find((alt) => alt.cardId === "triangle_world_elite");
    assert.equal(triangle?.multiplier, 1);
    assert.equal(triangle?.estimatedRewardValueCents, 80);
  });

  it("pays World Elite 3% at Metro and keeps Walmart and Costco at 1%", () => {
    const metro = route(
      ["rbc_avion_infinite", "triangle_world_elite"],
      purchase(80, "Metro", "metro", "groceries", "5411"),
    );
    assert.equal(metro.selectedCardId, "triangle_world_elite");
    assert.equal(metro.estimatedRewardValueCents, 240);
    assert.equal(metro.estimatedRewardValueNextBestCents, 112);

    const momentum = route(
      ["scotia_momentum", "triangle_world_elite"],
      purchase(80, "Metro", "metro", "groceries", "5411"),
    );
    assert.equal(momentum.selectedCardId, "scotia_momentum");
    assert.equal(momentum.estimatedRewardValueCents, 320);

    for (const merchantId of ["walmart_grocery", "costco", "costco_wholesale"]) {
      const decision = route(
        ["rbc_avion_infinite", "triangle_world_elite"],
        purchase(80, merchantId, merchantId, "groceries", "5411"),
      );
      const triangle = decision.alternatives.find(
        (alt) => alt.cardId === "triangle_world_elite",
      );
      assert.equal(triangle?.multiplier, 1, merchantId);
      assert.equal(triangle?.estimatedRewardValueCents, 80, merchantId);
    }
  });

  it("drops World Elite groceries to 1% after $12,000 of grocery spend", () => {
    const decision = route(
      ["rbc_avion_infinite", "triangle_world_elite"],
      purchase(80, "Metro", "metro", "groceries", "5411"),
      [{ cardId: "triangle_world_elite", category: "groceries", spendThisPeriod: 12000 }],
    );
    assert.equal(decision.selectedCardId, "rbc_avion_infinite");
    const triangle = decision.alternatives.find(
      (alt) => alt.cardId === "triangle_world_elite",
    );
    assert.equal(triangle?.cappedOut, true);
    assert.equal(triangle?.estimatedRewardValueCents, 80);
  });

  it("pays the no-fee card 1.5% at Metro and 0.5% on everyday spend", () => {
    const metro = route(
      ["rbc_avion_infinite", "triangle_mastercard"],
      purchase(80, "Metro", "metro", "groceries", "5411"),
    );
    assert.equal(metro.selectedCardId, "triangle_mastercard");
    assert.equal(metro.estimatedRewardValueCents, 120);

    const amazon = route(
      ["triangle_mastercard", "triangle_world_elite"],
      purchase(80, "Amazon", "amazon", "other", "5999"),
    );
    assert.equal(amazon.selectedCardId, "triangle_world_elite");
    assert.equal(amazon.estimatedRewardValueCents, 80);
    assert.equal(amazon.estimatedRewardValueNextBestCents, 40);
  });
});
