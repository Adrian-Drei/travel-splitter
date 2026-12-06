<script setup>
import { computed, ref } from "vue";
import { useTripStore } from "../stores/tripStore";
import { supabase } from "../supabase";

const store = useTripStore();
const email = ref("");
const password = ref("");
const mode = ref("signIn");
const editingPassword = ref(false);
const authBusy = ref(false);
const notice = ref("");
const errorMessage = ref("");
const actionLabel = computed(() => ({
  signIn: "Sign in",
  signUp: "Create account",
  reset: "Send password reset email",
})[mode.value]);

const url = new URL(window.location.pathname, window.location.origin);
const homeUrl = url.href;
const tripId = new URLSearchParams(window.location.search).get("trip");
if (tripId) url.searchParams.set("trip", tripId);
const shareUrl = url.href;

function changeMode(nextMode) {
  mode.value = nextMode;
  password.value = "";
  notice.value = "";
  errorMessage.value = "";
}

async function submitCredentials() {
  authBusy.value = true;
  notice.value = "";
  errorMessage.value = "";
  const credentials = { email: email.value.trim(), password: password.value };
  try {
    if (mode.value === "reset") {
      const { error } = await supabase.auth.resetPasswordForEmail(credentials.email, { redirectTo: shareUrl });
      if (error) throw error;
      notice.value = "If an account exists for this email, you’ll receive a password reset link.";
    } else if (mode.value === "signUp") {
      const { data, error } = await supabase.auth.signUp({
        ...credentials,
        options: { emailRedirectTo: shareUrl },
      });
      if (error) throw error;
      if (!data.session) notice.value = "Check your email to confirm your account.";
      password.value = "";
    } else {
      const { error } = await supabase.auth.signInWithPassword(credentials);
      if (error) throw error;
      password.value = "";
    }
  } catch (error) {
    if (error.code === "over_email_send_rate_limit") {
      errorMessage.value = "The email sending limit was reached. If you already have a password, use Sign in. Otherwise, wait before requesting another email.";
    } else {
      errorMessage.value = error.message || "Something went wrong. Try again.";
    }
  } finally {
    authBusy.value = false;
  }
}

async function updatePassword() {
  authBusy.value = true;
  errorMessage.value = "";
  try {
    const { error } = await supabase.auth.updateUser({ password: password.value });
    if (error) throw error;
    changeMode("signIn");
    editingPassword.value = false;
    store.recoveringPassword = false;
    notice.value = "Password saved.";
  } catch (error) {
    errorMessage.value = error.message || "Couldn’t save your password. Try again.";
  } finally {
    authBusy.value = false;
  }
}

async function signOut() {
  authBusy.value = true;
  changeMode("signIn");
  try {
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) errorMessage.value = error.message;
    else editingPassword.value = false;
  } catch {
    errorMessage.value = "Couldn’t sign out. Try again.";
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
  <section class="trip-panel space-y-4" aria-labelledby="trip-access-title">
    <div class="sharing-heading">
      <h2 id="trip-access-title" class="section-title">Trip access</h2>
      <span v-if="store.tripId && store.hasSnapshot" class="access-chip">
        {{ !store.online ? "Offline" : store.canEdit ? "Owner" : "View only" }}
      </span>
    </div>
    <div v-if="store.tripId" class="flex flex-wrap items-center justify-between gap-3">
      <a :href="homeUrl" class="text-blue-700 underline">Trip home</a>
      <div class="flex flex-wrap gap-2">
        <button v-if="store.hasSnapshot" @click="copyLink" class="action-secondary">Copy link</button>
        <button
          v-if="supabase && store.online"
          :disabled="store.reading || store.writing"
          @click="store.refresh()"
          class="action-secondary disabled:opacity-50"
        >Refresh</button>
      </div>
    </div>

    <p v-if="!supabase" class="text-sm text-gray-600">Supabase is required to share and edit trips.</p>
    <p v-else-if="!store.online" class="text-sm text-gray-600">
      {{ store.tripId && !store.hasSnapshot
        ? "Connect to the internet to open this trip for the first time."
        : "You’re offline. The saved trip is view-only." }}
    </p>
    <p v-else-if="store.tripId && store.reading && !store.hasSnapshot" role="status">Loading trip…</p>
    <p v-else-if="store.canEdit" class="text-sm text-gray-600">Anyone with the link can view this trip.</p>

    <div v-if="supabase && store.online" class="space-y-3">
      <form
        v-if="store.user && (store.recoveringPassword || editingPassword)"
        class="space-y-3"
        @submit.prevent="updatePassword"
      >
        <label class="block font-medium" for="new-password">Set a new password</label>
        <input
          id="new-password"
          v-model="password"
          type="password"
          autocomplete="new-password"
          required
          :disabled="authBusy"
          class="w-full rounded-lg border border-gray-300 px-3 py-2"
        />
        <div class="flex flex-wrap gap-3">
          <button :disabled="authBusy" class="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white disabled:opacity-50">
            Save password
          </button>
          <button v-if="store.recoveringPassword" type="button" :disabled="authBusy" @click="signOut" class="text-blue-700 underline">
            Cancel and sign out
          </button>
          <button
            v-else
            type="button"
            :disabled="authBusy"
            @click="editingPassword = false; changeMode('signIn')"
            class="text-blue-700 underline"
          >
            Cancel
          </button>
        </div>
      </form>
      <template v-else-if="store.user">
        <div class="account-card">
          <span class="break-all text-sm font-semibold">{{ store.user.email }}</span>
          <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
            <button
              :disabled="authBusy || store.writing"
              @click="changeMode('signIn'); editingPassword = true"
              class="text-blue-700 underline disabled:opacity-50"
            >Set password</button>
            <button :disabled="authBusy || store.writing" @click="signOut" class="text-blue-700 underline disabled:opacity-50">Sign out</button>
          </div>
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
        <form class="mt-3 space-y-3" @submit.prevent="submitCredentials">
          <input
            v-model="email"
            type="email"
            autocomplete="username"
            aria-label="Email address"
            placeholder="Email address"
            required
            :disabled="authBusy"
            class="w-full rounded-lg border border-gray-300 px-3 py-2"
          />
          <input
            v-if="mode !== 'reset'"
            v-model="password"
            type="password"
            :autocomplete="mode === 'signUp' ? 'new-password' : 'current-password'"
            aria-label="Password"
            placeholder="Password"
            required
            :disabled="authBusy"
            class="w-full rounded-lg border border-gray-300 px-3 py-2"
          />
          <button :disabled="authBusy" class="w-full rounded-lg bg-blue-600 px-4 py-2.5 font-semibold text-white disabled:opacity-50">
            {{ actionLabel }}
          </button>
        </form>
        <div class="mt-3 flex flex-wrap gap-4 text-sm text-blue-700">
          <button v-if="mode !== 'signIn'" :disabled="authBusy" @click="changeMode('signIn')" class="underline">
            Back to sign in
          </button>
          <button v-if="mode !== 'signUp'" :disabled="authBusy" @click="changeMode('signUp')" class="underline">
            Create account
          </button>
          <button v-if="mode !== 'reset'" :disabled="authBusy" @click="changeMode('reset')" class="underline">
            Forgot or need to set a password?
          </button>
        </div>
      </details>
    </div>

    <p v-if="notice" role="status" class="text-sm text-gray-700">{{ notice }}</p>
    <p v-if="errorMessage" role="alert" class="text-sm text-red-700">{{ errorMessage }}</p>
    <p v-if="store.writing && store.tripId" role="status" class="text-sm text-gray-600">Saving trip…</p>
    <p v-if="store.error" role="alert" class="text-sm text-red-700">{{ store.error }}</p>
  </section>
</template>
