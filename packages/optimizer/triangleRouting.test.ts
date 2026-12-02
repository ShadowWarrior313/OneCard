import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getCardById, recommendCard } from "./dist/index.js";

function card(id: string) {
  const found = getCardById(id);
  assert.ok(found, `missing card ${id}`);
  return found;
}

describe("Triangle checkout routing", () => {
  it("routes canadiantire.ca to Triangle World Elite at 4%", () => {
    const store = recommendCard({
      hostname: "www.canadiantire.ca",
      cards: [card("scotia_momentum"), card("triangle_world_elite")],
      amount: 80,
    });
    assert.equal(store?.merchant.merchantId, "canadian_tire");
    assert.equal(store?.decision.selectedCardId, "triangle_world_elite");
    assert.equal(store?.decision.estimatedRewardValueCents, 320);
    assert.equal(store?.decision.estimatedRewardValueNextBestCents, 80);
  });

  it("routes sportchek.ca and atmosphere.ca to the 4% partner rate", () => {
    for (const hostname of ["www.sportchek.ca", "www.atmosphere.ca"]) {
      const decision = recommendCard({
        hostname,
        cards: [card("rbc_avion_infinite"), card("triangle_mastercard")],
        amount: 80,
      });
      assert.equal(decision?.decision.selectedCardId, "triangle_mastercard", hostname);
      assert.equal(decision?.decision.estimatedRewardValueCents, 320, hostname);
    }
  });

  it("routes metro.ca to World Elite at 3% and walmart.ca back to Avion", () => {
    const metro = recommendCard({
      hostname: "www.metro.ca",
      cards: [card("rbc_avion_infinite"), card("triangle_world_elite")],
      amount: 80,
    });
    assert.equal(metro?.decision.selectedCardId, "triangle_world_elite");
    assert.equal(metro?.decision.estimatedRewardValueCents, 240);

    const walmart = recommendCard({
      hostname: "www.walmart.ca",
      cards: [card("rbc_avion_infinite"), card("triangle_world_elite")],
      amount: 80,
    });
    assert.equal(walmart?.merchant.merchantId, "walmart_grocery");
    assert.equal(walmart?.decision.selectedCardId, "rbc_avion_infinite");
  });

  it("does not pay the store rate at Shell or Petro-Canada", () => {
    for (const hostname of ["www.shell.ca", "www.petro-canada.ca"]) {
      const decision = recommendCard({
        hostname,
        cards: [card("rbc_avion_infinite"), card("triangle_world_elite")],
        amount: 80,
      });
      assert.equal(decision?.decision.selectedCardId, "rbc_avion_infinite", hostname);
      const triangle = decision?.decision.alternatives.find(
        (alt) => alt.cardId === "triangle_world_elite",
      );
      assert.equal(triangle?.multiplier, 1, hostname);
    }
  });
});
