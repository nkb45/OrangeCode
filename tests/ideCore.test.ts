import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILTIN_SNIPPETS,
  BUILTIN_THEMES,
  compareTestOutput,
  parseGccDiagnostics,
  validateCompilerOptions,
  clampThemeValues,
  validateSettingsImportJson,
  normalizeLayoutConfig,
  createDefaultLayoutConfig,
  createDefaultUserSettings,
  filterSnippets,
  resolveBreakpoint,
} from '../src/ideCore';

test('BUILTIN_SNIPPETS contains all 20 required C++ templates', () => {
  const required = [
    'Hello World',
    'for文',
    'while文',
    'vector',
    'sort',
    'lower_bound',
    'upper_bound',
    '二分探索',
    'BFS',
    'DFS',
    'Union-Find',
    'Dijkstra',
    'Priority Queue',
    'map',
    'set',
    'unordered_map',
    '累積和',
    '尺取り法',
    '再帰関数',
    'DPの基本形',
  ];
  const names = new Set(BUILTIN_SNIPPETS.map((s) => s.name));
  for (const r of required) {
    assert.ok(names.has(r), `Missing built-in snippet: ${r}`);
  }
});

test('compareTestOutput handles CRLF, trailing whitespace, trailing newlines, and case sensitivity', () => {
  const passRes = compareTestOutput('Hello World\n42\n', 'Hello World  \r\n42\r\n\r\n', {
    ignoreTrailingNewline: true,
    ignoreTrailingWhitespace: true,
    caseSensitive: true,
  });
  assert.equal(passRes.pass, true);
  assert.equal(passRes.diffs.length, 2);

  const strictFail = compareTestOutput('Hello\n', 'hello\n', {
    ignoreTrailingNewline: true,
    ignoreTrailingWhitespace: true,
    caseSensitive: true,
  });
  assert.equal(strictFail.pass, false);
  assert.equal(strictFail.diffs[0].match, false);

  const caseInsensitivePass = compareTestOutput('Hello\n', 'hello\n', {
    ignoreTrailingNewline: true,
    ignoreTrailingWhitespace: true,
    caseSensitive: false,
  });
  assert.equal(caseInsensitivePass.pass, true);
});

test('parseGccDiagnostics extracts line, column, severity, and message', () => {
  const output = [
    'main.cpp: In function \'int main()\':',
    'main.cpp:12:5: error: \'coutt\' was not declared in this scope',
    'main.cpp:12:5: note: suggested alternative: \'cout\'',
    'main.cpp:8:9: warning: unused variable \'tmp\' [-Wunused-variable]',
  ].join('\n');

  const diags = parseGccDiagnostics(output);
  assert.equal(diags.length, 2);
  assert.deepEqual(diags[0], {
    line: 12,
    column: 5,
    severity: 'error',
    message: "'coutt' was not declared in this scope",
  });
  assert.deepEqual(diags[1], {
    line: 8,
    column: 9,
    severity: 'warning',
    message: "unused variable 'tmp' [-Wunused-variable]",
  });
});

test('validateCompilerOptions allows safe GCC flags and rejects shell injection', () => {
  const good = validateCompilerOptions('-O2 -Wall -Wextra -std=c++20');
  assert.equal(good.valid, true);
  assert.equal(good.sanitized, '-O2 -Wall -Wextra');

  const bad = validateCompilerOptions('-O2; rm -rf /');
  assert.equal(bad.valid, false);
});

test('clampThemeValues locks borderRadiusPx to 0 unless explicitly enabled', () => {
  const base = BUILTIN_THEMES[0];
  const locked = clampThemeValues({ ...base, borderRadiusPx: 10, allowCustomRadius: false, blurPx: 99 });
  assert.equal(locked.borderRadiusPx, 0);
  assert.equal(locked.blurPx, 24);

  const unlocked = clampThemeValues({ ...base, borderRadiusPx: 6, allowCustomRadius: true });
  assert.equal(unlocked.borderRadiusPx, 6);
});

test('validateSettingsImportJson validates settings, themes, and rejects malformed JSON', () => {
  const invalidSyntax = validateSettingsImportJson('{broken');
  assert.equal(invalidSyntax.valid, false);

  const wrongVersion = validateSettingsImportJson(
    JSON.stringify({ schemaVersion: 99, editor: {}, appearance: {}, compiler: {} })
  );
  assert.equal(wrongVersion.valid, false);

  const validSettings = validateSettingsImportJson(JSON.stringify(createDefaultUserSettings()));
  assert.equal(validSettings.valid, true);
  assert.equal(validSettings.kind, 'settings');

  const validTheme = validateSettingsImportJson(
    JSON.stringify({ exportType: 'orangecode-theme', theme: BUILTIN_THEMES[0] })
  );
  assert.equal(validTheme.valid, true);
  assert.equal(validTheme.kind, 'theme');
});

test('normalizeLayoutConfig and resolveBreakpoint protect narrow viewports', () => {
  assert.equal(resolveBreakpoint(390), 'mobile');
  assert.equal(resolveBreakpoint(900), 'tablet');
  assert.equal(resolveBreakpoint(1440), 'desktop');

  const layout = createDefaultLayoutConfig();
  layout.editorPaneCount = 4;
  const mobileLayout = normalizeLayoutConfig(layout, 390);
  assert.equal(mobileLayout.editorPaneCount, 1);

  const desktopLayout = normalizeLayoutConfig(layout, 1440);
  assert.equal(desktopLayout.editorPaneCount, 4);
});

test('filterSnippets filters by category and search query', () => {
  const graphSnippets = filterSnippets(BUILTIN_SNIPPETS, 'dijkstra', 'グラフ');
  assert.equal(graphSnippets.length, 1);
  assert.equal(graphSnippets[0].name, 'Dijkstra');
});
