import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { routeTransaction } from "@onecard/rewards-engine";
import type { CardProduct, TransactionInput } from "@onecard/shared-types";
import { applyCardRewards, type CardMeta } from "./cardRewards";

function card(meta: CardMeta): CardProduct {
  return applyCardRewards(meta);
}

const AEROPLAN = card({
  cardId: "cibc_aeroplan_infinite",
  issuer: "CIBC",
  displayName: "CIBC Aeroplan Visa Infinite Card",
});

const TD_CASH_BACK_INFINITE = card({
  cardId: "td_cashback_infinite",
  issuer: "TD",
  displayName: "TD Cash Back Visa Infinite Card",
});

const AVION = card({
  cardId: "rbc_avion_infinite",
  issuer: "RBC",
  displayName: "RBC Avion Visa Infinite",
});

const MOMENTUM = card({
  cardId: "scotia_momentum",
  issuer: "Scotiabank",
  displayName: "Scotia Momentum Visa Infinite Card",
});

function route(cards: CardProduct[], transaction: TransactionInput) {
  return routeTransaction({
    mode: "virtual_provisioning",
    transaction,
    portfolio: {
      cards,
      usage: [],
      preferences: { preferCashback: false },
      defaultCardId: cards[0]?.cardId,
    },
  });
}

function earn(decision: ReturnType<typeof route>, cardId: string): number {
  const row = decision.alternatives.find((alternative) => alternative.cardId === cardId);
  assert.ok(row, `missing alternative ${cardId}`);
  return row.estimatedRewardValueCents;
}

describe("CIBC Aeroplan Visa Infinite earn grid", () => {
  it("sends an $80 Rogers bill to TD Cash Back Infinite instead of the 1.5x bill rate", () => {
    const decision = route([AEROPLAN, TD_CASH_BACK_INFINITE], {
      amount: 80,
      merchantName: "Rogers",
      merchantId: "rogers",
      mcc: "4814",
      category: "recurring_bills",
    });

    assert.equal(decision.selectedCardId, "td_cashback_infinite");
    assert.equal(earn(decision, "td_cashback_infinite"), 240);
    assert.equal(earn(decision, "cibc_aeroplan_infinite"), 160);
  });

  it("keeps Momentum's 4% bill rate ahead of both Aeroplan and TD", () => {
    const decision = route([AEROPLAN, TD_CASH_BACK_INFINITE, MOMENTUM], {
      amount: 80,
      merchantName: "Rogers",
      merchantId: "rogers",
      mcc: "4814",
      category: "recurring_bills",
    });

    assert.equal(decision.selectedCardId, "scotia_momentum");
    assert.equal(earn(decision, "scotia_momentum"), 320);
  });

  it("earns 1.5x on groceries and gas, and 1x on restaurants", () => {
    const groceries = route([AEROPLAN, AVION], {
      amount: 80,
      merchantName: "Metro",
      merchantId: "metro",
      mcc: "5411",
      category: "groceries",
    });
    assert.equal(groceries.selectedCardId, "cibc_aeroplan_infinite");
    assert.equal(earn(groceries, "cibc_aeroplan_infinite"), 240);

    const gas = route([AEROPLAN, AVION], {
      amount: 80,
      merchantName: "Shell",
      merchantId: "shell",
      mcc: "5541",
      category: "gas",
    });
    assert.equal(gas.selectedCardId, "cibc_aeroplan_infinite");
    assert.equal(earn(gas, "cibc_aeroplan_infinite"), 240);

    const dining = route([AEROPLAN, AVION], {
      amount: 80,
      merchantName: "Tim Hortons",
      merchantId: "tim_hortons",
      mcc: "5814",
      category: "dining",
    });
    assert.equal(dining.selectedCardId, "cibc_aeroplan_infinite");
    assert.equal(earn(dining, "cibc_aeroplan_infinite"), 160);
    assert.equal(earn(dining, "rbc_avion_infinite"), 140);
  });

  it("keeps 1.5x on Air Canada and Hyatt and uses 1x on other travel", () => {
    const airCanada = route([AEROPLAN, AVION], {
      amount: 80,
      merchantName: "Air Canada",
      merchantId: "air_canada",
      mcc: "3000",
      category: "travel",
    });
    assert.equal(airCanada.selectedCardId, "cibc_aeroplan_infinite");
    assert.equal(earn(airCanada, "cibc_aeroplan_infinite"), 240);

    const hyatt = route([AEROPLAN, AVION], {
      amount: 80,
      merchantName: "Hyatt",
      merchantId: "hyatt",
      mcc: "7011",
      category: "travel",
    });
    assert.equal(earn(hyatt, "cibc_aeroplan_infinite"), 240);

    const westJet = route([AEROPLAN, AVION], {
      amount: 80,
      merchantName: "WestJet",
      merchantId: "westjet",
      mcc: "3000",
      category: "travel",
    });
    assert.equal(westJet.selectedCardId, "cibc_aeroplan_infinite");
    assert.equal(earn(westJet, "cibc_aeroplan_infinite"), 160);
    assert.equal(earn(westJet, "rbc_avion_infinite"), 140);
  });
});
