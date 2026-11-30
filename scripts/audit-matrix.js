// Автоматичний аудит матриці простежуваності (spec/srs.md, Додаток А).
//
// Запуск: npm run audit:matrix [-- --no-gh] [-- --no-tests] [-- --json <файл>]
//   --no-gh     не звертатися до GitHub (без перевірки тікетів)
//   --no-tests  не запускати Jest, тоді теги тестів і колонка Автотести не перевіряються
//   --json      додатково зберегти всі знахідки у JSON
//
// Скрипт нічого не змінює в репозиторії. Він друкує знахідки по групах:
//   1. порожні зв'язки в рядках матриці;
//   2. ID вимог, визначені в SRS і адендумах, які ніде не використовуються;
//   3. тести без вимог і тести з ID, яких немає в матриці;
//   4. тікети з матриці проти GitHub issues, їх стану і статусу на дошці;
//   5. посилання на файли, модулі, операції API і розділи документації, яких не існує;
//   6. розбіжності між колонками матриці і фактом (Автотести, API operations).
// Код виходу 0, якщо аудит виконано, і 1 лише при збої самого скрипта.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const REPO = 'vlb103/cinema-booking-system';
const PROJECT = { owner: 'vlb103', number: 1 };
const EMPTY = new Set(['', '—', '-', '--', '---']);
const REQ_RE = /REQ-[A-Z]+-\d{3}/g;
const ADD_RE = /ADD-\d{2}/g;

const args = process.argv.slice(2);
const opt = {
  gh: !args.includes('--no-gh'),
  tests: !args.includes('--no-tests'),
  json: args.includes('--json') ? args[args.indexOf('--json') + 1] : null,
};

const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));
const uniq = (arr) => [...new Set(arr)];
const codes = (cell) => (cell.match(/`([^`]+)`/g) || []).map((s) => s.slice(1, -1));
const out = (line = '') => process.stdout.write(`${line}\n`);

function walk(dir) {
  return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
    const rel = path.posix.join(dir, e.name);
    return e.isDirectory() ? walk(rel) : [rel];
  });
}

// ---------- Матриця ----------

const COLUMNS = ['id', 'kstar', 'section', 'criterion', 'bdd', 'tests', 'tickets', 'api', 'autotests', 'code', 'docs'];

function parseMatrix(srs) {
  const appendix = srs.slice(srs.indexOf('## Додаток А'));
  const lines = appendix.split(/\r?\n/).filter((l) => l.startsWith('|'));
  const header = lines[0].split('|').slice(1, -1).map((c) => c.trim());
  const rows = lines.slice(2).map((line) => {
    const cells = line.split('|').slice(1, -1).map((c) => c.trim());
    const row = { raw: line };
    COLUMNS.forEach((name, i) => { row[name] = cells[i] === undefined ? '' : cells[i]; });
    row.id = row.id.replace(/\*/g, '').trim();
    row.cellCount = cells.length;
    return row;
  });
  return { header, rows };
}

// ---------- Визначення вимог ----------

function definedIds() {
  const srs = read('spec/srs.md');
  const body = srs.slice(0, srs.indexOf('## Додаток А'));
  const req = {};
  (body.match(/\*\*(REQ-[A-Z]+-\d{3})\b/g) || []).forEach((m) => { req[m.slice(2)] = 'spec/srs.md'; });
  const addendumFiles = fs.readdirSync(path.join(ROOT, 'spec')).filter((f) => f.startsWith('addendum-'));
  const add = {};
  addendumFiles.forEach((f) => {
    const text = read(`spec/${f}`);
    (text.match(/^\| \*\*(REQ-[A-Z]+-\d{3})\*\*/gm) || []).forEach((m) => { req[m.match(REQ_RE)[0]] = `spec/${f}`; });
    (text.match(/^\| ADD-\d{2}/gm) || []).forEach((m) => { add[m.slice(2)] = `spec/${f}`; });
  });
  return { req, add };
}

// ---------- Тести ----------

function runJest() {
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'audit-matrix-')), 'jest.json');
  const jestBin = require.resolve('jest/bin/jest', { paths: [ROOT] });
  // Свій репортер замість звіту в logs/test-runs, щоб аудит не залишав файлів у репозиторії.
  const res = spawnSync(process.execPath, [jestBin, '--json', `--outputFile=${tmp}`, '--reporters=default', '--silent'], {
    cwd: ROOT, encoding: 'utf8',
  });
  if (!fs.existsSync(tmp)) throw new Error(`Jest не сформував результат: ${res.stderr}`);
  const data = JSON.parse(fs.readFileSync(tmp, 'utf8'));
  return data.testResults.flatMap((file) => file.assertionResults.map((t) => {
    const title = [...t.ancestorTitles, t.title].join(' > ');
    return {
      file: path.relative(ROOT, file.name).split(path.sep).join('/'),
      title,
      status: t.status,
      req: uniq(title.match(REQ_RE) || []),
      add: uniq(title.match(ADD_RE) || []),
    };
  }));
}

// ---------- GitHub ----------

function gh(ghArgs) {
  const res = spawnSync('gh', ghArgs, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (res.error || res.status !== 0) {
    throw new Error(`gh ${ghArgs.join(' ')}: ${res.error ? res.error.message : res.stderr.trim()}`);
  }
  return JSON.parse(res.stdout);
}

function loadGitHub() {
  const issues = gh(['issue', 'list', '--repo', REPO, '--state', 'all', '--limit', '1000', '--json', 'number,title,state']);
  let board = null;
  try {
    const { items } = gh(['project', 'item-list', String(PROJECT.number), '--owner', PROJECT.owner, '--format', 'json', '--limit', '1000']);
    board = {};
    items.forEach((it) => {
      if (it.content && it.content.number) board[it.content.number] = it.status || null;
    });
  } catch (err) {
    board = { error: err.message };
  }
  return { issues: Object.fromEntries(issues.map((i) => [i.number, i])), board };
}

// ---------- Розділи документів ----------

function headings(rel) {
  return read(rel).split(/\r?\n/).filter((l) => /^#{1,6} /.test(l)).map((l) => l.replace(/^#+ /, '').trim());
}

function openapiOps() {
  const ops = {};
  let current = null;
  read('docs/api/openapi.yaml').split(/\r?\n/).forEach((l) => {
    const op = l.match(/operationId: (\w+)/);
    if (op) {
      [, current] = op;
      ops[current] = [];
    }
    const ids = l.match(/x-req-id: \[(.*)\]/);
    if (ids && current) ops[current] = ids[1].split(',').map((s) => s.trim());
  });
  return ops;
}

// ---------- Аудит ----------

function audit() {
  const srs = read('spec/srs.md');
  const { header, rows } = parseMatrix(srs);
  const defined = definedIds();
  const matrixIds = rows.map((r) => r.id);
  const findings = {
    structure: [],
    empty: [],
    unused: [],
    tests: {
      untagged: [], unknownReq: [], unknownAdd: [], notInMatrix: [],
    },
    tickets: [],
    links: [],
    autotests: [],
    api: [],
    meta: {},
  };

  // Структура і копія матриці
  rows.forEach((r) => {
    if (r.cellCount !== header.length) findings.structure.push(`${r.id}: ${r.cellCount} клітинок замість ${header.length}`);
  });
  const dup = matrixIds.filter((id, i) => matrixIds.indexOf(id) !== i);
  dup.forEach((id) => findings.structure.push(`${id}: рядок повторюється`));
  if (exists('docs/srs.md') && read('docs/srs.md').replace(/\r\n/g, '\n') !== srs.replace(/\r\n/g, '\n')) {
    findings.structure.push('docs/srs.md відрізняється від spec/srs.md');
  }

  // 1. Порожні зв'язки
  rows.forEach((r) => {
    COLUMNS.slice(1).forEach((col, i) => {
      if (EMPTY.has(r[col])) findings.empty.push({ id: r.id, column: header[i + 1], value: r[col] || '(порожньо)' });
    });
  });

  // 3. Тести
  let tests = [];
  if (opt.tests) {
    tests = runJest();
    findings.meta.tests = tests.length;
    tests.forEach((t) => {
      if (!t.req.length) findings.tests.untagged.push({ file: t.file, title: t.title, add: t.add });
      const ft = findings.tests;
      const ref = (id) => ({ id, file: t.file, title: t.title });
      t.req.filter((id) => !defined.req[id]).forEach((id) => ft.unknownReq.push(ref(id)));
      t.req.filter((id) => defined.req[id] && !matrixIds.includes(id))
        .forEach((id) => findings.tests.notInMatrix.push({ id, file: t.file, title: t.title }));
      t.add.filter((id) => !defined.add[id]).forEach((id) => ft.unknownAdd.push(ref(id)));
    });
  }

  // 2. ID вимог, які ніде не використовуються
  const srcText = walk('src').filter((f) => /\.(js|sql)$/.test(f)).map(read).join('\n');
  const ops = openapiOps();
  const apiIds = new Set(Object.values(ops).flat());
  Object.keys(defined.req).forEach((id) => {
    const where = {
      matrix: matrixIds.includes(id),
      tests: tests.filter((t) => t.req.includes(id)).length,
      code: srcText.includes(id),
      openapi: apiIds.has(id),
    };
    if (!where.matrix || (opt.tests && !where.tests) || !where.code || !where.openapi) {
      findings.unused.push({ id, ...where });
    }
  });
  matrixIds.filter((id) => !defined.req[id]).forEach((id) => findings.structure.push(`${id}: є в матриці, але не визначений у SRS чи адендумах`));
  Object.keys(defined.add).forEach((id) => {
    const inTests = tests.some((t) => t.add.includes(id));
    const inCode = srcText.includes(id);
    if ((opt.tests && !inTests) || !inCode) {
      findings.unused.push({
        id, tests: opt.tests ? inTests : null, code: inCode, kind: 'ADD',
      });
    }
  });

  // 6. Автотести і API operations проти факту
  if (opt.tests) {
    rows.forEach((r) => {
      const listed = codes(r.autotests);
      const actual = uniq(tests.filter((t) => t.req.includes(r.id))
        .map((t) => path.posix.basename(t.file)));
      const missing = actual.filter((f) => !listed.includes(f));
      const extra = listed.filter((f) => !actual.includes(f));
      if (missing.length || extra.length) findings.autotests.push({ id: r.id, missing, extra });
    });
  }
  rows.forEach((r) => {
    const listed = codes(r.api);
    const actual = Object.keys(ops).filter((op) => ops[op].includes(r.id));
    const missing = actual.filter((o) => !listed.includes(o));
    const extra = listed.filter((o) => !actual.includes(o));
    if (missing.length || extra.length) findings.api.push({ id: r.id, missing, extra });
  });

  // 5. Посилання
  const kstar = exists('sked-sessions/srs-cinema-booking-system/kstar.md') ? read('sked-sessions/srs-cinema-booking-system/kstar.md') : '';
  const srsHeadings = headings('spec/srs.md');
  const testFiles = new Set(walk('tests').filter((f) => f.endsWith('.test.js')).map((f) => path.posix.basename(f)));
  const docHeadings = { 'docs/user-guide.md': headings('docs/user-guide.md'), 'README.md': headings('README.md') };
  const apiHtml = exists('docs/api/index.html') ? read('docs/api/index.html') : '';
  const scenarios = new Set([
    ...(srs.match(/^#### Сценарій (\d+)/gm) || []),
    ...fs.readdirSync(path.join(ROOT, 'spec')).filter((f) => f.startsWith('addendum-'))
      .flatMap((f) => read(`spec/${f}`).match(/^#### Сценарій (\d+)/gm) || []),
  ].map((s) => Number(s.match(/\d+/)[0])));
  const link = (id, column, ref, reason) => findings.links.push({
    id, column, ref, reason,
  });

  rows.forEach((r) => {
    (r.kstar.match(/K\d+/g) || []).forEach((k) => {
      if (!new RegExp(`\\*\\*${k}\\*\\*`).test(kstar)) link(r.id, 'Пункт K*', k, 'немає в kstar.md');
    });
    const sec = r.section.match(/§(\d+(?:\.\d+)?)/);
    const file = codes(r.section)[0];
    if (file) {
      if (!exists(`spec/${file}`)) link(r.id, 'Розділ SRS', file, 'файлу немає в spec/');
      else if (sec && !headings(`spec/${file}`).some((h) => h.startsWith(`${sec[1]}.`))) link(r.id, 'Розділ SRS', `${file} §${sec[1]}`, 'розділу немає');
    } else if (sec && !srsHeadings.some((h) => h.startsWith(`${sec[1]}.`))) {
      link(r.id, 'Розділ SRS', `§${sec[1]}`, 'розділу немає в spec/srs.md');
    }
    const range = r.bdd.match(/(\d+)\s*[–-]\s*(\d+)/);
    const nums = range
      ? Array.from(
        { length: Number(range[2]) - Number(range[1]) + 1 },
        (_, i) => Number(range[1]) + i,
      )
      : (r.bdd.match(/\d+/g) || []).map(Number);
    nums.filter((n) => !scenarios.has(n)).forEach((n) => link(r.id, 'BDD-сценарій', `Сценарій ${n}`, 'сценарію немає'));
    codes(r.api).filter((op) => !ops[op]).forEach((op) => link(r.id, 'API operations', op, 'операції немає в openapi.yaml'));
    codes(r.autotests).filter((f) => !testFiles.has(f)).forEach((f) => link(r.id, 'Автотести', f, 'файлу тестів немає'));
    codes(r.code).filter((f) => !exists(`src/${f}`)).forEach((f) => link(r.id, 'Модулі коду', f, 'файлу немає в src/'));
    (r.docs.match(/`([^`]+)` «([^»]+)»/g) || []).forEach((m) => {
      const [, doc, title] = m.match(/`([^`]+)` «([^»]+)»/);
      if (!exists(doc)) link(r.id, 'Документація', doc, 'файлу немає');
      else if (docHeadings[doc] && !docHeadings[doc].includes(title)) link(r.id, 'Документація', `${doc} «${title}»`, 'розділу немає');
    });
    const tags = r.docs.match(/`docs\/api\/index\.html` ([^;]+)/);
    if (tags) {
      tags[1].split(',').map((t) => t.trim()).filter(Boolean).forEach((tag) => {
        if (!apiHtml.includes(`id="tag/${tag.replace(/ /g, '-')}"`)) link(r.id, 'Документація', `index.html ${tag}`, 'тегу немає в довіднику API');
      });
    }
  });

  // 4. Тікети
  const refs = rows.flatMap((r) => [...`${r.tests} ${r.tickets}`.matchAll(/(T-\d+) \(#(\d+)\)/g)]
    .map((m) => ({ id: r.id, ticket: m[1], number: Number(m[2]) })));
  findings.meta.ticketRefs = refs.length;
  findings.meta.tickets = uniq(refs.map((t) => t.number)).length;
  if (opt.gh) {
    const { issues, board } = loadGitHub();
    findings.meta.issues = Object.keys(issues).length;
    findings.meta.boardError = board.error || null;
    refs.forEach((t) => {
      const issue = issues[t.number];
      const status = board.error ? null : board[t.number];
      if (!issue) {
        findings.tickets.push({ ...t, problem: 'issue не існує' });
        return;
      }
      if (!issue.title.startsWith(`${t.ticket}:`)) findings.tickets.push({ ...t, problem: `назва issue «${issue.title}» не відповідає ${t.ticket}` });
      if (issue.state !== 'CLOSED') findings.tickets.push({ ...t, problem: `issue у стані ${issue.state}` });
      if (!board.error && status !== 'Done') findings.tickets.push({ ...t, problem: `на дошці статус ${status || 'відсутній'}` });
    });
    // Тікети T-NN на GitHub, на які матриця не посилається
    const referenced = new Set(refs.map((t) => t.number));
    findings.meta.unreferencedIssues = Object.values(issues)
      .filter((i) => /^T-\d+:/.test(i.title) && !referenced.has(i.number))
      .map((i) => `#${i.number} ${i.title.split(':')[0]} (${i.state})`);
  }

  return { findings, rowsCount: rows.length, defined };
}

// ---------- Друк ----------

const yesNo = (v) => {
  if (v === null) return 'не перевірялось';
  return v ? 'так' : 'ні';
};

function print({ findings: f, rowsCount, defined }) {
  const list = (items, fmt) => {
    if (!items.length) out('  немає');
    items.forEach((x) => out(`  - ${fmt(x)}`));
  };
  out('# Аудит матриці простежуваності');
  out(`Рядків у матриці ${rowsCount}, визначено вимог ${Object.keys(defined.req).length}, уточнень ADD ${Object.keys(defined.add).length}.`);
  if (f.meta.tests !== undefined) out(`Тестів Jest ${f.meta.tests}.`);
  out(`Посилань на тікети ${f.meta.ticketRefs}, різних тікетів ${f.meta.tickets}${f.meta.issues !== undefined ? `, issues на GitHub ${f.meta.issues}` : ''}.`);
  out();
  out('## 0. Структура матриці');
  list(f.structure, (x) => x);
  out();
  out('## 1. Порожні зв\'язки');
  list(f.empty, (x) => `${x.id}, ${x.column}: ${x.value}`);
  out();
  out('## 2. ID, які ніде не використовуються');
  list(f.unused, (x) => (x.kind === 'ADD'
    ? `${x.id}: тести ${yesNo(x.tests)}, код ${yesNo(x.code)}`
    : `${x.id}: матриця ${x.matrix ? 'так' : 'ні'}, тестів ${opt.tests ? x.tests : 'не перевірялось'}, код ${x.code ? 'так' : 'ні'}, openapi ${x.openapi ? 'так' : 'ні'}`));
  out();
  out('## 3. Тести');
  if (!opt.tests) out('  не перевірялись (--no-tests)');
  else {
    out(`### Тести без REQ-тегу (${f.tests.untagged.length})`);
    list(f.tests.untagged, (x) => `${x.file}: ${x.title}${x.add.length ? ` [є ${x.add.join(', ')}]` : ''}`);
    out(`### REQ-ID, яких немає в SRS чи адендумах (${f.tests.unknownReq.length})`);
    list(f.tests.unknownReq, (x) => `${x.id} у ${x.file}: ${x.title}`);
    out(`### REQ-ID, визначені, але відсутні в матриці (${f.tests.notInMatrix.length})`);
    list(f.tests.notInMatrix, (x) => `${x.id} у ${x.file}: ${x.title}`);
    out(`### ADD-ID, яких немає в адендумах (${f.tests.unknownAdd.length})`);
    list(f.tests.unknownAdd, (x) => `${x.id} у ${x.file}: ${x.title}`);
  }
  out();
  out('## 4. Тікети проти GitHub');
  if (!opt.gh) out('  не перевірялись (--no-gh)');
  else {
    if (f.meta.boardError) out(`  дошку прочитати не вдалося: ${f.meta.boardError}`);
    list(f.tickets, (x) => `${x.id}: ${x.ticket} (#${x.number}) ${x.problem}`);
    out(`### Тікети T-NN на GitHub без посилання з матриці (${f.meta.unreferencedIssues.length})`);
    list(f.meta.unreferencedIssues, (x) => x);
  }
  out();
  out('## 5. Посилання, яких не існує');
  list(f.links, (x) => `${x.id}, ${x.column}: ${x.ref}, ${x.reason}`);
  out();
  out('## 6. Колонки матриці проти факту');
  out('### Автотести (файли з тестами, що мають REQ-тег вимоги)');
  if (!opt.tests) out('  не перевірялись (--no-tests)');
  else list(f.autotests, (x) => `${x.id}: ${x.missing.length ? `немає в матриці ${x.missing.join(', ')}` : ''}${x.missing.length && x.extra.length ? '; ' : ''}${x.extra.length ? `у матриці зайві ${x.extra.join(', ')}` : ''}`);
  out('### API operations (x-req-id в openapi.yaml)');
  list(f.api, (x) => `${x.id}: ${x.missing.length ? `немає в матриці ${x.missing.join(', ')}` : ''}${x.missing.length && x.extra.length ? '; ' : ''}${x.extra.length ? `немає в x-req-id ${x.extra.join(', ')}` : ''}`);
}

try {
  const result = audit();
  print(result);
  if (opt.json) fs.writeFileSync(path.resolve(opt.json), JSON.stringify(result.findings, null, 2));
} catch (err) {
  process.stderr.write(`Аудит не виконано: ${err.message}\n`);
  process.exitCode = 1;
}
