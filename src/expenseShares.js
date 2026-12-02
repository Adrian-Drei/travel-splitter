export function toCents(amount) {
  return Math.round(Number(amount) * 100);
}

export function isMoneyAmount(amount) {
  const cents = toCents(amount);
  return Number.isSafeInteger(cents) && cents >= 0 && cents / 100 === amount;
}

export function getExpenseShares(expense) {
  if (expense.splitMethod === "custom") return expense.shares;

  const count = expense.participants.length;
  if (!count) return [];

  const total = toCents(expense.amount);
  const baseShare = Math.floor(total / count);
  const remainder = total % count;

  return expense.participants.map((participantId, index) => ({
    participantId,
    amount: (baseShare + (index < remainder ? 1 : 0)) / 100,
  }));
}
