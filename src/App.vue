<script setup>
import { computed, onBeforeUnmount, onMounted } from "vue";
import { toCents } from "./expenseShares";
import { useTripStore } from "./stores/tripStore";

import ParticipantForm from "./components/ParticipantForm.vue";
import ExpenseForm from "./components/ExpenseForm.vue";
import ExpenseList from "./components/ExpenseList.vue";
import SettlementView from "./components/SettlementView.vue";
import SettlementList from "./components/SettlementList.vue";
import TripSharing from "./components/TripSharing.vue";
import { supabase } from "./supabase";

const store = useTripStore();
const pesos = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });
const totalSpent = computed(() => pesos.format(
  store.expenses.reduce((sum, expense) => sum + toCents(expense.amount), 0) / 100,
));
const tripId = new URLSearchParams(window.location.search).get("trip");
let subscription;
let authRefresh;
let initialRead;

function connectionChanged() {
  store.online = navigator.onLine;
  if (!store.online) store.revision = null;
  else store.refresh();
}

onMounted(() => {
  initialRead = store.load(tripId);
  window.addEventListener("online", connectionChanged);
  window.addEventListener("offline", connectionChanged);
  window.addEventListener("focus", connectionChanged);

  subscription = supabase?.auth.onAuthStateChange((event, session) => {
    const changed = store.user?.id !== session?.user.id;
    store.user = session?.user ?? null;
    if (event === "PASSWORD_RECOVERY") store.recoveringPassword = true;
    if (!session) store.recoveringPassword = false;
    if (changed) {
      store.confirmedOwner = null;
      clearTimeout(authRefresh);
      authRefresh = setTimeout(async () => {
        await initialRead;
        await store.refresh();
      }, 0);
    }
  }).data.subscription;
});

onBeforeUnmount(() => {
  subscription?.unsubscribe();
  clearTimeout(authRefresh);
  window.removeEventListener("online", connectionChanged);
  window.removeEventListener("offline", connectionChanged);
  window.removeEventListener("focus", connectionChanged);
});
</script>

<template>
  <main class="dashboard">
    <div class="dashboard-bar">
      <a href="#overview" class="dashboard-brand">
        <span class="brand-mark" aria-hidden="true">₱</span>
        <span>Travel Expense Splitter</span>
      </a>
      <nav v-if="store.hasSnapshot" class="dashboard-nav" aria-label="Trip sections">
        <a href="#expenses">Expenses</a>
        <a href="#participants">People</a>
        <a href="#balances">Balances</a>
        <a href="#trip-access">Sharing</a>
      </nav>
    </div>

    <header id="overview" class="trip-header">
      <div>
        <h1>Trip overview</h1>
        <div v-if="store.hasSnapshot" class="trip-total">
          <span>Total spent</span>
          <strong>{{ totalSpent }}</strong>
        </div>
      </div>
      <dl v-if="store.hasSnapshot" class="trip-metrics">
        <div>
          <dt>Expenses</dt>
          <dd>{{ store.expenses.length }}</dd>
        </div>
        <div>
          <dt>Participants</dt>
          <dd>{{ store.participants.length }}</dd>
        </div>
      </dl>
    </header>

    <div class="trip-grid" :class="{ 'trip-grid-empty': !store.hasSnapshot }">
      <TripSharing id="trip-access" class="trip-sharing" />
      <div v-if="store.hasSnapshot" class="trip-expenses">
        <div v-show="store.canEdit">
          <ExpenseForm />
        </div>
        <section id="expenses" class="trip-panel">
          <ExpenseList />
        </section>
      </div>
      <aside v-if="store.hasSnapshot" class="trip-sidebar" aria-label="Participants and balances">
        <section id="participants" class="trip-panel">
          <ParticipantForm />
        </section>
        <section id="balances" class="trip-panel">
          <SettlementView />
        </section>
        <section class="trip-panel">
          <SettlementList />
        </section>
      </aside>
    </div>
  </main>
</template>
