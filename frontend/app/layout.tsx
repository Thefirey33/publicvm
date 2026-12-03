import type { Metadata } from "next";
import "./globals.css";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v16-appRouter";
import { Roboto } from "next/font/google";
import Background from "@/assets/background.png";
import TopClientAuthAppBar from "@/components/TopClientAuthAppBar";
import Image from "next/image";
import ThemeManagerWrapper from "@/components/ThemeManagerWrapper";
import { Box, InitColorSchemeScript, Toolbar } from "@mui/material";

const roboto = Roboto({
  weight: ["300", "400", "500", "700"],
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "The Public VM",
  description: "A public Virtual Machine, where anyone can control it.",
  openGraph: {
    type: "website",
    url: "pvm.thefirey33.net",
    title: "The Public VM",
    description: "A public Virtual Machine, where anyone can control it.",
    siteName: "The Public VM",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`h-full antialiased ${roboto.className} dark`}>
      <body className="min-h-full flex flex-col vc-init">
        <AppRouterCacheProvider options={{ enableCssLayer: true }}>
          <ThemeManagerWrapper>
            <TopClientAuthAppBar />
            <Box component="main" sx={{ p: 3 }}>
              <Toolbar />
              {children}
            </Box>
          </ThemeManagerWrapper>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
}
