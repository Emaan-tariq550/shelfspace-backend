const currency = import.meta.env.VITE_CURRENCY_LABEL || "PKR";

export function formatMoney(amount) {
  return currency + " " + Number(amount).toFixed(2);
}

export function formatDate(text) {
  if (!text) return "-";
  return new Date(text).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}