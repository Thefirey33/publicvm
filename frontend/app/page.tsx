import RDPConnectionViewer from "@/components/RDPConnectionViewer";
import { authClient } from "@/lib/auth-client";
import { Button, Stack, Typography } from "@mui/material";
import Image from "next/image";
import InterestingBackground from "@/assets/background.png";

export default function Home() {
  return (
    <>
      <Image
        className="fixed top-0 left-0 w-full h-full opacity-20"
        src={InterestingBackground}
        alt="Background"
      />
      <Stack
        sx={{
          textAlign: "center",
          position: "fixed",
          margin: "auto",
          left: "50%",
          top: "50%",
          transform: "translate(-50%, -50%)",
        }}
        spacing={3}
      >
        <Typography variant="h3">
          Ever wanted the worst Virtual Machine ever?
        </Typography>
        <Typography>
          If so, welcome to the Public VM! An experiment created by Thefirey33
          to see how the public will react to an actual PUBLIC virtual machine!
        </Typography>
        <Button component="a" href="/vm" variant="contained">
          sure
        </Button>
      </Stack>
    </>
  );
}
