const CONFIG = {
  SPREADSHEET_ID: '15zjjmowb3Pp4KRLHhAU2o0c_sXZQeNdB5n8JJjMIbhU',
  DEFAULT_SHEET: 'DATA OPEN BLOK',
  FALLBACK_SHEET_INDEX: 0,
  STATUS: {
    AVAILABLE: ['available', 'ready', 'ready stock', 'kosong'],
    SOLD: ['sold', 'terjual'],
    HOLD: ['hold'],
    BOOKING: ['booking'],
    PROCESS: ['proses', 'process']
  },
  COLUMNS: {
    customer: ['nama konsumen', 'konsumen', 'customer', 'nama'],
    type: ['type unit', 'tipe unit', 'type rumah', 'tipe rumah', 'type'],
    block: ['blok', 'block'],
    unitNo: ['no', 'nomor', 'unit', 'no unit', 'nomor unit'],
    status: ['status blok', 'status', 'status unit'],
    sales: ['sales', 'marketing'],
    holdDeadline: ['dateline hold', 'deadline hold', 'deadline', 'tanggal hold'],
    remainingHold: ['sisa waktu hold', 'sisa hold', 'sisa deadline', 'sisa dateline'],
    landArea: ['luas tanah', 'lt'],
    extraLand: ['kelebihan tanah'],
    buildProgress: ['progres bangunan', 'progress bangunan', 'progress'],
    soldDate: ['tanggal terjual', 'tanggal sold', 'tanggal booking', 'booking date'],
    price: ['harga', 'nilai penjualan', 'price']
  }
};

const DATA_SOURCES = {
  openBlok: {
    spreadsheetId: '15zjjmowb3Pp4KRLHhAU2o0c_sXZQeNdB5n8JJjMIbhU',
    sheetName: 'DATA OPEN BLOK'
  },
  rekapitulasi: {
    spreadsheetId: '1EbX9MD-Wp0PgFI5aI1slalAz2amW530FySMkCfMhB28',
    sheetName: 'REKAPITULASI'
  },
  statusRumah: {
    spreadsheetId: '1EbX9MD-Wp0PgFI5aI1slalAz2amW530FySMkCfMhB28',
    sheetName: 'STATUS RUMAH'
  }
};

function doGet() {
  return HtmlService
    .createTemplateFromFile('Index')
    .evaluate()
    .setTitle('HGR Portal')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function getAppData() {
  const sheet = getDataSheet_();
  const rows = sheetToObjects_(sheet);
  const normalizedRows = rows.map(normalizeUnit_);

  return {
    generatedAt: new Date().toISOString(),
    sheetName: sheet.getName(),
    sheets: getSpreadsheet_().getSheets().map(item => item.getName()),
    rows: normalizedRows,
    summary: buildSummary_(normalizedRows),
    reports: buildReports_(normalizedRows),
    masterRecap: getMasterRecapData_()
  };
}

function getMasterRecapData_() {
  try {
    const source = DATA_SOURCES.rekapitulasi;
    const spreadsheet = SpreadsheetApp.openById(source.spreadsheetId);
    const sheet = spreadsheet.getSheetByName(source.sheetName)
      || spreadsheet.getSheets().find(item => item.getName().toLowerCase().includes('rekap'));

    if (!sheet) {
      return { ok: false, message: 'Sheet Rekapitulasi tidak ditemukan.' };
    }

    const values = sheet.getDataRange().getDisplayValues();
    const pembangunan = extractClusterTypeTable_(values, 'CLUSTER/TYPE');
    const readyStock = extractReadyStockTable_(values);
    const readyStockDetails = extractReadyStockDetails_(spreadsheet);

    return {
      ok: true,
      sheetName: sheet.getName(),
      rumah: extractRumahRecap_(values, pembangunan, readyStock),
      pembangunan,
      readyStock,
      readyStockDetails
    };
  } catch (error) {
    return { ok: false, message: error.message };
  }
}

function extractRumahRecap_(values, pembangunan, readyStock) {
  const totalRow = (pembangunan || []).find(row => String(row.type || '').trim().toLowerCase() === 'total');
  const readyRow = (readyStock || []).find(row => String(row.type || '').trim().toLowerCase() === 'total');
  const result = {
    totalUnit: totalRow ? totalRow.totalPenjualan : 0,
    terjual: totalRow ? totalRow.terjual : 0,
    belumTerjual: totalRow ? totalRow.belumTerjual : 0,
    readyBelumAkad: readyRow ? readyRow.stock : 0
  };

  if (result.totalUnit || result.terjual || result.belumTerjual) return result;

  const statusCell = findCell_(values, 'RUMAH');
  if (!statusCell) return result;

  for (let row = statusCell.row; row < Math.min(values.length, statusCell.row + 12); row++) {
    const label = String(values[row][statusCell.col] || '').trim().toLowerCase();
    const numbers = values[row].map(parseNumber_).filter(value => value > 0);
    const lastNumber = numbers.length ? numbers[numbers.length - 1] : 0;
    if (label === 'terjual') result.terjual = lastNumber;
    if (label.includes('belum terjual')) result.belumTerjual = lastNumber;
    if (label.includes('total unit')) result.totalUnit = lastNumber;
    if (label.includes('rumah ready')) result.readyBelumAkad = lastNumber;
  }

  return result;
}

function extractClusterTypeTable_(values, headerText) {
  const header = findCell_(values, headerText);
  if (!header) return [];

  const rows = [];
  for (let row = header.row + 2; row < values.length; row++) {
    const type = String(values[row][header.col] || '').trim();
    if (!type) continue;
    if (type.toLowerCase() === 'total') {
      rows.push({
        type,
        terbangun: parseNumber_(values[row][header.col + 1]),
        belumTerbangun: parseNumber_(values[row][header.col + 2]),
        totalPembangunan: parseNumber_(values[row][header.col + 3]),
        terjual: parseNumber_(values[row][header.col + 4]),
        belumTerjual: parseNumber_(values[row][header.col + 5]),
        totalPenjualan: parseNumber_(values[row][header.col + 6])
      });
      break;
    }
    rows.push({
      type,
      terbangun: parseNumber_(values[row][header.col + 1]),
      belumTerbangun: parseNumber_(values[row][header.col + 2]),
      totalPembangunan: parseNumber_(values[row][header.col + 3]),
      terjual: parseNumber_(values[row][header.col + 4]),
      belumTerjual: parseNumber_(values[row][header.col + 5]),
      totalPenjualan: parseNumber_(values[row][header.col + 6])
    });
  }
  return rows;
}

function extractReadyStockTable_(values) {
  const label = findCell_(values, 'DATA READY STOCK');
  if (!label) return [];

  const headerRow = label.row + 2;
  const startCol = label.col;
  const rows = [];

  for (let row = headerRow + 1; row < values.length; row++) {
    const type = String(values[row][startCol] || '').trim();
    if (!type) continue;
    rows.push({
      type,
      terbangun: parseNumber_(values[row][startCol + 1]),
      terjual: parseNumber_(values[row][startCol + 2]),
      stock: parseNumber_(values[row][startCol + 3])
    });
    if (type.toLowerCase() === 'total') break;
  }
  return rows;
}

function extractReadyStockDetails_(spreadsheet) {
  const source = DATA_SOURCES.statusRumah;
  const sheet = spreadsheet.getSheetByName(source.sheetName)
    || spreadsheet.getSheets().find(item => item.getName().toLowerCase().includes('status rumah'));

  if (!sheet) return [];

  const values = sheet.getDataRange().getDisplayValues();
  const headerRowIndex = findHeaderRowByCandidates_(values, [
    'progres rumah',
    'progress rumah',
    'progres bangunan',
    'progress bangunan'
  ]);

  if (headerRowIndex === -1) return [];

  const headers = values[headerRowIndex].map(header => String(header || '').trim().toLowerCase());
  const indexes = {
    customer: findColumnIndex_(headers, ['nama konsumen', 'konsumen', 'customer', 'nama']),
    type: findColumnIndex_(headers, ['type unit', 'tipe unit', 'type rumah', 'tipe rumah', 'cluster/type', 'cluster']),
    block: findColumnIndex_(headers, ['blok', 'block']),
    unitNo: findColumnIndexPriority_(headers, ['no unit', 'nomor unit', 'nomor kavling', 'unit', 'nomor', 'no']),
    progress: findColumnIndex_(headers, ['progres rumah', 'progress rumah', 'progres bangunan', 'progress bangunan']),
    akadDate: findColumnIndex_(headers, ['tgl. akad', 'tgl akad', 'tanggal akad', 'akad']),
    status: findColumnIndex_(headers, ['status rumah', 'status unit', 'status blok', 'status'])
  };

  if (indexes.progress === -1) return [];

  return values.slice(headerRowIndex + 1)
    .map((row, offset) => ({
      type: valueAt_(row, indexes.type),
      block: valueAt_(row, indexes.block),
      unitNo: valueAt_(row, indexes.unitNo),
      customer: valueAt_(row, indexes.customer),
      progress: valueAt_(row, indexes.progress),
      akadDate: valueAt_(row, indexes.akadDate),
      status: valueAt_(row, indexes.status),
      rowNumber: headerRowIndex + offset + 2
    }))
    .filter(isReadyStockDetail_);
}

function isReadyStockDetail_(item) {
  const progress = String(item.progress || '').replace(/[^\d]/g, '');
  if (progress !== '100') return false;

  const akadDate = String(item.akadDate || '').trim();
  if (akadDate) return false;

  const status = String(item.status || '').toLowerCase();
  if (status.includes('akad') || status.includes('terjual') || status.includes('sold')) return false;

  return Boolean(item.type || item.block || item.unitNo);
}

function findHeaderRowByCandidates_(values, candidates) {
  const needles = candidates.map(item => String(item).toLowerCase());
  for (let row = 0; row < values.length; row++) {
    const labels = values[row].map(cell => String(cell || '').trim().toLowerCase());
    if (labels.some(label => needles.some(needle => label === needle || label.includes(needle)))) {
      return row;
    }
  }
  return -1;
}

function findColumnIndex_(headers, candidates) {
  const needles = candidates.map(item => String(item).toLowerCase());
  return headers.findIndex(header => needles.some(needle => header === needle || header.includes(needle)));
}

function findColumnIndexPriority_(headers, candidates) {
  const needles = candidates.map(item => String(item).toLowerCase());
  for (let i = 0; i < needles.length; i++) {
    const exactIndex = headers.findIndex(header => header === needles[i]);
    if (exactIndex !== -1) return exactIndex;
  }
  for (let i = 0; i < needles.length; i++) {
    const partialIndex = headers.findIndex(header => header.includes(needles[i]));
    if (partialIndex !== -1) return partialIndex;
  }
  return -1;
}

function valueAt_(row, index) {
  return index >= 0 ? String(row[index] || '').trim() : '';
}

function findCell_(values, text) {
  const needle = String(text).trim().toLowerCase();
  for (let row = 0; row < values.length; row++) {
    for (let col = 0; col < values[row].length; col++) {
      if (String(values[row][col] || '').trim().toLowerCase() === needle) {
        return { row, col };
      }
    }
  }
  return null;
}

function getSheetRows(sheetName) {
  const sheet = getSpreadsheet_().getSheetByName(sheetName);
  if (!sheet) {
    throw new Error(`Sheet "${sheetName}" tidak ditemukan.`);
  }
  return sheetToObjects_(sheet).map(normalizeUnit_);
}

function getSpreadsheet_() {
  if (CONFIG.SPREADSHEET_ID) {
    return SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  }
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (!active) {
    throw new Error('Spreadsheet belum terhubung. Isi CONFIG.SPREADSHEET_ID di Code.gs atau jadikan script ini bound ke spreadsheet.');
  }
  return active;
}

function getDataSheet_() {
  const spreadsheet = getSpreadsheet_();
  return spreadsheet.getSheetByName(CONFIG.DEFAULT_SHEET)
    || spreadsheet.getSheets()[CONFIG.FALLBACK_SHEET_INDEX];
}

function sheetToObjects_(sheet) {
  const values = sheet.getDataRange().getDisplayValues();
  if (values.length < 2) return [];

  const headerRowIndex = findHeaderRowIndex_(values);
  const headers = values[headerRowIndex].map(header => String(header).trim());
  let currentSection = 'open';

  return values
    .slice(headerRowIndex + 1)
    .map((row, index) => {
      const sourceRow = headerRowIndex + index + 2;
      const filledCells = row.filter(cell => String(cell).trim() !== '');
      const firstCell = String(row[0] || '').trim().toLowerCase();
      const rowText = row.join(' ').toLowerCase();

      if (!filledCells.length) return null;
      if (rowText.includes('data blok belum bisa di jual') || rowText.includes('data blok belum bisa dijual')) {
        currentSection = 'unavailable';
        return null;
      }
      if (firstCell === 'no') return null;

      const item = { _rowNumber: sourceRow, _sourceSection: currentSection };
      headers.forEach((header, columnIndex) => {
        const key = normalizeHeaderKey_(header, columnIndex);
        item[key] = row[columnIndex];
      });
      return item;
    })
    .filter(Boolean);
}

function findHeaderRowIndex_(values) {
  const index = values.findIndex(row => String(row[0]).trim().toLowerCase() === 'no');
  return index === -1 ? 0 : index;
}

function normalizeHeaderKey_(header, columnIndex) {
  const clean = String(header || '').trim();
  if (!clean) return `Column ${columnIndex + 1}`;
  const duplicateNoColumns = {
    0: 'No',
    3: 'No Unit'
  };
  if (clean.toLowerCase() === 'no' && duplicateNoColumns[columnIndex]) {
    return duplicateNoColumns[columnIndex];
  }
  return clean;
}

function normalizeUnit_(row) {
  const mapped = {};
  Object.keys(CONFIG.COLUMNS).forEach(key => {
    mapped[key] = pickColumn_(row, CONFIG.COLUMNS[key]);
  });

  const isUnavailable = row._sourceSection === 'unavailable';
  const status = isUnavailable ? 'Belum Bisa Dijual' : String(mapped.status || '').trim();
  const deadline = parseDate_(mapped.holdDeadline);
  const remainingHoldText = String(mapped.remainingHold || '').trim();
  const remainingHoldDays = remainingHoldText
    ? parseNumber_(remainingHoldText)
    : (deadline ? daysBetween_(new Date(), deadline) : null);

  return {
    ...row,
    _rowNumber: row._rowNumber,
    _sourceSection: row._sourceSection || 'open',
    _customer: mapped.customer || '',
    _type: mapped.type || '',
    _block: mapped.block || '',
    _unitNo: mapped.unitNo || '',
    _status: status,
    _statusGroup: isUnavailable ? 'unavailable' : statusGroup_(status),
    _sales: mapped.sales || '',
    _holdDeadline: mapped.holdDeadline || '',
    _remainingHoldText: remainingHoldText,
    _remainingHoldDays: remainingHoldText || deadline ? remainingHoldDays : null,
    _landArea: mapped.landArea || '',
    _extraLand: mapped.extraLand || '',
    _buildProgress: mapped.buildProgress || '',
    _soldDate: mapped.soldDate || '',
    _price: parseNumber_(mapped.price)
  };
}

function pickColumn_(row, candidates) {
  const keys = Object.keys(row);
  const foundKey = keys.find(key => candidates.includes(String(key).trim().toLowerCase()));
  return foundKey ? row[foundKey] : '';
}

function statusGroup_(status) {
  const value = String(status || '').trim().toLowerCase();
  if (!value) return 'available';
  if (CONFIG.STATUS.SOLD.some(item => value === item || value.includes(item)) || value === 'akad') return 'sold';
  if (CONFIG.STATUS.HOLD.some(item => value === item || value.includes(item))) return 'hold';
  if (CONFIG.STATUS.BOOKING.some(item => value === item || value.includes(item))) return 'booking';
  if (CONFIG.STATUS.PROCESS.some(item => value === item || value.includes(item))) return 'process';
  if (CONFIG.STATUS.AVAILABLE.some(item => value === item || value.includes(item))) return 'available';
  return 'other';
}

function buildSummary_(rows) {
  const count = status => rows.filter(row => row._statusGroup === status).length;
  const totalRevenue = rows
    .filter(row => row._statusGroup === 'sold')
    .reduce((sum, row) => sum + (row._price || 0), 0);

  return {
    totalUnits: rows.length,
    available: count('available'),
    readyStock: count('available'),
    sold: count('sold'),
    hold: count('hold'),
    booking: count('booking'),
    process: count('process'),
    totalRevenue,
    typeCounts: groupCount_(rows, '_type'),
    blockCounts: groupCount_(rows, '_block'),
    salesCounts: groupCount_(rows.filter(row => row._statusGroup === 'sold'), '_sales')
  };
}

function buildReports_(rows) {
  return {
    readyStock: rows.filter(row => row._statusGroup === 'available'),
    sold: rows.filter(row => row._statusGroup === 'sold'),
    holdBooking: rows.filter(row => ['hold', 'booking'].includes(row._statusGroup)),
    byType: groupCount_(rows, '_type'),
    byBlock: groupCount_(rows, '_block'),
    bySales: groupCount_(rows, '_sales')
  };
}

function groupCount_(rows, key) {
  return rows.reduce((acc, row) => {
    const label = row[key] || 'Belum diisi';
    acc[label] = (acc[label] || 0) + 1;
    return acc;
  }, {});
}

function parseNumber_(value) {
  const normalized = String(value || '').replace(/[^\d,-]/g, '').replace(',', '.');
  const number = Number(normalized);
  return Number.isFinite(number) ? number : 0;
}

function parseDate_(value) {
  if (!value) return null;
  const parts = String(value).match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (parts) {
    return new Date(Number(parts[3]), Number(parts[2]) - 1, Number(parts[1]));
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function daysBetween_(start, end) {
  const day = 24 * 60 * 60 * 1000;
  const startDate = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const endDate = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  return Math.ceil((endDate.getTime() - startDate.getTime()) / day);
}
