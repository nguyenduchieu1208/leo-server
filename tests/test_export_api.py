import io
import unittest
from pathlib import Path
from unittest.mock import patch

import openpyxl
from fastapi.testclient import TestClient
from server.app import app
from test_checklist_export import fixture


class ExportApiTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.params = {'file_path': str(Path('Data/A320PL.xlsx').resolve())}

    def test_exact_assembly_and_print_ready_workbook(self):
        with patch('server.app.get_cached_project', return_value=fixture()):
            response = self.client.get('/api/export-excel', params={**self.params, 'mode':'full', 'assembly_id':'sheet1_A_1'})
        self.assertEqual(response.status_code, 200)
        wb = openpyxl.load_workbook(io.BytesIO(response.content))
        self.assertEqual(len(wb.worksheets), 2)
        self.assertEqual(wb.active.max_column, 33)
        self.assertEqual(wb.worksheets[1].page_setup.orientation, 'landscape')

    def test_missing_and_invalid_id(self):
        with patch('server.app.get_cached_project', return_value=fixture()):
            response = self.client.get('/api/export-excel', params={**self.params, 'assembly_id':'absent'})
            self.assertEqual(response.status_code, 404)
            response = self.client.get('/api/export-excel', params={**self.params, 'assembly_id':'sheet1_A_1'})
            wb = openpyxl.load_workbook(io.BytesIO(response.content))
            self.assertEqual(len(wb.worksheets), 1)
            self.assertEqual(wb.active.max_row, 14)

    def test_invalid_options_and_selected_file(self):
        response = self.client.get('/api/export-excel', params={**self.params, 'mode':'unknown'})
        self.assertEqual(response.status_code, 400)
        response = self.client.get('/api/export-excel', params={'project_id':'does-not-exist'})
        self.assertEqual(response.status_code, 404)

    def test_shared_report_assets_are_served(self):
        for path in ('/assembly-reports.js', '/report-schema.json'):
            self.assertEqual(self.client.get(path).status_code, 200)


if __name__ == '__main__':
    unittest.main()
