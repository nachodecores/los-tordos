import "./globals.css";
import { Inter } from "next/font/google";
import localFont from "next/font/local";

const inter = Inter({ subsets: ["latin"] });
const knockout = localFont({
  src: "./Knockout-HTF28-JuniorFeatherwt.otf",
  display: "swap",
  variable: "--font-knockout",
});

export const metadata = {
  appleWebApp: { capable: true, title: "Los Tordos", statusBarStyle: "default" },
  icons: { icon: "/favicon.ico?v=3", apple: "/pwa/apple-touch-icon.png?v=2" },
  title: "Los Tordos",
  description: "Los Tordos. Tenés queso.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="es-UY">
      <body
        className={`${inter.className} ${knockout.className} ${knockout.variable} bg-colorpurple4 w-screen`}
      >
        {children}
      </body>
    </html>
  );
}
