"use client";

import {
  createTheme,
  CssBaseline,
  InitColorSchemeScript,
  ThemeProvider,
} from "@mui/material";
import React from "react";

const darkTheme = createTheme({
  cssVariables: {
    colorSchemeSelector: "class",
  },
  colorSchemes: {
    light: true,
    dark: true,
  },
});
export default function ThemeManagerWrapper({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      <InitColorSchemeScript attribute="class" />
      <ThemeProvider theme={darkTheme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </>
  );
}
