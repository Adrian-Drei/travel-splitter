<script setup>
import { onBeforeUnmount, onMounted } from "vue";
import { useTripStore } from "./stores/tripStore";

import ParticipantForm from "./components/ParticipantForm.vue";
import ExpenseForm from "./components/ExpenseForm.vue";
import ExpenseList from "./components/ExpenseList.vue";
import SettlementView from "./components/SettlementView.vue";
import SettlementList from "./components/SettlementList.vue";
import TripSharing from "./components/TripSharing.vue";
import { supabase } from "./supabase";

const store = useTripStore();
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
  <div class="min-h-screen bg-gray-100 py-10">
    <div class="max-w-3xl mx-auto px-4">
      <h1 class="text-4xl font-bold text-center text-gray-800 mb-10">
        Travel Expense Splitter
      </h1>

      <TripSharing class="mb-4" />

      <div v-if="store.hasSnapshot" class="bg-white rounded-xl shadow p-6 space-y-8">
        <ParticipantForm />

        <div v-show="store.canEdit" class="space-y-8">
          <div class="border-t"></div>
          <ExpenseForm />
        </div>

        <div class="border-t"></div>

        <ExpenseList />

        <div class="border-t"></div>

        <SettlementView />

        <div class="border-t"></div>

        <SettlementList />
      </div>
    </div>
  </div>
</template>
