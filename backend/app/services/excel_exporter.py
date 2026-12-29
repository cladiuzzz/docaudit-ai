from __future__ import annotations

import io
from datetime import datetime
from typing import Sequence

from openpyxl import Workbook
from openpyxl.formatting.rule import CellIsRule, FormulaRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

from app.schemas import QuoteRecord, RiskFinding, ScoringWeights

# Corporate Light Editorial Palette
COLOR_SLATE_DARK = "0F172A"
COLOR_SLATE_MED = "334155"
COLOR_SLATE_MUTED = "475569"
COLOR_EMERALD = "059669"
COLOR_EMERALD_SOFT = "D1FAE5"
COLOR_EMERALD_TEXT = "065F46"
COLOR_AMBER_SOFT = "FEF3C7"
COLOR_AMBER_TEXT = "92400E"
COLOR_RED_SOFT = "FEE2E2"
COLOR_RED_TEXT = "991B1B"
COLOR_SURFACE = "F8FAFC"
COLOR_BORDER = "CBD5E1"
COLOR_WHITE = "FFFFFF"


def _currency_format(currency: str) -> str:
    if currency == "PEN":
        return '"S/ "#,##0.00'
    if currency == "EUR":
        return '"€"#,##0.00'
    return '"$"#,##0.00'


def _thin_border() -> Border:
    side = Side(border_style="thin", color=COLOR_BORDER)
    return Border(left=side, right=side, top=side, bottom=side)


def _header_border() -> Border:
    thin = Side(border_style="thin", color=COLOR_SLATE_MED)
    bottom = Side(border_style="medium", color=COLOR_EMERALD)
    return Border(left=thin, right=thin, top=thin, bottom=bottom)


def _auto_fit_columns(ws, min_width: int = 14, max_width: int = 48) -> None:
    for col in ws.columns:
        max_len = 0
        col_letter = get_column_letter(col[0].column)
        for cell in col:
            val = cell.value
            if val is None:
                continue
            text = str(val)
            if text.startswith("="):
                max_len = max(max_len, 16)
            else:
                longest_line = max((len(line) for line in text.splitlines()), default=0)
                max_len = max(max_len, longest_line)
        ws.column_dimensions[col_letter].width = max(min_width, min(max_len + 4, max_width))


def build_executive_excel(
    project_title: str,
    base_currency: str,
    weights: ScoringWeights,
    quotes: Sequence[QuoteRecord],
    risk_findings: Sequence[RiskFinding],
) -> bytes:
    """
    Generate an executive-ready .xlsx workbook with:
    1) Resumen Comparativo (live SUM/MIN/MAX/AVERAGE & weighted score formulas + conditional formatting)
    2) Partidas Unitarias (normalized item-by-item pricing comparison with live formulas)
    3) Hallazgos y Riesgos (severity-highlighted contractual risks, exclusions, and missing clauses)
    """
    wb = Workbook()
    curr_fmt = _currency_format(base_currency)
    border = _thin_border()

    # =========================================================================
    # SHEET 1: Resumen Comparativo
    # =========================================================================
    ws = wb.active
    ws.title = "Resumen Comparativo"
    ws.views.sheetView[0].showGridLines = True

    num_quotes = len(quotes)
    last_data_col = 2 + num_quotes  # Col A = Criterio, Col B = Referencia/Resumen, Cols C.. = Proveedores
    summary_start_col = last_data_col + 1  # Mínimo, Promedio, Máximo, Suma
    final_col = summary_start_col + 3

    # Title Banner
    ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=final_col)
    title_cell = ws.cell(row=1, column=1, value=f"DOCAUDIT AI — {project_title.upper()}")
    title_cell.font = Font(name="Calibri", size=15, bold=True, color=COLOR_WHITE)
    title_cell.fill = PatternFill("solid", fgColor=COLOR_SLATE_DARK)
    title_cell.alignment = Alignment(horizontal="left", vertical="center", indent=1)
    ws.row_dimensions[1].height = 34

    ws.merge_cells(start_row=2, start_column=1, end_row=2, end_column=final_col)
    subtitle = (
        f"Generado: {datetime.now().strftime('%d/%m/%Y %H:%M')}  |  "
        f"Moneda base: {base_currency}  |  Proveedores evaluados: {num_quotes}  |  "
        "Fórmulas dinámicas activas (edite los pesos en B5:B8 para recalcular)"
    )
    sub_cell = ws.cell(row=2, column=1, value=subtitle)
    sub_cell.font = Font(name="Calibri", size=10, italic=True, color=COLOR_SLATE_MUTED)
    sub_cell.fill = PatternFill("solid", fgColor=COLOR_SURFACE)
    sub_cell.alignment = Alignment(horizontal="left", vertical="center", indent=1)
    ws.row_dimensions[2].height = 22

    # Editable Scoring Weights Block (Rows 4-9)
    ws.cell(row=4, column=1, value="CRITERIOS DE PONDERACIÓN").font = Font(
        name="Calibri", size=10, bold=True, color=COLOR_WHITE
    )
    ws.cell(row=4, column=1).fill = PatternFill("solid", fgColor=COLOR_EMERALD)
    ws.cell(row=4, column=2, value="Peso (%)").font = Font(
        name="Calibri", size=10, bold=True, color=COLOR_WHITE
    )
    ws.cell(row=4, column=2).fill = PatternFill("solid", fgColor=COLOR_EMERALD)
    ws.cell(row=4, column=2).alignment = Alignment(horizontal="center")

    norm_w = weights.normalized()
    weight_rows = [
        ("Precio Total (con IGV)", norm_w["price"]),
        ("Plazo de Entrega (días)", norm_w["delivery"]),
        ("Garantía Técnica (meses)", norm_w["warranty"]),
        ("Seguridad Contractual (Riesgo)", norm_w["risk"]),
    ]
    for offset, (label, val) in enumerate(weight_rows, start=5):
        lbl_cell = ws.cell(row=offset, column=1, value=label)
        lbl_cell.font = Font(name="Calibri", size=10, color=COLOR_SLATE_DARK)
        lbl_cell.fill = PatternFill("solid", fgColor=COLOR_WHITE)
        lbl_cell.border = border

        val_cell = ws.cell(row=offset, column=2, value=round(val, 4))
        val_cell.font = Font(name="Calibri", size=10, bold=True, color=COLOR_EMERALD_TEXT)
        val_cell.fill = PatternFill("solid", fgColor=COLOR_EMERALD_SOFT)
        val_cell.number_format = "0.0%"
        val_cell.alignment = Alignment(horizontal="right")
        val_cell.border = border

    ws.cell(row=9, column=1, value="Total Ponderación").font = Font(
        name="Calibri", size=10, bold=True, color=COLOR_SLATE_DARK
    )
    ws.cell(row=9, column=1).border = border
    total_w_cell = ws.cell(row=9, column=2, value="=SUM(B5:B8)")
    total_w_cell.font = Font(name="Calibri", size=10, bold=True, color=COLOR_SLATE_DARK)
    total_w_cell.number_format = "0.0%"
    total_w_cell.alignment = Alignment(horizontal="right")
    total_w_cell.border = border

    # Comparison Matrix Header (Row 11)
    header_row = 11
    ws.row_dimensions[header_row].height = 28

    headers = ["Dimensión / Indicador", "Unidad / Base"]
    for quote in quotes:
        tag = " ★ RECOMENDADO" if quote.is_recommended else ""
        headers.append(f"{quote.provider_name}{tag}")
    headers.extend(["Mínimo", "Promedio", "Máximo", "Suma Total"])

    for col_idx, text in enumerate(headers, start=1):
        cell = ws.cell(row=header_row, column=col_idx, value=text)
        is_winner_col = (
            3 <= col_idx <= last_data_col and quotes[col_idx - 3].is_recommended
        )
        bg = COLOR_EMERALD if is_winner_col else COLOR_SLATE_MED
        cell.font = Font(name="Calibri", size=10, bold=True, color=COLOR_WHITE)
        cell.fill = PatternFill("solid", fgColor=bg)
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = _header_border()

    first_q_col_letter = get_column_letter(3)
    last_q_col_letter = get_column_letter(last_data_col)

    def write_metric_row(
        row_idx: int,
        label: str,
        unit: str,
        values: Sequence[object],
        num_format: str | None = None,
        add_stats: bool = False,
        bold: bool = False,
        fill_color: str | None = None,
    ) -> None:
        ws.row_dimensions[row_idx].height = 22
        row_fill = PatternFill("solid", fgColor=fill_color) if fill_color else None

        c1 = ws.cell(row=row_idx, column=1, value=label)
        c1.font = Font(name="Calibri", size=10, bold=bold, color=COLOR_SLATE_DARK)
        c1.border = border
        if row_fill:
            c1.fill = row_fill

        c2 = ws.cell(row=row_idx, column=2, value=unit)
        c2.font = Font(name="Calibri", size=9, color=COLOR_SLATE_MUTED)
        c2.alignment = Alignment(horizontal="center", vertical="center")
        c2.border = border
        if row_fill:
            c2.fill = row_fill

        for i, val in enumerate(values):
            col_i = 3 + i
            cell = ws.cell(row=row_idx, column=col_i, value=val)
            cell.font = Font(name="Calibri", size=10, bold=bold, color=COLOR_SLATE_DARK)
            cell.border = border
            if num_format:
                cell.number_format = num_format
                cell.alignment = Alignment(horizontal="right", vertical="center")
            else:
                cell.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True)
            if row_fill:
                cell.fill = row_fill

        if add_stats and num_quotes > 0:
            rng = f"{first_q_col_letter}{row_idx}:{last_q_col_letter}{row_idx}"
            stat_formulas = [
                f"=MIN({rng})",
                f"=AVERAGE({rng})",
                f"=MAX({rng})",
                f"=SUM({rng})",
            ]
            for s_idx, formula in enumerate(stat_formulas):
                sc = ws.cell(row=row_idx, column=summary_start_col + s_idx, value=formula)
                sc.font = Font(name="Calibri", size=10, bold=bold, color=COLOR_SLATE_DARK)
                sc.fill = PatternFill("solid", fgColor=COLOR_SURFACE)
                sc.alignment = Alignment(horizontal="right", vertical="center")
                sc.border = border
                if num_format:
                    sc.number_format = num_format
        else:
            for s_idx in range(4):
                sc = ws.cell(row=row_idx, column=summary_start_col + s_idx, value="—")
                sc.font = Font(name="Calibri", size=9, color=COLOR_SLATE_MUTED)
                sc.alignment = Alignment(horizontal="center", vertical="center")
                sc.border = border

    # Identification & Economic Rows
    write_metric_row(12, "RUC / ID Fiscal", "ID", [q.tax_id for q in quotes])
    write_metric_row(13, "Documento Fuente (PDF)", "Archivo", [q.file_name for q in quotes])
    write_metric_row(
        14,
        "Subtotal (sin IGV)",
        base_currency,
        [q.subtotal for q in quotes],
        num_format=curr_fmt,
        add_stats=True,
    )
    # Row 15: IGV live formula =Subtotal*0.18
    igv_formulas = [
        f"=ROUND({get_column_letter(3 + i)}14*{quotes[i].igv_rate}, 2)"
        for i in range(num_quotes)
    ]
    write_metric_row(
        15,
        "IGV (18%)",
        base_currency,
        igv_formulas,
        num_format=curr_fmt,
        add_stats=True,
    )
    # Row 16: Total with IGV live formula =SUM(Subtotal:IGV)
    total_formulas = [
        f"=SUM({get_column_letter(3 + i)}14:{get_column_letter(3 + i)}15)"
        for i in range(num_quotes)
    ]
    write_metric_row(
        16,
        "Total con IGV (18%)",
        base_currency,
        total_formulas,
        num_format=curr_fmt,
        add_stats=True,
        bold=True,
        fill_color=COLOR_SURFACE,
    )

    # Operational & Contractual Rows
    write_metric_row(
        17,
        "Plazo de Entrega",
        "Días",
        [q.delivery_days for q in quotes],
        num_format='#,##0" días"',
        add_stats=True,
    )
    write_metric_row(
        18,
        "Garantía Técnica",
        "Meses",
        [q.warranty_months for q in quotes],
        num_format='#,##0" meses"',
        add_stats=True,
    )
    write_metric_row(
        19,
        "Validez de Oferta",
        "Días",
        [q.offer_validity_days for q in quotes],
        num_format='#,##0" días"',
        add_stats=True,
    )
    write_metric_row(
        20,
        "Índice de Riesgo Contractual",
        "0-100 (menor mejor)",
        [q.risk_index for q in quotes],
        num_format="0.0",
        add_stats=True,
    )
    write_metric_row(21, "Condiciones de Pago", "Texto", [q.payment_terms for q in quotes])
    write_metric_row(22, "Penalidades / SLA", "Texto", [q.penalties_summary for q in quotes])
    write_metric_row(
        23,
        "Exclusiones Detectadas",
        "Cantidad",
        [len(q.exclusions) for q in quotes],
        num_format="0",
        add_stats=True,
    )

    # Live Scoring Section (Rows 25-30)
    ws.merge_cells(start_row=25, start_column=1, end_row=25, end_column=final_col)
    sec = ws.cell(row=25, column=1, value="MATRIZ DE PUNTAJE PONDERADO (FÓRMULAS VIVAS 0–100)")
    sec.font = Font(name="Calibri", size=10, bold=True, color=COLOR_WHITE)
    sec.fill = PatternFill("solid", fgColor=COLOR_SLATE_DARK)
    sec.alignment = Alignment(horizontal="left", vertical="center", indent=1)
    ws.row_dimensions[25].height = 24

    min_total_ref = f"${get_column_letter(summary_start_col)}$16"
    min_deliv_ref = f"${get_column_letter(summary_start_col)}$17"
    max_warr_ref = f"${get_column_letter(summary_start_col + 2)}$18"

    price_score_f = [
        f"=IF({get_column_letter(3 + i)}16>0, ROUND(({min_total_ref}/{get_column_letter(3 + i)}16)*100, 1), 0)"
        for i in range(num_quotes)
    ]
    deliv_score_f = [
        f"=IF({get_column_letter(3 + i)}17>0, ROUND(({min_deliv_ref}/{get_column_letter(3 + i)}17)*100, 1), 0)"
        for i in range(num_quotes)
    ]
    warr_score_f = [
        f"=IF({max_warr_ref}>0, ROUND(({get_column_letter(3 + i)}18/{max_warr_ref})*100, 1), 100)"
        for i in range(num_quotes)
    ]
    risk_score_f = [
        f"=ROUND(MAX(0, 100-{get_column_letter(3 + i)}20), 1)"
        for i in range(num_quotes)
    ]
    weighted_total_f = [
        (
            f"=ROUND("
            f"({get_column_letter(3 + i)}26*$B$5)+"
            f"({get_column_letter(3 + i)}27*$B$6)+"
            f"({get_column_letter(3 + i)}28*$B$7)+"
            f"({get_column_letter(3 + i)}29*$B$8), 1)"
        )
        for i in range(num_quotes)
    ]

    write_metric_row(26, "Puntaje Precio (normalizado)", "0-100", price_score_f, num_format="0.0", add_stats=True)
    write_metric_row(27, "Puntaje Plazo de Entrega", "0-100", deliv_score_f, num_format="0.0", add_stats=True)
    write_metric_row(28, "Puntaje Garantía Técnica", "0-100", warr_score_f, num_format="0.0", add_stats=True)
    write_metric_row(29, "Puntaje Seguridad Contractual", "0-100", risk_score_f, num_format="0.0", add_stats=True)
    write_metric_row(
        30,
        "PUNTAJE TOTAL PONDERADO",
        "0-100",
        weighted_total_f,
        num_format="0.0",
        add_stats=True,
        bold=True,
        fill_color=COLOR_EMERALD_SOFT,
    )

    # Conditional Formatting: Best Price (Row 16) & Best Total Score (Row 30) in Emerald
    if num_quotes > 0:
        emerald_fill = PatternFill(start_color=COLOR_EMERALD_SOFT, end_color=COLOR_EMERALD_SOFT, fill_type="solid")
        emerald_font = Font(color=COLOR_EMERALD_TEXT, bold=True)
        red_fill = PatternFill(start_color=COLOR_RED_SOFT, end_color=COLOR_RED_SOFT, fill_type="solid")
        red_font = Font(color=COLOR_RED_TEXT, bold=True)

        price_range = f"{first_q_col_letter}16:{last_q_col_letter}16"
        ws.conditional_formatting.add(
            price_range,
            FormulaRule(
                formula=[f"{first_q_col_letter}16=MIN(${first_q_col_letter}$16:${last_q_col_letter}$16)"],
                fill=emerald_fill,
                font=emerald_font,
            ),
        )

        delivery_range = f"{first_q_col_letter}17:{last_q_col_letter}17"
        ws.conditional_formatting.add(
            delivery_range,
            FormulaRule(
                formula=[f"{first_q_col_letter}17=MIN(${first_q_col_letter}$17:${last_q_col_letter}$17)"],
                fill=emerald_fill,
                font=emerald_font,
            ),
        )

        warranty_range = f"{first_q_col_letter}18:{last_q_col_letter}18"
        ws.conditional_formatting.add(
            warranty_range,
            FormulaRule(
                formula=[f"{first_q_col_letter}18=MAX(${first_q_col_letter}$18:${last_q_col_letter}$18)"],
                fill=emerald_fill,
                font=emerald_font,
            ),
        )

        risk_range = f"{first_q_col_letter}20:{last_q_col_letter}20"
        ws.conditional_formatting.add(
            risk_range,
            CellIsRule(operator="greaterThanOrEqual", formula=["50"], fill=red_fill, font=red_font),
        )

        score_range = f"{first_q_col_letter}30:{last_q_col_letter}30"
        ws.conditional_formatting.add(
            score_range,
            FormulaRule(
                formula=[f"{first_q_col_letter}30=MAX(${first_q_col_letter}$30:${last_q_col_letter}$30)"],
                fill=emerald_fill,
                font=emerald_font,
            ),
        )

    ws.freeze_panes = "C12"
    _auto_fit_columns(ws)

    # =========================================================================
    # SHEET 2: Partidas Unitarias
    # =========================================================================
    ws_items = wb.create_sheet(title="Partidas Unitarias")
    ws_items.merge_cells("A1:I1")
    it_title = ws_items.cell(row=1, column=1, value="DETALLE COMPARATIVO DE PARTIDAS Y PRECIOS UNITARIOS")
    it_title.font = Font(name="Calibri", size=13, bold=True, color=COLOR_WHITE)
    it_title.fill = PatternFill("solid", fgColor=COLOR_SLATE_DARK)
    it_title.alignment = Alignment(horizontal="left", vertical="center", indent=1)
    ws_items.row_dimensions[1].height = 30

    item_headers = [
        "Proveedor",
        "Código / SKU",
        "Descripción de Partida",
        "Cant.",
        "Unidad",
        "Precio Unitario",
        "Subtotal Partida",
        "Pág. PDF",
        "Notas / Alcance",
    ]
    ws_items.row_dimensions[3].height = 24
    for col_idx, h in enumerate(item_headers, start=1):
        c = ws_items.cell(row=3, column=col_idx, value=h)
        c.font = Font(name="Calibri", size=10, bold=True, color=COLOR_WHITE)
        c.fill = PatternFill("solid", fgColor=COLOR_SLATE_MED)
        c.alignment = Alignment(horizontal="center", vertical="center")
        c.border = _header_border()

    current_row = 4
    for quote in quotes:
        for item in quote.line_items:
            ws_items.cell(row=current_row, column=1, value=quote.provider_name).border = border
            ws_items.cell(row=current_row, column=2, value=item.code or "—").border = border
            ws_items.cell(row=current_row, column=3, value=item.description).border = border

            qty_cell = ws_items.cell(row=current_row, column=4, value=item.quantity)
            qty_cell.number_format = "#,##0.##"
            qty_cell.alignment = Alignment(horizontal="right")
            qty_cell.border = border

            unit_cell = ws_items.cell(row=current_row, column=5, value=item.unit)
            unit_cell.alignment = Alignment(horizontal="center")
            unit_cell.border = border

            up_cell = ws_items.cell(row=current_row, column=6, value=item.unit_price)
            up_cell.number_format = curr_fmt
            up_cell.alignment = Alignment(horizontal="right")
            up_cell.border = border

            # Live formula: Cantidad * Precio Unitario
            sub_cell = ws_items.cell(row=current_row, column=7, value=f"=ROUND(D{current_row}*F{current_row}, 2)")
            sub_cell.number_format = curr_fmt
            sub_cell.alignment = Alignment(horizontal="right")
            sub_cell.border = border

            pg_cell = ws_items.cell(row=current_row, column=8, value=item.page_ref or "—")
            pg_cell.alignment = Alignment(horizontal="center")
            pg_cell.border = border

            ws_items.cell(row=current_row, column=9, value=item.notes or "").border = border
            current_row += 1

    if current_row > 4:
        tot_lbl = ws_items.cell(row=current_row, column=6, value="SUMA TOTAL PARTIDAS")
        tot_lbl.font = Font(name="Calibri", size=10, bold=True, color=COLOR_SLATE_DARK)
        tot_lbl.alignment = Alignment(horizontal="right")
        tot_lbl.border = border

        tot_val = ws_items.cell(row=current_row, column=7, value=f"=SUM(G4:G{current_row - 1})")
        tot_val.font = Font(name="Calibri", size=10, bold=True, color=COLOR_EMERALD_TEXT)
        tot_val.fill = PatternFill("solid", fgColor=COLOR_EMERALD_SOFT)
        tot_val.number_format = curr_fmt
        tot_val.alignment = Alignment(horizontal="right")
        tot_val.border = border

    ws_items.freeze_panes = "A4"
    _auto_fit_columns(ws_items)

    # =========================================================================
    # SHEET 3: Hallazgos y Riesgos
    # =========================================================================
    ws_risk = wb.create_sheet(title="Hallazgos y Riesgos")
    ws_risk.merge_cells("A1:G1")
    rk_title = ws_risk.cell(row=1, column=1, value="REGISTRO DE HALLAZGOS CONTRACTUALES, EXCLUSIONES Y RIESGOS")
    rk_title.font = Font(name="Calibri", size=13, bold=True, color=COLOR_WHITE)
    rk_title.fill = PatternFill("solid", fgColor=COLOR_SLATE_DARK)
    rk_title.alignment = Alignment(horizontal="left", vertical="center", indent=1)
    ws_risk.row_dimensions[1].height = 30

    risk_headers = [
        "Severidad",
        "Proveedor",
        "Categoría",
        "Hallazgo / Cláusula",
        "Detalle e Impacto",
        "Documento PDF",
        "Página",
    ]
    ws_risk.row_dimensions[3].height = 24
    for col_idx, h in enumerate(risk_headers, start=1):
        c = ws_risk.cell(row=3, column=col_idx, value=h)
        c.font = Font(name="Calibri", size=10, bold=True, color=COLOR_WHITE)
        c.fill = PatternFill("solid", fgColor=COLOR_SLATE_MED)
        c.alignment = Alignment(horizontal="center", vertical="center")
        c.border = _header_border()

    severity_map = {"high": "ALTA", "medium": "MEDIA", "low": "BAJA"}
    category_map = {
        "exclusion": "Exclusión de Alcance",
        "penalty": "Penalidad / SLA",
        "missing_clause": "Cláusula Faltante",
        "commercial": "Condición Comercial",
        "technical": "Riesgo Técnico",
    }

    r_row = 4
    for finding in risk_findings:
        sev_label = severity_map.get(finding.severity, finding.severity.upper())
        cat_label = category_map.get(finding.category, finding.category)

        sev_cell = ws_risk.cell(row=r_row, column=1, value=sev_label)
        sev_cell.alignment = Alignment(horizontal="center", vertical="center")
        sev_cell.border = border
        if finding.severity == "high":
            sev_cell.fill = PatternFill("solid", fgColor=COLOR_RED_SOFT)
            sev_cell.font = Font(name="Calibri", size=10, bold=True, color=COLOR_RED_TEXT)
        elif finding.severity == "medium":
            sev_cell.fill = PatternFill("solid", fgColor=COLOR_AMBER_SOFT)
            sev_cell.font = Font(name="Calibri", size=10, bold=True, color=COLOR_AMBER_TEXT)
        else:
            sev_cell.fill = PatternFill("solid", fgColor=COLOR_EMERALD_SOFT)
            sev_cell.font = Font(name="Calibri", size=10, bold=True, color=COLOR_EMERALD_TEXT)

        ws_risk.cell(row=r_row, column=2, value=finding.provider_name).border = border
        ws_risk.cell(row=r_row, column=3, value=cat_label).border = border
        title_f = ws_risk.cell(row=r_row, column=4, value=finding.title)
        title_f.font = Font(name="Calibri", size=10, bold=True, color=COLOR_SLATE_DARK)
        title_f.border = border

        desc_f = ws_risk.cell(row=r_row, column=5, value=finding.description)
        desc_f.alignment = Alignment(wrap_text=True, vertical="top")
        desc_f.border = border

        ws_risk.cell(row=r_row, column=6, value=finding.document_name).border = border
        pg_f = ws_risk.cell(
            row=r_row,
            column=7,
            value=f"pág. {finding.page_ref}" if finding.page_ref else "General",
        )
        pg_f.alignment = Alignment(horizontal="center")
        pg_f.border = border
        r_row += 1

    ws_risk.freeze_panes = "A4"
    _auto_fit_columns(ws_risk, max_width=56)

    buffer = io.BytesIO()
    wb.save(buffer)
    buffer.seek(0)
    return buffer.getvalue()
