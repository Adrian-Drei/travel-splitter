import { defineStore } from "pinia";
import { getExpenseShares, toCents } from "../expenseShares";

export const useTripStore = defineStore("trip", {
  state: () => ({
    participants: [],
    expenses: [],
  }),

  getters: {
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
    save() {
      localStorage.setItem(
        "travel-splitter",
        JSON.stringify({
          participants: this.participants,
          expenses: this.expenses,
        }),
      );
    },

    load() {
      const data = localStorage.getItem("travel-splitter");

      if (!data) return;

      const parsed = JSON.parse(data);

      this.participants = parsed.participants || [];
      this.expenses = parsed.expenses || [];
    },

    addParticipant(name) {
      this.participants.push({
        id: Date.now(),
        name,
      });

      this.save();
    },

    removeParticipant(id) {
      this.participants = this.participants.filter((p) => p.id !== id);

      this.save();
    },

    addExpense(expense) {
      this.expenses.push({
        id: Date.now(),
        ...expense,
      });

      this.save();
    },

    removeExpense(id) {
      this.expenses = this.expenses.filter((expense) => expense.id !== id);

      this.save();
    },
  },
});
