import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Fidel NLP — Ethiopic NLP Toolkit & Console",
  description:
    "Schema-driven Amharic & Ethiopic NLP engine, API keys, and developer console by Fidel Tools.",
  icons: {
    icon: "/favicon.ico",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;600;800&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
        <script
          // biome-ignore lint/security/noDangerouslySetInnerHtml: static inline theme-init script
          dangerouslySetInnerHTML={{
            __html: `
          (function() {
            try {
              const saved = localStorage.getItem("fidel-theme");
              const theme = saved === "light" ? "light" : "dark";
              if (theme === "dark") {
                document.documentElement.classList.add("dark");
                if (document.body) {
                  document.body.classList.add("dark");
                  document.body.style.backgroundColor = "#080809";
                  document.body.style.color = "#f4f4f5";
                }
              } else {
                document.documentElement.classList.remove("dark");
                if (document.body) {
                  document.body.classList.remove("dark");
                  document.body.style.backgroundColor = "#fafaf9";
                  document.body.style.color = "#111110";
                }
              }
            } catch (e) {}
          })();
        `,
          }}
        />
      </head>
      <body
        suppressHydrationWarning
        className="min-h-screen antialiased relative bg-[#fafaf9] dark:bg-[#080809] text-[#111110] dark:text-[#f4f4f5] transition-colors duration-200"
      >
        <div className="w-full min-h-screen flex flex-col">{children}</div>
      </body>
    </html>
  );
}
