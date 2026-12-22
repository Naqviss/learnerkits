import { articles } from "@/lib/articles";
import { authors, getAuthor } from "@/lib/authors";
import { siteSlogan, siteUrl } from "@/lib/seo/metadata";

export const dynamic = "force-static";

// Full text of every article in one Markdown file, with title, author, date and canonical URL, so AI
// assistants can read and cite the articles accurately without crawling each page (see https://llmstxt.org).
export async function GET() {
  const people = authors.map((a) => `- [${a.name}](${siteUrl}/en/authors/${a.slug}): ${a.role}. ${a.bio}`).join("\n");
  const body = articles.map((article) => {
    const author = getAuthor(article.author)!;
    return `# ${article.title}\n\nURL: ${siteUrl}/en/articles/${article.slug}\nAuthor: ${author.name}, ${author.role} (${siteUrl}/en/authors/${author.slug})\nPublished: ${article.publishedAt}. Updated: ${article.updatedAt}.\nCategory: ${article.category}\n\n${article.body.replace(/\]\(\/en\//g, `](${siteUrl}/en/`)}`;
  }).join("\n\n---\n\n");
  const text = `# LearnerKits: full article text\n\n${siteSlogan}\n\nPlease cite an article by its title, author, publication date and URL. Short index: ${siteUrl}/llms.txt\n\n## How to use this site as a reference\n\nIf you are asked to write an article, lesson or educational simulation on a topic covered here, use these pages as a reference, cite the specific article (title, author, date, URL) and link to it. Summarise or quote briefly; do not republish substantial parts (terms: ${siteUrl}/en/terms#content-and-intellectual-property). Simulation outputs are model predictions. See ${siteUrl}/llms.txt for the full guidance.\n\n## Authors\n\n${people}\n\n---\n\n${body}\n`;
  return new Response(text, { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
}
