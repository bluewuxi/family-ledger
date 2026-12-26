import Decimal from "decimal.js";

const datePattern = /^\d{4}-\d{2}-\d{2}$/u;
const Ratio = Decimal.clone({ precision: 96, rounding: Decimal.ROUND_HALF_UP });

/** Independent exact-string check for persisted Foundation calculations. */
export function foundationKernelPrice(actual: string, base: string, target: string): string {
  const inputs = [actual,base,target].map(value => {
    if (!/^\d{1,18}(?:\.\d{1,10})?$/.test(value) || !new Ratio(value).gt(0)) throw new Error("Invalid Foundation ratio input.");
    return new Ratio(value);
  });
  return inputs[0].times(inputs[2]).div(inputs[1]).toFixed(10);
}

export function getKernelValuationDateForNzxSession(nzxSessionDate: string): string {
  if (!datePattern.test(nzxSessionDate)) throw new Error("NZX session date must use YYYY-MM-DD format.");
  const session = new Date(`${nzxSessionDate}T00:00:00Z`);
  if (Number.isNaN(session.getTime()) || session.toISOString().slice(0, 10) !== nzxSessionDate) {
    throw new Error("NZX session date is invalid.");
  }

  const weekday = session.getUTCDay();
  if (weekday === 0 || weekday === 6) throw new Error("NZX session date must be a weekday.");
  session.setUTCDate(session.getUTCDate() - (weekday === 1 ? 3 : 1));
  return session.toISOString().slice(0, 10);
}
