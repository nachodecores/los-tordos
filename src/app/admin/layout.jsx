import "../auth/access.css";
import "./panel.css";
import "./sales-editorial.css";
import "./costs.css";
import {Roboto_Flex,Archivo_Black,Orbitron} from 'next/font/google';
const calculatorFont=Orbitron({weight:'700',subsets:['latin'],display:'swap',variable:'--font-calculator'});
const indicatorFont=Roboto_Flex({weight:'variable',axes:['GRAD'],subsets:['latin'],display:'swap',variable:'--font-indicator'});
const stockTitleFont=Archivo_Black({weight:'400',subsets:['latin'],display:'swap',variable:'--font-stock-title'});
export const dynamic = "force-dynamic";
export const metadata = { title: "Equipo | Los Tordos", robots: { index: false, follow: false } };
export default function AdminLayout({ children }) {
  // Cada página y acción comprueba permisos; la navegación no sustituye la autorización.
  return <main className={`access-root admin-root ${indicatorFont.variable} ${stockTitleFont.variable} ${calculatorFont.variable}`}>{children}</main>;
}
