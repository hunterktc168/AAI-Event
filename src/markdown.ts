export interface MarkdownSection {
  id: string;
  title: string;
}

export interface ParsedMarkdown {
  html: string;
  sections: MarkdownSection[];
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function formatInline(raw: string): string {
  let out = escapeHtml(raw);
  // Inline code first so formatting inside backticks is preserved literally
  const codeTokens: string[] = [];
  out = out.replace(/`([^`]+)`/g, (_, code: string) => {
    const token = `@@CODE_${codeTokens.length}@@`;
    codeTokens.push(`<code class="md-inline-code">${code}</code>`);
    return token;
  });

  // Links [label](href)
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label: string, href: string) => {
    const safeHref = href.startsWith("#") || href.startsWith("https://") || href.startsWith("http://") ? href : "#";
    const external = safeHref.startsWith("http");
    return `<a class="md-link" href="${safeHref}"${external ? ' target="_blank" rel="noopener noreferrer"' : ""}>${label}</a>`;
  });

  // Bold & Italic
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/\*([^*]+)\*/g, "<em>$1</em>");

  // Restore inline code tokens
  out = out.replace(/@@CODE_(\d+)@@/g, (_, idx: string) => codeTokens[Number(idx)] || "");
  return out;
}

function parseTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map(cell => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const cells = parseTableRow(line);
  return cells.length > 0 && cells.every(c => /^:?-{2,}:?$/.test(c));
}

export function renderMarkdownToUi(markdown: string): ParsedMarkdown {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const sections: MarkdownSection[] = [];
  const blocks: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Horizontal rule
    if (/^---+$/.test(trimmed)) {
      blocks.push(`<hr class="md-hr" />`);
      i++;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith("```")) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing fence
      blocks.push(
        `<pre class="md-pre">${lang ? `<span class="md-pre-lang">${escapeHtml(lang)}</span>` : ""}<code>${escapeHtml(codeLines.join("\n"))}</code></pre>`
      );
      continue;
    }

    // Headings
    const hMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (hMatch) {
      const level = hMatch[1].length;
      const text = hMatch[2].trim();
      if (level === 1) {
        blocks.push(`<h2 class="md-h1">${formatInline(text)}</h2>`);
      } else if (level === 2) {
        const id = `about-sec-${slugify(text)}`;
        sections.push({ id, title: text });
        blocks.push(`<h3 class="md-h2" id="${escapeHtml(id)}">${formatInline(text)}</h3>`);
      } else {
        blocks.push(`<h4 class="md-h3">${formatInline(text)}</h4>`);
      }
      i++;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      blocks.push(`<blockquote class="md-quote">${formatInline(quoteLines.join(" "))}</blockquote>`);
      continue;
    }

    // Markdown table
    if (trimmed.includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = parseTableRow(trimmed);
      i += 2; // skip header & separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes("|") && lines[i].trim() !== "") {
        rows.push(parseTableRow(lines[i]));
        i++;
      }
      blocks.push(`
        <div class="md-table-wrap">
          <table class="md-table">
            <thead>
              <tr>${headers.map(h => `<th>${formatInline(h)}</th>`).join("")}</tr>
            </thead>
            <tbody>
              ${rows
                .map(
                  row =>
                    `<tr>${row.map((cell, cIdx) => `<td data-label="${escapeHtml(headers[cIdx] || "")}">${formatInline(cell)}</td>`).join("")}</tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      `);
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ""));
        i++;
      }
      blocks.push(`<ul class="md-ul">${items.map(item => `<li>${formatInline(item)}</li>`).join("")}</ul>`);
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i++;
      }
      blocks.push(`<ol class="md-ol">${items.map(item => `<li>${formatInline(item)}</li>`).join("")}</ol>`);
      continue;
    }

    // Paragraph (coalesce contiguous lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !/^(#{1,3}\s|[-*]\s|\d+\.\s|>|---|```)/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    blocks.push(`<p class="md-p">${formatInline(paraLines.join(" "))}</p>`);
  }

  return {
    html: blocks.join("\n"),
    sections
  };
}
