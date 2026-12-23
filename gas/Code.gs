/**
 * 戦後政治 3日特訓: 学習の記録を受け取り、このスプレッドシートに書き込む。
 * 使い方: スプレッドシートの「拡張機能 → Apps Script」に貼り付け、
 *   1) 「最初の設定」を1回実行  2) ウェブアプリとしてデプロイ(実行: 自分 / アクセス: 全員)
 */
const DAY = '日ごと', ITEM = 'くわしく';
const DAY_HEAD = ['日付', '端末', '最終更新', '進み', '分かりにくいと印', '長く止まったカード', '読み返したカード', 'まちがえた問題', '正解でも時間がかかった問題', '中断した場所'];
const ITEM_HEAD = ['日付', '端末', '種類', '名前', '合計秒', '回数', '最長の1回(秒)', '読み返し', '分かりにくい', '誤答', 'わからない', '選んだ誤答'];

function 最初の設定() {
  sheet_(DAY, DAY_HEAD); sheet_(ITEM, ITEM_HEAD);
}

function doGet() { return out_({ ok: true, app: 'seikei-tokkun' }); }

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const t = e.postData.contents;
    if (t.length > 200000) throw new Error('大きすぎます');
    const p = JSON.parse(t);
    if (p.app !== 'seikei-tokkun' || !/^\d{4}-\d\d-\d\d$/.test(p.day) || !/^[a-z0-9]{4,12}$/.test(p.id)) throw new Error('形式がちがいます');
    lock.waitLock(20000);
    const now = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd HH:mm');
    // 同じ日・同じ端末の行は書きかえる(何度届いても増えない)
    replace_(sheet_(DAY, DAY_HEAD), p.day, p.id, [[p.day, p.id, now].concat(p.cols.slice(0, 7).map(cell_))]);
    replace_(sheet_(ITEM, ITEM_HEAD), p.day, p.id, p.items.slice(0, 400).map(r => [p.day, p.id].concat(r.slice(0, 10).map(cell_))));
    return out_({ ok: true });
  } catch (err) {
    return out_({ ok: false, error: String(err.message || err) });
  } finally { lock.releaseLock(); }
}

function sheet_(name, head) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let s = ss.getSheetByName(name);
  if (!s) {
    s = ss.insertSheet(name);
    s.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#f8ecee');
    s.getRange('A:B').setNumberFormat('@');
    s.setFrozenRows(1);
  }
  return s;
}

function replace_(s, day, id, rows) {
  const n = s.getLastRow() - 1, w = s.getLastColumn();
  const old = n > 0 ? s.getRange(2, 1, n, w).getValues() : [];
  const all = old.filter(r => !(String(r[0]) === day && String(r[1]) === id)).concat(rows.map(r => { r = r.slice(0, w); while (r.length < w) r.push(''); return r; }));
  if (n > 0) s.getRange(2, 1, n, w).clearContent();
  if (all.length) s.getRange(2, 1, all.length, w).setValues(all);
}

// 数字はそのまま、文字は長さを切り、数式として動かないようにする
function cell_(v) {
  if (typeof v === 'number') return v;
  v = String(v == null ? '' : v).slice(0, 2000);
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
