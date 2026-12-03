"use client";

import {
  Close,
  DesktopWindows,
  Home,
  Login,
  Logout,
  Menu,
  Rule,
} from "@mui/icons-material";
import {
  AppBar,
  Avatar,
  Box,
  Button,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Tooltip,
  Typography,
} from "@mui/material";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import Link from "next/link";
import { usePathname } from "next/navigation";
export default function TopClientAuthAppBar() {
  const location = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isAuthorizationLoading, setIsAuthorizationLoading] = useState(false);

  const currentAuthSate = authClient.useSession();

  return (
    <>
      <AppBar component="nav">
        <Toolbar>
          <IconButton onClick={() => setDrawerOpen(true)} sx={{ mr: 3 }}>
            <Menu />
          </IconButton>
          <Box sx={{ display: "flex", gap: 1, flexGrow: 1 }}>
            <Typography sx={{ fontWeight: "bold" }}>PVM</Typography>
          </Box>

          {currentAuthSate.data?.user ? (
            <>
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  mr: 2,
                  gap: 2,
                }}
              >
                <Avatar
                  src={`${currentAuthSate.data.user.image}`}
                  sx={{ width: 32, height: 32 }}
                />
                <Typography sx={{ display: { xs: "none", sm: "block" } }}>
                  {currentAuthSate.data.user.name}
                </Typography>
              </Box>
              <Tooltip title="Sign out">
                <Button
                  aria-label="Sign out"
                  variant="outlined"
                  loading={isAuthorizationLoading}
                  onClick={async () => {
                    setIsAuthorizationLoading(true);
                    await authClient.signOut();

                    window.location.reload();
                  }}
                  sx={{ gap: 1, display: "flex" }}
                >
                  <Logout />
                  Log out
                </Button>
              </Tooltip>
            </>
          ) : (
            <Button
              loading={isAuthorizationLoading}
              onClick={async () => {
                setIsAuthorizationLoading(true);
                await authClient.signIn.social({ provider: "discord" });
              }}
              sx={{ gap: 1, display: "flex" }}
              variant="contained"
            >
              <Login />
              Log in
            </Button>
          )}
        </Toolbar>
      </AppBar>
      <nav>
        <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)}>
          <Box sx={{ width: 250, mb: 1 }}>
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                margin: 1.5,
                ml: 3,
                justifyItems: "center",
              }}
            >
              <IconButton onClick={() => setDrawerOpen(false)} sx={{ mr: 3 }}>
                <Close />
              </IconButton>
              <Box sx={{ display: "flex", gap: 1 }}>
                <Typography sx={{ fontWeight: "bold" }}>PVM</Typography>
              </Box>
            </Box>

            <List>
              <ListItem component={Link} href="/" disablePadding>
                <ListItemButton selected={location == "/"}>
                  <ListItemIcon>
                    <Home />
                  </ListItemIcon>
                  <ListItemText primary="Home" />
                </ListItemButton>
              </ListItem>
              <ListItem component={Link} href="/rules" disablePadding>
                <ListItemButton selected={location == "/rules"}>
                  <ListItemIcon>
                    <Rule />
                  </ListItemIcon>
                  <ListItemText primary="Rules" />
                </ListItemButton>
              </ListItem>
              <ListItem component={Link} href="/vm" disablePadding>
                <ListItemButton selected={location == "/vm"}>
                  <ListItemIcon>
                    <DesktopWindows />
                  </ListItemIcon>
                  <ListItemText primary="The Virtual Machine" />
                </ListItemButton>
              </ListItem>
            </List>
            <Divider />
            <Typography sx={{ m: 3, fontStyle: "italic", fontSize: 14 }}>
              The Public VM is a side-project of Thefirey33. Check out{" "}
              <Link
                className="underline text-blue-600"
                href={"https://thefirey33.net"}
                rel="external"
              >
                thefirey33.net
              </Link>{" "}
              for more details.
            </Typography>
          </Box>
        </Drawer>
      </nav>
    </>
  );
}
