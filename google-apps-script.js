function recordEntry(payload) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(["Сана / Вақт", "Тури", "Сумма (₸)", "Ҳолат"]);
    var header = sheet.getRange(1, 1, 1, 4);
    header.setFontWeight("bold");
    header.setBackground("#1F2937");
    header.setFontColor("#FFFFFF");
    header.setHorizontalAlignment("center");
    header.setVerticalAlignment("middle");
    sheet.setRowHeight(1, 30);
    sheet.setFrozenRows(1);
  }

  var now = new Date();
  var timePart = Utilities.formatDate(now, "Asia/Almaty", "HH:mm:ss");
  var datePart = payload.date ? payload.date : Utilities.formatDate(now, "Asia/Almaty", "yyyy-MM-dd");
  var formattedDate = datePart + " " + timePart;
  var status = payload.action === "delete" ? "Ўчирилди" : "Қўшилди";
  var amountNum = Number(payload.amount) || 0;
  var rowData = [formattedDate, payload.type || "", amountNum, status];

  sheet.appendRow(rowData);
  var lastRow = sheet.getLastRow();
  var rowRange = sheet.getRange(lastRow, 1, 1, 4);

  // Ёзувлар тўлиқ кўриниши учун форматлаш
  sheet.setRowHeight(lastRow, 28);
  rowRange.setWrap(true);
  rowRange.setVerticalAlignment("middle");
  rowRange.setBorder(true, true, true, true, true, true, "#D1D5DB", SpreadsheetApp.BorderStyle.SOLID);

  sheet.getRange(lastRow, 1).setHorizontalAlignment("left");
  sheet.getRange(lastRow, 2).setHorizontalAlignment("center");
  sheet.getRange(lastRow, 3).setHorizontalAlignment("right").setNumberFormat("#,##0");
  sheet.getRange(lastRow, 4).setHorizontalAlignment("center");

  if (payload.action === "delete") {
    rowRange.setBackground("#8B0000"); // Тўқ қизил
    rowRange.setFontColor("#FFFFFF");
    rowRange.setFontWeight("bold");
  } else {
    rowRange.setBackground(lastRow % 2 === 0 ? "#F9FAFB" : "#FFFFFF");
    rowRange.setFontColor("#111827");
    rowRange.setFontWeight("normal");
    if (String(payload.type || "").toLowerCase() === "kaspi") {
      sheet.getRange(lastRow, 2).setFontColor("#B91C1C").setFontWeight("bold");
    } else {
      sheet.getRange(lastRow, 2).setFontColor("#15803D").setFontWeight("bold");
    }
  }

  // Устун кенгликларини кесилмайдиган қилиб кенгайтириш
  sheet.setColumnWidth(1, 200);
  sheet.setColumnWidth(2, 130);
  sheet.setColumnWidth(3, 140);
  sheet.setColumnWidth(4, 130);
}

function doPost(e) {
  var payload = {};
  if (e && e.postData && e.postData.contents) {
    payload = JSON.parse(e.postData.contents);
  }
  recordEntry(payload);

  return ContentService
    .createTextOutput(JSON.stringify({ status: "ok" }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  var params = (e && e.parameter) ? e.parameter : {};
  if (params.action && params.amount) {
    recordEntry(params);
  }
  return ContentService
    .createTextOutput(JSON.stringify({ status: "ok" }))
    .setMimeType(ContentService.MimeType.JSON);
}
