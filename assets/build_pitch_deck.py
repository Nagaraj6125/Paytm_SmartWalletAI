"""Generate an 8-slide warm-textured OOXML PowerPoint (.pptx) for Paytm SmartWallet AI Stage 1 Pitch."""

from __future__ import annotations

import io
import zipfile
from pathlib import Path
from typing import List, Tuple
from xml.sax.saxutils import escape

import numpy as np
from PIL import Image, ImageDraw

# Widescreen 16:9 dimensions in EMUs (1 inch = 914400 EMUs)
SLIDE_W = 12192000  # 13.333 in
SLIDE_H = 6858000   # 7.5 in
EMU_PER_IN = 914400


def _in(val: float) -> int:
    return int(round(val * EMU_PER_IN))


def create_textured_background_png() -> bytes:
    """Create a warm Indian paper-textured slide canvas (1920x1080) with subtle border accent."""
    w, h = 1920, 1080
    rng = np.random.default_rng(42)

    # Warm cream ivory base (#FAF6EE)
    base = np.zeros((h, w, 3), dtype=np.float32)
    base[:, :, 0] = 250.0
    base[:, :, 1] = 246.0
    base[:, :, 2] = 238.0

    # Gentle organic paper grain
    grain = rng.normal(0.0, 2.8, size=(h, w, 1))
    # Subtle warm horizontal fiber weave
    fiber_y = rng.normal(0.0, 1.4, size=(h, 1, 1))
    arr = np.clip(base + grain + fiber_y, 0, 255).astype(np.uint8)

    img = Image.fromarray(arr, mode="RGB")
    draw = ImageDraw.Draw(img)

    # Subtle top bar in Paytm-inspired deep navy & saffron-gold hairline
    draw.rectangle([0, 0, w, 14], fill=(11, 37, 69))       # #0B2545 deep indigo-navy
    draw.rectangle([0, 14, w, 20], fill=(217, 119, 6))     # #D97706 warm saffron accent
    # Subtle warm corner motif (minimalist geometric border)
    draw.rectangle([48, 52, w - 48, h - 42], outline=(228, 219, 204), width=2)

    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    return buf.getvalue()


def _shape_rect(
    shape_id: int,
    name: str,
    x_in: float,
    y_in: float,
    w_in: float,
    h_in: float,
    fill_hex: str,
    border_hex: str | None = None,
    border_pt: float = 1.0,
    rounded: bool = True,
) -> str:
    prst = "roundRect" if rounded else "rect"
    av_lst = '<a:avLst><a:gd name="adj" fmla="val 4000"/></a:avLst>' if rounded else "<a:avLst/>"
    ln_xml = (
        f'<a:ln w="{int(border_pt * 12700)}"><a:solidFill><a:srgbClr val="{border_hex}"/></a:solidFill></a:ln>'
        if border_hex
        else "<a:ln><a:noFill/></a:ln>"
    )
    return f"""
    <p:sp>
      <p:nvSpPr>
        <p:cNvPr id="{shape_id}" name="{escape(name)}"/>
        <p:cNvSpPr/>
        <p:nvPr/>
      </p:nvSpPr>
      <p:spPr>
        <a:xfrm>
          <a:off x="{_in(x_in)}" y="{_in(y_in)}"/>
          <a:ext cx="{_in(w_in)}" cy="{_in(h_in)}"/>
        </a:xfrm>
        <a:prstGeom prst="{prst}">{av_lst}</a:prstGeom>
        <a:solidFill><a:srgbClr val="{fill_hex}"/></a:solidFill>
        {ln_xml}
      </p:spPr>
      <p:txBody>
        <a:bodyPr/>
        <a:lstStyle/>
        <a:p/>
      </p:txBody>
    </p:sp>"""


def _textbox(
    shape_id: int,
    name: str,
    x_in: float,
    y_in: float,
    w_in: float,
    h_in: float,
    paragraphs: List[Tuple[str, int, str, bool, str]],  # (text, font_pt, color_hex, bold, align)
    valign: str = "t",
    space_after_pt: int = 6,
) -> str:
    p_xml_parts = []
    for text, pt, color, bold, align in paragraphs:
        b_attr = ' b="1"' if bold else ' b="0"'
        aln = {"l": "l", "c": "ctr", "r": "r"}.get(align, "l")
        p_xml_parts.append(
            f"""
        <a:p>
          <a:pPr algn="{aln}">
            <a:spcAft><a:spcPts val="{space_after_pt * 100}"/></a:spcAft>
          </a:pPr>
          <a:r>
            <a:rPr lang="en-IN" sz="{pt * 100}"{b_attr} dirty="0">
              <a:solidFill><a:srgbClr val="{color}"/></a:solidFill>
              <a:latin typeface="Calibri"/>
            </a:rPr>
            <a:t>{escape(text)}</a:t>
          </a:r>
        </a:p>"""
        )
    return f"""
    <p:sp>
      <p:nvSpPr>
        <p:cNvPr id="{shape_id}" name="{escape(name)}"/>
        <p:cNvSpPr txBox="1"/>
        <p:nvPr/>
      </p:nvSpPr>
      <p:spPr>
        <a:xfrm>
          <a:off x="{_in(x_in)}" y="{_in(y_in)}"/>
          <a:ext cx="{_in(w_in)}" cy="{_in(h_in)}"/>
        </a:xfrm>
        <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
        <a:noFill/>
      </p:spPr>
      <p:txBody>
        <a:bodyPr wrap="square" anchor="{valign}" lIns="45720" rIns="45720" tIns="22860" bIns="22860"/>
        <a:lstStyle/>
        {''.join(p_xml_parts)}
      </p:txBody>
    </p:sp>"""


def _bg_picture_xml(shape_id: int = 2) -> str:
    return f"""
    <p:pic>
      <p:nvPicPr>
        <p:cNvPr id="{shape_id}" name="PaperTextureBG"/>
        <p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr>
        <p:nvPr/>
      </p:nvPicPr>
      <p:blipFill>
        <a:blip r:embed="rId2"/>
        <a:stretch><a:fillRect/></a:stretch>
      </p:blipFill>
      <p:spPr>
        <a:xfrm>
          <a:off x="0" y="0"/>
          <a:ext cx="{SLIDE_W}" cy="{SLIDE_H}"/>
        </a:xfrm>
        <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
      </p:spPr>
    </p:pic>"""


def _wrap_slide(shapes_xml: str) -> str:
    return f"""<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
       xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
       xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr>
        <p:cNvPr id="1" name=""/>
        <p:cNvGrpSpPr/>
        <p:nvPr/>
      </p:nvGrpSpPr>
      <p:grpSpPr>
        <a:xfrm>
          <a:off x="0" y="0"/>
          <a:ext cx="0" cy="0"/>
          <a:chOff x="0" y="0"/>
          <a:chExt cx="0" cy="0"/>
        </a:xfrm>
      </p:grpSpPr>
      {_bg_picture_xml(2)}
      {shapes_xml}
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sld>"""


def _header_and_footer(slide_num: int, tag: str, title: str, subtitle: str) -> str:
    parts = [
        _shape_rect(10, "TagPill", 0.75, 0.52, 2.9, 0.34, "FDE68A", "D97706", 0.75, rounded=True),
        _textbox(
            11,
            "TagText",
            0.78,
            0.55,
            2.84,
            0.30,
            [(tag, 10, "92400E", True, "c")],
            valign="ctr",
            space_after_pt=0,
        ),
        _textbox(
            12,
            "SlideTitle",
            0.75,
            0.94,
            11.8,
            0.55,
            [(title, 26, "0B2545", True, "l")],
            space_after_pt=2,
        ),
        _textbox(
            13,
            "SlideSubtitle",
            0.75,
            1.48,
            11.8,
            0.38,
            [(subtitle, 13, "475569", False, "l")],
            space_after_pt=0,
        ),
        _textbox(
            14,
            "FooterLeft",
            0.75,
            6.88,
            8.0,
            0.3,
            [("Paytm SmartWallet AI  |  Stage 1 Idea Pitch", 10, "64748B", False, "l")],
            space_after_pt=0,
        ),
        _textbox(
            15,
            "FooterRight",
            10.8,
            6.88,
            1.8,
            0.3,
            [(f"Slide {slide_num} of 8", 10, "64748B", True, "r")],
            space_after_pt=0,
        ),
    ]
    return "\n".join(parts)


def build_slides() -> List[str]:
    slides: List[str] = []

    # SLIDE 1: Team and Theme (Editable blank placeholders for the user)
    s1 = [
        _shape_rect(10, "Badge", 0.9, 0.75, 3.3, 0.38, "E0F2FE", "0070E0", 1.0, rounded=True),
        _textbox(11, "BadgeTxt", 0.92, 0.78, 3.26, 0.32, [("STAGE 1  •  IDEA SUBMISSION", 11, "002970", True, "c")], valign="ctr", space_after_pt=0),
        _textbox(
            12,
            "MainTitle",
            0.9,
            1.35,
            11.5,
            0.75,
            [("Paytm SmartWallet AI", 38, "0B2545", True, "l")],
            space_after_pt=4,
        ),
        _textbox(
            13,
            "Tagline",
            0.9,
            2.12,
            11.5,
            0.45,
            [("Make Every Wallet Transaction Smarter — For Everyday Indians & Local Shops", 16, "0070E0", True, "l")],
            space_after_pt=0,
        ),
        _shape_rect(14, "CardTeam", 0.9, 2.85, 11.5, 3.45, "FFFFFF", "D6CBB8", 1.2, rounded=True),
        _textbox(
            15,
            "FillInFields",
            1.25,
            3.12,
            10.8,
            3.0,
            [
                ("1. TEAM & THEME  (Click here to fill in your details)", 13, "92400E", True, "l"),
                ("Team Name:        ____________________________________________________", 16, "0B2545", True, "l"),
                ("Team Member 1:  ____________________________________________________", 16, "334155", False, "l"),
                ("Team Member 2:  ____________________________________________________", 16, "334155", False, "l"),
                ("Selected Theme:  ____________________________________________________", 16, "0B2545", True, "l"),
                ("College / City:     ____________________________________________________", 15, "475569", False, "l"),
            ],
            space_after_pt=12,
        ),
        _textbox(16, "Footer1", 0.9, 6.85, 11.5, 0.3, [("Slide 1 of 8  •  Team & Theme", 10, "64748B", False, "r")], space_after_pt=0),
    ]
    slides.append(_wrap_slide("\n".join(s1)))

    # SLIDE 2: Customer and Problem
    s2 = [_header_and_footer(2, "2. CUSTOMER & PROBLEM", "Who Faces This Problem — And What Is Broken Today", "Everyday small payments in India lack simple guidance on both sides of the counter.")]
    cards2 = [
        ("Who Has the Problem", "002970", 0.75, [
            ("• College students, hostelers & young salaried earners (ages 18–32) making 15–30 small payments every week.", 13, "334155", False, "l"),
            ("• Neighbourhood shops — chai stalls, tiffin centres, kiranas & cafes — who rely on daily walk-in QR payments.", 13, "334155", False, "l"),
        ]),
        ("How They Cope Today", "D97706", 4.78, [
            ("• Customers check their balance only when a payment fails, or try manual notes/spreadsheets and quit in a week.", 13, "334155", False, "l"),
            ("• Small merchants hand out paper stamps or send generic '10% off' messages that rarely bring buyers back.", 13, "334155", False, "l"),
        ]),
        ("What Is Broken", "DC2626", 8.81, [
            ("• Wallet apps act like a silent passbook — they show what left your account, not why your money finished by the 20th.", 13, "334155", False, "l"),
            ("• Local shops cannot tell a regular buyer from a one-time visitor, so loyalty is left purely to guesswork.", 13, "334155", False, "l"),
        ]),
    ]
    sid = 20
    for heading, accent, x, lines in cards2:
        s2.append(_shape_rect(sid, f"Card_{sid}", x, 2.1, 3.77, 4.4, "FFFFFF", "D6CBB8", 1.1, rounded=True))
        s2.append(_shape_rect(sid + 1, f"Bar_{sid}", x, 2.1, 3.77, 0.1, accent, None, 0, rounded=False))
        s2.append(_textbox(sid + 2, f"Txt_{sid}", x + 0.22, 2.35, 3.33, 3.9, [(heading, 16, accent, True, "l")] + lines, space_after_pt=10))
        sid += 3
    slides.append(_wrap_slide("\n".join(s2)))

    # SLIDE 3: The Idea
    s3 = [_header_and_footer(3, "3. THE IDEA", "SmartWallet AI: Smarter Everyday Spending & Local Loyalty", "Turning plain daily payments into useful money guidance and repeat shop visits.")]
    s3.append(_shape_rect(20, "IdeaTop", 0.75, 2.05, 11.83, 1.35, "FFFFFF", "0070E0", 1.2, rounded=True))
    s3.append(_textbox(21, "IdeaTopTxt", 1.0, 2.18, 11.3, 1.1, [
        ("The Product in Simple Words", 15, "002970", True, "l"),
        ("SmartWallet AI sits inside the Paytm wallet to show where money goes, warn users early before their monthly budget runs out, and match them with useful offers from nearby shops. At the same time, local merchants get a simple screen showing repeat buyers and which deals actually work.", 13, "334155", False, "l"),
    ], space_after_pt=6))

    ai_cards = [
        ("AI Feature 1: Spending Habits", "K-Means Clustering", "Groups users by real habits — like daily chai & grocery buyers vs weekend shoppers — so alerts and offers actually fit their life.", 0.75, "002970"),
        ("AI Feature 2: Unusual Spend Alerts", "Isolation Forest", "Spots sudden jumps compared to a user's own normal week (e.g., ₹4,500 spent when daily average is ₹250) as a friendly budget check.", 4.78, "D97706"),
        ("AI Feature 3: Plain-Text Money Help", "Gemini + Local Rules", "Answers real questions like 'How much did I spend on food?' using actual wallet numbers — plus smart offer matching with clear reasons.", 8.81, "0070E0"),
    ]
    sid = 30
    for title, sub, body, x, col in ai_cards:
        s3.append(_shape_rect(sid, f"AIC_{sid}", x, 3.65, 3.77, 2.85, "FFFFFF", "D6CBB8", 1.1, rounded=True))
        s3.append(_textbox(sid + 1, f"AIT_{sid}", x + 0.22, 3.85, 3.33, 2.5, [
            (title, 15, col, True, "l"),
            (sub, 11, "64748B", True, "l"),
            (body, 13, "334155", False, "l"),
        ], space_after_pt=8))
        sid += 2
    slides.append(_wrap_slide("\n".join(s3)))

    # SLIDE 4: Market and Capture
    s4 = [_header_and_footer(4, "4. MARKET & CAPTURE", "Who We Target — And What Paytm Can Capture in 12–24 Months", "Focused on high-frequency urban digital spenders and neighbourhood merchants.")]
    s4_cols = [
        ("Target Segment", "002970", 0.75, [
            ("• Customers: ~120M+ urban & Tier-1/Tier-2 smartphone users (students, young salaried staff, gig workers) paying digitally every day.", 13, "334155", False, "l"),
            ("• Merchants: 10M+ everyday food stalls, kiranas, salons, and local retail stores using QR codes and Soundbox.", 13, "334155", False, "l"),
        ]),
        ("Rough Addressable Market", "0070E0", 4.78, [
            ("• India processes 15B+ UPI payments each month, driven heavily by small-ticket everyday purchases.", 13, "334155", False, "l"),
            ("• Focusing on ~40M active urban wallet/UPI users and ~3M frequent local retail merchants gives a strong base for merchant-funded offers and higher app engagement.", 13, "334155", False, "l"),
        ]),
        ("12–24 Month Capture Goal", "10B981", 8.81, [
            ("• Months 1–12: Reach 1.5M–2M opted-in insight users (~4% of active urban base) and 150K–250K active local merchants.", 13, "334155", False, "l"),
            ("• Months 13–24: Grow to 6M–8M monthly users and 600K+ merchants running repeat-customer offers.", 13, "334155", False, "l"),
        ]),
    ]
    sid = 40
    for h, col, x, lines in s4_cols:
        s4.append(_shape_rect(sid, f"MC_{sid}", x, 2.1, 3.77, 4.4, "FFFFFF", "D6CBB8", 1.1, rounded=True))
        s4.append(_shape_rect(sid + 1, f"MB_{sid}", x, 2.1, 3.77, 0.1, col, None, 0, rounded=False))
        s4.append(_textbox(sid + 2, f"MT_{sid}", x + 0.22, 2.35, 3.33, 3.9, [(h, 16, col, True, "l")] + lines, space_after_pt=10))
        sid += 3
    slides.append(_wrap_slide("\n".join(s4)))

    # SLIDE 5: Why Paytm
    s5 = [_header_and_footer(5, "5. WHY PAYTM", "Why Paytm Has an Unfair Advantage Here", "A standalone budgeting app must build trust from zero. Paytm already owns both sides.")]
    why_boxes = [
        ("1. Two-Sided Distribution", "Paytm is already on millions of customer phones AND inside millions of shops via Soundbox & Paytm for Business.", 0.75, 2.1),
        ("2. High-Frequency Indian Data", "Paytm sees real daily micro-spends — metro, chai, tiffin, kirana — giving cleaner signals than rare credit card bills.", 6.72, 2.1),
        ("3. Trusted Merchant Network", "Shop owners already trust Paytm for instant settlements. Launching a 10% repeat-buyer offer takes two taps in their existing app.", 0.75, 4.42),
        ("4. Daily Habit & Brand Recall", "Users open Paytm multiple times a day to pay. Checking a budget or claiming cashback fits naturally into that same habit.", 6.72, 4.42),
    ]
    sid = 50
    for title, desc, x, y in why_boxes:
        s5.append(_shape_rect(sid, f"WC_{sid}", x, y, 5.85, 2.05, "FFFFFF", "D6CBB8", 1.1, rounded=True))
        s5.append(_textbox(sid + 1, f"WT_{sid}", x + 0.28, y + 0.25, 5.3, 1.6, [
            (title, 16, "002970", True, "l"),
            (desc, 13, "334155", False, "l"),
        ], space_after_pt=8))
        sid += 2
    slides.append(_wrap_slide("\n".join(s5)))

    # SLIDE 6: Regulatory and Partner Route
    s6 = [_header_and_footer(6, "6. REGULATORY & PARTNERS", "Licences, Partners & Open Questions", "Designed to stay lightweight on compliance by staying purely in insights and merchant offers.")]
    s6_cols = [
        ("Licences & Compliance", "002970", 0.75, [
            ("• RBI PPI & UPI Rules: SmartWallet AI sits as a read-only insight & offer layer on top of Paytm's existing licensed payment rails — no new banking or lending licence needed.", 13, "334155", False, "l"),
            ("• DPDP Act 2023 (Privacy): Clear user opt-in before AI analysis. Merchants never see personal customer names or phone numbers — only anonymous group counts.", 13, "334155", False, "l"),
            ("• Safe Guidance Only: Gives budget math and offer alerts, never stock tips or credit approvals (avoids SEBI/lending triggers).", 13, "334155", False, "l"),
        ]),
        ("Partners & Open Questions", "D97706", 6.72, [
            ("• Internal Partners: Paytm Consumer Wallet/UPI team, Paytm for Business team, Legal & Risk Compliance.", 13, "334155", False, "l"),
            ("• External Partners: Optional LLM API provider (backed by local rule templates so insights still work if API is down).", 13, "334155", False, "l"),
            ("• Open Question 1: What exact DPDP consent wording lets us show cross-merchant spending habits cleanly?", 13, "0B2545", True, "l"),
            ("• Open Question 2: How to let users turn AI insights on/off with one tap without cluttering the pay screen?", 13, "0B2545", True, "l"),
        ]),
    ]
    sid = 60
    for h, col, x, lines in s6_cols:
        s6.append(_shape_rect(sid, f"RC_{sid}", x, 2.1, 5.85, 4.4, "FFFFFF", "D6CBB8", 1.1, rounded=True))
        s6.append(_shape_rect(sid + 1, f"RB_{sid}", x, 2.1, 5.85, 0.1, col, None, 0, rounded=False))
        s6.append(_textbox(sid + 2, f"RT_{sid}", x + 0.28, 2.35, 5.3, 3.9, [(h, 16, col, True, "l")] + lines, space_after_pt=10))
        sid += 3
    slides.append(_wrap_slide("\n".join(s6)))

    # SLIDE 7: First Pilot
    s7 = [_header_and_footer(7, "7. FIRST PILOT", "First Pilot: A 45-Day Real-World Test", "A focused, low-risk city test with clear numbers that prove or kill the idea.")]
    s7_cols = [
        ("The 45-Day Test Plan", "002970", 0.75, [
            ("• Where: 2 high-density student & young-worker zones (e.g., Koramangala/HSR in Bengaluru + Pune campus belt).", 13, "334155", False, "l"),
            ("• Who: 5,000 opted-in Paytm users and 100 local Food, Chai, Tiffin & Kirana merchants.", 13, "334155", False, "l"),
            ("• What Happens: Users get weekly spending summaries, budget warnings, and matched nearby offers. Merchants get repeat-buyer counts.", 13, "334155", False, "l"),
        ]),
        ("Metric That Proves or Kills It", "0070E0", 4.78, [
            ("• Primary Metric: 30-Day Weekly Retention + Repeat Offer Redemption.", 14, "0B2545", True, "l"),
            ("• Simply put: Do users still open SmartWallet insights after Week 1, AND do they actually go back to the same local shop using a matched offer?", 13, "334155", False, "l"),
        ]),
        ("Target Numbers", "10B981", 8.81, [
            ("• PASS (Prove): >= 40% of pilot users check insights weekly at Day 30, and participating shops see >= 12% lift in repeat buyer visits.", 13, "065F46", True, "l"),
            ("• KILL (Stop/Pivot): Weekly insight usage drops below 15% by Day 30, or repeat merchant visits rise less than 3%.", 13, "991B1B", False, "l"),
        ]),
    ]
    sid = 70
    for h, col, x, lines in s7_cols:
        s7.append(_shape_rect(sid, f"PC_{sid}", x, 2.1, 3.77, 4.4, "FFFFFF", "D6CBB8", 1.1, rounded=True))
        s7.append(_shape_rect(sid + 1, f"PB_{sid}", x, 2.1, 3.77, 0.1, col, None, 0, rounded=False))
        s7.append(_textbox(sid + 2, f"PT_{sid}", x + 0.22, 2.35, 3.33, 3.9, [(h, 16, col, True, "l")] + lines, space_after_pt=10))
        sid += 3
    slides.append(_wrap_slide("\n".join(s7)))

    # SLIDE 8: What You Need
    s8 = [_header_and_footer(8, "8. WHAT WE NEED", "People, Budget, Data Access & Partners Needed", "Lean resources required to ship and measure the 45-day pilot.")]
    need_boxes = [
        ("People (5–6 Member Team)", "1 Product Lead, 2 Full-Stack Engineers, 1 ML/Data Engineer, 1 UI/UX Designer, and 1 Field Ops Lead to onboard the first 100 local shops.", 0.75, 2.1),
        ("Budget (~₹6–8 Lakhs for 45 Days)", "₹2.5L for cloud/LLM APIs, ₹3.5L starter cashback pool (co-funded 50:50 with pilot merchants), and ₹1.5L for shop onboarding & testing.", 6.72, 2.1),
        ("Data Access (Consent-First)", "Read-only access to category, amount, timestamp, and merchant ID for opted-in pilot users — zero PII exposed to shops.", 0.75, 4.42),
        ("Key Internal Partners", "Paytm Consumer App (home card placement), Paytm for Business (offer toggle for shopkeepers), and Legal/Risk sign-off on DPDP opt-in.", 6.72, 4.42),
    ]
    sid = 80
    for title, desc, x, y in need_boxes:
        s8.append(_shape_rect(sid, f"NC_{sid}", x, y, 5.85, 2.05, "FFFFFF", "D6CBB8", 1.1, rounded=True))
        s8.append(_textbox(sid + 1, f"NT_{sid}", x + 0.28, y + 0.25, 5.3, 1.6, [
            (title, 16, "002970", True, "l"),
            (desc, 13, "334155", False, "l"),
        ], space_after_pt=8))
        sid += 2
    slides.append(_wrap_slide("\n".join(s8)))

    return slides


def write_pptx(output_path: Path) -> None:
    slides_xml = build_slides()
    bg_png = create_textured_background_png()

    slide_overrides = "\n".join(
        f'  <Override PartName="/ppt/slides/slide{i}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>'
        for i in range(1, len(slides_xml) + 1)
    )
    content_types = f"""<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  <Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
{slide_overrides}
</Types>"""

    root_rels = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>"""

    sld_id_list = "\n".join(
        f'    <p:sldId id="{255 + i}" r:id="rId{i + 1}"/>'
        for i in range(1, len(slides_xml) + 1)
    )
    presentation_xml = f"""<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
                xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
                xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldMasterIdLst>
    <p:sldMasterId id="2147483648" r:id="rId1"/>
  </p:sldMasterIdLst>
  <p:sldIdLst>
{sld_id_list}
  </p:sldIdLst>
  <p:sldSz cx="{SLIDE_W}" cy="{SLIDE_H}" type="screen16x9"/>
  <p:notesSz cx="{SLIDE_H}" cy="{SLIDE_W}"/>
</p:presentation>"""

    slide_rels_entries = "\n".join(
        f'  <Relationship Id="rId{i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide{i}.xml"/>'
        for i in range(1, len(slides_xml) + 1)
    )
    presentation_rels = f"""<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>
{slide_rels_entries}
  <Relationship Id="rId{len(slides_xml) + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>
</Relationships>"""

    slide_master = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
             xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
             xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
    </p:spTree>
  </p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
  <p:sldLayoutIdLst>
    <p:sldLayoutId id="2147483649" r:id="rId1"/>
  </p:sldLayoutIdLst>
  <p:txStyles>
    <p:titleStyle/>
    <p:bodyStyle/>
    <p:otherStyle/>
  </p:txStyles>
</p:sldMaster>"""

    slide_master_rels = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>"""

    slide_layout = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
             xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
             xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank" preserve="1">
  <p:cSld name="Blank">
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sldLayout>"""

    slide_layout_rels = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>"""

    theme_xml = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="SmartWalletTheme">
  <a:themeElements>
    <a:clrScheme name="SmartWallet">
      <a:dk1><a:srgbClr val="0B2545"/></a:dk1>
      <a:lt1><a:srgbClr val="FAF6EE"/></a:lt1>
      <a:dk2><a:srgbClr val="334155"/></a:dk2>
      <a:lt2><a:srgbClr val="FFFFFF"/></a:lt2>
      <a:accent1><a:srgbClr val="002970"/></a:accent1>
      <a:accent2><a:srgbClr val="0070E0"/></a:accent2>
      <a:accent3><a:srgbClr val="D97706"/></a:accent3>
      <a:accent4><a:srgbClr val="10B981"/></a:accent4>
      <a:accent5><a:srgbClr val="00BAF2"/></a:accent5>
      <a:accent6><a:srgbClr val="DC2626"/></a:accent6>
      <a:hlink><a:srgbClr val="0070E0"/></a:hlink>
      <a:folHlink><a:srgbClr val="002970"/></a:folHlink>
    </a:clrScheme>
    <a:fontScheme name="CalibriScheme">
      <a:majorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont>
      <a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont>
    </a:fontScheme>
    <a:fmtScheme name="DefaultFmt">
      <a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst>
      <a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="19050"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="25400"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst>
      <a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst>
      <a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst>
    </a:fmtScheme>
  </a:themeElements>
</a:theme>"""

    slide_rel_xml = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/bg_texture.png"/>
</Relationships>"""

    with zipfile.ZipFile(output_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("[Content_Types].xml", content_types)
        zf.writestr("_rels/.rels", root_rels)
        zf.writestr("ppt/presentation.xml", presentation_xml)
        zf.writestr("ppt/_rels/presentation.xml.rels", presentation_rels)
        zf.writestr("ppt/slideMasters/slideMaster1.xml", slide_master)
        zf.writestr("ppt/slideMasters/_rels/slideMaster1.xml.rels", slide_master_rels)
        zf.writestr("ppt/slideLayouts/slideLayout1.xml", slide_layout)
        zf.writestr("ppt/slideLayouts/_rels/slideLayout1.xml.rels", slide_layout_rels)
        zf.writestr("ppt/theme/theme1.xml", theme_xml)
        zf.writestr("ppt/media/bg_texture.png", bg_png)
        for idx, s_xml in enumerate(slides_xml, start=1):
            zf.writestr(f"ppt/slides/slide{idx}.xml", s_xml)
            zf.writestr(f"ppt/slides/_rels/slide{idx}.xml.rels", slide_rel_xml)


if __name__ == "__main__":
    out = Path(__file__).resolve().parent.parent / "Paytm_SmartWallet_AI_Pitch.pptx"
    write_pptx(out)
    print(f"Generated: {out}")
