import io
import unittest
from copy import deepcopy

import openpyxl

from backend.checklist_export import SCHEMA, checklist_row, export_checklist, receipt_text, select_assemblies


def fixture():
    return {'project_id': 'TEST', 'assemblies': [
        {'id': 'sheet1_A_1', 'sheet': 'Sheet1', 'assembly_no': 'CK-01', 'dwg': 'DWG-01', 'as_qty': 2,
         'parts': [
             {'part_no': 'P-01', 'part_cut': 'CUT-01', 'tqty': 10, 'qty': 5, 'da_nhan': 6, 'con_thieu': 4,
              'uweight': 2.5, 'dvg': 'MCC', 'dates_received': {'02/12/2026': 2, '30/11/2026': 4}, 'drilling': 'X'},
             {'part_no': 'P-02', 'tqty': 2, 'da_nhan': 3, 'con_thieu': 0, 'uweight': 1, 'dates_received': {}},
         ]},
        {'id': 'sheet10_A_1', 'sheet': 'Sheet10', 'assembly_no': 'CK-01', 'parts': [
            {'part_no': '=NOT_A_FORMULA', 'tqty': 1, 'da_nhan': 0, 'con_thieu': 1}]}]}


class ChecklistTests(unittest.TestCase):
    def test_33_columns_mapping_and_received_weight(self):
        a = fixture()['assemblies'][0]
        row = checklist_row(a, a['parts'][0], 1)
        self.assertEqual(len(row), 33)
        self.assertEqual(row[16], 'X')
        self.assertEqual(row[29:], [6, 15, 4, 10])
        self.assertEqual(checklist_row(a, a['parts'][1], 2)[30], 3)

    def test_missing_export_preserves_parent_and_exact_sheet(self):
        data = fixture()
        before = deepcopy(data)
        wb = openpyxl.load_workbook(export_checklist(data, target_sheet='Sheet1'))
        ws = wb.active
        self.assertEqual(ws.max_column, 33)
        self.assertEqual([c.value for c in ws[12]], SCHEMA['headers'])
        self.assertEqual(ws['D13'].value, 'Cấu kiện chính')
        self.assertEqual(ws['F14'].value, 'P-01')
        self.assertEqual(ws.max_row, 14)
        self.assertEqual(ws['AF14'].value, 4)
        self.assertEqual(ws['AG14'].value, 10)
        self.assertEqual(ws.page_setup.orientation, 'landscape')
        self.assertEqual(ws.freeze_panes, 'D13')
        self.assertIn('$AG$14', str(ws.print_area))
        self.assertEqual(data, before)

    def test_assembly_export_has_full_history_and_keeps_text_safe(self):
        data = fixture()
        wb = openpyxl.load_workbook(export_checklist(data, mode='full', assembly_id='sheet1_A_1'))
        self.assertEqual(len(wb.worksheets), 2)
        detail = wb.worksheets[1]
        self.assertIn('30/11/2026: 4; 02/12/2026: 2', detail['I5'].value)
        self.assertIn('Cần đối chiếu', detail['I6'].value)
        wb2 = openpyxl.load_workbook(export_checklist(data, mode='full', assembly_id='sheet10_A_1'))
        self.assertEqual(wb2.active['F14'].data_type, 's')
        self.assertEqual(wb2.active['F14'].value, '=NOT_A_FORMULA')

    def test_empty_missing_and_csv(self):
        wb = openpyxl.load_workbook(export_checklist(fixture(), target_sheet='Nothing'))
        self.assertEqual(wb.active['A13'].value, 'Không có chi tiết còn thiếu.')
        result = export_checklist(fixture(), target_sheet='Sheet1', format='csv').getvalue()
        self.assertTrue(result.startswith(b'\xef\xbb\xbf'))
        import csv
        rows = list(csv.reader(io.StringIO(result.decode('utf-8-sig'))))
        self.assertEqual(len(rows), 2)
        self.assertEqual(len(rows[1]), 33)

    def test_duplicate_assembly_codes_select_by_stable_id(self):
        self.assertEqual(len(select_assemblies(fixture(), assembly_id='sheet1_A_1')), 1)
        self.assertEqual(select_assemblies(fixture(), 'Sheet10', 'sheet1_A_1'), [])

    def test_history_discrepancies_are_not_silently_reallocated(self):
        p = {'da_nhan': 3, 'dates_received': {'01/12/2026': 7}}
        self.assertIn('01/12/2026: 7', receipt_text(p))
        self.assertIn('tổng theo ngày 7, đã nhận 3', receipt_text(p))


if __name__ == '__main__':
    unittest.main()
