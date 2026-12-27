"""Build the downloadable BOQ sample from assets/models/<id>/model.json.

Writes assets/samples/base-boq-sample.xlsx and .html (print the page to PDF:
    chromium --headless --no-pdf-header-footer --print-to-pdf=assets/samples/base-boq-sample.pdf <html>
). Quantities are the issued rows; the only sums are Excel formulas over them.

Run:  python tools/build_boq_sample.py <folder for the html>
"""
import json
import os
import sys

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
OUT = os.path.join(ROOT, "assets", "samples")
FLOORS = [("F", "Foundations", "الأساسات"), ("B", "Basement", "السرداب"), ("G", "Ground floor", "الأرضي"), ("1", "First floor", "الأول"),
          ("2", "Second floor", "الثاني"), ("R", "Roof rooms", "غرف السطح"), ("X", "Outside works", "أعمال خارجية")]
NOTE_EN = "Sample from a real villa in Kuwait. Client, plot and prices removed. Quantities are net, measured on the Revit 2022 model."
NOTE_AR = "عينة من فيلا حقيقية في الكويت بدون اسم العميل أو القسيمة أو الأسعار. الكميات صافية ومقاسة من نموذج Revit 2022."

rows = json.load(open(os.path.join(ROOT, "assets", "models", "villa-01", "model.json"), encoding="utf-8"))["boq"]
concrete = [r for r in rows if r["unit"] == "m3"]
block = [r for r in rows if r["unit"] == "m2"]

BLACK, RED, GREY = "111113", "F90130", "EEEDEB"
rule = Border(bottom=Side(style="thin", color="C9C7C3"))


def sheet(wb, title, heading, columns, widths):
    ws = wb.create_sheet(title)
    ws.sheet_view.showGridLines = False
    ws.append(["BASE", *[None] * (len(columns) - 1)])
    ws.append([heading])
    ws.append([])
    ws.append(columns)
    ws["A1"].font = Font(name="Arial", size=16, bold=True, color="FFFFFF")
    for c in ws[1]:
        c.fill = PatternFill("solid", fgColor=BLACK)
    ws.row_dimensions[1].height = 30
    ws["A1"].alignment = Alignment(vertical="center", indent=1)
    ws["A2"].font = Font(name="Arial", size=12, bold=True)
    for c in ws[4]:
        c.font = Font(name="Arial", bold=True)
        c.border = Border(bottom=Side(style="medium", color=RED))
        c.alignment = Alignment(wrap_text=True, vertical="center", horizontal="right" if c.column > 4 else "left")
    for col, w in zip("ABCDEFG", widths):
        ws.column_dimensions[col].width = w
    ws.freeze_panes = "A5"
    ws.page_setup.orientation, ws.page_setup.paperSize, ws.page_setup.fitToWidth, ws.page_setup.fitToHeight = "portrait", 9, 1, 0
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.print_title_rows = "4:4"
    return ws


def line(ws, values, bold=False, fill=None, formats=None):
    ws.append(values)
    for c in ws[ws.max_row]:
        c.font = Font(name="Arial", bold=bold)
        c.border = rule
        if fill:
            c.fill = PatternFill("solid", fgColor=fill)
        if formats and c.column in formats:
            c.number_format = formats[c.column]
    return ws.max_row


def workbook():
    wb = Workbook()
    wb.remove(wb.active)
    ws = sheet(wb, "Concrete خرسانة", "Concrete by element and floor / الخرسانة حسب العنصر والدور",
               ["No. / م", "Item", "البند", "Grade / الرتبة", "Quantity m³ / الكمية م³"], [9, 30, 28, 16, 24])
    subtotals = []
    for f, en, ar in FLOORS:
        line(ws, [None, en, ar, None, None], bold=True, fill=GREY)
        first = ws.max_row + 1
        for r in (r for r in concrete if r["floor"] == f):
            line(ws, [r["no"], r["en"], r["ar"], r["grade"], r["qty"]], formats={5: "#,##0.000"})
        last = ws.max_row
        subtotals.append((en, ar, line(ws, [None, "Subtotal", "المجموع", None, f"=SUM(E{first}:E{last})"], bold=True, formats={5: "#,##0.000"})))
    total = line(ws, [None, "Total net concrete", "إجمالي الخرسانة الصافي", None, "=" + "+".join(f"E{r}" for *_, r in subtotals)], bold=True, fill=GREY, formats={5: "#,##0.000"})
    line(ws, [None, "Waste 5%", "هالك 5%", None, f"=E{total}*0.05"], formats={5: "#,##0.000"})
    line(ws, [None, "Total with waste", "الإجمالي مع الهالك", None, f"=E{total}+E{total + 1}"], bold=True, formats={5: "#,##0.000"})
    name = ws.title

    wb2 = sheet(wb, "Blockwork طابوق", "Blockwork by wall type / الطابوق حسب نوع الجدار",
                ["No. / م", "Item", "البند", "Unit / الوحدة", "Net area m² / المساحة م²", "Blocks incl. 5% waste / الحبات مع الهالك"], [9, 36, 36, 14, 24, 26])
    first = wb2.max_row + 1
    for r in block:
        line(wb2, [int(r["no"][1:]), r["en"], r["ar"], "m²", r["qty"], r["blocks"]], formats={5: "#,##0.00", 6: "#,##0"})
    last = wb2.max_row
    line(wb2, [None, "Total", "الإجمالي", None, f"=SUM(E{first}:E{last})", f"=SUM(F{first}:F{last})"], bold=True, fill=GREY, formats={5: "#,##0.00", 6: "#,##0"})

    s = sheet(wb, "Summary الملخص", "Summary by floor / الملخص حسب الدور", ["Floor", "الدور", "Concrete m³ / الخرسانة م³"], [30, 28, 28])
    s["C4"].alignment = Alignment(horizontal="right", wrap_text=True)
    first = s.max_row + 1
    for en, ar, r in subtotals:
        line(s, [en, ar, f"='{name}'!E{r}"], formats={3: "#,##0.000"})
    line(s, ["Total net concrete", "الإجمالي الصافي", f"=SUM(C{first}:C{s.max_row})"], bold=True, fill=GREY, formats={3: "#,##0.000"})
    s.append([])
    for note in (NOTE_EN, NOTE_AR):
        s.append([note])
        s.merge_cells(start_row=s.max_row, start_column=1, end_row=s.max_row, end_column=3)
        s.cell(s.max_row, 1).alignment = Alignment(wrap_text=True, vertical="top", readingOrder=2 if note is NOTE_AR else 1, horizontal="right" if note is NOTE_AR else "left")
        s.cell(s.max_row, 1).font = Font(name="Arial", size=10)
        s.row_dimensions[s.max_row].height = 32
    wb.move_sheet(s, -2)
    wb.active = 0
    for ws in wb:
        ws.sheet_view.tabSelected = ws is s
    wb.properties.creator = "BASE Design"
    wb.properties.title = "BOQ sample"
    wb.save(os.path.join(OUT, "base-boq-sample.xlsx"))


def page():
    def table(head, body):
        return "<table><thead><tr>" + "".join(f"<th>{h}</th>" for h in head) + "</tr></thead><tbody>" + body + "</tbody></table>"

    body = ""
    for f, en, ar in FLOORS:
        mine = [r for r in concrete if r["floor"] == f]
        body += f'<tr class="g"><td></td><td>{en}</td><td class="ar">{ar}</td><td></td><td>{sum(r["qty"] for r in mine):,.3f}</td></tr>'
        body += "".join(f'<tr><td>{r["no"]}</td><td>{r["en"]}</td><td class="ar">{r["ar"]}</td><td>{r["grade"]}</td><td>{r["qty"]:,.3f}</td></tr>' for r in mine)
    net = sum(r["qty"] for r in concrete)
    body += f'<tr class="t"><td></td><td>Total net concrete</td><td class="ar">إجمالي الخرسانة الصافي</td><td></td><td>{net:,.3f}</td></tr>'
    walls = "".join(f'<tr><td>{r["no"][1:]}</td><td>{r["en"]}</td><td class="ar">{r["ar"]}</td><td>{r["blocks"]:,.0f}</td><td>{r["qty"]:,.2f}</td></tr>' for r in block)
    walls += f'<tr class="t"><td></td><td>Total</td><td class="ar">الإجمالي</td><td>{sum(r["blocks"] for r in block):,.0f}</td><td>{sum(r["qty"] for r in block):,.2f}</td></tr>'
    logo = os.path.abspath(os.path.join(ROOT, "assets", "img", "brand", "logo.png"))
    head = f'<header><img src="file://{logo}"><p>Bill of quantities, sample<br><span class="ar">جدول كميات، عينة</span></p></header>'
    note = f'<footer><p>{NOTE_EN}</p><p class="ar">{NOTE_AR}</p></footer>'
    return f"""<!doctype html><html lang="en"><meta charset="utf-8"><title>BASE BOQ sample</title>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;600&family=Readex+Pro:wght@300;500&display=swap" rel="stylesheet">
<style>
@page{{size:A4;margin:0}} *{{box-sizing:border-box;-webkit-print-color-adjust:exact}}
body{{margin:0;font:8.8pt/1.3 "IBM Plex Sans Arabic";color:#111113}} section{{height:297mm;page-break-after:always;display:flex;flex-direction:column}} section:last-child{{page-break-after:auto}}
header{{background:#0a0a0b;color:#fff;display:flex;justify-content:space-between;align-items:center;padding:6mm 14mm}} header img{{height:9mm}} header p{{margin:0;text-align:right;font-size:9pt}}
h1{{font:300 20pt/1.2 "Readex Pro";margin:6mm 14mm 3mm;display:flex;justify-content:space-between}} .ar{{direction:rtl;text-align:right}}
table{{border-collapse:collapse;margin:0 14mm;width:182mm}} th{{text-align:left;font-weight:600;border-bottom:1.4pt solid #f90130;padding:1.6mm 2mm}}
td{{border-bottom:.4pt solid #cfcdc9;padding:.88mm 2mm}} td:first-child{{width:10mm;color:#4d4c49}} th:nth-child(3){{text-align:right}} th:nth-child(n+4),td:nth-child(n+4){{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}}
.g td{{background:#eeedeb;font-weight:600}} .t td{{font-weight:600;border-bottom:0;border-top:1.2pt solid #111113;font-size:11pt;padding-block:2mm}}
footer{{margin:auto 14mm 9mm;font-size:8pt;color:#4d4c49;border-top:.4pt solid #cfcdc9;padding-top:3mm}} footer p{{margin:0 0 1mm}}
</style>
<section>{head}<h1><span>Concrete</span><span class="ar">الخرسانة</span></h1>{table(["No.", "Item", "البند", "Grade", "m³"], body)}{note}</section>
<section>{head}<h1><span>Blockwork</span><span class="ar">الطابوق</span></h1>{table(["No.", "Item", "البند", "Blocks incl. 5% waste", "Net m²"], walls)}{note}</section></html>"""


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    workbook()
    with open(os.path.join(sys.argv[1], "sample.html"), "w", encoding="utf-8") as f:
        f.write(page())
