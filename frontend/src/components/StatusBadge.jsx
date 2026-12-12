function getColor(status) {
  const good = ["active", "available", "returned", "paid", "fulfilled", "completed"];
  const warning = ["borrowed", "pending", "partial", "maintenance"];
  const bad = ["overdue", "rejected", "unpaid", "inactive", "lost", "damaged"];

  if (good.includes(status)) return "good";
  if (warning.includes(status)) return "warning";
  if (bad.includes(status)) return "bad";
  return "neutral";
}

function StatusBadge({ status }) {
  return <span className={"status status-" + getColor(status)}>{status}</span>;
}

export default StatusBadge;