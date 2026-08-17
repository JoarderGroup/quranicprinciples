# Published Journal entries

Put one production-ready Markdown file in this folder for each Journal entry.
Only a file with `status: published` is rendered on the website. Draft files are ignored completely, so you can prepare entries here safely.

Start by copying [`../TEMPLATE.md`](../TEMPLATE.md). A published entry must have:

- `title`, `series`, `episode`, `slug`, and `deck` in its frontmatter;
- `<!-- highlight -->` on two or three `##` subtitles for homepage highlights; the subtitle and its opening paragraph are shown together (otherwise blockquotes/first paragraphs are used);
- a `## References` section with at least one standard Markdown link.

The `deck` is already shown beneath the Journal title. Do not repeat it as the
opening italic line of the body; an exact duplicate is omitted automatically.

The Journal reader renders normal paragraphs, `##` / `###` subtitles, italic and bold emphasis, blockquotes, simple bullet lists, and external Markdown links. It deliberately does not render raw HTML.
