<script setup>
import { ref, computed, watch } from "vue";
import { useTripStore } from "../stores/tripStore";
import { isMoneyAmount, toCents } from "../expenseShares";

const store = useTripStore();

const description = ref("");
const amount = ref("");
const contributors = ref([]);
const selectedParticipants = ref([]);
const splitMethod = ref("equal");
const customAmounts = ref({});
const error = ref("");
const showForm = ref(false);

const sharingParticipants = computed(() =>
  store.participants.filter((person) => selectedParticipants.value.includes(person.id)),
);

watch(
  () => store.participants,
  (participants) => {
    const previousAmounts = new Map(contributors.value.map(({ participantId, amount }) => [participantId, amount]));
    contributors.value = participants.map((person) => ({
      participantId: person.id,
      amount: previousAmounts.get(person.id) ?? 0,
    }));
  },
  { immediate: true, deep: true },
);

const allSelected = computed({
  get() {
    return (
      store.participants.length > 0 &&
      sharingParticipants.value.length === store.participants.length
    );
  },

  set(value) {
    selectedParticipants.value = value
      ? store.participants.map((p) => p.id)
      : [];
  },
});

async function addExpense() {
  error.value = "";
  if (!description.value.trim() || !isMoneyAmount(amount.value) || amount.value <= 0) {
    error.value = "Enter a description and a positive expense amount with up to two decimal places.";
    return;
  }
  if (!sharingParticipants.value.length) {
    error.value = "Select at least one person to share the expense.";
    return;
  }

  if (contributors.value.some(({ amount }) => amount !== "" && !isMoneyAmount(amount))) {
    error.value = "Enter nonnegative payments with up to two decimal places.";
    return;
  }

  const totalContributed = contributors.value.reduce(
    (sum, contributor) => sum + toCents(contributor.amount),
    0,
  );

  if (totalContributed !== toCents(amount.value)) {
    error.value = "The payments must add up to the expense amount.";
    return;
  }

  const shares = sharingParticipants.value.map(({ id }) => ({
    participantId: id,
    amount: customAmounts.value[id],
  }));

  if (splitMethod.value === "custom") {
    if (shares.some(({ amount }) => !isMoneyAmount(amount))) {
      error.value = "Enter a nonnegative share for each selected person, with up to two decimal places.";
      return;
    }
    if (shares.reduce((sum, { amount }) => sum + toCents(amount), 0) !== toCents(amount.value)) {
      error.value = "The custom shares must add up to the expense amount.";
      return;
    }
  }

  const saved = await store.addExpense({
    description: description.value.trim(),
    amount: amount.value,

    contributors: contributors.value.filter(
      (contributor) => contributor.amount > 0,
    ),

    participants: sharingParticipants.value.map(({ id }) => id),
    splitMethod: splitMethod.value,
    ...(splitMethod.value === "custom" ? { shares } : {}),
  });

  if (saved) cancelExpense();
}

function cancelExpense() {
  showForm.value = false;

  description.value = "";
  amount.value = "";
  selectedParticipants.value = [];
  splitMethod.value = "equal";
  customAmounts.value = {};
  error.value = "";

  contributors.value = store.participants.map((person) => ({
    participantId: person.id,
    amount: 0,
  }));
}
</script>

<template>
  <div v-if="store.participants.length">
    <div v-if="!showForm">
      <button
        @click="showForm = true"
        class="w-full rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700 sm:w-auto"
      >
        + Add Expense
      </button>
    </div>
    <fieldset v-else :disabled="store.writing" class="trip-panel min-w-0 space-y-6">
      <h2 class="section-title">Add expense</h2>

      <!-- Description -->
      <div class="space-y-2">
        <label class="block font-medium text-gray-700">Description</label>

        <input
          v-model="description"
          placeholder="Hotel"
          class="w-full rounded-lg border border-gray-300 px-4 py-2 outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <!-- Amount -->
      <div class="space-y-2">
        <label class="block font-medium text-gray-700">Amount</label>

        <input
          v-model.number="amount"
          type="number"
          min="0"
          step="0.01"
          class="w-full rounded-lg border border-gray-300 px-4 py-2 outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <!-- Contributors -->

      <div class="space-y-3">
        <h3 class="text-lg font-semibold text-gray-800">Who Paid?</h3>

        <div
          v-for="contributor in contributors"
          :key="contributor.participantId"
          class="flex items-center justify-between gap-4 rounded-lg bg-gray-50 p-3"
        >
          <span class="font-medium">
            {{
              store.participants.find((p) => p.id === contributor.participantId)
                ?.name
            }}
          </span>

          <input
            type="number"
            min="0"
            step="0.01"
            :aria-label="'Amount paid by ' + store.participants.find((p) => p.id === contributor.participantId)?.name"
            v-model.number="contributor.amount"
            class="w-32 rounded-lg border border-gray-300 px-3 py-1.5 text-right"
          />
        </div>
      </div>

      <!-- Shared By -->

      <div class="space-y-3">
        <h3 class="text-lg font-semibold text-gray-800">Shared By</h3>

        <fieldset class="space-y-2">
          <legend class="font-medium text-gray-700">Split method</legend>
          <div class="flex flex-wrap gap-4">
            <label class="flex items-center gap-2">
              <input v-model="splitMethod" type="radio" name="split-method" value="equal" />
              Split equally
            </label>
            <label class="flex items-center gap-2">
              <input v-model="splitMethod" type="radio" name="split-method" value="custom" />
              Custom amounts
            </label>
          </div>
        </fieldset>

        <label class="flex items-center gap-2 cursor-pointer font-medium">
          <input type="checkbox" v-model="allSelected" class="h-4 w-4" />

          Select All
        </label>

        <div class="grid gap-2 sm:grid-cols-2">
          <label
            v-for="person in store.participants"
            :key="person.id"
            class="flex items-center gap-2 rounded-lg bg-gray-50 p-3 cursor-pointer hover:bg-gray-100"
          >
            <input
              type="checkbox"
              :value="person.id"
              v-model="selectedParticipants"
            />

            {{ person.name }}
          </label>
        </div>

        <div v-if="splitMethod === 'custom' && sharingParticipants.length" class="space-y-2">
          <p class="text-sm text-gray-600">Enter each selected person's share in pesos.</p>
          <label
            v-for="person in sharingParticipants"
            :key="person.id"
            class="flex items-center justify-between gap-4 rounded-lg bg-gray-50 p-3"
          >
            <span class="min-w-0 break-words font-medium">{{ person.name }}’s share</span>
            <input
              v-model.number="customAmounts[person.id]"
              type="number"
              min="0"
              step="0.01"
              class="w-28 rounded-lg border border-gray-300 px-3 py-1.5 text-right"
            />
          </label>
        </div>
      </div>

      <!-- Button -->

      <p v-if="error" role="alert" class="text-sm font-medium text-red-700">{{ error }}</p>

      <div class="flex gap-3">
        <button
          @click="addExpense"
          :disabled="store.reading || store.writing"
          class="flex-1 rounded-lg bg-blue-600 py-3 font-semibold text-white"
        >
          Save Expense
        </button>

        <button
          @click="cancelExpense"
          class="flex-1 rounded-lg bg-gray-200 py-3 font-semibold text-gray-700"
        >
          Cancel
        </button>
      </div>
    </fieldset>
  </div>
  <div v-else class="trip-panel empty-state">
    Add a participant before recording an expense.
  </div>
</template>
