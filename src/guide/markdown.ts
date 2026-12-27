import { Marked } from "marked";

const GAPS: Record<string, string> = {
  parent_name: "Your name",
  parent_email: "Your email",
  child: "child's name",
  child_name: "Child's name",
  child_dob: "date of birth",
  school_year: "school year",
  local_authority: "Your council",
  today: "Date",
  household: "Household",
};

export function fillTemplate(text: string, values: Record<string, string | null | undefined>): string {
  return text.replace(/\{\{(\w+)\}\}/g, (_, k: string) => values[k]?.trim() || `[${GAPS[k] ?? k}]`);
}

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Raw HTML is shown as text and never run.
const marked = new Marked({
  gfm: true,
  breaks: false,
  renderer: {
    html({ text }) {
      return escapeHtml(text);
    },
    link({ href, title, tokens }) {
      const inner = this.parser.parseInline(tokens);
      if (!/^(https?:|mailto:|tel:|\/|#|[\w-]+$|[\w-]+[?#])/i.test(href)) return inner;
      const external = /^https?:/i.test(href);
      return `<a href="${escapeHtml(href)}"${title ? ` title="${escapeHtml(title)}"` : ""}${external ? ' target="_blank" rel="noopener noreferrer"' : ""}>${inner}</a>`;
    },
    image({ text }) {
      return escapeHtml(text);
    },
  },
});

export function renderMarkdown(md: string): string {
  return marked.parse(md, { async: false }) as string;
}

export function markGaps(html: string): string {
  return html.replace(/<[^>]*>|\[([^\]<>]{1,80})\]/g, (m, gap?: string) => (gap ? `<mark class="gap">[${gap}]</mark>` : m));
}
