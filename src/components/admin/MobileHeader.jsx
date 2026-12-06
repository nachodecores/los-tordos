"use client";
import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import AdminNav from "./AdminNav";
import PanelIcon from "./PanelIcon";

function HeaderMenu({ items,metrics,isDashboard }) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const toggle = useRef(null);
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function keydown(event) {
      if (event.key === "Escape") { setOpen(false); toggle.current?.focus(); }
    }
    const media = window.matchMedia("(max-width: 800px)");
    function resized() { if (!media.matches) setOpen(false); }
    window.addEventListener("keydown", keydown);
    media.addEventListener("change", resized);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", keydown);
      media.removeEventListener("change", resized);
    };
  }, [open]);
  function close() { setOpen(false); toggle.current?.focus(); }
  return <>
    <header className="panel-mobile-header">
      <Link href="/admin/dashboard" className="panel-mobile-logo" aria-label={isDashboard?"Los Tordos, Panel de Control":"Volver al Panel de Control"} onClick={() => setOpen(false)}>{isDashboard?<Image src="/logos/logochicoamarillo.svg" alt="" width={28} height={23} />:<><PanelIcon name="home"/><span>Volver</span></>}</Link>
      {metrics&&<div className="header-price-slot">{metrics}</div>}
      <button ref={toggle} type="button" className="panel-menu-toggle" aria-label={open ? "Cerrar menú" : "Abrir menú"} aria-expanded={open} aria-controls={menuId} onClick={() => setOpen(value => !value)}>
        <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">{open ? <path d="m6 6 12 12M6 18 18 6" /> : <path d="M3 6h18M3 12h18M3 18h18" />}</svg>
      </button>
    </header>
    {open && <button type="button" className="panel-menu-backdrop" aria-label="Cerrar menú de navegación" tabIndex={-1} onClick={close} />}
    <div id={menuId} className="panel-mobile-menu" hidden={!open}>
      <AdminNav items={items.filter(item => item.href !== "/admin/account")} label="Menú principal" onNavigate={() => setOpen(false)} />
      <AdminNav items={items.filter(item => item.href === "/admin/account")} className="panel-account-nav" label="Mi cuenta" onNavigate={() => setOpen(false)} />
    </div>
  </>;
}
export default function MobileHeader({ items,metrics }) {
  const pathname = usePathname();
  return <HeaderMenu key={pathname} items={items} metrics={metrics} isDashboard={pathname==="/admin/dashboard"||pathname==="/admin"} />;
}
