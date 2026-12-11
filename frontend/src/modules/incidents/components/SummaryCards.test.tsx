import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { SummaryCards } from "./SummaryCards";
import { theme } from "../../../theme/theme";

describe("SummaryCards", () => {
  it("renders database-backed counts", () => {
    render(
      <ThemeProvider theme={theme}>
        <SummaryCards total={32} open={18} inProgress={7} resolved={5} assignedToMe={4} assignedToMyGroup={9} unassignedIncidents={6} createdByMe={3} />
      </ThemeProvider>,
    );
    expect(screen.getByText("Total Incidents")).toBeInTheDocument();
    expect(screen.getByText("32")).toBeInTheDocument();
    expect(screen.getByText("18")).toBeInTheDocument();
    expect(screen.getByText("Assigned to Me")).toBeInTheDocument();
    expect(screen.getByText("Assigned to My Group")).toBeInTheDocument();
    expect(screen.getByText("Created by Me")).toBeInTheDocument();
  });
});
