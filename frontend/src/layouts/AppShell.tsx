import ExpandLess from "@mui/icons-material/ExpandLess";
import ExpandMore from "@mui/icons-material/ExpandMore";
import MenuIcon from "@mui/icons-material/Menu";
import { AppBar, Box, Collapse, Divider, Drawer, IconButton, List, ListItemButton, ListItemText, Toolbar, Typography } from "@mui/material";
import { useEffect, useState } from "react";
import { Link as RouterLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { branding } from "../theme/branding";
import { shell } from "../theme/theme";
import { useAuth } from "../modules/auth/AuthContext";

const drawerWidth = 268;

interface NavLinkItem {
  label: string;
  to: string;
}

const sections: Array<{ id: string; title: string; items: NavLinkItem[] }> = [
  {
    id: "incidents",
    title: "Incident Management",
    items: [
      { label: "Dashboard", to: "/incidents/dashboard" },
      { label: "All Incidents", to: "/incidents?view=all" },
      { label: "My Incidents", to: "/incidents?view=mine" },
      { label: "Unassigned Incidents", to: "/incidents?view=unassigned" },
    ],
  },
  {
    id: "major",
    title: "Major Incident Management",
    items: [
      { label: "Dashboard", to: "/major-incidents/dashboard" },
      { label: "All Major Incidents", to: "/major-incidents?view=all" },
      { label: "Active Major Incidents", to: "/major-incidents?view=active" },
      { label: "My Major Incidents", to: "/major-incidents?view=mine" },
      { label: "Pending Assignment", to: "/major-incidents?view=pending_assignment" },
      { label: "Pending Acknowledgement", to: "/major-incidents?view=pending_ack" },
      { label: "Resolved Major Incidents", to: "/major-incidents?view=resolved" },
      { label: "Closed Major Incidents", to: "/major-incidents?view=closed" },
      { label: "Major Incident Reports", to: "/major-incidents/reports" },
    ],
  },
  {
    id: "changes",
    title: "Change Management",
    items: [
      { label: "Dashboard", to: "/changes/dashboard" },
      { label: "All Changes", to: "/changes?view=all" },
      { label: "My Changes", to: "/changes?view=mine" },
      { label: "Pending Approvals", to: "/changes?view=pending_approvals" },
      { label: "Scheduled Changes", to: "/changes?view=scheduled" },
      { label: "Emergency Changes", to: "/changes?view=emergency" },
      { label: "Closed Changes", to: "/changes?view=closed" },
      { label: "Change Calendar", to: "/changes/calendar" },
      { label: "CAB Meetings", to: "/changes/cab" },
      { label: "Change Reports", to: "/changes/reports" },
      { label: "Approval Policies", to: "/changes/policies" },
    ],
  },
  {
    id: "admin",
    title: "Administration",
    items: [
      { label: "Users", to: "/admin/users" },
      { label: "Assignment Groups", to: "/admin/groups" },
      { label: "Categories", to: "/admin/categories" },
      { label: "Configuration Items", to: "/admin/configuration-items" },
      { label: "System Settings", to: "/admin/settings" },
    ],
  },
];

function sectionForPath(pathname: string): string | null {
  if (pathname.startsWith("/incidents")) return "incidents";
  if (pathname.startsWith("/major-incidents")) return "major";
  if (pathname.startsWith("/changes")) return "changes";
  if (pathname.startsWith("/admin")) return "admin";
  return null;
}

function linkActive(to: string, pathname: string, search: string, items: NavLinkItem[]): boolean {
  const [path, query = ""] = to.split("?");
  const view = new URLSearchParams(query).get("view");
  if (pathname === path) {
    if (!view) return true;
    return (new URLSearchParams(search).get("view") ?? "all") === view;
  }
  const exactSibling = items.some((item) => item.to.split("?")[0] === pathname);
  if (exactSibling) return false;
  return (view === "all" || !view) && pathname.startsWith(`${path}/`);
}

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  const location = useLocation();
  const activeSection = sectionForPath(location.pathname);
  const [openSections, setOpenSections] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(sections.map((section) => [section.id, true])),
  );

  useEffect(() => {
    if (!activeSection) return;
    setOpenSections((current) => (current[activeSection] ? current : { ...current, [activeSection]: true }));
  }, [activeSection]);

  return (
    <>
      {sections.map((section) => {
        const expanded = openSections[section.id] ?? true;
        return (
          <Box key={section.id} sx={{ mb: 0.5 }}>
            <ListItemButton
              onClick={() => setOpenSections((current) => ({ ...current, [section.id]: !expanded }))}
              aria-expanded={expanded}
              sx={{
                mx: 1,
                borderRadius: 1,
                color: "white",
                bgcolor: shell.sidebar,
                "&:hover": { bgcolor: "rgba(255,255,255,0.08)" },
              }}
            >
              <ListItemText primary={section.title} slotProps={{ primary: { sx: { fontWeight: 700, fontSize: "0.9rem", lineHeight: 1.3 } } }} />
              {expanded ? <ExpandLess fontSize="small" /> : <ExpandMore fontSize="small" />}
            </ListItemButton>
            <Collapse in={expanded} timeout="auto" unmountOnExit>
              <Box sx={{ mx: 1, mt: 0.5, py: 0.5, bgcolor: "#ffffff", borderRadius: 1 }}>
                {section.items.map((link) => {
                  const selected = linkActive(link.to, location.pathname, location.search, section.items);
                  return (
                    <ListItemButton
                      key={link.to}
                      component={RouterLink}
                      to={link.to}
                      aria-current={selected ? "page" : undefined}
                      className={selected ? "active" : undefined}
                      onClick={onNavigate}
                      sx={{
                        mx: 0.75,
                        my: 0.25,
                        borderRadius: 1,
                        color: "#1b2430",
                        "&:hover": { bgcolor: "#e8eef8" },
                        "&.active": {
                          bgcolor: "#1d4ed8",
                          color: "#ffffff",
                          "&:hover": { bgcolor: "#1e40af" },
                        },
                      }}
                    >
                      <ListItemText primary={link.label} slotProps={{ primary: { sx: { fontSize: "0.875rem", fontWeight: 500 } } }} />
                    </ListItemButton>
                  );
                })}
              </Box>
            </Collapse>
          </Box>
        );
      })}
    </>
  );
}

export function AppShell() {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const drawer = (
    <Box sx={{ height: "100%", bgcolor: shell.sidebar, color: shell.sidebarText, display: "flex", flexDirection: "column" }}>
      <Box sx={{ display: "flex", gap: 1.25, alignItems: "center", px: 2, py: 2 }}>
        <Box sx={{ width: 34, height: 34, borderRadius: 1, bgcolor: shell.accent, color: "white", display: "grid", placeItems: "center", fontWeight: 700, fontSize: 13 }}>{branding.mark}</Box>
        <Box>
          <Typography sx={{ fontWeight: 700, lineHeight: 1.1 }}>{branding.name}</Typography>
          <Typography sx={{ color: shell.sidebarMuted, fontSize: 11 }}>{branding.product}</Typography>
        </Box>
      </Box>
      <Divider sx={{ borderColor: shell.sidebarBorder }} />
      <List sx={{ flex: 1, overflow: "auto", py: 1 }}>
        <NavItems onNavigate={() => setOpen(false)} />
      </List>
    </Box>
  );

  return (
    <Box sx={{ display: "flex", minHeight: "100vh" }}>
      <Drawer variant="temporary" open={open} onClose={() => setOpen(false)} ModalProps={{ keepMounted: true }} sx={{ display: { md: "none" }, "& .MuiDrawer-paper": { width: drawerWidth } }}>
        {drawer}
      </Drawer>
      <Drawer variant="permanent" sx={{ display: { xs: "none", md: "block" }, width: drawerWidth, flexShrink: 0, "& .MuiDrawer-paper": { width: drawerWidth, boxSizing: "border-box", borderRight: 0 } }}>
        {drawer}
      </Drawer>
      <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <AppBar position="sticky" color="inherit" elevation={0} sx={{ borderBottom: 1, borderColor: "divider" }}>
          <Toolbar sx={{ gap: 1 }}>
            <IconButton edge="start" onClick={() => setOpen(true)} sx={{ display: { md: "none" } }} aria-label="Open navigation">
              <MenuIcon />
            </IconButton>
            <Box sx={{ flex: 1 }} />
            <Typography variant="body2" color="text.secondary">{user?.name}</Typography>
            <Typography
              component="button"
              onClick={() => { logout(); navigate("/login"); }}
              sx={{ border: 0, bgcolor: "transparent", color: "primary.main", cursor: "pointer", font: "inherit", fontWeight: 650 }}
            >
              Sign out
            </Typography>
          </Toolbar>
        </AppBar>
        <Box component="main" sx={{ flex: 1, p: { xs: 2, md: 3 } }}>
          <Outlet />
        </Box>
      </Box>
    </Box>
  );
}
