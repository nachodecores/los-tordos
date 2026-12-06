"use client";
import LinkLoading from "./LinkLoading";
import Link from "next/link";
import {Fragment} from 'react';
import { usePathname } from "next/navigation";
import PanelIcon from "./PanelIcon";

export default function AdminNav({ items,className="",label="Navegación del panel",onNavigate }) {
  const pathname = usePathname();
  return <nav className={"panel-nav "+className} aria-label={label}>
    {items.map((item,index) => {
      const active = (item.activePaths||[item.href]).some(path=>pathname===path||pathname.startsWith(path+"/"));
      const previous=items[index-1];
      const separate=previous&&previous.group!==item.group&&(previous.group==='retail'||item.group==='retail');
      return <Fragment key={item.href}>{separate&&<hr className="panel-nav-divider"/>}<Link href={item.href} onClick={onNavigate} className={active ? "is-current" : ""} aria-current={active ? (pathname===item.href?"page":"location") : undefined}>
        <PanelIcon name={item.icon} /><span>{item.label}</span><LinkLoading/>
      </Link></Fragment>;
    })}
  </nav>;
}
