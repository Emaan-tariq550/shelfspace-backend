// Copy statuses a librarian can set by hand
const raw = import.meta.env.VITE_MANUAL_COPY_STATUSES || "available,damaged,lost,maintenance";

export const COPY_STATUS_OPTIONS = raw
  .split(",")
  .map((item) => item.trim())
  .filter((item) => item !== "");