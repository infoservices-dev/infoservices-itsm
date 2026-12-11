import { Box, Typography } from "@mui/material";

export function Bars({ title, rows }: { title: string; rows: Array<{ label: string; count: number }> }) {
  const max = Math.max(1, ...rows.map((row) => row.count));
  return (
    <Box sx={{ p: 2, bgcolor: "background.paper", borderRadius: 2, boxShadow: 1 }}>
      <Typography variant="subtitle1" sx={{ mb: 1 }}>{title}</Typography>
      {rows.length === 0 && <Typography color="text.secondary">No records yet.</Typography>}
      {rows.map((row) => (
        <Box key={row.label} sx={{ display: "grid", gridTemplateColumns: "140px 1fr 32px", gap: 1, alignItems: "center", mb: 0.75 }}>
          <Typography variant="body2" noWrap title={row.label}>{row.label}</Typography>
          <Box sx={{ height: 10, bgcolor: "action.hover", borderRadius: 99 }}>
            <Box sx={{ width: `${(row.count / max) * 100}%`, height: "100%", borderRadius: 99, bgcolor: row.label.startsWith("P1") ? "error.main" : row.label.startsWith("P2") ? "warning.main" : "primary.main" }} />
          </Box>
          <Typography variant="body2">{row.count}</Typography>
        </Box>
      ))}
    </Box>
  );
}
