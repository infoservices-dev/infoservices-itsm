import { CircularProgress, Box } from "@mui/material";
import { Navigate, Outlet, createBrowserRouter } from "react-router-dom";
import { AppShell } from "../layouts/AppShell";
import { useAuth } from "../modules/auth/AuthContext";
import { LoginPage } from "../modules/auth/LoginPage";
import { CategoriesAdminPage, ConfigurationItemsPage, GroupsAdminPage, SettingsPage, UsersAdminPage } from "../modules/admin/AdminPages";
import { CabMeetingsPage } from "../modules/changes/pages/CabMeetingsPage";
import { ChangeCalendarPage } from "../modules/changes/pages/ChangeCalendarPage";
import { ChangeDashboardPage } from "../modules/changes/pages/ChangeDashboardPage";
import { ChangeDetailPage } from "../modules/changes/pages/ChangeDetailPage";
import { ChangeFormPage } from "../modules/changes/pages/ChangeFormPage";
import { ChangeListPage } from "../modules/changes/pages/ChangeListPage";
import { ChangePoliciesPage } from "../modules/changes/pages/ChangePoliciesPage";
import { ChangeReportsPage } from "../modules/changes/pages/ChangeReportsPage";
import { CommandCenterPage } from "../modules/major-incidents/pages/CommandCenterPage";
import { MajorIncidentDashboardPage } from "../modules/major-incidents/pages/MajorIncidentDashboardPage";
import { MajorIncidentFormPage } from "../modules/major-incidents/pages/MajorIncidentFormPage";
import { MajorIncidentListPage } from "../modules/major-incidents/pages/MajorIncidentListPage";
import { MajorIncidentReportsPage } from "../modules/major-incidents/pages/MajorIncidentReportsPage";
import { IncidentDashboardPage } from "../modules/incidents/pages/IncidentDashboardPage";
import { IncidentDetailPage } from "../modules/incidents/pages/IncidentDetailPage";
import { IncidentFormPage } from "../modules/incidents/pages/IncidentFormPage";
import { IncidentListPage } from "../modules/incidents/pages/IncidentListPage";

function Protected() {
  const { user, loading } = useAuth();
  if (loading) return <Box sx={{ display: "grid", placeItems: "center", minHeight: "100vh" }}><CircularProgress /></Box>;
  if (!user) return <Navigate to="/login" replace />;
  return <AppShell />;
}

function AdminOnly() {
  const { user } = useAuth();
  if (!user?.roles.includes("ITSM_ADMINISTRATOR")) return <Navigate to="/incidents/dashboard" replace />;
  return <Outlet />;
}

export const router = createBrowserRouter([
  { path: "/login", element: <LoginPage /> },
  {
    path: "/",
    element: <Protected />,
    children: [
      { index: true, element: <Navigate to="/incidents/dashboard" replace /> },
      { path: "incidents", element: <IncidentListPage /> },
      { path: "incidents/dashboard", element: <IncidentDashboardPage /> },
      { path: "incidents/new", element: <IncidentFormPage /> },
      { path: "incidents/:id", element: <IncidentDetailPage /> },
      { path: "incidents/:id/edit", element: <IncidentFormPage /> },
      { path: "major-incidents", element: <MajorIncidentListPage /> },
      { path: "major-incidents/dashboard", element: <MajorIncidentDashboardPage /> },
      { path: "major-incidents/new", element: <MajorIncidentFormPage /> },
      { path: "major-incidents/reports", element: <MajorIncidentReportsPage /> },
      { path: "major-incidents/:id", element: <CommandCenterPage /> },
      { path: "major-incidents/:id/edit", element: <MajorIncidentFormPage /> },
      { path: "changes", element: <ChangeListPage /> },
      { path: "changes/dashboard", element: <ChangeDashboardPage /> },
      { path: "changes/new", element: <ChangeFormPage /> },
      { path: "changes/calendar", element: <ChangeCalendarPage /> },
      { path: "changes/cab", element: <CabMeetingsPage /> },
      { path: "changes/reports", element: <ChangeReportsPage /> },
      { path: "changes/policies", element: <ChangePoliciesPage /> },
      { path: "changes/:id", element: <ChangeDetailPage /> },
      { path: "changes/:id/edit", element: <ChangeFormPage /> },
      {
        path: "admin",
        element: <AdminOnly />,
        children: [
          { path: "users", element: <UsersAdminPage /> },
          { path: "groups", element: <GroupsAdminPage /> },
          { path: "categories", element: <CategoriesAdminPage /> },
          { path: "configuration-items", element: <ConfigurationItemsPage /> },
          { path: "settings", element: <SettingsPage /> },
        ],
      },
    ],
  },
]);
