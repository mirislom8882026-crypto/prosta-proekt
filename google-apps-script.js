function doPost(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var data = JSON.parse(e.postData.contents);

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(["Сана / Вақт", "Тури", "Сумма (₸)", "Ҳолат"]);
    sheet.getRange(1, 1, 1, 4).setFontWeight("bold");
  }

  var now = new Date();
  var timePart = Utilities.formatDate(now, "Asia/Almaty", "HH:mm:ss");
  var datePart = data.date ? data.date : Utilities.formatDate(now, "Asia/Almaty", "yyyy-MM-dd");
  var formattedDate = datePart + " " + timePart;
  var status = data.action === "delete" ? "Ўчирилди" : "Қўшилди";
  var rowData = [formattedDate, data.type, data.amount, status];

  sheet.appendRow(rowData);

  if (data.action === "delete") {
    var lastRow = sheet.getLastRow();
    var range = sheet.getRange(lastRow, 1, 1, 4);
    range.setBackground("#8B0000"); // Тўқ қизил фон
    range.setFontColor("#FFFFFF");  // Оқ ёзув
    range.setFontWeight("bold");
  }

  return ContentService
    .createTextOutput(JSON.stringify({ status: "ok" }))
    .setMimeType(ContentService.MimeType.JSON);
}
