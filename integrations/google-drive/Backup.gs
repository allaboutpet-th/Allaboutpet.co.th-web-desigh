/* "สำรองรายงานร้าน": a second, standalone Apps Script web app, separate from the wheel's Code.gs.
   Set one Script Property, BACKUP_CODE (12+ characters), run setup once, deploy as Web app (Execute as: Me,
   Who has access: Anyone). The shop types the URL and the same code into หลังร้าน → รายงาน. Nothing is ever deleted. */
const FOLDER_NAME = 'ALLABOUTPET สำรองรายงาน';
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function doPost(event) {
  const result = data => ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
  const code = PropertiesService.getScriptProperties().getProperty('BACKUP_CODE');
  if (!code || code.length < 12) return result({ ok: false, error: 'not_configured' });
  let input;
  try { input = JSON.parse(event.postData.contents); } catch (_) { return result({ ok: false, error: 'bad_request' }); }
  if (!input || input.code !== code) return result({ ok: false, error: 'unauthorized' });
  const { name, content } = input;
  if (typeof name !== 'string' || !/^ALLABOUTPET-backup-[0-9_-]{19}\.xlsx$/.test(name) ||
      typeof content !== 'string' || content.length > 20000000 || !/^UEsDB[A-Za-z0-9+/]+={0,2}$/.test(content)) {
    return result({ ok: false, error: 'bad_report' });
  }
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return result({ ok: false, error: 'busy' });
  try {
    const folder = backupFolder(), found = folder.getFilesByName(name);
    const file = found.hasNext() ? found.next() : folder.createFile(Utilities.newBlob(Utilities.base64Decode(content), XLSX, name));
    return result({ ok: true, fileId: file.getId() });
  } catch (_) {
    return result({ ok: false, error: 'drive_write_failed' });
  } finally {
    lock.releaseLock();
  }
}

/* made on first use, private to the account that owns the script */
function backupFolder() {
  const props = PropertiesService.getScriptProperties(), id = props.getProperty('BACKUP_FOLDER_ID');
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (_) {} }
  const folder = DriveApp.createFolder(FOLDER_NAME);
  props.setProperty('BACKUP_FOLDER_ID', folder.getId());
  return folder;
}

/* Run once in the editor to grant Drive access and see the folder's address. */
function setup() { console.log(backupFolder().getUrl()); }
