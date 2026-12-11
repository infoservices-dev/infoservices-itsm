import ConfirmationNumberOutlinedIcon from "@mui/icons-material/ConfirmationNumberOutlined";
import { Box, Typography } from "@mui/material";
import type { ReactNode } from "react";

export interface MetricTone {
  light: string;
  main: string;
  dark: string;
  edge: string;
}

export const metricTones = {
  indigo: { light: "#dbe6ff", main: "#2563eb", dark: "#1e3a8a", edge: "#1e3a8a" },
  amber: { light: "#ffedd5", main: "#ea580c", dark: "#9a3412", edge: "#9a3412" },
  cyan: { light: "#cffafe", main: "#0891b2", dark: "#155e75", edge: "#155e75" },
  green: { light: "#dcfce7", main: "#16a34a", dark: "#166534", edge: "#166534" },
  violet: { light: "#f3e8ff", main: "#9333ea", dark: "#6b21a8", edge: "#6b21a8" },
  teal: { light: "#ccfbf1", main: "#0f766e", dark: "#115e59", edge: "#115e59" },
  rose: { light: "#ffe4e6", main: "#e11d48", dark: "#9f1239", edge: "#9f1239" },
  slate: { light: "#e2e8f0", main: "#475569", dark: "#1e293b", edge: "#1e293b" },
} satisfies Record<string, MetricTone>;

export function MetricCard({
  label,
  value,
  tone,
  icon,
  selected,
  onClick,
}: {
  label: string;
  value: number | string;
  tone: MetricTone;
  icon?: ReactNode;
  selected?: boolean;
  onClick?: () => void;
}) {
  return (
    <Box
      component="button"
      type="button"
      onClick={onClick}
      aria-pressed={selected ?? false}
      sx={{
        appearance: "none",
        display: "flex",
        alignItems: "center",
        gap: 1.5,
        width: "100%",
        border: "1px solid",
        borderColor: selected ? tone.main : "#e6ebf2",
        textAlign: "left",
        cursor: "pointer",
        borderRadius: 2.5,
        px: 2,
        py: 1.75,
        color: "#1b2430",
        bgcolor: "#ffffff",
        boxShadow: selected ? `0 0 0 3px ${tone.light}` : "0 1px 2px rgba(15, 23, 42, 0.04)",
        transition: "border-color 160ms ease, box-shadow 160ms ease",
        "&:hover": {
          borderColor: tone.main,
          boxShadow: "0 8px 20px rgba(15, 23, 42, 0.06)",
        },
        "&:focus-visible": {
          outline: `3px solid ${tone.main}`,
          outlineOffset: 2,
        },
      }}
    >
      <Box sx={{ width: 44, height: 44, borderRadius: 1.5, bgcolor: tone.main, color: "#fff", display: "grid", placeItems: "center", flexShrink: 0 }}>
        {icon ?? <ConfirmationNumberOutlinedIcon fontSize="small" />}
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="body2" sx={{ color: "#5c6b7a", fontWeight: 650 }}>{label}</Typography>
        <Typography variant="h4" sx={{ color: "#1b2430", fontWeight: 750, lineHeight: 1.15 }}>{value}</Typography>
      </Box>
    </Box>
  );
}
