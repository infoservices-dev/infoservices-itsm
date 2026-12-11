import AdminPanelSettingsOutlined from "@mui/icons-material/AdminPanelSettingsOutlined";
import ChangeCircleOutlined from "@mui/icons-material/ChangeCircleOutlined";
import ChevronLeft from "@mui/icons-material/ChevronLeft";
import ChevronRight from "@mui/icons-material/ChevronRight";
import ConfirmationNumberOutlined from "@mui/icons-material/ConfirmationNumberOutlined";
import ExpandLess from "@mui/icons-material/ExpandLess";
import ExpandMore from "@mui/icons-material/ExpandMore";
import MenuIcon from "@mui/icons-material/Menu";
import { AppBar, Box, Collapse, Divider, Drawer, IconButton, List, ListItemButton, ListItemText, Menu, MenuItem, Toolbar, Tooltip, Typography } from "@mui/material";
import type { SvgIconComponent } from "@mui/icons-material";
import { useEffect, useState } from "react";
import { Link as RouterLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { branding } from "../theme/branding";
import { shell } from "../theme/theme";
import { useAuth } from "../modules/auth/AuthContext";

function isAdmin(roles: string[] | undefined): boolean {
  return roles?.includes("ITSM_ADMINISTRATOR") ?? false;
}

const drawerWidth = 268;
const collapsedWidth = 80;
const collapsedStorageKey = "itsm.nav.collapsed";

const sectionIcons: Record<string, SvgIconComponent> = {
  incidents: ConfirmationNumberOutlined,
  changes: ChangeCircleOutlined,
  admin: AdminPanelSettingsOutlined,
};

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(collapsedStorageKey) === "1";
  } catch {
    return false;
  }
}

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
      { label: "Categories & Sub-categories", to: "/admin/categories" },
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
  const { user } = useAuth();
  const visibleSections = sections.filter((section) => section.id !== "admin" || isAdmin(user?.roles));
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
      {visibleSections.map((section) => {
        const expanded = openSections[section.id] ?? true;
        return (
          <Box key={section.id} sx={{ mb: 0.5 }}>
            <ListItemButton
              onClick={() => setOpenSections((current) => ({ ...current, [section.id]: !expanded }))}
              aria-expanded={expanded}
              sx={{
                mx: 1,
                borderRadius: 1,
                color: "#1b2430",
                "&:hover": { bgcolor: "#eef2f7" },
              }}
            >
              <ListItemText primary={section.title} slotProps={{ primary: { sx: { fontWeight: 700, fontSize: "0.9rem", lineHeight: 1.3 } } }} />
              {expanded ? <ExpandLess fontSize="small" /> : <ExpandMore fontSize="small" />}
            </ListItemButton>
            <Collapse in={expanded} timeout="auto" unmountOnExit>
              <Box sx={{ mx: 1, mt: 0.25, py: 0.25 }}>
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
                        borderRadius: 1.5,
                        color: "#334155",
                        "&:hover": { bgcolor: "#eef2f7" },
                        "&.active": {
                          bgcolor: "#e8eefc",
                          color: "#1d4ed8",
                          "&:hover": { bgcolor: "#dbe6ff" },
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

function CollapsedNav({ onNavigate }: { onNavigate?: () => void }) {
  const location = useLocation();
  const { user } = useAuth();
  const visibleSections = sections.filter((section) => section.id !== "admin" || isAdmin(user?.roles));
  const activeSection = sectionForPath(location.pathname);
  const [menu, setMenu] = useState<{ id: string; anchor: HTMLElement } | null>(null);
  const openSection = visibleSections.find((section) => section.id === menu?.id);

  return (
    <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 0.5 }}>
      {visibleSections.map((section) => {
        const Icon = sectionIcons[section.id];
        const selected = activeSection === section.id;
        return (
          <Tooltip key={section.id} title={section.title} placement="right">
            <IconButton
              aria-label={section.title}
              aria-expanded={menu?.id === section.id}
              onClick={(event) => setMenu({ id: section.id, anchor: event.currentTarget })}
              sx={{
                color: selected ? "#1d4ed8" : "#334155",
                bgcolor: selected ? "#e8eefc" : "transparent",
                "&:hover": { bgcolor: selected ? "#dbe6ff" : "#eef2f7" },
              }}
            >
              {Icon ? <Icon /> : null}
            </IconButton>
          </Tooltip>
        );
      })}
      <Menu
        anchorEl={menu?.anchor ?? null}
        open={Boolean(openSection)}
        onClose={() => setMenu(null)}
        anchorOrigin={{ vertical: "top", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
      >
        {openSection?.items.map((link) => {
          const selected = linkActive(link.to, location.pathname, location.search, openSection.items);
          return (
            <MenuItem
              key={link.to}
              component={RouterLink}
              to={link.to}
              selected={selected}
              onClick={() => {
                setMenu(null);
                onNavigate?.();
              }}
            >
              {link.label}
            </MenuItem>
          );
        })}
      </Menu>
    </Box>
  );
}

function BrandHeader({ collapsed, onToggle }: { collapsed: boolean; onToggle?: () => void }) {
  if (collapsed) {
    return (
      <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 0.5, px: 0.5, pt: 1.5, pb: 1 }}>
        <Box component="img" src={branding.mark} alt={branding.logoAlt} sx={{ width: 40, height: 40, display: "block" }} />
        <Typography sx={{ fontWeight: 700, fontSize: 12, lineHeight: 1.2 }}>ITSM</Typography>
        {onToggle && (
          <IconButton size="small" aria-label="Expand navigation" onClick={onToggle}>
            <ChevronRight fontSize="small" />
          </IconButton>
        )}
      </Box>
    );
  }

  return (
    <Box sx={{ px: 2, pt: 2, pb: 1 }}>
      <Box component="img" src={branding.logo} alt={branding.logoAlt} sx={{ width: "100%", height: "auto", display: "block" }} />
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, mt: 1 }}>
        <Typography sx={{ fontWeight: 700, fontSize: 14, lineHeight: 1.2 }}>{branding.name}</Typography>
        {onToggle && (
          <IconButton size="small" aria-label="Collapse navigation" onClick={onToggle} sx={{ mr: -0.5 }}>
            <ChevronLeft fontSize="small" />
          </IconButton>
        )}
      </Box>
    </Box>
  );
}

export function AppShell() {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function toggleCollapsed() {
    setCollapsed((current) => {
      const next = !current;
      try {
        localStorage.setItem(collapsedStorageKey, next ? "1" : "0");
      } catch {
        // Private browsing can block storage; the toggle still applies for this visit.
      }
      return next;
    });
  }

  const drawer = (narrow: boolean, onToggle?: () => void, onNavigate?: () => void) => (
    <Box sx={{ height: "100%", bgcolor: shell.sidebar, color: shell.sidebarText, display: "flex", flexDirection: "column" }}>
      <BrandHeader collapsed={narrow} onToggle={onToggle} />
      <Divider sx={{ borderColor: shell.sidebarBorder }} />
      <Box sx={{ flex: 1, overflow: "auto", py: 1 }}>
        {narrow ? <CollapsedNav onNavigate={onNavigate} /> : (
          <List disablePadding>
            <NavItems onNavigate={onNavigate} />
          </List>
        )}
      </Box>
    </Box>
  );

  const navWidth = collapsed ? collapsedWidth : drawerWidth;

  return (
    <Box sx={{ display: "flex", minHeight: "100vh" }}>
      <Drawer variant="temporary" open={open} onClose={() => setOpen(false)} ModalProps={{ keepMounted: true }} sx={{ display: { md: "none" }, "& .MuiDrawer-paper": { width: drawerWidth } }}>
        {drawer(false, undefined, () => setOpen(false))}
      </Drawer>
      <Drawer
        variant="permanent"
        sx={{
          display: { xs: "none", md: "block" },
          width: navWidth,
          flexShrink: 0,
          transition: "width 180ms ease",
          "& .MuiDrawer-paper": {
            width: navWidth,
            boxSizing: "border-box",
            overflowX: "hidden",
            borderRight: "1px solid #e6ebf2",
            bgcolor: shell.sidebar,
            transition: "width 180ms ease",
          },
        }}
      >
        {drawer(collapsed, toggleCollapsed)}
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
