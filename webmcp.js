// dazie docs WebMCP tools: an agent working in the browser can search and read docs.dazie.io.
// Mintlify loads every .js file in this repository on every page. Read-only; reads the docs'
// own llms.txt and Markdown exports, so it never drifts from the pages. Does nothing without navigator.modelContext.
(() => {
  const modelContext = typeof navigator !== "undefined" ? navigator.modelContext : undefined;
  if (!modelContext || window.__dazieDocsWebMcp) return;
  window.__dazieDocsWebMcp = true;

  const ORIGIN = "https://docs.dazie.io";
  const text = (value) => ({ content: [{ type: "text", text: value }] });
  const get = (path) => fetch(path, { headers: { accept: "text/markdown, text/plain" } }).then((r) => (r.ok ? r.text() : undefined)).catch(() => undefined);

  let pages;
  /** The docs' page list from llms.txt: title, Markdown URL and one-line summary. */
  async function listPages() {
    if (pages) return pages;
    const llms = (await get("/llms.txt")) ?? "";
    pages = [...llms.matchAll(/^- \[([^\]]+)\]\((https:\/\/docs\.dazie\.io\/[^)]+\.md)\):?\s*(.*)$/gm)].map(([, title, url, summary]) => ({ title, url, summary }));
    return pages;
  }
  const sectionsOf = (markdown, page) =>
    markdown
      .replace(/^>[^\n]*\n/gm, "")
      .replace(/\n*This documentation is built and hosted on \[Mintlify\][^\n]*/g, "")
      .split(/\n(?=#{1,3} )/)
      .map((block) => {
        const [first, ...rest] = block.trim().split("\n");
        const heading = first.replace(/^#+\s*/, "");
        return { page: page.title, source: page.url.replace(/\.md$/, "").replace(/\/index$/, "/"), title: heading, body: rest.join("\n").trim() };
      })
      .filter((section) => section.body);

  let index;
  async function loadIndex() {
    if (index) return index;
    const list = await listPages();
    index = (await Promise.all(list.map(async (page) => sectionsOf((await get(new URL(page.url).pathname)) ?? "", page)))).flat();
    return index;
  }

  const tools = [
    {
      name: "search_dazie_docs",
      title: "Search the dazie docs",
      description: "Search dazie's documentation: setup, the companion, scheduled calls, memory, insights, follow-ups, privacy, the REST API and connecting an AI assistant. Returns the matching sections with the page each one comes from.",
      inputSchema: { type: "object", properties: { query: { type: "string", description: "What to look for, in a few words." } }, required: ["query"] },
      annotations: { readOnlyHint: true },
      async execute({ query }) {
        const terms = String(query ?? "").toLowerCase().split(/\W+/).filter((term) => term.length > 2 && term !== "dazie");
        if (!terms.length) return text("Give a query of at least one word with three or more letters.");
        const scored = (await loadIndex())
          .map((section) => {
            const title = `${section.page} ${section.title}`.toLowerCase();
            const body = section.body.toLowerCase();
            const matched = terms.filter((term) => title.includes(term) || body.includes(term)).length;
            const inTitle = terms.filter((term) => title.includes(term)).length;
            return { section, score: matched ? matched * 100 + inTitle * 10 : 0 };
          })
          .filter(({ score }) => score > 0)
          .sort((a, b) => b.score - a.score)
          .slice(0, 5);
        if (!scored.length) return text(`Nothing in the dazie docs matches "${query}".`);
        return text(scored.map(({ section }) => `## ${section.page}: ${section.title}\nSource: ${section.source}\n\n${section.body}`).join("\n\n---\n\n"));
      },
    },
    {
      name: "read_dazie_docs_page",
      title: "Read a dazie docs page",
      description: "Read one page of docs.dazie.io as Markdown, for example /quickstart, /guides/scheduled-calls or /api-reference/introduction. Without a path, lists every page.",
      inputSchema: { type: "object", properties: { path: { type: "string", description: "Path on docs.dazie.io, starting with /. Omit to list the pages." } } },
      annotations: { readOnlyHint: true },
      async execute({ path } = {}) {
        if (!path) return text((await listPages()).map((page) => `- ${page.title}: ${page.url.replace(/\.md$/, "")}\n  ${page.summary}`).join("\n"));
        let url;
        try {
          url = new URL(String(path), ORIGIN);
        } catch {
          return text(`"${path}" is not a path on docs.dazie.io.`);
        }
        if (url.origin !== ORIGIN) return text("Only pages on docs.dazie.io can be read.");
        const clean = url.pathname.replace(/\.md$/, "").replace(/\/$/, "/index");
        const markdown = await get(`${clean}.md`);
        return text(markdown ? `Source: ${ORIGIN}${url.pathname}\n\n${markdown}` : `${url.pathname} has no page on docs.dazie.io.`);
      },
    },
  ];

  if (typeof modelContext.registerTool === "function") {
    for (const tool of tools) modelContext.registerTool(tool);
  } else if (typeof modelContext.provideContext === "function") {
    modelContext.provideContext({ tools });
  }
})();
