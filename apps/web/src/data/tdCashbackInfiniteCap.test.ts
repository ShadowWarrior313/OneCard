import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { routeTransaction } from "@onecard/rewards-engine";
import type { CategoryUsage, RewardCategory } from "@onecard/shared-types";
import { getCardById } from "./cards";

function route(opts: {
  amount: number;
  merchantName: string;
  merchantId: string;
  mcc: string;
  category: RewardCategory;
  usage?: CategoryUsage[];
}) {
  const td = getCardById("td_cashback_infinite");
  const avion = getCardById("rbc_avion_infinite");
  assert.ok(td && avion);
  return routeTransaction({
    mode: "virtual_provisioning",
    transaction: {
      amount: opts.amount,
      merchantName: opts.merchantName,
      merchantId: opts.merchantId,
      mcc: opts.mcc,
      category: opts.category,
    },
    portfolio: {
      cards: [td, avion],
      usage: opts.usage ?? [],
      preferences: { preferCashback: false },
      defaultCardId: td.cardId,
    },
  });
}

describe("TD Cash Back Visa Infinite annual bonus cap", () => {
  it("stores a $15,000 annual cap on grocery, gas, and recurring bills", () => {
    const card = getCardById("td_cashback_infinite");
    assert.ok(card);
    for (const category of ["groceries", "gas", "recurring_bills"] as const) {
      const rule = card.rewards.find((reward) => reward.category === category);
      assert.equal(rule?.multiplier, 3);
      assert.equal(rule?.capAnnual, 15000);
      assert.equal(rule?.capMonthly, undefined);
    }
  });

  it("keeps a $800 Metro shop on TD instead of Avion", () => {
    const decision = route({
      amount: 800,
      merchantName: "Metro",
      merchantId: "metro",
      mcc: "5411",
      category: "groceries",
    });
    assert.equal(decision.selectedCardId, "td_cashback_infinite");
    assert.equal(decision.estimatedRewardValueCents, 2400);
  });

  it("keeps an $80 Metro shop on TD after $200 of grocery spend", () => {
    const decision = route({
      amount: 80,
      merchantName: "Metro",
      merchantId: "metro",
      mcc: "5411",
      category: "groceries",
      usage: [
        {
          cardId: "td_cashback_infinite",
          category: "groceries",
          spendThisPeriod: 200,
        },
      ],
    });
    assert.equal(decision.selectedCardId, "td_cashback_infinite");
    assert.equal(decision.estimatedRewardValueCents, 240);
  });

  it("drops to the 1% base after $15,000 of grocery spend and lets Avion win", () => {
    const decision = route({
      amount: 80,
      merchantName: "Metro",
      merchantId: "metro",
      mcc: "5411",
      category: "groceries",
      usage: [
        {
          cardId: "td_cashback_infinite",
          category: "groceries",
          spendThisPeriod: 15000,
        },
      ],
    });
    assert.equal(decision.selectedCardId, "rbc_avion_infinite");
    const td = decision.alternatives.find((card) => card.cardId === "td_cashback_infinite");
    assert.equal(td?.estimatedRewardValueCents, 80);
    assert.equal(td?.cappedOut, true);
  });

  it("keeps an $80 Shell fill-up on TD after $200 of gas spend", () => {
    const decision = route({
      amount: 80,
      merchantName: "Shell",
      merchantId: "shell",
      mcc: "5541",
      category: "gas",
      usage: [
        {
          cardId: "td_cashback_infinite",
          category: "gas",
          spendThisPeriod: 200,
        },
      ],
    });
    assert.equal(decision.selectedCardId, "td_cashback_infinite");
    assert.equal(decision.estimatedRewardValueCents, 240);
  });
});
