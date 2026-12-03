import { AccountCircle, Warning } from "@mui/icons-material";
import {
  Alert,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Typography,
} from "@mui/material";

export default function Rules() {
  return (
    <>
      <Typography variant="h3">Public VM Rules</Typography>
      <List>
        <ListItem>
          <ListItemText>
            You are not allowed to use the PVM to browse Not Safe For Work
            material.
          </ListItemText>
        </ListItem>
        <ListItem>
          <ListItemText>
            You are not allowed to use your personal accounts on the PVM.
          </ListItemText>
        </ListItem>
        <ListItem>
          <ListItemText>
            You are not allowed to use the PVM for political reasons.
          </ListItemText>
        </ListItem>
        <ListItem>
          <ListItemText>
            You are not allowed to use the PVM for anything that violates a
            general ethical policy, along with any attempts to do anything that
            is considered unacceptable behaviour.
          </ListItemText>
        </ListItem>
      </List>
      <Alert severity="error">
        If you do any of these specified, your account will be blacklisted!
      </Alert>
    </>
  );
}
