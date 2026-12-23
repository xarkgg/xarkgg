Software engineer working on smart contracts and LLM agents. I like building things that move real value — on-chain finance, insurance, and agents that actually do the work.

Solidity · Rust · TypeScript · Python · Backend · LLM agents · Design

**Certified** — Zetaris × SpaceXSI AI Data Harness Solution Developer (Open Agent Hackathon, 2026)

[<img src="assets/social/portfolio.png" width="48" height="48" alt="Portfolio" title="Portfolio">](https://xarkgg.vercel.app) &nbsp; [<img src="assets/social/x.png" width="48" height="48" alt="X" title="X">](https://x.com/xarkgg) &nbsp; [<img src="assets/social/linkedin.png" width="48" height="48" alt="LinkedIn" title="LinkedIn">](https://ng.linkedin.com/in/manass-kusko-81bb60429) &nbsp; [<img src="assets/social/telegram.png" width="48" height="48" alt="Telegram" title="Telegram">](https://t.me/xarkgg) &nbsp; [<img src="assets/social/gmail.png" width="48" height="48" alt="Email" title="Email">](mailto:kuskomanass@gmail.com)

## CV

Branded one-page CV in the portfolio's Eclipse light palette:

- [PDF](assets/cv/manass-kusko-cv.pdf) — print-ready, US Letter (8.5 × 11 in)
- [PNG](assets/cv/manass-kusko-cv.png) — 2040 × 2640 preview image
- [PPTX](assets/cv/manass-kusko-cv-canva.pptx) — editable text and shapes for Canva / PowerPoint

It is also linked from the Résumé chip and the profile section on the portfolio site.

Source and rebuild, from the repo root:

    node scripts/cv-render.mjs    # assets/cv/manass-kusko-cv.html -> PNG + PDF, prints layout metrics
    python scripts/cv-pptx.py     # rebuilds the PPTX (requires pip install python-pptx)

`assets/cv/manass-kusko-cv.html` is the canonical layout. Shape coordinates in `scripts/cv-pptx.py` mirror the boxes printed by `cv-render.mjs`, so update both when copy changes. The PPTX refers to Playfair Display and Inter by name (fonts are not embedded); install both, or use the PDF/HTML as the layout reference.
