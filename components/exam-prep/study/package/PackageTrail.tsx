"use client";

import Link from "next/link";
import base from "../../examPrep.module.css";

export type PackageCrumb = { name: string; href?: string };

/** Breadcrumbs for a no-board package (the board trail's first step, "Exam boards", does not apply). The last crumb is the current page. */
export function PackageTrail({ items }: { items: PackageCrumb[] }) {
  return <nav className={base.breadcrumbs} aria-label="Package steps">
    {items.map((item, index) => index === items.length - 1 || !item.href
      ? <span key={index} aria-current={index === items.length - 1 ? "page" : undefined}>{item.name}</span>
      : <span key={index} style={{ display: "contents" }}><Link href={item.href}>{item.name}</Link><span aria-hidden="true">/</span></span>)}
  </nav>;
}
