import { Box, Paper, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";

export function monthLabel(value: string): string {
  const [year, month] = String(value).slice(0, 7).split("-");
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, 1));
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 7);
  return date.toLocaleString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
}

export function monthBounds(value: string): { from: string; to: string } {
  const [year, month] = String(value).slice(0, 7).split("-");
  const last = new Date(Date.UTC(Number(year), Number(month), 0)).getUTCDate();
  return { from: `${year}-${month}-01`, to: `${year}-${month}-${String(last).padStart(2, "0")}` };
}

const barColors = ["#93c5fd", "#86efac", "#fcd34d", "#fda4af", "#c4b5fd", "#67e8f9", "#fdba74", "#a5b4fc", "#f9a8d4", "#bef264"];

export function BarChart({ title, rows }: { title: string; rows: Array<{ label: string; count: number; to?: string }> }) {
  const visible = rows.filter((row) => row.count > 0);
  const max = Math.max(1, ...visible.map((row) => row.count));
  return (
    <Paper sx={{ p: 1.5 }}>
      <Typography variant="subtitle2" gutterBottom>{title}</Typography>
      {visible.length === 0 && <Typography variant="body2" color="text.secondary">No records yet.</Typography>}
      {visible.map((row, index) => {
        const content = (
          <>
            <Typography variant="caption" noWrap title={row.label}>{row.label}</Typography>
            <Box sx={{ height: 14, bgcolor: "#f1f5f9", borderRadius: 1 }} role="presentation">
              <Box sx={{ width: `${(row.count / max) * 100}%`, minWidth: 4, height: "100%", bgcolor: barColors[index % barColors.length], borderRadius: 1 }} />
            </Box>
            <Typography variant="caption" sx={{ fontWeight: 700, justifySelf: "end" }}>{row.count}</Typography>
          </>
        );
        const rowStyle = {
          display: "grid",
          gridTemplateColumns: "128px 1fr 32px",
          gap: 1,
          alignItems: "center",
          mb: 0.25,
          px: 0.75,
          py: 0.5,
          borderRadius: 1,
          color: "inherit",
          textDecoration: "none",
        };
        if (!row.to) return <Box key={row.label} sx={rowStyle}>{content}</Box>;
        return (
          <Box
            key={`${row.label}-${row.to}`}
            component={RouterLink}
            to={row.to}
            aria-label={`${row.count} ${row.label}`}
            sx={{ ...rowStyle, "&:hover": { bgcolor: "#f8fafc" } }}
          >
            {content}
          </Box>
        );
      })}
    </Paper>
  );
}
