/* The backup keeps the v1 fields used for recovery. The last property is one
   report row, so Excel can expand it without treating the snapshot as rows. */
export function backupJson(data, record, test = false) {
  const { report: oldReport, ...snapshot } = data;
  const json = JSON.stringify(test ? { ...snapshot, mode: 'test' } : snapshot, null, 1);
  if (!record) return json;
  const report = {
    mode: test ? 'test' : 'real',
    spin_id: record.id,
    occurred_at: new Date(record.at).toISOString(),
    branch_id: record.b,
    branch: snapshot.branches?.[record.b]?.name || record.b,
    receipt: record.bill || null,
    customer: test ? 'ลูกค้าทดลอง' : record.name || null,
    customer_phone_last4: test || !record.acct ? null : String(record.acct).slice(-4),
    amount_thb: Number.isFinite(record.amount) ? record.amount : null,
    result: record.itemName || (record.pts ? '+' + record.pts + ' แต้ม' : record.slot || null),
    points: record.pts || 0,
    status: record.st,
    staff: record.staff || record.givenBy || record.okBy || null
  };
  if (test) {
    report.stock_source = record.stockSource || null;
    report.stock_before = Number.isInteger(record.stockBefore) ? record.stockBefore : null;
    report.stock_after_simulated = Number.isInteger(record.stockAfter) ? record.stockAfter : null;
  }
  return json.slice(0, -2) + ',\n "report": ' + JSON.stringify(report) + '\n}\n';
}

/* a trial run, not a customer: trial mode, or a name typed as a test. It never takes a prize out of the central stock */
export const isTest = r => r?.real === false || r?.src === 'test' || /ทดสอบ|ทดลอง|เทส|test/i.test(r?.name || '');
