import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { resolveAppUrl } from "@/lib/app-url";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  display: "swap",
  weight: ["500", "600", "700"],
});

const appUrl = resolveAppUrl(process.env.NEXT_PUBLIC_APP_URL);

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "CEL — Campus Esports League",
    template: "%s · Campus Esports League",
  },
  description:
    "Campus Esports League (CEL) is the season-based, multi-game esports competition for campus players. Compete in eFootball, Dream League Soccer, Call of Duty Mobile and Free Fire.",
  applicationName: "CEL",
  keywords: [
    "Campus Esports League",
    "CEL",
    "campus esports",
    "eFootball tournament",
    "Dream League Soccer tournament",
    "CODM tournament",
    "Free Fire tournament",
    "university esports",
  ],
  openGraph: {
    type: "website",
    siteName: "Campus Esports League",
    title: "CEL — Campus Esports League",
    description:
      "Four games. Four groups per game. One Overall Champion. The season-based esports league built for campus competitors.",
    url: appUrl,
  },
  twitter: {
    card: "summary_large_image",
    title: "CEL — Campus Esports League",
    description:
      "Four games. Four groups per game. One Overall Champion. The season-based esports league built for campus competitors.",
  },
};

export const viewport: Viewport = {
  themeColor: "#05070d",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "dark light",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${spaceGrotesk.variable} h-full antialiased`}
      suppressHydrationWarning
      data-theme="dark"
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('cel-theme');if(t!=='light'&&t!=='dark'){var m=document.cookie.match(/(?:^|; )cel-theme=([^;]+)/);t=m&&m[1]==='light'?'light':'dark';}document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t;}catch(e){}})();`,
          }}
        />
      </head>
      <body className="flex min-h-dvh flex-col bg-night-950 font-sans text-ink">
        <a
          href="#main"
          className="sr-only z-[100] rounded-xl bg-volt px-4 py-2 text-sm font-semibold text-night-950 focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Skip to content
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
