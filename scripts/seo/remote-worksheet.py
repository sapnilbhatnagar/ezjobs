"""Rebuild the public worksheet with Python, reportlab, fonttools and brotli."""
from io import BytesIO
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from reportlab.lib.colors import HexColor, white
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont as PdfFont
from reportlab.pdfgen import canvas

public = Path(__file__).resolve().parents[2] / "public"
for name, family, weight in [
    ("Text", "geist", 430), ("Bold", "geist", 640),
    ("Title", "texturina", 485), ("Brand", "newsreader", 640),
]:
    font = TTFont(public / "fonts" / "admin" / (family + ".woff2"), recalcTimestamp=False)
    instantiateVariableFont(font, {"wght": weight}, inplace=True)
    font.flavor = None
    # ReportLab caches faces by PostScript name, including static instances.
    for record in font["name"].names:
        if record.nameID == 6:
            record.string = ("EzJobs-" + name).encode(record.getEncoding())
    buffer = BytesIO()
    font.save(buffer)
    buffer.seek(0)
    pdfmetrics.registerFont(PdfFont(name, buffer))

width, height = A4
page = canvas.Canvas(str(public / "guide-assets/remote-job-worksheet.pdf"),
                     pagesize=A4, invariant=True, lang="en-GB")
page.setTitle("Compare two remote jobs")
page.setAuthor("EzJobs")
page.setSubject("A fillable worksheet for checking location, training, travel and working hours")
ink, muted, edge, paper, gold = map(HexColor, [
    "#292a24", "#595549", "#c6bba9", "#f6efe4", "#dfb973"
])
margin = 34
right = width - margin
columns = [170, 370]
cell = right - columns[1]


def text(x, top, value, font="Text", size=10, colour=ink, align_right=False):
    page.setFillColor(colour)
    page.setFont(font, size)
    draw = page.drawRightString if align_right else page.drawString
    draw(x, height - top, value)


def field(x, top, h, name, label, limit, multiline=True):
    page.acroForm.textfield(
        name=name, tooltip=label, x=x, y=height-top-h, width=cell, height=h,
        fontName="Helvetica", fontSize=10, textColor=ink, fillColor=white,
        borderWidth=0.8, borderColor=edge, forceBorder=True, maxlen=limit,
        fieldFlags="doNotScroll" + (" multiline" if multiline else ""),
    )


page.setFillColor(paper)
page.rect(0, height-129, width, 129, stroke=0, fill=1)
page.setFillColor(ink)
page.roundRect(margin, height-49, 28, 28, 6.6, stroke=0, fill=1)
for i in range(3):
    for j in range(3):
        highlight = i + j == 2
        page.setFillColor(gold if highlight else paper)
        page.circle(margin + 6.5 + i*7.5, height - 27.5 - j*7.5,
                    [3.05, 2.6, 2.2][j] if highlight else 2, stroke=0, fill=1)
text(70, 42, "EzJobs", "Brand", 19)
text(right, 39, "CAREERS WORKSHEET     /     REMOTE WORK", "Bold", 9, muted, True)
text(margin, 82, "Compare two remote jobs", "Title", 27)
text(margin, 105, "Use the employer’s own words. Write “unsure” where a detail is missing. Type here or print a copy.", size=10.5)
text(margin, 156, "Role and employer", "Bold", 11)
text(margin, 174, "Keep the listing handy.", colour=muted)
for x, letter in zip(columns, "AB"):
    job = "Job " + letter
    text(x, 155, job, "Bold", 12)
    field(x, 164, 36, letter + "_role", job + " role and employer", 64)

rows = [
    ("base", "Work location", ["Which countries, states", "or cities are allowed?"]),
    ("training", "First week", ["Where is training?", "Are the dates fixed?"]),
    ("visits", "Travel", ["Where, how often and", "with how much notice?"]),
    ("hours", "Working hours", ["Which hours are fixed?", "Use one time zone for", "both jobs."]),
    ("question", "Ask the employer", ["What one answer could", "change your decision?"]),
    ("decision", "Your next step", ["Apply, ask first or pass?", "Give one reason."]),
]
for i, (key, title, prompts) in enumerate(rows):
    top = 211 + i * 85
    page.setStrokeColor(edge)
    page.setLineWidth(0.55)
    page.line(margin, height-top, right, height-top)
    text(margin, top + 23, title, "Bold", 11)
    for j, line in enumerate(prompts):
        text(margin, top + 40 + j*13, line, size=9.5, colour=muted)
    for x, letter in zip(columns, "AB"):
        field(x, top + 10, 65, letter + "_" + key,
              f"Job {letter}. {title}. " + " ".join(prompts), 150)

page.setFillColor(paper)
page.roundRect(margin, height-776, right-margin, 47, 8, stroke=0, fill=1)
text(margin+12, 748, "Before you apply", "Bold", 10.5)
text(margin+12, 764, "Check whether training and regular hours both fit your week. Ask about any conflict first.", size=10)
text(margin, 807, "Try the interactive checklist", "Bold")
url = "https://www.ezjobs.company/guides/remote-job-checklist"
text(right, 807, url[8:], size=10, align_right=True)
page.linkURL(url, (margin, height-816, right, height-792), relative=0)
page.showPage()
page.save()
