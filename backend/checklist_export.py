"""Checklist A:AG and assembly receipt reports, using the supplied user template."""
import csv
import io
import json
from copy import copy
from datetime import datetime
from pathlib import Path

import openpyxl
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.worksheet.pagebreak import Break

ROOT = Path(__file__).resolve().parents[1]
SCHEMA = json.loads((ROOT / 'frontend/report-schema.json').read_text(encoding='utf-8'))


def select_assemblies(data, sheet=None, assembly_id=None):
    return [a for a in data.get('assemblies', [])
            if (not sheet or sheet == 'all' or a.get('sheet') == sheet)
            and (not assembly_id or a.get('id') == assembly_id)]


def quantities(part):
    total = part.get('tqty', part.get('total_qty', 0)) or 0
    received = part.get('da_nhan', 0) or 0
    missing = part.get('con_thieu')
    return total, received, max(0, total - received) if missing is None else missing


def receipt_text(part):
    def key(item):
        try:
            return datetime.strptime(item[0], '%d/%m/%Y')
        except ValueError:
            try:
                return datetime.fromisoformat(item[0])
            except ValueError:
                return datetime.min
    dates = sorted((part.get('dates_received') or {}).items(), key=key)
    text = '; '.join(f'{d}: {q}' for d, q in dates) or 'Chưa có ngày nhận'
    received = quantities(part)[1]
    dated = sum(float(q or 0) for _, q in dates)
    if abs(dated - received) > 0.001:
        text += f' | Cần đối chiếu: tổng theo ngày {dated:g}, đã nhận {received:g}'
    return text


def checklist_row(assembly, part, number):
    total, received, missing = quantities(part)
    weight = part.get('uweight', 0) or 0
    return [number, assembly.get('dwg', ''), assembly.get('assembly_no', ''),
            part.get('category', ''), part.get('description', ''), part.get('part_no', ''),
            part.get('part_cut', ''), part.get('size', ''), part.get('length', ''),
            part.get('material', ''), part.get('qty', ''), part.get('set', assembly.get('as_qty', 1)),
            total, weight, part.get('tweight', total * weight), part.get('ghi_chu') or part.get('remark', ''),
            *[part.get(k, (part.get('shape_analysis') or {}).get('cutting_no', '') if k == 'cutting_no' else '')
              for k in SCHEMA['process_keys']],
            part.get('chung_loai', ''), part.get('dvg', ''), received,
            round(received * weight, 2), missing, round(missing * weight, 2)]


def put(ws, row, col, value):
    cell = ws.cell(row, col, value)
    # Excel source text is always text, including strings beginning with '='.
    if isinstance(value, str):
        cell.data_type = 's'
    return cell


def style_table(ws, header, end, widths, landscape=True):
    border = Border(*( [Side(style='thin', color='CBD5E1')] * 4))
    for row in ws.iter_rows(min_row=header, max_row=end, max_col=len(widths)):
        for c in row:
            c.font = Font(name='Arial', size=10, bold=c.row == header,
                          color='FFFFFF' if c.row == header else '172D45')
            c.fill = PatternFill('solid', fgColor='173B55' if c.row == header else ('F1F5F9' if c.row % 2 == 0 else 'FFFFFF'))
            c.alignment = Alignment(vertical='center', wrap_text=True)
            c.border = border
            if isinstance(c.value, (int, float)):
                c.number_format = '#,##0.##'
        ws.row_dimensions[row[0].row].height = 34 if row[0].row != header else 58
    for i, width in enumerate(widths, 1):
        ws.column_dimensions[openpyxl.utils.get_column_letter(i)].width = width
    ws.freeze_panes = f'D{header + 1}'
    ws.sheet_view.showGridLines = False
    ws.print_title_rows = f'1:{header}'
    ws.print_area = f'A1:{openpyxl.utils.get_column_letter(len(widths))}{end}'
    ws.page_setup.orientation = 'landscape' if landscape else 'portrait'
    ws.page_setup.paperSize = ws.PAPERSIZE_A3 if len(widths) == 33 else ws.PAPERSIZE_A4
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = 0
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.oddFooter.center.text = 'Trang &P / &N'
    ws.oddFooter.right.text = 'AMECC | BTP'


def export_checklist(data, mode='missing', target_sheet=None, assembly_id=None, format='xlsx'):
    assemblies = select_assemblies(data, target_sheet, assembly_id)
    groups = [(a, [p for p in a.get('parts', []) if mode == 'full' or quantities(p)[2] > 0]) for a in assemblies]
    groups = [(a, parts) for a, parts in groups if parts or mode == 'full']
    if format == 'csv':
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(SCHEMA['headers'])
        counter = 0
        for a, parts in groups:
            for p in parts:
                counter += 1
                row = checklist_row(a, p, counter)
                writer.writerow(["'" + v if isinstance(v, str) and v.startswith(('=', '+', '-', '@')) else v for v in row])
        return io.BytesIO(output.getvalue().encode('utf-8-sig'))

    template = openpyxl.load_workbook(ROOT / 'backend/templates/checklist-source.xlsx')
    source = template[SCHEMA['sheet']]
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = 'Checklist BTP'
    for row in source.iter_rows(max_row=12, max_col=33):
        for c in row:
            target = put(ws, c.row, c.column, c.value)
            for attr in ('font', 'fill', 'border', 'alignment', 'protection'):
                setattr(target, attr, copy(getattr(c, attr)))
            target.number_format = c.number_format
        ws.row_dimensions[row[0].row].height = source.row_dimensions[row[0].row].height
    template.close()
    ws.merge_cells('A1:AG2')
    ws.merge_cells('A11:AG11')
    for r in range(4, 8):
        ws.merge_cells(start_row=r, start_column=4, end_row=r, end_column=15)
    put(ws, 4, 4, data.get('project_id', ''))
    put(ws, 5, 4, ', '.join(sorted({p.get('dvg', '') for _, parts in groups for p in parts if p.get('dvg')})))
    put(ws, 6, 4, datetime.now().strftime('%d/%m/%Y %H:%M'))
    put(ws, 9, 1, '2. Checklist tình trạng BTP — ' + ('Chi tiết còn thiếu' if mode == 'missing' else 'Toàn bộ cấu kiện'))
    r, number, parent_rows = 13, 0, []
    for a, parts in groups:
        parent_rows.append(r)
        for c, v in [(1, 'CK'), (2, a.get('dwg', '')), (3, a.get('assembly_no', '')),
                     (4, 'Cấu kiện chính'), (5, a.get('description', '')), (12, a.get('as_qty', 1)),
                     (16, f"Hạng mục: {a.get('sheet', '')} | {len(parts)} chi tiết trong phiếu")]:
            put(ws, r, c, v)
        r += 1
        for p in parts:
            number += 1
            for col, v in enumerate(checklist_row(a, p, number), 1):
                put(ws, r, col, v)
            ws.row_dimensions[r].outlineLevel = 1
            r += 1
    if not groups:
        put(ws, r, 1, 'Không có chi tiết còn thiếu.' if mode == 'missing' else 'Không có dữ liệu.')
        ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=33)
        r += 1
    style_table(ws, 12, r - 1, SCHEMA['widths'])
    ws.sheet_properties.outlinePr.summaryBelow = False
    for row in parent_rows:
        for cell in ws[row]:
            cell.fill = PatternFill('solid', fgColor='DCEAF1')
            cell.font = Font(name='Arial', size=10, bold=True, color='173B55')
    for row in range(13, r):
        if isinstance(ws.cell(row, 32).value, (int, float)) and ws.cell(row, 32).value > 0:
            for col in (32, 33):
                ws.cell(row, col).font = Font(name='Arial', size=10, bold=True, color='B42318')
    if assembly_id and mode == 'full':
        add_receipt_sheet(wb, data, assemblies)
    stream = io.BytesIO()
    wb.save(stream)
    stream.seek(0)
    return stream


def add_receipt_sheet(wb, data, assemblies):
    ws = wb.create_sheet('Tinh trang va ngay nhan')
    ws.append(['PHIẾU TÌNH TRẠNG CẤU KIỆN'])
    ws.merge_cells('A1:J1')
    ws.append([f"Dự án: {data.get('project_id', '')} | Lập phiếu: {datetime.now():%d/%m/%Y %H:%M}"])
    ws.merge_cells('A2:J2')
    headers = ['STT', 'Mã chi tiết / Mã cắt', 'Quy cách', 'DVG', 'Thiết kế', 'Đã nhận', 'Còn thiếu', 'Tình trạng', 'Ngày nhận: số lượng', 'Ghi chú']
    ws.append(headers)
    parents = []
    for a in assemblies:
        if parents:
            ws.row_breaks.append(Break(id=ws.max_row))
        row = ws.max_row + 1
        parents.append(row)
        put(ws, row, 1, f"Cấu kiện chính: {a.get('assembly_no', '')} | Bản vẽ: {a.get('dwg', '')} | Hạng mục: {a.get('sheet', '')} | Số bộ: {a.get('as_qty', 1)}")
        ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=10)
        for i, p in enumerate(a.get('parts', []), 1):
            total, received, missing = quantities(p)
            values = [i, p.get('part_cut') or p.get('part_no', ''), p.get('size', ''), p.get('dvg', ''), total, received, missing,
                      'Còn thiếu' if missing > 0 else 'Đã đủ', receipt_text(p), p.get('ghi_chu', '')]
            row = ws.max_row + 1
            for c, v in enumerate(values, 1):
                put(ws, row, c, v)
    style_table(ws, 3, ws.max_row, [6, 34, 20, 10, 11, 11, 11, 13, 54, 24])
    for row in range(4, ws.max_row + 1):
        text = str(ws.cell(row, 9).value or '')
        ws.row_dimensions[row].height = max(38, 15 * (1 + len(text) // 48))
    for row in parents:
        ws.cell(row, 1).font = Font(name='Arial', size=11, bold=True, color='173B55')
