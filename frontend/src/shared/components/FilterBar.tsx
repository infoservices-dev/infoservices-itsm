import { Box, Button, Paper, TextField, Typography, type SxProps, type Theme } from "@mui/material";
import type { FormEvent, ReactNode } from "react";

const flatButton = {
  boxShadow: "none",
  backgroundImage: "none",
  transform: "none",
  "&:hover, &:active": { boxShadow: "none", transform: "none", backgroundImage: "none" },
};

export function FilterBar({
  children,
  onApply,
  onClear,
  sx,
}: {
  children: ReactNode;
  onApply: () => void;
  onClear: () => void;
  sx?: SxProps<Theme>;
}) {
  return (
    <Paper
      component="form"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        onApply();
      }}
      sx={{
        p: 2,
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
        gap: 1.5,
        alignItems: "end",
        bgcolor: "#fff",
        backgroundImage: "none",
        border: "1px solid #e6ebf2",
        boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
        ...sx,
      }}
    >
      {children}
      <Box sx={{ display: "flex", gap: 1, justifyContent: "flex-end", gridColumn: "1 / -1" }}>
        <Button type="submit" variant="contained" sx={flatButton}>Apply filters</Button>
        <Button
          type="button"
          variant="outlined"
          onClick={onClear}
          sx={{ ...flatButton, color: "#334155", border: "1px solid #d5deea", "&:hover, &:active": { ...flatButton["&:hover, &:active"], bgcolor: "#f8fafc" } }}
        >
          Clear
        </Button>
      </Box>
    </Paper>
  );
}

export function DateFilter({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Box>
      <Typography variant="caption" component="label" htmlFor={id} sx={{ display: "block", mb: 0.5, color: "#5c6b7a", fontWeight: 650 }}>{label}</Typography>
      <TextField
        id={id}
        size="small"
        type="date"
        fullWidth
        value={value.slice(0, 10)}
        onChange={(event) => onChange(event.target.value)}
        slotProps={{ htmlInput: { "aria-label": label } }}
      />
    </Box>
  );
}
