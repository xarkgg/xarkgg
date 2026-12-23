#!/usr/bin/env python3
"""Build the Canva-editable CV deck (Letter, 8.5 x 11 in) from the same layout
as assets/cv/manass-kusko-cv.html.

    python scripts/cv-pptx.py
    python scripts/cv-pptx.py --out assets/cv/manass-kusko-cv-canva.pptx

Every text block is a real text box and every panel is a rounded rectangle, so
PowerPoint / Canva keep the copy, colours and positions editable. The photo and
the three contact icons are embedded pictures. Text positions mirror the boxes
printed by `node scripts/cv-render.mjs`.
"""
import argparse
import os
import sys

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, MSO_AUTO_SIZE, PP_ALIGN
from pptx.oxml import parse_xml
from pptx.oxml.ns import nsdecls, qn
from pptx.util import Pt

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CV_DIR = os.path.join(ROOT, "assets", "cv")

# ---- brand palette (taken from the portfolio's Eclipse palette, light theme) ----
INK = "26211E"
SOFT = "4C4640"
ORG = "3D3832"
BRAND = "2F5E8E"
SKY = "A9CCEC"
MILK = "FFFFFF"
LABEL = "DCEBF9"
BODY = "EFF6FC"
GRADIENT = [(0.0, "F4F8FC"), (0.40, "E7F0F8"), (0.55, "EAF0F3"), (0.70, "F4F1EC"), (1.0, "F1ECE2")]

SERIF = "Playfair Display"
SANS = "Inter"
PAGE_W, PAGE_H = 612.0, 792.0


def hex_rgb(value):
    return RGBColor.from_string(value)


def no_theme_style(shape):
    """Drop the theme style reference so no default outline/shadow leaks in."""
    style = shape._element.find(qn("p:style"))
    if style is not None:
        shape._element.remove(style)


def add_text(slide, x, y, w, h, paragraphs, *, wrap=True, anchor=MSO_ANCHOR.TOP, rotation=0):
    """paragraphs: list of dicts: {"runs": [{"t": str, "font": str, "size": float, "bold": bool,
    "color": str, "spc": float?}], "align": PP_ALIGN?, "line": float?}"""
    box = slide.shapes.add_textbox(Pt(x), Pt(y), Pt(w), Pt(h))
    tf = box.text_frame
    tf.word_wrap = wrap
    tf.auto_size = MSO_AUTO_SIZE.NONE
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = anchor
    for i, para in enumerate(paragraphs):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = para.get("align", PP_ALIGN.LEFT)
        p.space_before = Pt(0)
        p.space_after = Pt(0)
        if para.get("line"):
            p.line_spacing = para["line"]
        for rd in para["runs"]:
            r = p.add_run()
            r.text = rd["t"]
            f = r.font
            f.name = rd.get("font", SANS)
            f.size = Pt(rd["size"])
            f.bold = bool(rd.get("bold", False))
            f.color.rgb = hex_rgb(rd.get("color", INK))
            rPr = r._r.get_or_add_rPr()
            rPr.set("lang", "en-GB")
            rPr.set("dirty", "0")
            if rd.get("spc"):
                rPr.set("spc", str(int(round(rd["spc"] * 100))))
    if rotation:
        box.rotation = rotation
    return box


def add_round_rect(slide, x, y, w, h, radius, fill):
    shape = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Pt(x), Pt(y), Pt(w), Pt(h))
    shape.adjustments[0] = radius / min(w, h)
    shape.fill.solid()
    shape.fill.fore_color.rgb = hex_rgb(fill)
    shape.line.fill.background()
    no_theme_style(shape)
    tf = shape.text_frame
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    return shape


def add_background(slide):
    rect = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, Pt(PAGE_W), Pt(PAGE_H))
    rect.line.fill.background()
    no_theme_style(rect)
    spPr = rect._element.spPr
    # replace whatever fill add_shape produced with a multi-stop gradient
    for tag in ("a:solidFill", "a:noFill", "a:gradFill", "a:blipFill", "a:pattFill", "a:grpFill"):
        el = spPr.find(qn(tag))
        if el is not None:
            spPr.remove(el)
    stops = "".join(
        '<a:gs pos="%d"><a:srgbClr val="%s"/></a:gs>' % (int(round(pos * 100000)), color)
        for pos, color in GRADIENT
    )
    grad = parse_xml(
        '<a:gradFill %s rotWithShape="1"><a:gsLst>%s</a:gsLst><a:lin ang="5400000" scaled="0"/></a:gradFill>'
        % (nsdecls("a"), stops)
    )
    ln = spPr.find(qn("a:ln"))
    if ln is not None:
        ln.addprevious(grad)
    else:
        spPr.append(grad)
    return rect


def contact_bar(slide):
    add_round_rect(slide, 239, 216, 341, 106, 16, BRAND)
    icons = os.path.join(CV_DIR, "icons")
    rows = [
        ("mail", "Contact", "kuskomanass@gmail.com", 229.5),
        ("github", "GitHub", "github.com/xarkgg", 261.5),
        ("globe", "Portfolio", "xarkgg.vercel.app", 293.9),
    ]
    for icon, label, value, top in rows:
        p = os.path.join(icons, icon + ".png")
        if os.path.exists(p):
            slide.shapes.add_picture(p, Pt(255.2), Pt(top + 0.15), Pt(12.5), Pt(12.5))
        add_text(slide, 276.5, top, 56, 15, [{"runs": [{"t": label, "size": 11.6, "bold": True, "color": LABEL}], "line": 1.1}], wrap=False)
        add_text(slide, 341.5, top, 230, 15, [{"runs": [{"t": value, "size": 11.6, "bold": False, "color": MILK}], "line": 1.1}], wrap=False)


def summary_box(slide):
    add_round_rect(slide, 43, 344, 192, 210, 22, BRAND)
    runs = [
        {"t": "Software engineer", "size": 10.9, "bold": True, "color": MILK},
        {"t": " building smart contracts and LLM agents — on-chain finance, insurance, and agents that do the work. Computer Science at the Federal University of Lafia. Certified by Zetaris × SpaceXSI. 800 GitHub contributions in the past year.", "size": 10.9, "bold": False, "color": BODY},
    ]
    add_text(slide, 63, 363.5, 152, 180, [{"runs": runs, "line": 1.44}])


def vertical_resume(slide):
    add_text(
        slide, 20 - 97.5, 660.5 - 15, 195, 30,
        [{"runs": [{"t": "RESUME", "size": 24, "bold": True, "color": BRAND, "spc": 14.88}], "align": PP_ALIGN.CENTER}],
        wrap=False, anchor=MSO_ANCHOR.MIDDLE, rotation=270,
    )


def heading(slide, text, x, y, w=160):
    add_text(slide, x, y, w, 22, [{"runs": [{"t": text, "font": SERIF, "size": 17, "bold": True, "color": INK}], "line": 1.05}], wrap=False)


def date_line(slide, text, x, y, w):
    add_text(slide, x, y, w, 14, [{"runs": [{"t": text, "size": 10.2, "bold": True, "color": BRAND, "spc": 0.15}], "line": 1.25}], wrap=False)


def title_line(slide, text, x, y, w, wrap=False, h=16):
    add_text(slide, x, y, w, h, [{"runs": [{"t": text, "size": 12.2, "bold": True, "color": INK, "spc": -0.15}], "line": 1.25}], wrap=wrap)


def org_line(slide, text, x, y, w):
    add_text(slide, x, y, w, 14, [{"runs": [{"t": text, "size": 10.1, "bold": True, "color": ORG}], "line": 1.3}], wrap=False)


def desc_line(slide, text, x, y, w, h=70, size=9.9, line=1.36):
    add_text(slide, x, y, w, h, [{"runs": [{"t": text, "size": size, "bold": False, "color": SOFT}], "line": line}])


def skills(slide):
    heading(slide, "Skills", 67, 566)
    col1 = ["Solidity", "Rust", "TypeScript", "JavaScript", "Python"]
    col2 = ["Smart Contracts", "LLM Agents", "Backend", "LLM Evaluation", "Design"]
    for ci, (x, items) in enumerate(((69, col1), (163, col2))):
        for i, item in enumerate(items):
            add_text(
                slide, x, 601 + 30 * i, 100, 30,
                [{"runs": [
                    {"t": "•  ", "size": 10.4, "bold": True, "color": BRAND},
                    {"t": item, "size": 10.4, "bold": False, "color": INK},
                ]}],
                wrap=False, anchor=MSO_ANCHOR.MIDDLE,
            )


def projects_column(slide):
    heading(slide, "Projects", 261, 338)
    items = [
        ("Exetazo", "2026", 367.8, 385.6,
         "Deterministic, evidence-based clause-risk scorer for legal agreements — browser extension and analysis API."),
        ("Keepsake", "2026", 448.4, 466.2,
         "Private AI assistant that answers on-device by default and redacts sensitive text before any cloud request."),
        ("Sherwood", "2026", 529.0, 546.8,
         "Downside protection for tokenized stocks on Robinhood Chain."),
    ]
    for title, year, top, desc_top, desc in items:
        title_line(slide, title, 261, top - 0.2, 112)
        add_text(slide, 361, top + 2.3, 52, 13, [{"runs": [{"t": year, "size": 10.2, "bold": True, "color": BRAND, "spc": 0.15}], "align": PP_ALIGN.RIGHT, "line": 1.25}], wrap=False)
        desc_line(slide, desc, 261, desc_top - 0.3, 152, h=58)

    heading(slide, "Education", 261, 599.2)

    # BSc
    date_line(slide, "2024 – Present", 261, 628.6, 152)
    title_line(slide, "BSc Computer Science", 261, 643.0, 152)
    org_line(slide, "Federal University of Lafia", 261, 659.2, 152)

    # Certification
    date_line(slide, "2026", 261, 681.2, 152)
    title_line(slide, "AI Data Harness Solution Developer", 261, 695.5, 152, wrap=True, h=34)
    org_line(slide, "Zetaris × SpaceXSI", 261, 727.1, 152)
    desc_line(slide, "Certification · ZTR-DHSD-ZK8V4P", 261, 741.6, 152, h=14, size=9.3, line=1.34)


def experience_column(slide):
    heading(slide, "Experience", 436, 338)
    jobs = [
        ("Nov 2026 – Present", "Software Engineer", "Baseline", 367.8, 381.8, 398.0, 413.5,
         "Reference material, rules and benchmarks for LLM and agent behaviour; build the public site in TypeScript and React."),
        ("Dec 2026", "Contributing Software Engineer", "Handoff", 490.3, 504.2, 535.7, 551.2,
         "Pi Network app for hiring hosted AI agents — device activation, pairing and Mainnet checkout; 110 tests."),
        ("2026 – Present", "Independent Software Engineer", "Open source", 614.5, 628.4, 659.9, 675.4,
         "15 public repositories across LLM evaluation, AI agents, developer tools and smart contracts. Python, TypeScript, Rust, Solidity."),
    ]
    for date, title, org, top, title_top, org_top, desc_top, desc in jobs:
        date_line(slide, date, 436, top - 0.4, 144)
        title_line(slide, title, 436, title_top - 0.3, 144, wrap=True, h=34)
        org_line(slide, org, 436, org_top - 0.3, 144)
        desc_line(slide, desc, 436, desc_top - 0.4, 144, h=72)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=os.path.join(CV_DIR, "manass-kusko-cv-canva.pptx"))
    ap.add_argument("--photo", default=os.path.join(CV_DIR, "cv-photo.png"))
    args = ap.parse_args()

    prs = Presentation()
    prs.slide_width = Pt(PAGE_W)
    prs.slide_height = Pt(PAGE_H)
    slide = prs.slides.add_slide(prs.slide_layouts[6])

    add_background(slide)
    slide.shapes.add_picture(args.photo, Pt(43), Pt(38), Pt(189), Pt(284))

    add_text(slide, 262, 33, 330, 165, [
        {"runs": [{"t": "Manass", "font": SERIF, "size": 92, "bold": True, "color": INK, "spc": -1.66}], "line": 0.82},
        {"runs": [{"t": "Kusko", "font": SERIF, "size": 92, "bold": True, "color": INK, "spc": -1.66}], "line": 0.82},
    ], wrap=False)

    contact_bar(slide)
    summary_box(slide)
    vertical_resume(slide)
    skills(slide)
    projects_column(slide)
    experience_column(slide)

    cp = prs.core_properties
    cp.title = "Manass Kusko — CV"
    cp.author = "Manass Kusko"
    cp.subject = "Curriculum vitae"
    cp.keywords = "Manass Kusko, xarkgg, software engineer, smart contracts, LLM agents"
    cp.comments = "Editable source for Canva / PowerPoint. Layout mirrors assets/cv/manass-kusko-cv.html."

    os.makedirs(os.path.dirname(args.out), exist_ok=True)
    prs.save(args.out)
    print("saved", args.out, os.path.getsize(args.out), "bytes")


if __name__ == "__main__":
    main()
