import fs from "node:fs/promises";
import { Workbook, SpreadsheetFile } from "@oai/artifact-tool";

const outputDir="D:/Tool/Server_Leo_Nguyen/Data/outputs/01a1c0c1-0f11-75a1-968a-6810cefc2897";
const outputPath=outputDir+"/Mau_Excel_quan_ly_bien_ban_ban_giao.xlsx";
const font="Helvetica Neue";
const dark="#1F4E78",accent="#2F75B5",pale="#D9EAF7",inputFill="#FFF2CC",line="#B7C9D6",ink="#243447",white="#FFFFFF",light="#F4F7F9";
const statuses=["Đang chuẩn bị","Chờ ký","Đã bàn giao","Hoàn tất","Hủy"];
const units=["CT","Bộ","Cái","Kg","Tấn","Mét","Lô","Khác"];
const workbook=Workbook.create();
const dashboard=workbook.worksheets.add("Tổng hợp");
const log=workbook.worksheets.add("Theo dõi BBBG");
const form=workbook.worksheets.add("Biên bản");
const lists=workbook.worksheets.add("Danh mục");
for(const sheet of [dashboard,log,form,lists]) sheet.showGridLines=false;

function title(sheet,title,lastCol,subtitle){
  sheet.mergeCells(`B2:${lastCol}2`);
  sheet.getRange("B2").values=[[title]];
  sheet.getRange(`B2:${lastCol}2`).format={font:{name:font,size:16,bold:true,color:dark},verticalAlignment:"center"};
  sheet.getRange(`B2:${lastCol}2`).format.borders={bottom:{style:"medium",color:accent}};
  sheet.mergeCells(`B3:${lastCol}3`);
  sheet.getRange("B3").values=[[subtitle]];
  sheet.getRange(`B3:${lastCol}3`).format={font:{name:font,size:10,color:"#526779"},verticalAlignment:"center",wrapText:true};
  sheet.getRange("A:A").format.columnWidth=2.83203125;
  sheet.getRange("1:1").format.rowHeight=10;
  sheet.getRange("2:2").format.rowHeight=30;
  sheet.getRange("3:3").format.rowHeight=26;
}
function head(sheet,range){
  sheet.getRange(range).format={fill:dark,font:{name:font,size:10,bold:true,color:white},horizontalAlignment:"center",verticalAlignment:"center",wrapText:true};
  sheet.getRange(range).format.borders={insideVertical:{style:"thin",color:white},bottom:{style:"thin",color:white}};
}
function inputCell(sheet,range,numberFormat="@"){
  const r=sheet.getRange(range);
  r.format={fill:inputFill,font:{name:font,size:10,color:ink},verticalAlignment:"center",wrapText:true};
  r.format.borders={bottom:{style:"thin",color:line}};
  r.format.numberFormat=numberFormat;
}
function label(sheet,range){
  sheet.getRange(range).format={font:{name:font,size:10,bold:true,color:dark},verticalAlignment:"center",wrapText:true};
}
function section(sheet,range,text){
  sheet.mergeCells(range);
  sheet.getRange(range.split(":")[0]).values=[[text]];
  sheet.getRange(range).format={fill:dark,font:{name:font,size:10,bold:true,color:white},verticalAlignment:"center"};
  sheet.getRange(range).format.borders={preset:"outside",style:"thin",color:dark};
}
function dashboardCard(range,labelText,formula){
  const [labelRange,valueRange]=range;
  dashboard.mergeCells(labelRange);dashboard.mergeCells(valueRange);
  dashboard.getRange(labelRange.split(":")[0]).values=[[labelText]];
  dashboard.getRange(valueRange.split(":")[0]).formulas=[[formula]];
  dashboard.getRange(labelRange).format={fill:pale,font:{name:font,size:9,bold:true,color:dark},horizontalAlignment:"center",verticalAlignment:"center",wrapText:true};
  dashboard.getRange(valueRange).format={fill:light,font:{name:font,size:17,bold:true,color:dark},horizontalAlignment:"center",verticalAlignment:"center"};
  dashboard.getRange(labelRange).format.borders={preset:"outside",style:"thin",color:line};
  dashboard.getRange(valueRange).format.borders={preset:"outside",style:"thin",color:line};
}

// Dashboard: live counts and a status chart driven by the handover register.
title(dashboard,"TỔNG HỢP BIÊN BẢN BÀN GIAO","K","Tự cập nhật theo sheet Theo dõi BBBG. Thêm mỗi biên bản thành một dòng để biểu đồ và số liệu thay đổi.");
dashboardCard(["B5:C5","B6:C7"],"TỔNG YÊU CẦU",`=COUNTIF('Theo dõi BBBG'!$D$9:$D$508,"<>")`);
dashboardCard(["D5:E5","D6:E7"],"ĐANG CHUẨN BỊ",`=COUNTIF('Theo dõi BBBG'!$M$9:$M$508,"Đang chuẩn bị")`);
dashboardCard(["F5:G5","F6:G7"],"CHỜ KÝ",`=COUNTIF('Theo dõi BBBG'!$M$9:$M$508,"Chờ ký")`);
dashboardCard(["H5:I5","H6:I7"],"ĐÃ BÀN GIAO",`=COUNTIF('Theo dõi BBBG'!$M$9:$M$508,"Đã bàn giao")`);
dashboardCard(["J5:K5","J6:K7"],"HOÀN TẤT",`=COUNTIF('Theo dõi BBBG'!$M$9:$M$508,"Hoàn tất")`);
dashboard.getRange("B9:C9").values=[["Tình trạng","Số biên bản"]];head(dashboard,"B9:C9");
dashboard.getRange("B10:B14").values=statuses.map(s=>[s]);
dashboard.getRange("C10:C14").formulas=statuses.map(s=>[`=COUNTIF('Theo dõi BBBG'!$M$9:$M$508,"${s}")`]);
dashboard.getRange("B10:C14").format={font:{name:font,size:10,color:ink},verticalAlignment:"center"};
dashboard.getRange("B10:C14").format.borders={insideHorizontal:{style:"thin",color:"#DCE5EA"}};
dashboard.getRange("C10:C14").format.horizontalAlignment="center";
dashboard.getRange("10:14").format.rowHeight=14;
const statusChart=dashboard.charts.add("doughnut",dashboard.getRange("B9:C14"));
statusChart.setPosition("E9","K25");
statusChart.title="Tình trạng biên bản";
statusChart.titleTextStyle.fontSize=14;
statusChart.titleTextStyle.typeface=font;
statusChart.legend={position:"bottom",textStyle:{typeface:font,fontSize:10}};
dashboard.getRange("B17:C17").merge();dashboard.getRange("B17").values=[["Cách dùng nhanh"]];
dashboard.getRange("B17:C17").format={fill:pale,font:{name:font,size:10,bold:true,color:dark},verticalAlignment:"center"};
dashboard.getRange("B18:C21").merge();
dashboard.getRange("B18").values=[["1. Điền mẫu ở sheet Biên bản.\n2. In/ký biên bản.\n3. Ghi một dòng ở Theo dõi BBBG để quản lý số phát hành, AFI, số lượng và tình trạng."]];
dashboard.getRange("B18:C21").format={fill:light,font:{name:font,size:10,color:ink},verticalAlignment:"center",wrapText:true};
dashboard.getRange("B:B").format.columnWidth=24;dashboard.getRange("C:C").format.columnWidth=18;
for(const c of ["D","E","F","G","H","I","J","K"])dashboard.getRange(`${c}:${c}`).format.columnWidth=14;
dashboard.getRange("5:7").format.rowHeight=25;
dashboard.getRange("9:9").format.rowHeight=30;
dashboard.freezePanes.freezeRows(3);

// One row per handover, mirroring the reference's issue-status register.
const first=9,last=508;
title(log,"THEO DÕI TÌNH TRẠNG BBBG","O","Mỗi dòng là một biên bản. Nhập trực tiếp dự án, Request/AFI, shipment và số BBBG; chọn tình trạng ở cột M.");
const headers=["No.","Ngày ban hành","Dự án","Số Request / AFI","Group / Shipment","Hạng mục","Số BBBG","Link PDF / hồ sơ","Số bản phát hành","Số chi tiết","Ngày bàn giao","SL bàn giao","Tình trạng","Người phụ trách","Ghi chú"];
log.getRange("A8:O8").values=[headers];head(log,"A8:O8");log.getRange("8:8").format.rowHeight=36;
log.getRange(`A${first}:O${last}`).format={font:{name:font,size:10,color:ink},verticalAlignment:"center",wrapText:true};
log.getRange(`A${first}:O${last}`).format.borders={insideHorizontal:{style:"thin",color:"#E1E7EB"}};
for(const range of [`A${first}:A${last}`,`C${first}:J${last}`,`N${first}:O${last}`])inputCell(log,range);
inputCell(log,`B${first}:B${last}`,"dd/mm/yyyy");inputCell(log,`K${first}:K${last}`,"dd/mm/yyyy");
inputCell(log,`I${first}:J${last}`,"0");inputCell(log,`L${first}:L${last}`,"#,##0.##");inputCell(log,`M${first}:M${last}`);
log.getRange(`I${first}:J${last}`).dataValidation={rule:{type:"whole",operator:"between",formula1:0,formula2:100000}};
log.getRange(`L${first}:L${last}`).dataValidation={rule:{type:"decimal",operator:"between",formula1:0,formula2:100000000}};
for(const c of [`B${first}:B${last}`,`K${first}:K${last}`])log.getRange(c).dataValidation={rule:{type:"date",operator:"between",formula1:"=DATE(2000,1,1)",formula2:"=DATE(2100,12,31)"}};
log.getRange(`M${first}:M${last}`).dataValidation={rule:{type:"list",values:statuses}};
for(const [status,fill,color] of [["Đang chuẩn bị","#FCE8E6","#B91C1C"],["Chờ ký","#FFF2CC","#7F6000"],["Đã bàn giao","#DDEBF7","#1155CC"],["Hoàn tất","#E2F0D9","#38761D"],["Hủy","#E7E6E6","#595959"]]){
  log.getRange(`M${first}:M${last}`).conditionalFormats.add("containsText",{text:status,format:{fill,font:{color,bold:true}}});
}
[8,15,16,22,20,21,18,32,16,14,16,15,18,20,32].forEach((w,i)=>log.getRange(`${String.fromCharCode(65+i)}:${String.fromCharCode(65+i)}`).format.columnWidth=w);
log.freezePanes.freezeRows(8);
log.tables.add(`A8:O${last}`,true,"BBBGTracker").showFilterButton=true;

// Printable form modeled on the BBBG-Paint-Galv handover document.
title(form,"BIÊN BẢN BÀN GIAO SẢN PHẨM","K","Điền thông tin chung và các dòng sản phẩm, sau đó in và ký biên bản.");
form.mergeCells("B4:C4");form.mergeCells("D4:E4");form.mergeCells("F4:G4");form.mergeCells("H4:K4");
form.getRange("B4").values=[["Thời gian"]];form.getRange("F4").values=[["Địa điểm"]];label(form,"B4:C4");label(form,"F4:G4");inputCell(form,"D4:E4","dd/mm/yyyy");inputCell(form,"H4:K4");
form.getRange("D4").dataValidation={rule:{type:"date",operator:"between",formula1:"=DATE(2000,1,1)",formula2:"=DATE(2100,12,31)"}};
const fieldRows=[
  [5,"Người giao","Đơn vị giao"],[6,"Người nhận","Đơn vị nhận"],
  [7,"Dự án","Số AFI / Request"],[8,"Group / Shipment","Hạng mục"],
  [9,"Ngày nghiệm thu","Số biên bản"]
];
for(const [r,left,right] of fieldRows){
  form.mergeCells(`B${r}:C${r}`);form.mergeCells(`D${r}:E${r}`);form.mergeCells(`F${r}:G${r}`);form.mergeCells(`H${r}:K${r}`);
  form.getRange(`B${r}`).values=[[left]];form.getRange(`F${r}`).values=[[right]];
  label(form,`B${r}:C${r}`);label(form,`F${r}:G${r}`);inputCell(form,`D${r}:E${r}`);inputCell(form,`H${r}:K${r}`);
}
inputCell(form,"D9:E9","dd/mm/yyyy");
form.getRange("D9").dataValidation={rule:{type:"date",operator:"between",formula1:"=DATE(2000,1,1)",formula2:"=DATE(2100,12,31)"}};
form.mergeCells("B10:C10");form.mergeCells("D10:K10");form.getRange("B10").values=[["Nội dung công việc"]];label(form,"B10:C10");inputCell(form,"D10:K10");form.getRange("10:10").format.rowHeight=34;
section(form,"B12:K12","CHI TIẾT SẢN PHẨM BÀN GIAO");form.getRange("12:12").format.rowHeight=23;
const itemHeaders=["STT","Tên bản vẽ","Tên chi tiết","Đơn vị","SL bàn giao","SL nhận","Khối lượng (kg)","Hạng mục","Số AFI","Ghi chú"];
form.getRange("B13:K13").values=[itemHeaders];head(form,"B13:K13");form.getRange("13:13").format.rowHeight=34;
const itemRows=Array.from({length:12},(_,i)=>[i+1,null,null,null,null,null,null,null,null,null]);
form.getRange("B14:K25").values=itemRows;
form.getRange("B14:K25").format={font:{name:font,size:9,color:ink},verticalAlignment:"center",wrapText:true};
form.getRange("B14:B25").format={font:{name:font,size:9,color:"#71808C"},horizontalAlignment:"center",verticalAlignment:"center"};
inputCell(form,"C14:K25");
inputCell(form,"F14:G25","#,##0.##");inputCell(form,"H14:H25","#,##0.000");
form.getRange("E14:E25").dataValidation={rule:{type:"list",values:units}};
for(const range of ["F14:G25","H14:H25"])form.getRange(range).dataValidation={rule:{type:"decimal",operator:"between",formula1:0,formula2:100000000}};
form.getRange("B26:E26").merge();form.getRange("B26").values=[["TỔNG CỘNG"]];
form.getRange("F26").formulas=[["=SUM(F14:F25)"]];form.getRange("G26").formulas=[["=SUM(G14:G25)"]];form.getRange("H26").formulas=[["=SUM(H14:H25)"]];
form.getRange("B26:K26").format={fill:pale,font:{name:font,size:9,bold:true,color:dark},verticalAlignment:"center",wrapText:true};
form.getRange("F26:H26").format.numberFormat="#,##0.###";form.getRange("F26:H26").format.horizontalAlignment="center";
form.getRange("B26:K26").format.borders={preset:"outside",style:"thin",color:line};
form.mergeCells("B28:K28");form.getRange("B28").values=[["Hai bên cùng kiểm tra và xác nhận số lượng, khối lượng sản phẩm nêu trên."]];
form.getRange("B28:K28").format={font:{name:font,size:10,color:ink},horizontalAlignment:"center",verticalAlignment:"center",wrapText:true};
form.mergeCells("B30:F30");form.mergeCells("G30:K30");form.getRange("B30").values=[["ĐẠI DIỆN BÊN GIAO"]];form.getRange("G30").values=[["ĐẠI DIỆN BÊN NHẬN"]];
form.getRange("B30:K30").format={font:{name:font,size:10,bold:true,color:dark},horizontalAlignment:"center",verticalAlignment:"center"};
form.mergeCells("B31:F31");form.mergeCells("G31:K31");form.getRange("B31").values=[["(Ký, ghi rõ họ tên)"]];form.getRange("G31").values=[["(Ký, ghi rõ họ tên)"]];
form.getRange("B31:K31").format={font:{name:font,size:9,italic:true,color:"#526779"},horizontalAlignment:"center",verticalAlignment:"center"};
for(const [r,h] of [[4,24],[5,23],[6,23],[7,23],[8,23],[9,23],[12,23],[13,34],[26,23],[28,29],[30,23],[31,23]])form.getRange(`${r}:${r}`).format.rowHeight=h;
form.getRange("14:25").format.rowHeight=23;
[5,18,19,10,12,12,16,18,18,23].forEach((w,i)=>form.getRange(`${String.fromCharCode(66+i)}:${String.fromCharCode(66+i)}`).format.columnWidth=w);
form.freezePanes.freezeRows(13);

// Lists and short instructions; no copied company paths or reference data.
title(lists,"DANH MỤC VÀ HƯỚNG DẪN","H","Các giá trị dùng cho danh sách chọn trong workbook.");
lists.getRange("B5:C5").values=[["Tình trạng","Khi sử dụng"]];head(lists,"B5:C5");
lists.getRange("B6:C10").values=[
  ["Đang chuẩn bị","Đang hoàn thiện hồ sơ / chuẩn bị sản phẩm"],
  ["Chờ ký","Đã lập biên bản, đang chờ xác nhận"],
  ["Đã bàn giao","Hai bên đã giao nhận"],
  ["Hoàn tất","Đã hoàn tất thủ tục và đóng hồ sơ"],
  ["Hủy","Biên bản không còn hiệu lực"]
];
lists.getRange("E5:F5").values=[["Đơn vị","Gợi ý nhập"]];head(lists,"E5:F5");
lists.getRange("E6:E13").values=units.map(v=>[v]);
lists.getRange("F6:F13").values=units.map(v=>[v==="CT"?"Chi tiết":v==="Kg"?"Kilogram":v==="Tấn"?"Tấn":v==="Mét"?"Mét dài":"Đơn vị tính sản phẩm"]);
lists.getRange("B6:F13").format={font:{name:font,size:10,color:ink},verticalAlignment:"center",wrapText:true};
lists.getRange("B6:F13").format.borders={insideHorizontal:{style:"thin",color:"#E1E7EB"}};
lists.getRange("B:B").format.columnWidth=24;lists.getRange("C:C").format.columnWidth=48;lists.getRange("D:D").format.columnWidth=3;lists.getRange("E:E").format.columnWidth=16;lists.getRange("F:F").format.columnWidth=28;
lists.mergeCells("B16:F16");lists.getRange("B16").values=[["Quy trình: điền Biên bản → in/ký → cập nhật Theo dõi BBBG. Mỗi biên bản chỉ ghi một dòng trong sổ theo dõi."]];
lists.getRange("B16:F16").format={fill:light,font:{name:font,size:10,color:ink},verticalAlignment:"center",wrapText:true};lists.getRange("16:16").format.rowHeight=36;
lists.freezePanes.freezeRows(5);

workbook.recalculate();
const errors=await workbook.inspect({kind:"match",searchTerm:"#REF!|#DIV/0!|#VALUE!|#NAME\\?|#N/A|#NUM!|#NULL!|#SPILL!|#CALC!",options:{useRegex:true,maxResults:100},summary:"formula error scan"});
const ranges=[
  ["Tổng hợp","B2:K21","dashboard"],
  ["Theo dõi BBBG","A8:O13","tracker"],
  ["Biên bản","B2:K31","form"],
  ["Danh mục","B5:F16","lists"]
];
const inspections=[];
for(const [sheetName,range,name] of ranges){
  const preview=await workbook.render({sheetName,range,scale:1,format:"png"});
  await fs.writeFile(`${outputDir}/preview_bbbg_${name}.png`,new Uint8Array(await preview.arrayBuffer()));
  const inspect=await workbook.inspect({kind:"table",range:`${sheetName}!${range}`,include:"values,formulas",maxChars:8000});
  inspections.push(inspect.ndjson);
}
await fs.writeFile(`${outputDir}/handover_verification.txt`,[...inspections,errors.ndjson].join("\n\n"),"utf8");
const xlsx=await SpreadsheetFile.exportXlsx(workbook);
await xlsx.save(outputPath);
console.log(JSON.stringify({outputPath,sheets:["Tổng hợp","Theo dõi BBBG","Biên bản","Danh mục"],trackerRows:last-first+1,formLines:12,statuses,units,formulaErrors:errors.ndjson},null,2));

