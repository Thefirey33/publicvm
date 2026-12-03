import RDPConnectionViewer from "@/components/RDPConnectionViewer";
import { authClient } from "@/lib/auth-client";
import { Button, Typography } from "@mui/material";
import Image from "next/image";

export default function VM() {
  return <RDPConnectionViewer />;
}
