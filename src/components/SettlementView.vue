<script setup>
import { computed } from "vue";
import { useTripStore } from "../stores/tripStore";
import { toCents } from "../expenseShares";

const store = useTripStore();

const balances = computed(() => store.balancesInCents);
const totalPaid = computed(() => {
  const result = {};

  // Initialize everyone
  store.participants.forEach((person) => {
    result[person.id] = 0;
  });

  // Sum contributions
  store.expenses.forEach((expense) => {
    expense.contributors.forEach((contributor) => {
      if (Object.hasOwn(result, contributor.participantId)) {
        result[contributor.participantId] += toCents(contributor.amount);
      }
    });
  });

  return result;
});
function getName(id) {
  return store.participants.find((p) => p.id === id)?.name;
}
</script>

<template>
  <div class="space-y-6">
    <h2 class="section-title">Balances</h2>
    <p v-if="!store.participants.length" class="empty-state">Balances will appear after participants are added.</p>

    <div class="space-y-3">
      <div
        v-for="person in store.participants"
        :key="person.id"
        class="trip-row flex items-center justify-between gap-3"
      >
        <!-- Left -->
        <div class="min-w-0 break-words">
          <h3 class="font-semibold text-gray-800">
            {{ getName(person.id) }}
          </h3>

          <p class="mt-1 text-sm text-gray-500">
            Total Paid:
            <span class="font-semibold text-gray-700">
              ₱{{ (totalPaid[person.id] / 100).toFixed(2) }}
            </span>
          </p>
        </div>

        <!-- Right -->
        <div class="text-right">
          <span
            class="inline-flex rounded-full px-4 py-1 font-bold"
            :class="
              balances[person.id] >= 0
                ? 'bg-green-100 text-green-700'
                : 'bg-red-100 text-red-700'
            "
          >
            {{ balances[person.id] >= 0 ? "+" : "" }}
            ₱{{ (balances[person.id] / 100).toFixed(2) }}
          </span>

          <p class="mt-1 text-xs text-gray-500">
            {{ balances[person.id] >= 0 ? "Gets back" : "Owes" }}
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
