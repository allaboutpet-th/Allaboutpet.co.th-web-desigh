/* Central member list for the back office and AAP Insight. Deploy as its own Apps Script web app
   (Execute as: Me, Who has access: Anyone). Set the Script Property MEMBERS_CODE (8+ characters),
   then run setup() once. The list lives in a private Google Sheet that setup() creates. */
const HEAD = ['ชื่อ', 'ชื่อผู้ใช้', 'เบอร์', 'อีเมล', 'ช่องทาง', 'สมัครเมื่อ', 'แต้ม', 'LINE', 'บัตร'];
const TAB = 'สมาชิก', OLD_TAB = 'ก่อนหน้า';

function setup() { book(); }

function doPost(event) {
  const result = data => ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
  const code = PropertiesService.getScriptProperties().getProperty('MEMBERS_CODE');
  if (!code || code.length < 8) return result({ ok: false, error: 'not_configured' });
  const raw = event && event.postData && event.postData.contents;
  if (typeof raw !== 'string' || raw.length > 4000000) return result({ ok: false, error: 'bad_request' });
  let input;
  try { input = JSON.parse(raw); }
  catch (_) { return result({ ok: false, error: 'bad_request' }); }
  const cache = CacheService.getScriptCache();
  const fails = Number(cache.get('fails') || 0);
  if (fails >= 20) return result({ ok: false, error: 'locked' });
  if (!input || input.code !== code) {
    cache.put('fails', String(fails + 1), 600);
    return result({ ok: false, error: 'unauthorized' });
  }
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return result({ ok: false, error: 'busy' });
  try {
    if (input.action === 'list') return result({ ok: true, at: updatedAt(), rows: list() });
    if (input.action === 'save') {
      const rows = input.rows;
      if (!Array.isArray(rows) || !rows.length || rows.length > 20000) return result({ ok: false, error: 'bad_rows' });
      save(rows);
      return result({ ok: true, at: updatedAt(), rows: list() });
    }
    return result({ ok: false, error: 'bad_request' });
  } catch (_) {
    return result({ ok: false, error: 'failed' });
  } finally {
    lock.releaseLock();
  }
}

function book() {
  const properties = PropertiesService.getScriptProperties();
  const id = properties.getProperty('MEMBERS_SHEET_ID');
  if (id) return SpreadsheetApp.openById(id);
  const created = SpreadsheetApp.create('AAP สมาชิก (ข้อมูลกลาง)');
  created.getSheets()[0].setName(TAB).appendRow(HEAD);
  properties.setProperty('MEMBERS_SHEET_ID', created.getId());
  return created;
}

function updatedAt() { return Number(PropertiesService.getScriptProperties().getProperty('MEMBERS_UPDATED') || 0); }

/* every cell is written as plain text (leading apostrophe), so phone numbers keep their zero
   and a customer's name can never run as a spreadsheet formula */
function cell(value) { return value === null || value === undefined || value === '' ? '' : "'" + String(value).slice(0, 170); }

function save(rows) {
  const spreadsheet = book();
  const sheet = spreadsheet.getSheetByName(TAB) || spreadsheet.insertSheet(TAB);
  if (sheet.getLastRow() > 1) {
    const old = spreadsheet.getSheetByName(OLD_TAB);
    if (old) spreadsheet.deleteSheet(old);
    sheet.copyTo(spreadsheet).setName(OLD_TAB);
  }
  const values = rows.map(function (r) {
    return [r.name, r.username, r.phone, r.email, r.channel, r.joined ? new Date(r.joined).toISOString() : '',
      Number(r.points) || 0, r.line ? 1 : '', r.card].map(cell);
  });
  sheet.clearContents();
  sheet.getRange(1, 1, values.length + 1, HEAD.length).setValues([HEAD].concat(values));
  PropertiesService.getScriptProperties().setProperty('MEMBERS_UPDATED', String(Date.now()));
}

function list() {
  const sheet = book().getSheetByName(TAB);
  if (!sheet || sheet.getLastRow() < 2) return [];
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, HEAD.length).getValues().map(function (v) {
    return { name: String(v[0]), username: String(v[1]), phone: String(v[2]), email: String(v[3]), channel: String(v[4]) || 'other',
      joined: v[5] ? new Date(v[5]).getTime() : null, points: Number(v[6]) || 0, line: String(v[7]) === '1',
      card: v[8] === '' ? null : Number(v[8]) };
  });
}
