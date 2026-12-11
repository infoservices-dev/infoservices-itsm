import { Box, Paper, Typography } from "@mui/material";

export function BaselineBars({
  title,
  rows,
  selected,
  onSelect,
}: {
  title: string;
  rows: Array<{ value: string; label: string; count: number; color: string }>;
  selected: string;
  onSelect: (value: string) => void;
}) {
  const max = Math.max(1, ...rows.map((row) => row.count));
  return (
    <Paper sx={{ p: 1.5, minWidth: 0, height: "100%", overflow: "visible" }}>
      <Typography sx={{ fontWeight: 700, textTransform: "uppercase", mb: 1 }}>{title}</Typography>
      {rows.length === 0 && <Typography variant="body2" color="text.secondary">No records yet.</Typography>}
      <Box sx={{ display: "flex", alignItems: "stretch", gap: 0.5 }}>
        {rows.map((row) => {
          const active = selected === row.value;
          const barHeight = row.count === 0 ? 4 : Math.max((row.count / max) * 100, 8);
          return (
            <Box
              key={row.value}
              component="button"
              type="button"
              aria-pressed={active}
              aria-label={`${row.count} ${row.label}`}
              onClick={() => onSelect(row.value)}
              sx={{
                appearance: "none",
                border: 0,
                background: "transparent",
                cursor: "pointer",
                flex: "1 1 0",
                minWidth: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "stretch",
                px: 0.25,
                borderRadius: 1.5,
                outline: active ? "2px solid #1e3a8a" : "2px solid transparent",
                bgcolor: active ? "#e8eefc" : "transparent",
                "&:hover": { bgcolor: active ? "#e8eefc" : "#f8fafc" },
              }}
            >
              <Box sx={{ height: 120, display: "flex", flexDirection: "column", justifyContent: "flex-end", alignItems: "center", borderBottom: "2px solid #cbd5e1" }}>
                <Typography variant="caption" sx={{ fontWeight: 700, lineHeight: 1.2 }}>{row.count}</Typography>
                <Box sx={{ width: "100%", height: barHeight, bgcolor: row.color, borderRadius: "8px 8px 0 0" }} />
              </Box>
              <Typography variant="caption" sx={{ fontWeight: 700, textAlign: "center", lineHeight: 1.25, whiteSpace: "normal", overflowWrap: "break-word", width: "100%", pt: 0.75 }}>{row.label}</Typography>
            </Box>
          );
        })}
      </Box>
    </Paper>
  );
}
