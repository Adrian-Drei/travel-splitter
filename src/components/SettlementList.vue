<script setup>
import { computed } from "vue";
import { useTripStore } from "../stores/tripStore";

const store = useTripStore();

function getName(id) {
  return store.participants.find((p) => p.id === id)?.name;
}

const settlements = computed(() => {
  const debtors = [];
  const creditors = [];

  Object.entries(store.balancesInCents).forEach(([id, amount]) => {
    if (amount < 0) {
      debtors.push({
        id: Number(id),
        amount: -amount,
      });
    }

    if (amount > 0) {
      creditors.push({
        id: Number(id),
        amount,
      });
    }
  });

  const result = [];

  let d = 0;
  let c = 0;

  while (d < debtors.length && c < creditors.length) {
    const debtor = debtors[d];
    const creditor = creditors[c];

    const amount = Math.min(debtor.amount, creditor.amount);

    result.push({
      from: debtor.id,

      to: creditor.id,

      amount,
    });

    debtor.amount -= amount;
    creditor.amount -= amount;

    if (debtor.amount === 0) {
      d++;
    }

    if (creditor.amount === 0) {
      c++;
    }
  }

  return result;
});
</script>

<template>
  <div class="space-y-6">
    <h2 class="section-title">Settlements</h2>

    <div
      v-if="!settlements.length"
      class="empty-state"
    >
      {{ store.expenses.length ? "No payments needed." : "Payments will appear after expenses are added." }}
    </div>

    <div
      v-for="item in settlements"
      :key="item.from + '-' + item.to"
      class="trip-row"
    >
      <div class="flex items-center justify-between gap-3">
        <div class="min-w-0 break-words text-gray-700">
          <span class="font-bold text-gray-900">
            {{ getName(item.from) }}
          </span>

          <span class="mx-2">pays</span>

          <span class="font-bold text-gray-900">
            {{ getName(item.to) }}
          </span>
        </div>

        <span class="amount-pill">
          ₱{{ (item.amount / 100).toFixed(2) }}
        </span>
      </div>
    </div>
  </div>
</template>
