/* Deploy as a standalone Apps Script web app. Keep the URL and matching
   secret in server environment variables. The target folder is a Script Property. */
const MONTHS = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
];
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function doPost(event) {
  const result = data => ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
  const properties = PropertiesService.getScriptProperties();
  const secret = properties.getProperty('SPIN_DRIVE_REPORT_SECRET');
  const root = properties.getProperty('SPIN_DRIVE_REPORT_FOLDER_ID');
  if (!secret || secret.length < 32 || !root) return result({ ok: false, error: 'not_configured' });
  const raw = event && event.postData && event.postData.contents;
  if (typeof raw !== 'string' || raw.length > 100000) return result({ ok: false, error: 'bad_request' });
  let input;
  try { input = JSON.parse(raw); }
  catch (_) { return result({ ok: false, error: 'bad_request' }); }
  if (!input || !matchesSecret(input.secret, secret)) return result({ ok: false, error: 'unauthorized' });

  const { year, month, name, content } = input;
  const match = typeof name === 'string' &&
    /^(วงล้อ_)(20\d{2})-(0[1-9]|1[0-2])-[0-3]\d_[0-2]\d-[0-5]\d-[0-5]\d_(?:เอกมัย|จุฬา|รามอินทรา|แฟชั่นไอส์แลนด์)_(จริง|ทดลอง)_[a-z0-9-]{1,40}\.xlsx$/.exec(name);
  if (!match || year !== match[2] || month !== match[3] ||
      typeof content !== 'string' || !/^UEsDB[A-Za-z0-9+/]+={0,2}$/.test(content)) {
    return result({ ok: false, error: 'bad_report' });
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return result({ ok: false, error: 'busy' });
  try {
    const yearFolder = childFolder(DriveApp.getFolderById(root), year);
    const folder = childFolder(yearFolder, month + ' ' + MONTHS[Number(month) - 1]);
    const existing = folder.getFilesByName(name);
    const file = existing.hasNext() ? existing.next() :
      folder.createFile(Utilities.newBlob(Utilities.base64Decode(content), XLSX, name));
    return result({ ok: true, fileId: file.getId() });
  } catch (_) {
    return result({ ok: false, error: 'drive_write_failed' });
  } finally {
    lock.releaseLock();
  }
}

function childFolder(parent, name) {
  const found = parent.getFoldersByName(name);
  return found.hasNext() ? found.next() : parent.createFolder(name);
}

function matchesSecret(actual, expected) {
  if (typeof actual !== 'string' || actual.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

/* Run once in the editor to grant Drive access and validate the target. */
function verifyFolder() {
  const id = PropertiesService.getScriptProperties().getProperty('SPIN_DRIVE_REPORT_FOLDER_ID');
  console.log(DriveApp.getFolderById(id).getName());
}
