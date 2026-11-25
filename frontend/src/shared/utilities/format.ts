const timeZone = import.meta.env.VITE_TIME_ZONE || "UTC";

const displayDate = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone,
});

export function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return displayDate.format(date);
}

export function formatDate(value?: string | null): string {
  if (!value) return "";
  return value.slice(0, 10);
}
