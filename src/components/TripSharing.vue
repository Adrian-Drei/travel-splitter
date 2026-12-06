<script setup>
import { ref } from "vue";
import { useTripStore } from "../stores/tripStore";
import { supabase } from "../supabase";

const store = useTripStore();
const email = ref("");
const authBusy = ref(false);
const notice = ref("");

const url = new URL(window.location.pathname, window.location.origin);
const homeUrl = url.href;
const tripId = new URLSearchParams(window.location.search).get("trip");
if (tripId) url.searchParams.set("trip", tripId);
const shareUrl = url.href;

async function sendLink() {
  authBusy.value = true;
  notice.value = "";
  try {
    const { error } = await supabase.auth.signInWithOtp({
      email: email.value.trim(),
      options: { emailRedirectTo: shareUrl },
    });
    notice.value = error?.message ?? "Check your email for the sign-in link.";
  } catch {
    notice.value = "Couldn’t send a sign-in link. Try again.";
  } finally {
    authBusy.value = false;
  }
}

async function signOut() {
  authBusy.value = true;
  notice.value = "";
  try {
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) notice.value = error.message;
  } catch {
    notice.value = "Couldn’t sign out. Try again.";
  } finally {
    authBusy.value = false;
  }
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(shareUrl);
    notice.value = "Link copied.";
  } catch {
    notice.value = "Copy the trip link from the address bar.";
  }
}
</script>

<template>
  <section class="space-y-3 rounded-xl bg-white p-6 shadow" aria-label="Trip sharing">
    <div v-if="store.tripId" class="flex flex-wrap items-center justify-between gap-3">
      <a :href="homeUrl" class="text-blue-700 underline">Trip home</a>
      <div class="flex gap-4">
        <button v-if="store.hasSnapshot" @click="copyLink" class="text-blue-700 underline">Copy trip link</button>
        <button
          v-if="supabase && store.online"
          :disabled="store.reading || store.writing"
          @click="store.refresh()"
          class="text-blue-700 underline disabled:opacity-50"
        >Refresh trip</button>
      </div>
    </div>

    <p v-if="!supabase" class="text-sm text-gray-600">Supabase is required to share and edit trips.</p>
    <p v-else-if="!store.online" class="text-sm text-gray-600">
      {{ store.tripId && !store.hasSnapshot
        ? "Connect to the internet to open this trip for the first time."
        : "You’re offline. The saved trip is view-only." }}
    </p>
    <p v-else-if="store.tripId && store.reading && !store.hasSnapshot" role="status">Loading trip…</p>
    <p v-else-if="store.tripId && store.hasSnapshot" class="text-sm text-gray-600">
      {{ store.canEdit ? "Anyone with this link can view the trip." : "View-only trip." }}
    </p>

    <div v-if="supabase && store.online" class="space-y-3">
      <template v-if="store.user">
        <div class="flex flex-wrap items-center gap-3">
          <span class="break-all text-sm text-gray-600">{{ store.user.email }}</span>
          <button :disabled="authBusy || store.writing" @click="signOut" class="text-blue-700 underline disabled:opacity-50">Sign out</button>
        </div>
        <template v-if="!store.tripId">
          <p class="text-sm text-gray-600">
            Create an online trip from this device’s trip data. Anyone with the link can view it.
          </p>
          <button
            :disabled="store.writing"
            @click="store.publish()"
            class="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white disabled:opacity-50"
          >{{ store.writing ? "Creating…" : "Create shared trip" }}</button>
        </template>
      </template>
      <details v-else :open="store.tripId ? undefined : true">
        <summary class="cursor-pointer font-medium text-blue-700">
          {{ store.tripId ? "Owner sign-in" : "Sign in to create a shared trip" }}
        </summary>
        <form class="mt-3 flex flex-wrap gap-2" @submit.prevent="sendLink">
          <input
            v-model="email"
            type="email"
            autocomplete="email"
            aria-label="Email address"
            placeholder="Email address"
            required
            class="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2"
          />
          <button :disabled="authBusy" class="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white disabled:opacity-50">
            Email sign-in link
          </button>
        </form>
      </details>
    </div>

    <p v-if="notice" role="status" class="text-sm text-gray-700">{{ notice }}</p>
    <p v-if="store.writing && store.tripId" role="status" class="text-sm text-gray-600">Saving trip…</p>
    <p v-if="store.error" role="alert" class="text-sm text-red-700">{{ store.error }}</p>
  </section>
</template>
