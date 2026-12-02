"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import PanelIcon from "./PanelIcon";

export default function AdminNav({ items,className="",label="Navegación del panel",onNavigate }) {
  const pathname = usePathname();
  return <nav className={"panel-nav "+className} aria-label={label}>
    {items.map((item) => {
      const active = item.href === "/admin" ? pathname === item.href : (item.activePaths||[item.href]).some(path=>pathname===path||pathname.startsWith(path+"/"));
      return <Link key={item.href} href={item.href} onClick={onNavigate} className={active ? "is-current" : ""} aria-current={active ? (pathname===item.href?"page":"location") : undefined}>
        <PanelIcon name={item.icon} /><span>{item.label}</span>
      </Link>;
    })}
  </nav>;
}
