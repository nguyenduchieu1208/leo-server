/* Shared search, checklist and print helpers for server and static deployments. */
const AssemblyReports = (() => {
    const text = value => String(value ?? '');
    const norm = value => text(value).trim().toLocaleLowerCase('vi');
    const html = value => text(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
    const number = value => Number(value || 0).toLocaleString('vi-VN', {maximumFractionDigits: 3});
    const codes = p => [p.part_no, p.part_cut, p.display_name];

    function search(assemblies, query) {
        const q = norm(query);
        const result = new Map();
        if (!q) return result;
        const exact = assemblies.some(a => norm(a.assembly_no) === q || (a.parts || []).some(p => codes(p).some(c => norm(c) === q)));
        const matches = values => values.some(value => exact ? norm(value) === q : norm(value).includes(q));
        for (const a of assemblies) {
            const parent = matches(exact ? [a.assembly_no] : [a.assembly_no, a.dwg, a.size, a.description]);
            const parts = (a.parts || []).filter(p => matches(exact ? codes(p) : [...codes(p), p.size, p.material, p.description, p.ghi_chu]));
            if (parent || parts.length) result.set(a.id, {parent, parts});
        }
        return result;
    }

    function quantities(p) {
        const total = Number(p.tqty ?? p.total_qty ?? 0);
        const received = Number(p.da_nhan || 0);
        const missing = Number(p.con_thieu ?? Math.max(0, total - received));
        return {total, received, missing};
    }

    function dateKey(value) {
        const match = text(value).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
        return match ? `${match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}` : text(value);
    }

    function receipts(p) {
        const entries = Object.entries(p.dates_received || {}).sort((a, b) => dateKey(a[0]).localeCompare(dateKey(b[0])));
        const dated = entries.reduce((sum, [, qty]) => sum + Number(qty || 0), 0);
        const received = quantities(p).received;
        const warning = Math.abs(dated - received) > 0.001
            ? `Cần đối chiếu: tổng theo ngày ${number(dated)}, đã nhận ${number(received)}.` : '';
        return {entries, warning, text: (entries.map(([date, qty]) => `${date}: ${qty}`).join('; ') || 'Chưa có ngày nhận') + (warning ? ` | ${warning}` : '')};
    }

    let schemaPromise;
    function schema() {
        if (!schemaPromise) schemaPromise = fetch('report-schema.json?v=5.0.0').then(r => {
            if (!r.ok) throw new Error('Không tải được mẫu checklist. Vui lòng thử lại.');
            return r.json();
        }).catch(e => { schemaPromise = null; throw e; });
        return schemaPromise;
    }

    function checklistRow(a, p, index, spec) {
        const {total, received, missing} = quantities(p);
        const weight = Number(p.uweight || 0);
        const round = n => Math.round((n + Number.EPSILON) * 100) / 100;
        return [index, a.dwg || '', a.assembly_no || '', p.category || '', p.description || '', p.part_no || '',
            p.part_cut || '', p.size || '', p.length ?? '', p.material || '', p.qty ?? '', p.set ?? a.as_qty ?? 1,
            total, weight, p.tweight ?? total * weight, p.ghi_chu || p.remark || '',
            ...spec.process_keys.map(key => p[key] ?? (key === 'cutting_no' ? p.shape_analysis?.cutting_no : '') ?? ''),
            p.chung_loai || '', p.dvg || '', received, round(received * weight), missing, round(missing * weight)];
    }

    function downloadBlob(blob, filename) {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function styledSheet(rows, headerRow, widths, parentRows = []) {
        const ws = XLSX.utils.aoa_to_sheet(rows);
        const border = {style:'thin', color:{rgb:'CBD5E1'}};
        const parents = new Set(parentRows);
        rows.forEach((row, r) => {
            for (let c = 0; c < widths.length; c++) {
                const address = XLSX.utils.encode_cell({r, c});
                const cell = ws[address] || (ws[address] = {t:'s', v:''});
                const header = r === headerRow;
                cell.s = {font:{name:'Arial', sz:10, bold:header || parents.has(r), color:{rgb:header ? 'FFFFFF' : '172D45'}},
                    fill:{fgColor:{rgb:header ? '173B55' : parents.has(r) ? 'DCEAF1' : r % 2 ? 'F1F5F9' : 'FFFFFF'}},
                    alignment:{vertical:'center', wrapText:true}, border:{top:border,bottom:border,left:border,right:border}};
                if (cell.t === 'n') cell.z = '#,##0.##';
                if (c >= 31 && Number(cell.v) > 0) cell.s.font = {...cell.s.font, color:{rgb:'B42318'}, bold:true};
            }
        });
        ws['!cols'] = widths.map(wch => ({wch}));
        ws['!rows'] = rows.map((row, r) => ({hpt:r === headerRow ? 60 : 36}));
        ws['!margins'] = {left:0.25, right:0.25, top:0.4, bottom:0.4, header:0.2, footer:0.2};
        ws['!ref'] = XLSX.utils.encode_range({s:{r:0,c:0},e:{r:rows.length-1,c:widths.length-1}});
        return ws;
    }

    async function exportFile({assemblies, mode='missing', format='xlsx', includeReceipts=false}) {
        try {
            if (!state.projectData) throw new Error('Vui lòng chọn dự án trước khi xuất file.');
            const spec = await schema();
            const selected = assemblies || (state.projectData.assemblies || []).filter(a => state.selectedSheet === 'all' || a.sheet === state.selectedSheet);
            const groups = selected.map(a => ({a, parts:(a.parts || []).filter(p => mode === 'full' || quantities(p).missing > 0)}))
                .filter(g => g.parts.length || mode === 'full');
            if (!groups.length) throw new Error(mode === 'missing' ? 'Không có chi tiết còn thiếu trong phạm vi này.' : 'Không có cấu kiện để xuất.');
            const suffix = assemblies?.length === 1 ? assemblies[0].assembly_no : (state.selectedSheet === 'all' ? 'Tat_ca_hang_muc' : state.selectedSheet);
            const filename = `${mode === 'missing' ? 'BTP_ConThieu' : 'BTP_CauKien'}_${state.projectData.project_id}_${suffix}`.replace(/[\\/:*?"<>|]/g, '_');
            // Native server export preserves Excel print area, page setup and panes.
            if (!state.isStaticMode && (!assemblies || assemblies.length === 1)) {
                const params = new URLSearchParams({file_path:document.getElementById('select-project').value,mode,format,layout:'checklist'});
                if (assemblies?.length === 1) params.set('assembly_id',assemblies[0].id);
                else if (state.selectedSheet !== 'all') params.set('target_sheet',state.selectedSheet);
                const response = await fetch(`/api/export-excel?${params}`);
                if (!response.ok) {
                    const problem = await response.json().catch(() => ({}));
                    throw new Error(problem.detail || 'Máy chủ không thể tạo file. Vui lòng thử lại.');
                }
                downloadBlob(await response.blob(), filename + '.' + format);
                return;
            }
            let index = 0;
            if (format === 'csv') {
                const rows = [spec.headers, ...groups.flatMap(({a, parts}) => parts.map(p => checklistRow(a, p, ++index, spec)))];
                const csv = rows.map(row => row.map(v => {
                    let value = text(v);
                    if (typeof v === 'string' && /^[=+@-]/.test(value)) value = "'" + value;
                    return `"${value.replace(/"/g, '""')}"`;
                }).join(',')).join('\r\n');
                downloadBlob(new Blob(['\uFEFF', csv], {type:'text/csv;charset=utf-8'}), filename + '.csv');
                return;
            }
            if (typeof XLSX === 'undefined') throw new Error('Chưa tải được thư viện Excel. Vui lòng kiểm tra kết nối và thử lại.');
            const rows = [['CHECKLIST TRẠNG THÁI BÁN THÀNH PHẨM'], [], ['1. Thông tin chung:'],
                ['', 'Dự án:', '', state.projectData.project_id], ['', 'Đơn vị Gia công:', '', [...new Set(groups.flatMap(g => g.parts.map(p => p.dvg).filter(Boolean)))].join(', ')],
                ['', 'Ngày kiểm tra:', '', new Date().toLocaleString('vi-VN')], ['', 'Người kết nối:'], [],
                [`2. Checklist tình trạng BTP — ${mode === 'missing' ? 'Chi tiết còn thiếu' : 'Toàn bộ cấu kiện'}`], [], ['BOM'], spec.headers];
            const parentRows = [];
            groups.forEach(({a, parts}) => {
                parentRows.push(rows.length);
                const parent = Array(33).fill('');
                Object.assign(parent, {0:'CK',1:a.dwg || '',2:a.assembly_no || '',3:'Cấu kiện chính',4:a.description || '',11:a.as_qty ?? 1,15:`Hạng mục: ${a.sheet} | ${parts.length} chi tiết trong phiếu`});
                rows.push(parent);
                parts.forEach(p => rows.push(checklistRow(a, p, ++index, spec)));
            });
            const ws = styledSheet(rows, 11, spec.widths, parentRows);
            ws.A1.s = {font:{name:'Arial',sz:20,bold:true,color:{rgb:'173B55'}},alignment:{vertical:'center'}};
            for (const address of ['A3','A9','A11']) ws[address].s.font = {name:'Arial',sz:12,bold:true,color:{rgb:'173B55'}};
            ws['!merges'] = ['A1:AG2', 'A11:AG11', 'D4:O4', 'D5:O5', 'D6:O6', 'D7:O7'].map(r => XLSX.utils.decode_range(r));
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, 'Checklist BTP');
            if (includeReceipts) {
                const detail = [['PHIẾU TÌNH TRẠNG CẤU KIỆN'], [`Dự án: ${state.projectData.project_id} | Lập phiếu: ${new Date().toLocaleString('vi-VN')}`],
                    ['STT','Mã chi tiết / Mã cắt','Quy cách','DVG','Thiết kế','Đã nhận','Còn thiếu','Tình trạng','Ngày nhận: số lượng','Ghi chú']];
                const parents = [];
                selected.forEach(a => {
                    parents.push(detail.length);
                    detail.push([`Cấu kiện chính: ${a.assembly_no} | Bản vẽ: ${a.dwg} | Hạng mục: ${a.sheet} | Số bộ: ${a.as_qty ?? 1}`]);
                    (a.parts || []).forEach((p, i) => {
                        const q = quantities(p);
                        detail.push([i+1,p.part_cut || p.part_no,p.size,p.dvg,q.total,q.received,q.missing,q.missing > 0 ? 'Còn thiếu' : 'Đã đủ',receipts(p).text,p.ghi_chu || '']);
                    });
                });
                const ds = styledSheet(detail, 2, [6,34,20,10,11,11,11,13,54,24], parents);
                ds['!merges'] = [0,1,...parents].map(r => ({s:{r,c:0},e:{r,c:9}}));
                ds['!rows'] = detail.map((row,r) => ({hpt:r === 2 ? 40 : Math.max(38, 15 * (1 + Math.floor(text(row[8]).length / 48)))}));
                XLSX.utils.book_append_sheet(wb, ds, 'Tinh trang va ngay nhan');
            }
            XLSX.writeFile(wb, filename + '.xlsx');
        } catch (error) { alert(error.message || 'Không thể xuất file. Vui lòng thử lại.'); }
    }

    function reportHtml(a) {
        const parts = a.parts || [];
        const totals = parts.reduce((acc, p) => {const q = quantities(p); for (const key of Object.keys(acc)) acc[key] += q[key]; return acc;}, {total:0,received:0,missing:0});
        return `<article class="assembly-print-sheet">
            <div class="print-brand">AMECC <span>THEO DÕI BÁN THÀNH PHẨM</span></div>
            <h2>Phiếu tình trạng cấu kiện</h2><h3>${html(a.assembly_no)}</h3>
            <div class="print-meta"><span>Dự án: <b>${html(state.projectData.project_id)}</b></span><span>Hạng mục: <b>${html(a.sheet)}</b></span><span>Bản vẽ: <b>${html(a.dwg || '—')}</b></span><span>Số bộ cấu kiện chính: <b>${number(a.as_qty ?? 1)}</b></span><span>Lập phiếu: ${html(new Date().toLocaleString('vi-VN'))}</span></div>
            <div class="print-totals"><span>${parts.length} mã chi tiết</span><span>Thiết kế <b>${number(totals.total)}</b></span><span>Đã nhận <b>${number(totals.received)}</b></span><span>Còn thiếu <b>${number(totals.missing)}</b></span></div>
            <p class="print-caption">Toàn bộ chi tiết thuộc cấu kiện chính. Số lượng và lịch sử nhận theo dữ liệu hiện có.</p>
            <table><thead><tr><th>STT</th><th>Mã chi tiết / Mã cắt</th><th>Quy cách / Vật liệu</th><th>DVG</th><th>Thiết kế</th><th>Đã nhận</th><th>Còn thiếu</th><th>Ngày nhận · Số lượng</th><th>Tình trạng / Ghi chú</th></tr></thead><tbody>
            ${parts.map((p,i) => {const q = quantities(p); const history = receipts(p); return `<tr><td>${i+1}</td><td><b>${html(p.part_cut || p.part_no)}</b>${p.part_cut && p.part_no !== p.part_cut ? `<small>${html(p.part_no)}</small>` : ''}</td><td>${html(p.size)}<small>${html(p.material)}${p.length ? ` · ${number(p.length)} mm` : ''}</small></td><td>${html(p.dvg)}</td><td class="num">${number(q.total)}</td><td class="num">${number(q.received)}</td><td class="num ${q.missing > 0 ? 'missing' : ''}">${number(q.missing)}</td><td>${history.entries.map(([d,n]) => `<div class="receipt-line"><span>${html(d)}</span><b>${number(n)}</b></div>`).join('') || 'Chưa có ngày nhận'}${history.warning ? `<small class="receipt-warning">${html(history.warning)}</small>` : ''}</td><td><b class="${q.missing > 0 ? 'missing' : 'complete'}">${q.missing > 0 ? (q.received > 0 ? 'Nhận một phần' : 'Chưa nhận') : 'Đã đủ'}</b><small>${html(p.ghi_chu || p.remark || '')}</small></td></tr>`;}).join('') || '<tr><td colspan="9">Cấu kiện chưa có chi tiết.</td></tr>'}
            </tbody></table><div class="print-signatures"><span>Người lập phiếu<br><small>(Ký, ghi rõ họ tên)</small></span><span>Đơn vị giao<br><small>(Ký, ghi rõ họ tên)</small></span><span>Đơn vị nhận<br><small>(Ký, ghi rõ họ tên)</small></span></div>
            </article>`;
    }

    let previewAssemblies = [];
    function preview(assemblies) {
        if (!assemblies?.length) { alert('Không có cấu kiện để in.'); return; }
        previewAssemblies = assemblies;
        let dialog = document.getElementById('assembly-report-dialog');
        if (!dialog) {
            dialog = document.createElement('dialog');
            dialog.id = 'assembly-report-dialog';
            dialog.setAttribute('aria-labelledby','report-dialog-title');
            dialog.innerHTML = `<div class="report-toolbar"><div><h2 id="report-dialog-title">Xem trước phiếu cấu kiện</h2><p id="report-scope"></p></div><div class="report-toolbar-actions"><button type="button" data-report="xlsx">Xuất Excel + ngày nhận</button><button type="button" data-report="missing">List thiếu A–AG</button><button type="button" data-report="print" class="report-primary">In / Lưu PDF</button><button type="button" data-report="close" aria-label="Đóng phiếu">Đóng</button></div></div><div id="assembly-report-pages"></div>`;
            document.body.appendChild(dialog);
            dialog.addEventListener('click', e => {
                const action = e.target.closest('[data-report]')?.dataset.report;
                if (action === 'close') dialog.close();
                if (action === 'print') window.print();
                if (action === 'xlsx') exportFile({assemblies:previewAssemblies,mode:'full',includeReceipts:true});
                if (action === 'missing') exportFile({assemblies:previewAssemblies,mode:'missing'});
            });
        }
        document.getElementById('report-scope').textContent = `${assemblies.length} cấu kiện chính · Mỗi cấu kiện bắt đầu ở trang riêng · A4 ngang`;
        document.getElementById('assembly-report-pages').innerHTML = assemblies.map(reportHtml).join('');
        if (!dialog.open) dialog.showModal();
    }
    return {search,quantities,receipts,checklistRow,exportFile,preview,reportHtml};
})();
if (typeof module !== 'undefined') module.exports = AssemblyReports;
