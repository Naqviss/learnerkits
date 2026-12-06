"use client";

import { useState } from "react";
import Link from "next/link";
import { matchesTerms, normalizeSearch, searchTerms } from "@/lib/search/normalize";
import styles from "./faq.module.css";

export type FaqEntry = {
  id: string;
  q: string;
  a: string;
  links?: { href: string; label: string }[];
  example?: { label: string; text: string; href?: string };
};

export function FaqSearch({ entries }: { entries: FaqEntry[] }) {
  const [query, setQuery] = useState("");
  const terms = searchTerms(query);
  const visible = entries.filter(({ q, a, links, example }) => matchesTerms(
    normalizeSearch([q, a, ...(links?.map(({ label }) => label) ?? []), example?.text].join(" ")),
    terms,
  ));

  return <>
    <div className={styles.search} role="search" aria-label="Frequently asked questions">
      <label htmlFor="faq-search">Search frequently asked questions</label>
      <input id="faq-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Try “embed”, “cite an article”, or “WebGL”" />
      <p role="status">{terms.length > 0 && (visible.length
        ? `${visible.length} matching ${visible.length === 1 ? "question" : "questions"}`
        : "No questions match. Try a shorter search or clear the search field.")}</p>
    </div>
    {visible.map(({ id, q, a, links, example }) => <section key={id} id={id} className={styles.answer} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{q}</h2>
      <p>{a}</p>
      {example && <p className={styles.example}><strong>{example.label}</strong>
        {example.href ? <>{example.text} <Link href={example.href}>{example.href}</Link></> : <q>{example.text}</q>}
      </p>}
      {links && <ul>{links.map(({ href, label }) => <li key={href}><Link href={href}>{label}</Link></li>)}</ul>}
    </section>)}
  </>;
}
