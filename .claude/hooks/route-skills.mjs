// UserPromptSubmit hook: tells Claude which TMT project skill(s) fit the prompt.
// Reads the hook JSON from stdin; whatever is printed to stdout is added to the prompt context.
// The skill list mirrors the routing table in the root CLAUDE.md: change both together.

const ROUTES = [
  [
    'tmt-requirements-analysis',
    /\b(new (feature|request)|requirement|idea|propose|should we|can we add)\b/i,
  ],
  ['tmt-system-architecture', /\b(architecture|adr|package boundar|new module|monorepo)\b/i],
  [
    'tmt-database-engineering',
    /\b(schema|prisma|migration|migrate|seed|fixture|index|postgres|table)\b/i,
  ],
  ['tmt-backend-engineering', /\b(nest|api|endpoint|controller|service|dto|openapi|apps\/api)\b/i],
  [
    'tmt-frontend-engineering',
    /\b(page|screen|component|ui|form|dialog|mockup|apps\/web|next\.?js|tailwind|shadcn)\b/i,
  ],
  [
    'tmt-rbac-security',
    /\b(auth|login|session|token|role|permission|guard|rbac|sign-?off|security|csrf)\b/i,
  ],
  [
    'tmt-test-management-qa',
    /\b(test plan|test run|test case|defect|release|suite|report export|template)\b/i,
  ],
  ['tmt-automation-testing', /\b(jest|e2e|unit test|test strategy|coverage|flaky|test fail)/i],
  ['tmt-kpi-analytics', /\b(kpi|dashboard|metric|traceability|chart|analytics|report period)\b/i],
  // pstack skills copied into this repository (see .claude/skills/pstack-*).
  [
    'pstack-how',
    /\b(how (does|do|is)\b.*\b(work|flow)|where should this live|which package owns|walk me through|explain how)\b/i,
  ],
  ['pstack-blast-radius', /\b(blast radius|what could (this )?break|what (else )?breaks)\b/i],
  ['pstack-ketchup', /\b(catch me up|recap|what changed|lost track)\b/i],
  ['pstack-bro', /\b(plain (words|english)|simpler|no jargon|hard to follow)\b/i],
  ['pstack-why', /\b(why (does|did|do|is|was|we)\b|design rationale|post-?mortem)/i],
  ['pstack-correct', /\b(same mistake|keeps? (making|doing)|repeated mistake|stop doing)\b/i],
  ['pstack-create-verification-skill', /\b(verification skill|verify-tmt|control skill)\b/i],
  [
    'pstack-test-behavior-not-implementation',
    /\b(jest|e2e|unit test|test case|flaky|write tests?)\b/i,
  ],
  ['pstack-fix-root-causes', /\b(bug|debug|root cause|crash|broken|not working|regression)\b/i],
  [
    'verify-tmt',
    /\b(screenshot|run the app|start the app|launch the app|compare .*mockup|verify .*(ui|screen|page))/i,
  ],
  ['pstack-poteto-mode', /\b(poteto|refactor|new feature|rewrite|redesign)\b/i],
  [
    'tmt-release-devops',
    /\b(ci|docker|compose|deploy|env var|\.env|backup|restore|github actions|release process)\b/i,
  ],
];

// Thai prompts: the same topics by common Thai words.
const THAI = [
  ['tmt-database-engineering', /(ฐานข้อมูล|ตาราง|สคีมา)/],
  ['tmt-frontend-engineering', /(หน้าจอ|หน้าเว็บ|ปุ่ม|ฟอร์ม)/],
  ['tmt-rbac-security', /(สิทธิ์|ล็อกอิน|รหัสผ่าน|ลายเซ็น)/],
  ['tmt-test-management-qa', /(แผนทดสอบ|รายงาน|ข้อบกพร่อง)/],
  ['tmt-release-devops', /(ติดตั้งระบบ|สำรองข้อมูล|เซิร์ฟเวอร์)/],
  ['pstack-how', /(ทำงานอย่างไร|ทำงานยังไง|อธิบายโค้ด|ควรอยู่ที่ไหน)/],
  ['pstack-blast-radius', /(กระทบอะไร|พังตรงไหน|อาจพังอะไร)/],
  ['verify-tmt', /(ถ่ายภาพหน้าจอ|เปิดแอป|รันแอป|เทียบ ?mockup|เทียบกับแบบ)/i],
  ['pstack-ketchup', /(สรุปให้หน่อย|ตามไม่ทัน|มีอะไรเปลี่ยน|สรุปงาน|สรุปว่า)/],
  ['pstack-bro', /(พูดง่ายๆ|ภาษาง่าย|ไม่เข้าใจ|เล่าใหม่|อ่านไม่รู้เรื่อง)/],
  ['pstack-why', /(ทำไมถึง|ทำไมต้อง|เหตุผลที่|ทำไมระบบ)/],
  ['pstack-correct', /(ทำผิดซ้ำ|ผิดซ้ำ|แก้ซ้ำอีก|พลาดซ้ำ)/],
  ['pstack-fix-root-causes', /(บั๊ก|ข้อผิดพลาด|ไม่ทำงาน|พัง|ต้นเหตุ)/],
];

let raw = '';
for await (const chunk of process.stdin) raw += chunk;

let prompt = '';
try {
  prompt = String(JSON.parse(raw).prompt ?? '');
} catch {
  process.exit(0); // never block the prompt because of the hook
}

const matched = [...ROUTES, ...THAI].filter(([, re]) => re.test(prompt)).map(([name]) => name);
const skills = [...new Set(matched)].slice(0, 4);

const lines = ['TMT project rules (from .claude/hooks/route-skills.mjs):'];
if (skills.length > 0) {
  lines.push(`- Before starting, invoke the matching project skill(s): ${skills.join(', ')}.`);
} else {
  lines.push(
    '- If the work matches a row of the "Project skills" table in CLAUDE.md, invoke that skill first.',
  );
}
lines.push(
  '- Before saying work is done, apply pstack-prove-it-works: check the real artifact (run it, read the actual value), not a proxy such as "it compiles".',
);
lines.push(
  '- Read PENDING.md at the start of a session; reply to the owner in Thai, concise, no emoji.',
);
console.log(lines.join('\n'));
