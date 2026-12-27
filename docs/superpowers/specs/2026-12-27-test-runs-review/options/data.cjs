// Made-up data of the sketches: 300 runs (middle size), today = 27 Dec 2026. Every number in the pictures is counted from here.
let seed = 20261227;
const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const pick = (a) => a[Math.floor(rnd() * a.length)],
  between = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const TODAY = '2026-12-27';
const day = (n) => new Date(Date.UTC(2026, 11, 27 + n)).toISOString().slice(0, 10);
const RELEASES = [
  { name: '1.1.6', state: 'เสร็จแล้ว' },
  { name: '1.1.7', state: 'กำลังทดสอบ' },
  { name: '1.1.8', state: 'กำลังทดสอบ' },
];
const TOPICS = [
  ['01 Unit operation test', ['ควบคุมพื้นฐาน', 'อุณหภูมิและโหมด']],
  ['02 Modbus system test', ['ควบคุมพื้นฐาน', 'ต่อหลายชุด', 'เกตเวย์สองตัว', 'หลังไฟดับ']],
  ['03 Adapter operation test', ['ควบคุมพื้นฐาน', 'หลังไฟดับ']],
  ['04 Pairing and onboarding', ['จับคู่ผ่าน Wi-Fi', 'จับคู่ผ่าน Bluetooth', 'จับคู่ด้วย QR']],
  ['05 Schedules and timers', ['ตารางรายสัปดาห์', 'ตั้งเวลาครั้งเดียว']],
  ['06 Energy report', ['กราฟรายวันและรายเดือน', 'ส่งออกไฟล์ CSV']],
  ['07 Notifications', ['แจ้งเตือนรหัสผิดปกติ', 'แจ้งเตือนแผ่นกรอง']],
  ['08 User rights and sharing', ['เชิญสมาชิกในบ้าน', 'สิทธิ์ผู้ดูแลอาคาร']],
  ['09 Offline behaviour', ['คลาวด์ใช้ไม่ได้', 'เราเตอร์ไฟดับ']],
  ['10 OS compatibility', ['Android 13–16', 'iOS 17–26']],
  ['11 Voice assistants', ['ผู้ช่วยเสียง A', 'ผู้ช่วยเสียง B']],
  ['12 Smoke test', ['ก่อนปล่อยทุก build']],
];
const PEOPLE = [
  'ลำธาร สมมติ',
  'เมฆา ทดลอง',
  'อรุณ ทดลอง',
  'มะลิ สมมติ',
  'ขวัญ สมมติ',
  'ใบเตย ตัวอย่าง',
  'ต้นกล้า ทดลอง',
  'นภา ทดลอง',
  'ดาริน สมมติ',
];
const SCEN = [
  'ACU-01 · Phone A',
  'ACU-02 · Phone B',
  'ACU-03 · Tablet A',
  'ACU-02 สลับ Wi-Fi 2.4/5 GHz · Phone A',
  'ACU-01 กับชุดใน 64 เครื่อง · Phone C',
  'ทดสอบซ้ำหลังแก้ defect',
  'Regression',
  'กะกลางคืน: สัญญาณอ่อน −82 dBm เปิด VPN และโหมดประหยัดแบตเตอรี่ ขณะเครื่องกำลังละลายน้ำแข็ง',
];
const KEYS = ['ok', 'cond', 'ng', 'blocked', 'na', 'untested'];
const runs = [],
  codes = {};
const N = { '1.1.6': 70, '1.1.7': 120, '1.1.8': 110 };
let id = 0;
for (const rel of Object.keys(N))
  for (let i = 0; i < N[rel]; i++) {
    const t = i % TOPICS.length,
      sub = pick(TOPICS[t][1]);
    const doc = `26TR-DEMO-${String(t + 1).padStart(2, '0')}-${rel.at(-1)}01`;
    const r = rnd(),
      state =
        rel === '1.1.6'
          ? 'done'
          : rel === '1.1.7'
            ? r < 0.66
              ? 'done'
              : r < 0.93
                ? 'progress'
                : 'new'
            : r < 0.22
              ? 'done'
              : r < 0.55
                ? 'progress'
                : 'new';
    const total = pick([8, 10, 12, 14, 14, 18, 20, 24, 30]),
      tested =
        state === 'done' ? total : state === 'new' ? 0 : between(Math.ceil(total * 0.2), total - 1);
    const c = { ok: 0, cond: 0, ng: 0, blocked: 0, na: 0, untested: total - tested };
    const bad = rnd() < 0.3;
    for (let k = 0; k < tested; k++) {
      const x = rnd();
      c[
        x < (bad ? 0.7 : 0.95)
          ? 'ok'
          : x < (bad ? 0.78 : 0.985)
            ? 'cond'
            : bad && x < 0.9
              ? 'ng'
              : bad && x < 0.97
                ? 'blocked'
                : 'na'
      ]++;
    }
    const planDone = rel === '1.1.6';
    const due =
      state === 'done'
        ? rnd() < 0.85
          ? day(between(rel === '1.1.6' ? -60 : -20, rel === '1.1.6' ? -40 : 3))
          : null
        : rnd() < 0.08
          ? null
          : day(rnd() < 0.16 ? between(-9, -1) : between(0, rel === '1.1.7' ? 14 : 34));
    const tester =
      state !== 'done' && rnd() < (state === 'new' ? 0.2 : 0.05)
        ? null
        : rnd() < 0.025
          ? 'Demo Lead'
          : pick(PEOPLE);
    codes[doc] = (codes[doc] || 0) + 1;
    const lastResult = tested
      ? day(planDone ? between(-70, -42) : state === 'done' ? between(-22, -1) : between(-6, 0))
      : null;
    const pass = c.ok + c.cond,
      denom = pass + c.ng + c.blocked;
    runs.push({
      id: ++id,
      rel,
      topic: TOPICS[t][0],
      sub,
      code: `RUN-${codes[doc]}`,
      doc,
      plan: `${rel} ${rel === '1.1.8' ? 'regression' : 'system test'}`,
      planDone,
      scen: pick(SCEN),
      build: `${rel}.${between(10, 47)}`,
      tester,
      due,
      tested,
      total,
      c,
      state,
      overdue: !!due && state !== 'done' && due < TODAY,
      noTester: !tester && state !== 'done' && !planDone,
      lastResult,
      rate: denom ? pass / denom : null,
      judge:
        state === 'done' && (planDone || (rel === '1.1.7' && rnd() < 0.55))
          ? c.ng
            ? 'NOT PASS'
            : c.cond
              ? 'PASS w/ cond.'
              : c.blocked
                ? null
                : 'PASS'
          : null,
      upd: rnd(),
    });
  }
const sum = (list) =>
  list.reduce((s, r) => (KEYS.forEach((k) => (s[k] += r.c[k])), s), {
    ok: 0,
    cond: 0,
    ng: 0,
    blocked: 0,
    na: 0,
    untested: 0,
  });
const total = (c) => KEYS.reduce((n, k) => n + c[k], 0);
const passRate = (c) => {
  const p = c.ok + c.cond,
    d = p + c.ng + c.blocked;
  return d ? p / d : null;
}; // same rule as passRateOf
const active = runs.filter((r) => r.rel !== '1.1.6');
module.exports = { TODAY, RELEASES, TOPICS, KEYS, runs, active, sum, total, passRate, day };
if (require.main === module) {
  const a = require('assert'),
    n = (f) => active.filter(f).length;
  a.equal(runs.length, 300);
  a.equal(active.length, 230);
  for (const r of runs) {
    a.equal(total(r.c), r.total);
    a.equal(r.total - r.c.untested, r.tested);
    a.ok(!(r.overdue && r.state === 'done'));
    a.equal(r.state, r.c.untested === r.total ? 'new' : r.c.untested ? 'progress' : 'done');
  }
  a.equal(new Set(runs.map((r) => r.doc + r.code)).size, 300);
  a.deepEqual(sum(TOPICS.flatMap(([t]) => active.filter((r) => r.topic === t))), sum(active));
  console.log('sums ok', {
    active: active.length,
    done: n((r) => r.state === 'done'),
    progress: n((r) => r.state === 'progress'),
    notStarted: n((r) => r.state === 'new'),
    overdue: n((r) => r.overdue),
    noTester: n((r) => r.noTester),
    mine: n((r) => r.tester === 'Demo Lead'),
    withNG: n((r) => r.c.ng),
    counts: sum(active),
  });
}
