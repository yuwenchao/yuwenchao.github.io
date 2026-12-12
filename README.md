# wenchao.me

Personal site of Wenchao Yu. Built with [Jekyll](https://jekyllrb.com) and deployed to
GitHub Pages by `.github/workflows/jekyll.yml` on every push to `master`.

## Everyday edits

**Add a paper.** Add an entry near the top of `_data/publications.yml` (newest first).
Required: `id`, `title`, `authors`, `venue`, `year`, `project`:

```yaml
- id: timexl
  title: "TimeXL: Explainable Multi-modal Time Series Prediction with LLM-in-the-Loop"
  authors: "Yushan Jiang, Wenchao Yu, Geon Lee, ..."
  venue: "NeurIPS 2025"
  note: "Oral"                                           # optional
  year: 2025
  project: temporal-reasoning                            # an id from _data/projects.yml, or none
  tags: [time series, multimodal data, large language models, explainability]   # 2–4, from _data/tags.yml
  selected: true                                         # also on the home page
  links:                                                 # paper, pdf, code, project, slides, video
    paper: "https://arxiv.org/abs/2503.01013"
    code: "https://github.com/..."
  summary: "One sentence shown on the home page."
```

The paper's line of work (topic) comes from its project, so the topic filter on the papers
page, the research page and the sidebar graph always agree. A paper with `project: none` is
listed but not presented on the research page.

**Write a post.** Create `_posts/YYYY-MM-DD-slug.md`:

```markdown
---
title: "What Should an Agent Remember?"
summary: "One sentence for the list page, the feed, and link previews."
tags: [agents, memory]
---

Text in Markdown. Inline math is $$x$$, display math is a $$ ... $$ block on its own
lines, code uses fenced blocks, figures use <figure> + <figcaption>, footnotes are [^1].
```

The table of contents, reading time, anchors, citation block, and KaTeX loading are
automatic. Keep a post in `_drafts/` (no date in the file name) while working on it;
`_drafts/a-note-on-writing-here.md` shows every supported element.

**Research page.** Three small data files drive it: `_data/topics.yml` (the six lines of
work, in display order), `_data/projects.yml` (each project: descriptive name, primary `topic`,
optional secondary `also` topics, status, lede, and optionally an `about` paragraph and a
`diagram`, an inline SVG under `_includes/fig-*.svg`), and `_data/tags.yml` (the controlled
keyword vocabulary). Papers attach to projects through `project:` in `publications.yml`. The
sidebar graph is built from the papers' tags, so it needs no data of its own. Cluster colours
are the `--t-<topic>` variables in `assets/css/main.css`. `_notes/content-model.md` explains
the model.

**New job, bio, links.** `index.md` (front matter `role` / `location` and the text),
`cv.html`, and the `author:` block in `_config.yml`.

## Run locally

```bash
bundle install
bundle exec jekyll serve --livereload --drafts
```

Then open <http://localhost:4000>. `--drafts` shows the posts in `_drafts/`.
