import { defineStore } from "pinia";
import { getExpenseShares, toCents } from "../expenseShares";
import { supabase } from "../supabase";

const localKey = "travel-splitter";
const tripIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function cachedSnapshot(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function cacheSnapshot(key, snapshot) {
  try {
    localStorage.setItem(key, JSON.stringify(snapshot));
  } catch {
    // The online trip remains available when browser storage is unavailable.
  }
}

export const useTripStore = defineStore("trip", {
  state: () => ({
    participants: [],
    expenses: [],
    tripId: null,
    user: null,
    recoveringPassword: false,
    online: false,
    confirmedOwner: null,
    revision: null,
    hasSnapshot: false,
    reading: false,
    writing: false,
    error: "",
  }),

  getters: {
    canEdit: (state) => Boolean(
      state.tripId && state.user && state.online && !state.recoveringPassword &&
      state.confirmedOwner === state.user.id && state.revision !== null
    ),
    snapshot: (state) => ({ participants: state.participants, expenses: state.expenses }),
    cacheKey: (state) => `${localKey}:shared:${state.tripId}`,
    balancesInCents(state) {
      const balances = Object.fromEntries(state.participants.map(({ id }) => [id, 0]));

      for (const expense of state.expenses) {
        for (const { participantId, amount } of getExpenseShares(expense)) {
          if (Object.hasOwn(balances, participantId)) {
            balances[participantId] -= toCents(amount);
          }
        }
        for (const { participantId, amount } of expense.contributors) {
          if (Object.hasOwn(balances, participantId)) {
            balances[participantId] += toCents(amount);
          }
        }
      }

      return balances;
    },
  },

  actions: {
    applySnapshot(snapshot) {
      this.participants = snapshot?.participants ?? [];
      this.expenses = snapshot?.expenses ?? [];
      this.hasSnapshot = true;
    },

    load(tripId) {
      this.tripId = tripId;
      this.online = navigator.onLine;
      const snapshot = cachedSnapshot(tripId ? this.cacheKey : localKey);
      if (snapshot || !tripId) this.applySnapshot(snapshot);
      return this.refresh();
    },

    async refresh() {
      if (!supabase || !this.tripId || !this.online || this.reading || this.writing) return;
      if (!tripIdPattern.test(this.tripId)) {
        this.error = "This trip link is invalid.";
        return;
      }
      this.reading = true;
      this.error = "";
      const userId = this.user?.id;

      try {
        const { data, error } = await supabase
          .rpc("read_shared_trip", { trip_id: this.tripId })
          .abortSignal(AbortSignal.timeout(10000));
        if (!navigator.onLine) return;
        if (error) throw error;
        if (!data) {
          this.hasSnapshot = false;
          this.revision = null;
          this.confirmedOwner = null;
          cacheSnapshot(this.cacheKey, null);
          this.error = "This trip link is unavailable.";
          return;
        }
        this.applySnapshot(data.snapshot);
        this.revision = data.revision;
        this.confirmedOwner = data.is_owner ? userId : null;
        cacheSnapshot(this.cacheKey, data.snapshot);
      } catch {
        this.revision = null;
        this.error = "Couldn’t load the online trip. Try refreshing.";
      } finally {
        this.reading = false;
      }
    },

    async publish() {
      if (!supabase || !this.user || !this.online || !navigator.onLine || this.tripId || this.writing) return;
      this.writing = true;
      this.error = "";
      try {
        const { data, error } = await supabase
          .rpc("create_shared_trip", { trip_snapshot: this.snapshot })
          .abortSignal(AbortSignal.timeout(10000));
        if (error) throw error;
        const url = new URL(window.location.pathname, window.location.origin);
        url.searchParams.set("trip", data);
        cacheSnapshot(`${localKey}:shared:${data}`, this.snapshot);
        window.location.assign(url);
      } catch {
        this.error = "Couldn’t create the online trip. Try again.";
      } finally {
        this.writing = false;
      }
    },

    async updateSnapshot(snapshot) {
      if (!this.canEdit || !navigator.onLine || this.reading || this.writing) return false;
      this.writing = true;
      this.error = "";
      try {
        const { data, error } = await supabase.rpc("update_shared_trip", {
          trip_id: this.tripId,
          expected_revision: this.revision,
          trip_snapshot: snapshot,
        }).abortSignal(AbortSignal.timeout(10000));
        if (error) throw error;
        if (data === null) {
          this.writing = false;
          await this.refresh();
          this.error = "The trip changed or editing access was lost. Review the trip before trying again.";
          return false;
        }
        this.applySnapshot(snapshot);
        this.revision = this.online ? data : null;
        cacheSnapshot(this.cacheKey, snapshot);
        return true;
      } catch {
        this.revision = null;
        this.error = "Couldn’t confirm the save. Refresh the trip before trying again.";
        return false;
      } finally {
        this.writing = false;
      }
    },

    addParticipant(name) {
      return this.updateSnapshot({
        ...this.snapshot,
        participants: [...this.participants, { id: Date.now(), name }],
      });
    },

    removeParticipant(id) {
      return this.updateSnapshot({
        ...this.snapshot,
        participants: this.participants.filter((person) => person.id !== id),
      });
    },

    addExpense(expense) {
      return this.updateSnapshot({
        ...this.snapshot,
        expenses: [...this.expenses, { id: Date.now(), ...expense }],
      });
    },

    removeExpense(id) {
      return this.updateSnapshot({
        ...this.snapshot,
        expenses: this.expenses.filter((expense) => expense.id !== id),
      });
    },
  },
});
