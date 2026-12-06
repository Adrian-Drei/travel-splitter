<script setup>
import { ref } from "vue";
import { useTripStore } from "../stores/tripStore";
import { getExpenseShares } from "../expenseShares";

const store = useTripStore();

const expenseToDelete = ref(null);

function getPersonName(id) {
  return store.participants.find((p) => p.id === id)?.name ?? "Unknown";
}

function getContributors(expense) {
  return expense.contributors
    .map(
      (contributor) =>
        `${getPersonName(contributor.participantId)} (₱${contributor.amount})`,
    )
    .join(", ");
}

function getParticipants(expense) {
  return getExpenseShares(expense)
    .map(({ participantId, amount }) => `${getPersonName(participantId)} (₱${amount.toFixed(2)})`)
    .join(", ");
}

function confirmDelete(expense) {
  expenseToDelete.value = expense;
}

async function deleteExpense() {
  if (!expenseToDelete.value) return;

  if (await store.removeExpense(expenseToDelete.value.id)) cancelDelete();
}

function cancelDelete() {
  expenseToDelete.value = null;
}
</script>

<template>
  <div class="space-y-6">
    <h2 class="section-title">Expenses</h2>

    <div
      v-if="!store.expenses.length"
      class="empty-state"
    >
      No expenses added yet.
    </div>

    <div
      v-for="expense in store.expenses"
      :key="expense.id"
      class="trip-row space-y-3"
    >
      <div class="flex flex-wrap justify-between items-start gap-3">
        <h3 class="min-w-0 break-words text-lg font-semibold">
          {{ expense.description }}
        </h3>

        <div class="flex items-center gap-3">
          <span
            class="amount-pill"
          >
            ₱{{ expense.amount }}
          </span>

          <button
            @click="confirmDelete(expense)"
            v-if="store.canEdit"
            :disabled="store.reading || store.writing"
            class="rounded-lg bg-red-100 px-3 py-1 text-sm font-semibold text-red-600 hover:bg-red-200"
          >
            Delete
          </button>
        </div>
      </div>

      <div class="text-gray-600">
        <p>
          <span class="font-semibold">Paid By:</span>
          {{ getContributors(expense) }}
        </p>

        <p>
          <span class="font-semibold">
            {{ expense.splitMethod === "custom" ? "Custom split:" : "Equal split:" }}
          </span>
          {{ getParticipants(expense) }}
        </p>
      </div>
    </div>
  </div>

  <!-- Delete Confirmation Modal -->
  <div
    v-if="store.canEdit && expenseToDelete"
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4"
  >
    <div class="w-96 rounded-xl bg-white p-6 shadow-xl">
      <h3 class="text-lg font-bold text-gray-800">Delete Expense?</h3>

      <p class="mt-2 text-gray-600">
        Are you sure you want to delete
        <span class="font-semibold">"{{ expenseToDelete.description }}"</span>
        ?
      </p>

      <div class="mt-6 flex justify-end gap-3">
        <button
          @click="cancelDelete"
          class="rounded-lg bg-gray-100 px-4 py-2 font-semibold text-gray-700 hover:bg-gray-200"
        >
          Cancel
        </button>

        <button
          @click="deleteExpense"
          :disabled="store.reading || store.writing"
          class="rounded-lg bg-red-600 px-4 py-2 font-semibold text-white hover:bg-red-700"
        >
          Delete
        </button>
      </div>
    </div>
  </div>
</template>
