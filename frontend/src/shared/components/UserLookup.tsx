import { Autocomplete, TextField } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { api } from "../services/api";

export interface UserOption {
  id: string;
  name: string;
  email?: string;
}

export function UserLookup({
  label,
  value,
  onChange,
  initial,
  options,
  pinned = [],
}: {
  label: string;
  value: string;
  onChange: (id: string) => void;
  initial?: UserOption | null;
  options?: UserOption[];
  pinned?: UserOption[];
}) {
  const [input, setInput] = useState("");
  const debounced = useDebouncedValue(input, 250);
  const query = useQuery({
    queryKey: ["user-lookup", debounced],
    queryFn: async () => (await api.get<{ data: UserOption[] }>("/users", { params: { search: debounced, pageSize: 10 } })).data.data,
    enabled: !options,
  });
  const choices = useMemo(() => {
    const source = options ?? query.data ?? [];
    const extras = [...pinned, ...(initial ? [initial] : [])];
    const seen = new Set(extras.map((item) => item.id));
    return [...extras, ...source.filter((item) => !seen.has(item.id))];
  }, [initial, options, pinned, query.data]);
  const selected = choices.find((item) => item.id === value) ?? null;
  const selectedId = selected?.id;
  const selectedName = selected?.name;
  useEffect(() => {
    if (!value) {
      setInput("");
      return;
    }
    if (selectedName) setInput(selectedName);
  }, [value, selectedId, selectedName]);
  return (
    <Autocomplete
      size="small"
      sx={{ width: "100%" }}
      options={choices}
      value={selected}
      inputValue={input}
      onInputChange={(_event, next) => setInput(next)}
      onChange={(_event, next) => onChange(next?.id ?? "")}
      getOptionLabel={(option) => option.name}
      isOptionEqualToValue={(left, right) => left.id === right.id}
      renderInput={(params) => <TextField {...params} label={label} size="small" />}
    />
  );
}
