"use client";

import { authClient } from "@/lib/auth-client";
import {
  Fullscreen,
  NetworkPing,
  SettingsEthernet,
  Wifi,
} from "@mui/icons-material";
import MouseCursor from "@/assets/mouseCursor.png";
import { Alert, Box, IconButton, Typography } from "@mui/material";
import { useEffect, useRef, useState } from "react";

interface RDPConnectionData {
  type: string;
  x?: number;
  y?: number;
  width: number;
  height: number;
  data: string;
  mouses: Map<string, Array<number>>;
}

enum ConnectionState {
  Disconnected,
  Connecting,
  SendAuthorizationCall,
  Connected,
}
export default function RDPConnectionViewer({
  width = 1920,
  height = 1080,
  className,
}: Readonly<{
  width?: number;
  height?: number;
  className?: string;
}>) {
  const VMSessionCanvasRef = useRef<HTMLCanvasElement>(null);
  const VMFullViewRef = useRef<HTMLDivElement>(null);
  const VMCursorDisplayCanvasRef = useRef<HTMLCanvasElement>(null);
  const websocket = useRef<WebSocket>(null);

  const [isError, setError] = useState({ isError: false, message: "" });
  const [isViewingMode, setIsViewingMode] = useState(false);
  const [isConnected, setConnected] = useState(ConnectionState.Connecting);

  function setViewingMode() {
    websocket.current?.send(JSON.stringify({ auth: "none" }));
    setIsViewingMode(true);
  }

  function configureControl() {
    if (
      VMSessionCanvasRef.current === null ||
      VMCursorDisplayCanvasRef.current === null
    ) {
      setError({
        isError: true,
        message: "Canvas isn't configured properly",
      });
      return;
    }

    VMSessionCanvasRef.current.onmousedown = (ev: MouseEvent) => {
      websocket.current?.send(
        JSON.stringify({
          type: "mouse",
          x: ev.offsetX,
          y: ev.offsetY,
          button: ev.button,
        }),
      );
    };

    window.onkeydown = (ev: KeyboardEvent) => {
      websocket.current?.send(
        JSON.stringify({
          type: "keyboard",
          key: ev.key,
        }),
      );
    };

    VMSessionCanvasRef.current.onmousemove = (ev: MouseEvent) => {
      websocket.current?.send(
        JSON.stringify({ type: "mouse_preview", x: ev.offsetX, y: ev.offsetY }),
      );
    };
  }

  function startRDPConnection() {
    if (VMSessionCanvasRef.current === null) {
      setError({
        isError: true,
        message: "Canvas couldn't be initialized",
      });
      return;
    }

    websocket.current = new WebSocket(`${window.location.origin}/vm_api/`);
    const cursorAsset = new Image();
    cursorAsset.src = MouseCursor.src;

    const vmSessionCanvas = VMSessionCanvasRef.current?.getContext("2d");
    const vmCursorCanvas = VMCursorDisplayCanvasRef.current?.getContext("2d");

    if (vmSessionCanvas == null || vmCursorCanvas == null) {
      setError({
        isError: true,
        message: "Rendering Pipeline activation failure",
      });
      return;
    }

    websocket.current.onclose = () => {
      setConnected(ConnectionState.Disconnected);
    };

    websocket.current.onopen = async () => {
      setConnected(ConnectionState.SendAuthorizationCall);
      vmSessionCanvas.clearRect(
        0,
        0,
        vmSessionCanvas.canvas.width,
        vmSessionCanvas.canvas.height,
      );

      const currentSession = await authClient.getSession();
      if (currentSession.data == null) {
        setViewingMode();
        return;
      }

      const accounts = await authClient.listAccounts();
      const account = accounts.data?.find(
        (acc) => acc.userId == currentSession.data?.user.id,
      );

      if (account === undefined) {
        setViewingMode();
      } else {
        // If the authorization was a success, move to the next phase which is configuring the basic controls for the VM.

        const accessToken = await authClient.getAccessToken({
          accountId: account.id,
        });

        websocket.current?.send(
          JSON.stringify({ auth: accessToken.data?.accessToken }),
        );

        configureControl();
      }
    };

    websocket.current.onmessage = async (ev: MessageEvent) => {
      if (VMSessionCanvasRef.current === null) {
        setError({
          isError: true,
          message: "Canvas couldn't be initialized",
        });
        return;
      }
      setConnected(ConnectionState.Connected);

      const data: RDPConnectionData = JSON.parse(ev.data);

      if (data.data !== undefined) {
        const img = new Image();
        img.src = `data:image/webp;base64,${data.data}`;
        await img.decode();

        // Draw the actual windows session.
        switch (data.type) {
          case "keyframe":
            vmSessionCanvas.drawImage(
              img,
              0,
              0,
              VMSessionCanvasRef.current!.width,
              VMSessionCanvasRef.current!.height,
            );
            break;
          case "dirty_rect":
            vmSessionCanvas.drawImage(img, data.x ?? 0, data.y ?? 0);
            break;
        }
      }

      vmCursorCanvas.clearRect(
        0,
        0,
        vmCursorCanvas.canvas.width,
        vmCursorCanvas.canvas.height,
      );
      vmCursorCanvas.fillStyle = "white";
      vmCursorCanvas.strokeStyle = "3px white";

      for (const [key, value] of Object.entries(data.mouses)) {
        vmCursorCanvas.drawImage(cursorAsset, value[0], value[1]);

        const xPosition = value[0];
        const yPosition = value[1] + cursorAsset.height * 1.5;
        vmCursorCanvas.strokeText(key, xPosition, yPosition);
        vmCursorCanvas.fillText(key, xPosition, yPosition);
      }
    };
  }

  function displayConnectionState() {
    switch (isConnected) {
      case ConnectionState.Connected:
        return "Connected! Have fun! :3"; // :3
      case ConnectionState.Connecting:
        return "Connecting";
      case ConnectionState.Disconnected:
        return "Disconnected";
      case ConnectionState.SendAuthorizationCall:
        return "Marking this session as your identity...";
    }
  }

  useEffect(() => {
    startRDPConnection();
    // NO
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={`${className} relative`} style={{ minHeight: height }}>
      <Alert severity="warning">
        Every mouse movement you perform is actively recorded. Do not attempt to
        search &ldquo;Not Safe For Work&rdquo; content in the Virtual Machine.
        Your account will be suspended.
      </Alert>
      <Box
        sx={{
          backgroundColor: "Background",
          display: "flex",
          alignItems: "center",
          minHeight: 30,
          padding: 2,
        }}
      >
        <Typography sx={{ flexGrow: 1 }}>
          <SettingsEthernet sx={{ mr: 2 }} />
          {displayConnectionState()}{" "}
          {isViewingMode && "(Viewing Mode, Authorize to Interact)"}
        </Typography>
        <IconButton
          onClick={async () => {
            await VMFullViewRef.current?.requestFullscreen();
          }}
        >
          <Fullscreen />
        </IconButton>
      </Box>

      <div ref={VMFullViewRef}>
        <canvas
          onContextMenu={(ev) => ev.preventDefault()}
          width={width}
          height={height}
          ref={VMSessionCanvasRef}
          className={`bg-black m-auto absolute cursor-none w-full h-full`}
        >
          Your browser doesn&apos;t support HTML Canvas Rendering!
        </canvas>

        <canvas
          width={width}
          height={height}
          className="absolute m-auto z-1 pointer-events-none w-full h-full"
          ref={VMCursorDisplayCanvasRef}
        >
          Your browser doesn&apos;t support the Cursor Overlay Canvas either!
        </canvas>
      </div>
    </div>
  );
}
