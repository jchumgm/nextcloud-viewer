import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kalendarz — Wydział Sołectw",
  description: "Podgląd wydarzeń kalendarza (30 dni) — tylko do odczytu.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#9750A4" },
    { media: "(prefers-color-scheme: dark)", color: "#0d0c15" },
  ],
};

const THEME_INIT = `(function(){try{
var s=JSON.parse(localStorage.getItem('ncv:settings:v1')||'{}');
var t=s.theme||'system';
if(t==='system'){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}
document.documentElement.setAttribute('data-theme',t);
document.documentElement.setAttribute('data-layout',s.layout||'comfortable');
}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pl" data-theme="light" data-layout="comfortable">
      <body>
        <Script id="theme-init" strategy="beforeInteractive" dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
        {children}
      </body>
    </html>
  );
}
