"use client";

import { useMemo, useState } from "react";
import { helpAudiences, helpSections, type HelpArticle, type HelpAudience } from "@/lib/help/articles";
import styles from "./help.module.css";

const matches = (article: HelpArticle, needle: string) => !needle || [article.title, article.summary, ...(article.steps ?? []), ...(article.notes ?? [])].some((text) => text.toLowerCase().includes(needle));
const forAudience = (article: HelpArticle, audience: HelpAudience | "all") => audience === "all" || article.audience.includes("everyone") || article.audience.includes(audience);

/** Searchable, filterable help articles. All articles are server-rendered, so the page works offline once loaded. */
export function HelpCenter() {
  const [query, setQuery] = useState("");
  const [audience, setAudience] = useState<HelpAudience | "all">("all");
  const needle = query.trim().toLowerCase();
  const sections = useMemo(() => helpSections.map((section) => ({ ...section, articles: section.articles.filter((article) => forAudience(article, audience) && matches(article, needle)) })).filter((section) => section.articles.length), [audience, needle]);
  const count = sections.reduce((sum, section) => sum + section.articles.length, 0);

  return <div className={styles.layout}>
    <aside className={styles.toc} aria-label="Help topics">
      <strong>Topics</strong>
      <ol>{helpSections.map((section) => <li key={section.id}><a href={`#${section.id}`}>{section.title}</a></li>)}</ol>
    </aside>
    <div>
      <div className={styles.tools} role="search">
        <label className={styles.search}><span>Search help</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="For example: class code, mock exam, change board" /></label>
        <div className={styles.chips} role="group" aria-label="Show help for">
          {helpAudiences.map((item) => <button key={item.id} type="button" aria-pressed={audience === item.id} onClick={() => setAudience(item.id)}>{item.label}</button>)}
        </div>
        <p className={styles.count} aria-live="polite">{count ? `${count} article${count === 1 ? "" : "s"}` : "No article matches. Try fewer words, or choose Everything."}</p>
      </div>
      {sections.map((section) => <section key={section.id} id={section.id} className={styles.section} aria-labelledby={`${section.id}-title`}>
        <h2 id={`${section.id}-title`}>{section.title}</h2>
        {section.articles.map((article) => <article key={article.id} id={article.id} className={styles.article}>
          <h3>{article.title}</h3>
          <p>{article.summary}</p>
          {article.steps && <ol>{article.steps.map((step) => <li key={step}>{step}</li>)}</ol>}
          {article.notes && <ul>{article.notes.map((note) => <li key={note}>{note}</li>)}</ul>}
        </article>)}
      </section>)}
    </div>
  </div>;
}
