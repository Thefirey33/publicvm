import { Warning } from "@mui/icons-material";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Typography,
} from "@mui/material";
import Link from "next/link";
import { Suspense } from "react";

async function ErrorResultsDisplayer({
  searchParams,
}: Readonly<{
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}>) {
  const { error_description } = await searchParams;

  return (
    <Typography sx={{ fontStyle: "italic", mt: 1 }}>
      Description: &ldquo;{error_description ?? "No description provided!"}
      &rdquo;
    </Typography>
  );
}

export default function AuthError({
  searchParams,
}: Readonly<{
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}>) {
  return (
    <Dialog open={true}>
      <DialogTitle
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 3,
          margin: "auto",
        }}
      >
        <Warning />
        Authorization Failure
      </DialogTitle>
      <DialogContent>
        <DialogContentText>
          An error occured while attempting to authorize you with Discord.
        </DialogContentText>
        <Suspense fallback="No description provided!">
          <ErrorResultsDisplayer searchParams={searchParams} />
        </Suspense>
      </DialogContent>
      <DialogActions>
        <Link href={"/"}>
          <Button>Close</Button>
        </Link>
      </DialogActions>
    </Dialog>
  );
}
