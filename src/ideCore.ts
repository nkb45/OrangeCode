export type CppStandard = 'c++17' | 'c++20' | 'c++23';
export type CompileVerdict =
  | 'SUCCESS'
  | 'COMPILE_ERROR'
  | 'RUNTIME_ERROR'
  | 'TIMEOUT'
  | 'MEMORY_LIMIT'
  | 'API_ERROR';

export interface Project {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  fileIds: string[];
}

export interface IdeFile {
  id: string;
  projectId: string;
  name: string;
  content: string;
  language: 'cpp' | 'header' | 'text';
  createdAt: number;
  updatedAt: number;
}

export interface TestComparisonOptions {
  ignoreTrailingNewline: boolean;
  ignoreTrailingWhitespace: boolean;
  caseSensitive: boolean;
}

export interface TestCase {
  id: string;
  fileId: string;
  name: string;
  stdin: string;
  expectedOutput: string;
  enabled: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface TestDiffLine {
  lineNumber: number;
  expected: string;
  actual: string;
  match: boolean;
}

export interface TestRunResult {
  testCaseId: string;
  testCaseName: string;
  status: 'PASS' | 'FAIL' | 'ERROR' | 'TIMEOUT';
  actualOutput: string;
  expectedOutput: string;
  stderr: string;
  compileOutput: string;
  executionTimeMs: number | null;
  memoryKb: number | null;
  diffs: TestDiffLine[];
}

export interface Snippet {
  id: string;
  name: string;
  description: string;
  category: string;
  code: string;
  tags: string[];
  builtIn?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface CompilerDiagnostic {
  line: number;
  column: number;
  severity: 'error' | 'warning';
  message: string;
}

export interface CompileResult {
  verdict: CompileVerdict;
  statusDescription: string;
  summary: string;
  hint: string;
  stdout: string;
  stderr: string;
  compileOutput: string;
  executionTimeMs: number | null;
  memoryKb: number | null;
  compilerOptions?: string;
  languageId?: number;
  timestamp: number;
}

export interface ExecutionHistoryEntry {
  id: string;
  fileId: string;
  fileName: string;
  code: string;
  std: CppStandard;
  stdin: string;
  stdout: string;
  stderr: string;
  compileOutput: string;
  status: CompileVerdict;
  executionTime: number | null;
  memory: number | null;
  createdAt: number;
}

export interface ThemeDefinition {
  id: string;
  name: string;
  mode: 'dark' | 'light';
  builtIn?: boolean;
  bgColor: string;
  panelColor: string;
  panelOpacity: number;
  floatingPanelColor: string;
  subPanelColor: string;
  borderColor: string;
  borderOpacity: number;
  textColor: string;
  mutedTextColor: string;
  accentColor: string;
  accentBrightColor: string;
  amberColor: string;
  blurPx: number;
  shadowStrength: number;
  borderRadiusPx: number;
  allowCustomRadius: boolean;
  editorBgColor: string;
  editorOpacity: number;
  editorBlurPx: number;
}

export interface EditorSettings {
  fontSize: number;
  fontFamily: string;
  lineHeight: number;
  tabSize: number;
  autoIndent: boolean;
  minimap: boolean;
  lineNumbers: 'on' | 'off' | 'relative';
  folding: boolean;
  cursorStyle: 'line' | 'block' | 'underline';
  cursorBlinking: 'blink' | 'smooth' | 'phase' | 'solid';
  wordWrap: 'off' | 'on';
}

export type UiDensity = 'compact' | 'standard' | 'comfortable';

export interface AppearanceSettings {
  density: UiDensity;
  uiFontFamily: string;
  uiFontSize: number;
  iconSize: number;
  controlHeight: number;
  backgroundImageDataUrl: string;
  backgroundDim: number;
  backgroundBlurPx: number;
  backgroundFit: 'cover' | 'contain' | 'center';
}

export type SidebarTabId = 'explorer' | 'snippets' | 'tests' | 'history' | 'settings';
export type OutputTabId = 'result' | 'stdout' | 'stderr' | 'compile' | 'terminal' | 'tests';
export type AuxTabId = 'stdin' | 'test-detail' | 'run-config' | 'metrics';

export type DockRegion = 'top' | 'left' | 'center' | 'right' | 'bottom' | 'floating';
export type PanelKind = 'sidebar' | 'output' | 'aux';

export interface PanelInstance {
  id: string;
  kind: PanelKind;
  title: string;
  region: DockRegion;
  order: number;
  visible: boolean;
  collapsed: boolean;
  widthPx: number;
  heightPx: number;
  widthUnit: 'px' | '%';
  heightUnit: 'px' | '%';
  minWidthPx: number;
  minHeightPx: number;
  activeTab: string;
  enabledTabs: string[];
  floatingX: number;
  floatingY: number;
}

export type EditorSplitMode = 'single' | 'horizontal' | 'vertical' | 'grid';

export interface EditorPaneConfig {
  id: string;
  tabFileIds: string[];
  activeFileId: string | null;
}

export type ToolbarActionId =
  | 'new_file'
  | 'open_file'
  | 'save_file'
  | 'save_as'
  | 'download_file'
  | 'undo'
  | 'redo'
  | 'compile'
  | 'run'
  | 'compile_run'
  | 'std_select'
  | 'layout_edit'
  | 'settings'
  | 'command_palette';

export interface LayoutConfig {
  gridColumns: number;
  gridRows: number;
  panelGapPx: number;
  editorRegionOrder: number;
  editorSplitMode: EditorSplitMode;
  editorPaneCount: number;
  editorSplitRatio: number;
  sidebarOrder: SidebarTabId[];
  toolbarActions: ToolbarActionId[];
  panels: PanelInstance[];
}

export interface NamedLayoutPreset {
  id: string;
  name: string;
  builtIn?: boolean;
  layout: LayoutConfig;
}

export type BreakpointKey = 'desktop' | 'tablet' | 'mobile';

export interface CompilerSettings {
  std: CppStandard;
  cpuTimeLimit: number;
  memoryLimitKb: number;
  compilerOptions: string;
  languageId: number;
  testComparison: TestComparisonOptions;
}

export interface UserSettings {
  schemaVersion: number;
  activeThemeId: string;
  customThemes: ThemeDefinition[];
  editor: EditorSettings;
  appearance: AppearanceSettings;
  compiler: CompilerSettings;
  activeLayoutPresetId: string;
  layoutPresets: NamedLayoutPreset[];
  breakpointLayouts: Record<BreakpointKey, string>;
  autoSwitchBreakpointLayout: boolean;
  favoriteSettingKeys: string[];
  recentCommands: string[];
  activeProjectId: string;
  activeFileId: string;
}

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
  createdAt: number;
}

export interface CommandItem {
  id: string;
  label: string;
  category: string;
  shortcut?: string;
  keywords?: string;
}

export const SCHEMA_VERSION = 1;
export const MAX_HISTORY_ENTRIES = 100;
export const MAX_EDITOR_PANES = 4;
export const MAX_OUTPUT_PANELS = 3;
export const MAX_AUX_PANELS = 3;

export const BUILTIN_THEMES: ThemeDefinition[] = [
  {
    id: 'orangecode-glass-dark',
    name: 'OrangeCode Glass Dark',
    mode: 'dark',
    builtIn: true,
    bgColor: '#15171B',
    panelColor: '#24262C',
    panelOpacity: 0.72,
    floatingPanelColor: '#30323A',
    subPanelColor: '#3A3C44',
    borderColor: '#FFFFFF',
    borderOpacity: 0.12,
    textColor: '#F4F4F5',
    mutedTextColor: '#A1A1AA',
    accentColor: '#F97316',
    accentBrightColor: '#FB923C',
    amberColor: '#F59E0B',
    blurPx: 12,
    shadowStrength: 0.28,
    borderRadiusPx: 0,
    allowCustomRadius: false,
    editorBgColor: '#181A20',
    editorOpacity: 0.94,
    editorBlurPx: 4,
  },
  {
    id: 'orangecode-glass-light',
    name: 'OrangeCode Glass Light',
    mode: 'light',
    builtIn: true,
    bgColor: '#ECEEF2',
    panelColor: '#FFFFFF',
    panelOpacity: 0.78,
    floatingPanelColor: '#F8FAFC',
    subPanelColor: '#E4E7EE',
    borderColor: '#0F172A',
    borderOpacity: 0.14,
    textColor: '#18181B',
    mutedTextColor: '#52525B',
    accentColor: '#EA580C',
    accentBrightColor: '#F97316',
    amberColor: '#D97706',
    blurPx: 12,
    shadowStrength: 0.12,
    borderRadiusPx: 0,
    allowCustomRadius: false,
    editorBgColor: '#FAFAFB',
    editorOpacity: 0.96,
    editorBlurPx: 2,
  },
  {
    id: 'orangecode-frost',
    name: 'OrangeCode Frost',
    mode: 'dark',
    builtIn: true,
    bgColor: '#0F141C',
    panelColor: '#1C2430',
    panelOpacity: 0.68,
    floatingPanelColor: '#253040',
    subPanelColor: '#2E3B4E',
    borderColor: '#E2E8F0',
    borderOpacity: 0.15,
    textColor: '#F8FAFC',
    mutedTextColor: '#94A3B8',
    accentColor: '#F97316',
    accentBrightColor: '#FB923C',
    amberColor: '#FBBF24',
    blurPx: 16,
    shadowStrength: 0.32,
    borderRadiusPx: 0,
    allowCustomRadius: false,
    editorBgColor: '#131A24',
    editorOpacity: 0.92,
    editorBlurPx: 6,
  },
  {
    id: 'orangecode-sunset',
    name: 'OrangeCode Sunset',
    mode: 'dark',
    builtIn: true,
    bgColor: '#1A1416',
    panelColor: '#2C2023',
    panelOpacity: 0.74,
    floatingPanelColor: '#3A2A2D',
    subPanelColor: '#453236',
    borderColor: '#FED7AA',
    borderOpacity: 0.14,
    textColor: '#FAF5F0',
    mutedTextColor: '#C4B5AE',
    accentColor: '#FB923C',
    accentBrightColor: '#FDBA74',
    amberColor: '#F59E0B',
    blurPx: 12,
    shadowStrength: 0.3,
    borderRadiusPx: 0,
    allowCustomRadius: false,
    editorBgColor: '#1D1618',
    editorOpacity: 0.94,
    editorBlurPx: 4,
  },
];

export const DEFAULT_TOOLBAR_ACTIONS: ToolbarActionId[] = [
  'new_file',
  'open_file',
  'save_file',
  'save_as',
  'download_file',
  'undo',
  'redo',
  'compile',
  'run',
  'compile_run',
  'std_select',
  'layout_edit',
  'settings',
  'command_palette',
];

export function createDefaultPanels(): PanelInstance[] {
  return [
    {
      id: 'panel-sidebar-main',
      kind: 'sidebar',
      title: 'ワークスペース',
      region: 'left',
      order: 0,
      visible: true,
      collapsed: false,
      widthPx: 268,
      heightPx: 100,
      widthUnit: 'px',
      heightUnit: '%',
      minWidthPx: 200,
      minHeightPx: 180,
      activeTab: 'explorer',
      enabledTabs: ['explorer', 'snippets', 'tests', 'history', 'settings'],
      floatingX: 40,
      floatingY: 72,
    },
    {
      id: 'panel-output-main',
      kind: 'output',
      title: '出力 / ターミナル',
      region: 'bottom',
      order: 0,
      visible: true,
      collapsed: false,
      widthPx: 100,
      heightPx: 230,
      widthUnit: '%',
      heightUnit: 'px',
      minWidthPx: 240,
      minHeightPx: 120,
      activeTab: 'result',
      enabledTabs: ['result', 'stdout', 'stderr', 'compile', 'terminal', 'tests'],
      floatingX: 120,
      floatingY: 360,
    },
    {
      id: 'panel-aux-main',
      kind: 'aux',
      title: '入力 / 実行設定',
      region: 'right',
      order: 0,
      visible: true,
      collapsed: false,
      widthPx: 300,
      heightPx: 100,
      widthUnit: 'px',
      heightUnit: '%',
      minWidthPx: 220,
      minHeightPx: 180,
      activeTab: 'stdin',
      enabledTabs: ['stdin', 'test-detail', 'run-config', 'metrics'],
      floatingX: 860,
      floatingY: 72,
    },
  ];
}

export function createDefaultLayoutConfig(): LayoutConfig {
  return {
    gridColumns: 3,
    gridRows: 2,
    panelGapPx: 4,
    editorRegionOrder: 0,
    editorSplitMode: 'single',
    editorPaneCount: 1,
    editorSplitRatio: 50,
    sidebarOrder: ['explorer', 'snippets', 'tests', 'history', 'settings'],
    toolbarActions: [...DEFAULT_TOOLBAR_ACTIONS],
    panels: createDefaultPanels(),
  };
}

export function createBuiltInLayoutPresets(): NamedLayoutPreset[] {
  const standard = createDefaultLayoutConfig();

  const dualSplit = createDefaultLayoutConfig();
  dualSplit.editorSplitMode = 'horizontal';
  dualSplit.editorPaneCount = 2;
  dualSplit.panels = dualSplit.panels.map((p) =>
    p.kind === 'aux' ? { ...p, visible: false } : p
  );

  const contestFocus = createDefaultLayoutConfig();
  contestFocus.panels = contestFocus.panels.map((p) => {
    if (p.kind === 'sidebar') return { ...p, activeTab: 'tests', widthPx: 290 };
    if (p.kind === 'aux') return { ...p, activeTab: 'stdin', widthPx: 280 };
    if (p.kind === 'output') return { ...p, activeTab: 'tests', heightPx: 240 };
    return p;
  });

  const mobileCompact = createDefaultLayoutConfig();
  mobileCompact.panels = mobileCompact.panels.map((p) => {
    if (p.kind === 'sidebar') return { ...p, visible: false, widthPx: 260 };
    if (p.kind === 'aux') return { ...p, region: 'bottom', visible: true, heightPx: 160 };
    if (p.kind === 'output') return { ...p, region: 'bottom', visible: true, heightPx: 200 };
    return p;
  });

  return [
    { id: 'preset-standard', name: '標準 IDE レイアウト', builtIn: true, layout: standard },
    { id: 'preset-dual-split', name: '左右2分割エディタ', builtIn: true, layout: dualSplit },
    { id: 'preset-contest', name: 'テスト・競技プログラミング', builtIn: true, layout: contestFocus },
    { id: 'preset-mobile', name: 'コンパクト / モバイル', builtIn: true, layout: mobileCompact },
  ];
}

export const BUILTIN_SNIPPETS: Snippet[] = [
  {
    id: 'snip-hello-world',
    name: 'Hello World',
    description: '標準入出力を使った最小構成の C++ プログラム',
    category: '基本構文',
    tags: ['basic', 'iostream', 'main'],
    builtIn: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    code: `#include <iostream>\n\nint main() {\n    std::ios::sync_with_stdio(false);\n    std::cin.tie(nullptr);\n    std::cout << "Hello, OrangeCode!" << '\\n';\n    return 0;\n}\n`,
  },
  {
    id: 'snip-for',
    name: 'for文',
    description: '0 から n-1 までの標準的な反復処理',
    category: '基本構文',
    tags: ['loop', 'for'],
    builtIn: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    code: `for (int i = 0; i < n; ++i) {\n    \n}\n`,
  },
  {
    id: 'snip-while',
    name: 'while文',
    description: '条件が真のあいだ繰り返すループ',
    category: '基本構文',
    tags: ['loop', 'while'],
    builtIn: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    code: `while (cond) {\n    \n}\n`,
  },
  {
    id: 'snip-vector',
    name: 'vector',
    description: '動的配列の宣言と入力読み込み',
    category: 'データ構造',
    tags: ['vector', 'array', 'container'],
    builtIn: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    code: `std::vector<long long> a(n);\nfor (int i = 0; i < n; ++i) {\n    std::cin >> a[i];\n}\n`,
  },
  {
    id: 'snip-sort',
    name: 'sort',
    description: '昇順・降順ソートの基本形',
    category: 'アルゴリズム',
    tags: ['sort', 'algorithm'],
    builtIn: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    code: `std::sort(a.begin(), a.end());\n// 降順: std::sort(a.rbegin(), a.rend());\n`,
  },
  {
    id: 'snip-lower-bound',
    name: 'lower_bound',
    description: 'ソート済み配列から x 以上の最初の位置を検索',
    category: '探索',
    tags: ['binary search', 'lower_bound'],
    builtIn: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    code: `auto it = std::lower_bound(a.begin(), a.end(), x);\nint idx = static_cast<int>(it - a.begin());\n`,
  },
  {
    id: 'snip-upper-bound',
    name: 'upper_bound',
    description: 'ソート済み配列から x より大きい最初の位置を検索',
    category: '探索',
    tags: ['binary search', 'upper_bound'],
    builtIn: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    code: `auto it = std::upper_bound(a.begin(), a.end(), x);\nint idx = static_cast<int>(it - a.begin());\n`,
  },
  {
    id: 'snip-binary-search',
    name: '二分探索',
    description: 'めぐる式二分探索テンプレート',
    category: '探索',
    tags: ['binary search', 'meguru'],
    builtIn: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    code: `long long ok = -1, ng = n;\nauto check = [&](long long mid) -> bool {\n    return true;\n};\nwhile (std::abs(ok - ng) > 1) {\n    long long mid = (ok + ng) / 2;\n    if (check(mid)) ok = mid;\n    else ng = mid;\n}\n`,
  },
  {
    id: 'snip-bfs',
    name: 'BFS',
    description: 'キューを用いた幅優先探索と最短距離配列',
    category: 'グラフ',
    tags: ['graph', 'bfs', 'queue'],
    builtIn: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    code: `std::vector<int> dist(n, -1);\nstd::queue<int> q;\ndist[start] = 0;\nq.push(start);\nwhile (!q.empty()) {\n    int v = q.front();\n    q.pop();\n    for (int nv : graph[v]) {\n        if (dist[nv] != -1) continue;\n        dist[nv] = dist[v] + 1;\n        q.push(nv);\n    }\n}\n`,
  },
  {
    id: 'snip-dfs',
    name: 'DFS',
    description: 'ラムダ式を使った深さ優先探索',
    category: 'グラフ',
    tags: ['graph', 'dfs', 'recursion'],
    builtIn: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    code: `std::vector<bool> seen(n, false);\nauto dfs = [&](auto&& self, int v) -> void {\n    seen[v] = true;\n    for (int nv : graph[v]) {\n        if (!seen[nv]) self(self, nv);\n    }\n};\ndfs(dfs, 0);\n`,
  },
  {
    id: 'snip-union-find',
    name: 'Union-Find',
    description: '経路圧縮とサイズ管理付きの素集合データ構造',
    category: 'データ構造',
    tags: ['dsu', 'union-find', 'graph'],
    builtIn: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    code: `struct UnionFind {\n    std::vector<int> parent, sz;\n    explicit UnionFind(int n) : parent(n), sz(n, 1) {\n        std::iota(parent.begin(), parent.end(), 0);\n    }\n    int find(int x) {\n        return parent[x] == x ? x : parent[x] = find(parent[x]);\n    }\n    bool unite(int a, int b) {\n        a = find(a); b = find(b);\n        if (a == b) return false;\n        if (sz[a] < sz[b]) std::swap(a, b);\n        parent[b] = a;\n        sz[a] += sz[b];\n        return true;\n    }\n    bool same(int a, int b) { return find(a) == find(b); }\n    int size(int x) { return sz[find(x)]; }\n};\n`,
  },
  {
    id: 'snip-dijkstra',
    name: 'Dijkstra',
    description: '非負重み付きグラフの単一始点最短経路法',
    category: 'グラフ',
    tags: ['graph', 'dijkstra', 'shortest path'],
    builtIn: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    code: `const long long INF = (1LL << 60);\nstd::vector<long long> dist(n, INF);\nusing P = std::pair<long long, int>;\nstd::priority_queue<P, std::vector<P>, std::greater<P>> pq;\ndist[start] = 0;\npq.emplace(0, start);\nwhile (!pq.empty()) {\n    auto [d, v] = pq.top();\n    pq.pop();\n    if (d > dist[v]) continue;\n    for (auto [nv, w] : graph[v]) {\n        if (dist[nv] > d + w) {\n            dist[nv] = d + w;\n            pq.emplace(dist[nv], nv);\n        }\n    }\n}\n`,
  },
  {
    id: 'snip-priority-queue',
    name: 'Priority Queue',
    description: '最大ヒープ・最小ヒープの優先度付きキュー',
    category: 'データ構造',
    tags: ['heap', 'priority_queue'],
    builtIn: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    code: `std::priority_queue<long long> max_pq;\nstd::priority_queue<long long, std::vector<long long>, std::greater<long long>> min_pq;\n`,
  },
  {
    id: 'snip-map',
    name: 'map',
    description: '順序付き連想配列（キーの頻度カウント例）',
    category: 'データ構造',
    tags: ['map', 'dictionary'],
    builtIn: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    code: `std::map<std::string, int> freq;\nfor (const auto& key : keys) {\n    freq[key]++;\n}\nfor (const auto& [k, v] : freq) {\n    std::cout << k << ": " << v << '\\n';\n}\n`,
  },
  {
    id: 'snip-set',
    name: 'set',
    description: '重複なし順序付き集合と lower_bound 検索',
    category: 'データ構造',
    tags: ['set', 'ordered'],
    builtIn: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    code: `std::set<long long> st;\nst.insert(x);\nif (auto it = st.lower_bound(target); it != st.end()) {\n    std::cout << *it << '\\n';\n}\n`,
  },
  {
    id: 'snip-unordered-map',
    name: 'unordered_map',
    description: 'ハッシュマップ（O(1) 平均アクセス）',
    category: 'データ構造',
    tags: ['hash', 'unordered_map'],
    builtIn: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    code: `std::unordered_map<long long, int> mp;\nmp.reserve(n);\nmp[key] += 1;\n`,
  },
  {
    id: 'snip-prefix-sum',
    name: '累積和',
    description: '1次元累積和配列の構築と区間和クエリ',
    category: 'アルゴリズム',
    tags: ['prefix sum', 'range query'],
    builtIn: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    code: `std::vector<long long> pref(n + 1, 0);\nfor (int i = 0; i < n; ++i) {\n    pref[i + 1] = pref[i] + a[i];\n}\n// 区間 [l, r) の和: pref[r] - pref[l]\n`,
  },
  {
    id: 'snip-two-pointers',
    name: '尺取り法',
    description: '条件を満たす区間の長さを O(N) で走査',
    category: 'アルゴリズム',
    tags: ['two pointers', 'sliding window'],
    builtIn: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    code: `int r = 0;\nlong long sum = 0;\nfor (int l = 0; l < n; ++l) {\n    while (r < n && sum + a[r] <= limit) {\n        sum += a[r];\n        ++r;\n    }\n    // ここで区間 [l, r) を処理\n    if (r == l) {\n        ++r;\n    } else {\n        sum -= a[l];\n    }\n}\n`,
  },
  {
    id: 'snip-recursion',
    name: '再帰関数',
    description: 'メモ化やバックトラッキング向けの再帰ラムダ',
    category: '基本構文',
    tags: ['recursion', 'lambda'],
    builtIn: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    code: `auto solve = [&](auto&& self, int idx) -> long long {\n    if (idx == n) return 0;\n    long long res = self(self, idx + 1);\n    return res;\n};\n`,
  },
  {
    id: 'snip-dp',
    name: 'DPの基本形',
    description: '1次元・2次元動的計画法の初期化と遷移パターン',
    category: 'アルゴリズム',
    tags: ['dp', 'dynamic programming'],
    builtIn: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    code: `const long long INF = (1LL << 60);\nstd::vector<long long> dp(n + 1, INF);\ndp[0] = 0;\nfor (int i = 0; i < n; ++i) {\n    if (dp[i] == INF) continue;\n    dp[i + 1] = std::min(dp[i + 1], dp[i] + cost[i]);\n}\n`,
  },
];

export const DEFAULT_SEED_MAIN_CPP = `#include <algorithm>
#include <iostream>
#include <numeric>
#include <vector>

int main() {
    std::ios::sync_with_stdio(false);
    std::cin.tie(nullptr);

    int n;
    if (!(std::cin >> n)) {
        std::cout << "Input count N followed by N integers.\\n";
        return 0;
    }

    std::vector<long long> values(n);
    for (int i = 0; i < n; ++i) {
        std::cin >> values[i];
    }

    std::sort(values.begin(), values.end());
    long long total = std::accumulate(values.begin(), values.end(), 0LL);

    std::cout << "Sorted:";
    for (long long v : values) {
        std::cout << ' ' << v;
    }
    std::cout << "\\nSum: " << total << '\\n';
    return 0;
}
`;

export const DEFAULT_SEED_UTILS_HPP = `#pragma once
#include <numeric>

namespace orangecode {

inline long long gcd_ll(long long a, long long b) {
    return std::gcd(a, b);
}

inline long long lcm_ll(long long a, long long b) {
    return (a / std::gcd(a, b)) * b;
}

} // namespace orangecode
`;

export function createDefaultUserSettings(): UserSettings {
  const presets = createBuiltInLayoutPresets();
  return {
    schemaVersion: SCHEMA_VERSION,
    activeThemeId: 'orangecode-glass-dark',
    customThemes: [],
    editor: {
      fontSize: 14,
      fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
      lineHeight: 1.55,
      tabSize: 4,
      autoIndent: true,
      minimap: true,
      lineNumbers: 'on',
      folding: true,
      cursorStyle: 'line',
      cursorBlinking: 'blink',
      wordWrap: 'off',
    },
    appearance: {
      density: 'compact',
      uiFontFamily: '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      uiFontSize: 13,
      iconSize: 15,
      controlHeight: 30,
      backgroundImageDataUrl: '',
      backgroundDim: 0.45,
      backgroundBlurPx: 8,
      backgroundFit: 'cover',
    },
    compiler: {
      std: 'c++20',
      cpuTimeLimit: 5,
      memoryLimitKb: 262144,
      compilerOptions: '-O2 -Wall -Wextra',
      languageId: 105,
      testComparison: {
        ignoreTrailingNewline: true,
        ignoreTrailingWhitespace: true,
        caseSensitive: true,
      },
    },
    activeLayoutPresetId: 'preset-standard',
    layoutPresets: presets,
    breakpointLayouts: {
      desktop: 'preset-standard',
      tablet: 'preset-standard',
      mobile: 'preset-mobile',
    },
    autoSwitchBreakpointLayout: true,
    favoriteSettingKeys: ['theme', 'fontSize', 'blurPx', 'editorOpacity'],
    recentCommands: [],
    activeProjectId: 'proj-default',
    activeFileId: 'file-main-cpp',
  };
}

// ============================================================================
// Pure Logic Functions (Tested via node:test in tests/ideCore.test.ts)
// ============================================================================

export function normalizeLineEndings(text: string): string {
  return text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

export function compareTestOutput(
  expectedRaw: string,
  actualRaw: string,
  options: TestComparisonOptions
): { pass: boolean; diffs: TestDiffLine[]; normalizedExpected: string; normalizedActual: string } {
  const prep = (raw: string): string => {
    let s = normalizeLineEndings(raw);
    if (options.ignoreTrailingWhitespace) {
      s = s
        .split('\n')
        .map((line) => line.replace(/[ \t]+$/g, ''))
        .join('\n');
    }
    if (options.ignoreTrailingNewline) {
      s = s.replace(/\n+$/g, '');
    }
    if (!options.caseSensitive) {
      s = s.toLowerCase();
    }
    return s;
  };

  const normalizedExpected = prep(expectedRaw);
  const normalizedActual = prep(actualRaw);
  const expLines = normalizedExpected.split('\n');
  const actLines = normalizedActual.split('\n');
  const maxLen = Math.max(expLines.length, actLines.length);
  const diffs: TestDiffLine[] = [];

  for (let i = 0; i < maxLen; i++) {
    const exp = expLines[i] ?? '';
    const act = actLines[i] ?? '';
    diffs.push({
      lineNumber: i + 1,
      expected: exp,
      actual: act,
      match: exp === act,
    });
  }

  return {
    pass: normalizedExpected === normalizedActual,
    diffs,
    normalizedExpected,
    normalizedActual,
  };
}

export function parseGccDiagnostics(compileOutput: string): CompilerDiagnostic[] {
  if (!compileOutput || typeof compileOutput !== 'string') return [];
  const lines = normalizeLineEndings(compileOutput).split('\n');
  const diagnostics: CompilerDiagnostic[] = [];
  const regex = /^(?:.+?):(\d+):(?:(\d+):)?\s*(fatal error|error|warning|note):\s*(.+)$/i;

  for (const line of lines) {
    const match = regex.exec(line.trim());
    if (!match) continue;
    const lineNum = Math.max(1, Number.parseInt(match[1], 10) || 1);
    const colNum = Math.max(1, Number.parseInt(match[2] || '1', 10) || 1);
    const kindRaw = match[3].toLowerCase();
    const message = match[4].trim();
    if (kindRaw === 'note') continue;
    diagnostics.push({
      line: lineNum,
      column: colNum,
      severity: kindRaw.includes('error') ? 'error' : 'warning',
      message,
    });
  }
  return diagnostics;
}

export function validateCompilerOptions(raw: string): { valid: boolean; sanitized: string; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: true, sanitized: '' };
  if (/[;|&$`><\n\r]/.test(trimmed)) {
    return {
      valid: false,
      sanitized: '',
      error: 'コンパイルオプションに許可されていない記号が含まれています。',
    };
  }
  const tokens = trimmed.split(/\s+/).filter(Boolean);
  for (const tok of tokens) {
    if (!/^-[A-Za-z0-9_=+.,-]+$/.test(tok)) {
      return {
        valid: false,
        sanitized: '',
        error: `無効なコンパイルオプション形式です: ${tok}`,
      };
    }
  }
  return {
    valid: true,
    sanitized: tokens.filter((t) => !t.startsWith('-std=')).slice(0, 12).join(' '),
  };
}

function clampNum(val: number, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || Number.isNaN(val) || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

function isValidHexColor(c: unknown): c is string {
  return typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c.trim());
}

export function clampThemeValues(theme: ThemeDefinition): ThemeDefinition {
  const safeHex = (v: unknown, fb: string) => (isValidHexColor(v) ? v.trim() : fb);
  const allowRadius = Boolean(theme.allowCustomRadius);
  return {
    ...theme,
    name: (theme.name || 'Custom Theme').slice(0, 60),
    mode: theme.mode === 'light' ? 'light' : 'dark',
    bgColor: safeHex(theme.bgColor, '#15171B'),
    panelColor: safeHex(theme.panelColor, '#24262C'),
    panelOpacity: clampNum(theme.panelOpacity, 0.45, 0.98, 0.72),
    floatingPanelColor: safeHex(theme.floatingPanelColor, '#30323A'),
    subPanelColor: safeHex(theme.subPanelColor, '#3A3C44'),
    borderColor: safeHex(theme.borderColor, '#FFFFFF'),
    borderOpacity: clampNum(theme.borderOpacity, 0.05, 0.45, 0.12),
    textColor: safeHex(theme.textColor, '#F4F4F5'),
    mutedTextColor: safeHex(theme.mutedTextColor, '#A1A1AA'),
    accentColor: safeHex(theme.accentColor, '#F97316'),
    accentBrightColor: safeHex(theme.accentBrightColor, '#FB923C'),
    amberColor: safeHex(theme.amberColor, '#F59E0B'),
    blurPx: clampNum(theme.blurPx, 0, 24, 12),
    shadowStrength: clampNum(theme.shadowStrength, 0, 0.6, 0.28),
    allowCustomRadius: allowRadius,
    borderRadiusPx: allowRadius ? clampNum(theme.borderRadiusPx, 0, 12, 0) : 0,
    editorBgColor: safeHex(theme.editorBgColor, '#181A20'),
    editorOpacity: clampNum(theme.editorOpacity, 0.55, 1, 0.94),
    editorBlurPx: clampNum(theme.editorBlurPx, 0, 16, 4),
  };
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = isValidHexColor(hex) ? hex.trim().slice(1) : '24262C';
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  const a = clampNum(alpha, 0, 1, 1);
  return `rgba(${r}, ${g}, ${b}, ${a.toFixed(2)})`;
}

export function buildCssVariablesFromSettings(
  settings: UserSettings,
  theme: ThemeDefinition
): Record<string, string> {
  const clamped = clampThemeValues(theme);
  const densityMap: Record<UiDensity, { pad: number; h: number }> = {
    compact: { pad: 6, h: 28 },
    standard: { pad: 8, h: 32 },
    comfortable: { pad: 12, h: 36 },
  };
  const d = densityMap[settings.appearance.density] || densityMap.compact;
  const controlH = clampNum(settings.appearance.controlHeight || d.h, 24, 44, d.h);

  return {
    '--oc-bg': clamped.bgColor,
    '--oc-panel': hexToRgba(clamped.panelColor, clamped.panelOpacity),
    '--oc-panel-solid': clamped.panelColor,
    '--oc-panel-float': hexToRgba(clamped.floatingPanelColor, Math.min(0.95, clamped.panelOpacity + 0.08)),
    '--oc-panel-sub': hexToRgba(clamped.subPanelColor, Math.max(0.35, clamped.panelOpacity - 0.16)),
    '--oc-border': hexToRgba(clamped.borderColor, clamped.borderOpacity),
    '--oc-border-strong': hexToRgba(clamped.borderColor, Math.min(0.55, clamped.borderOpacity + 0.08)),
    '--oc-text': clamped.textColor,
    '--oc-text-muted': clamped.mutedTextColor,
    '--oc-accent': clamped.accentColor,
    '--oc-accent-bright': clamped.accentBrightColor,
    '--oc-amber': clamped.amberColor,
    '--oc-success': clamped.mode === 'light' ? '#16A34A' : '#22C55E',
    '--oc-error': clamped.mode === 'light' ? '#DC2626' : '#EF4444',
    '--oc-warning': clamped.amberColor,
    '--oc-blur': `${clamped.blurPx}px`,
    '--oc-shadow': `0 8px 24px rgba(0, 0, 0, ${clamped.shadowStrength})`,
    '--oc-radius': `${clamped.borderRadiusPx}px`,
    '--oc-font-ui': settings.appearance.uiFontFamily,
    '--oc-font-size-ui': `${clampNum(settings.appearance.uiFontSize, 11, 18, 13)}px`,
    '--oc-icon-size': `${clampNum(settings.appearance.iconSize, 12, 22, 15)}px`,
    '--oc-control-h': `${controlH}px`,
    '--oc-density-pad': `${d.pad}px`,
    '--oc-editor-opacity': `${clamped.editorOpacity}`,
    '--oc-editor-bg': hexToRgba(clamped.editorBgColor, clamped.editorOpacity),
  };
}

export function resolveBreakpoint(widthPx: number): BreakpointKey {
  if (widthPx < 768) return 'mobile';
  if (widthPx < 1120) return 'tablet';
  return 'desktop';
}

export function normalizeLayoutConfig(layout: LayoutConfig, viewportWidth = 1440): LayoutConfig {
  const maxPanes = viewportWidth < 768 ? 1 : viewportWidth < 1120 ? 2 : MAX_EDITOR_PANES;
  const clampedPanes = clampNum(layout.editorPaneCount, 1, maxPanes, 1);

  const panels = (Array.isArray(layout.panels) ? layout.panels : createDefaultPanels()).map((p) => {
    const minW = clampNum(p.minWidthPx, 160, 420, 200);
    const minH = clampNum(p.minHeightPx, 100, 320, 120);
    return {
      ...p,
      minWidthPx: minW,
      minHeightPx: minH,
      widthPx: p.widthUnit === 'px' ? clampNum(p.widthPx, minW, Math.max(minW, viewportWidth - 180), 280) : clampNum(p.widthPx, 15, 100, 100),
      heightPx: p.heightUnit === 'px' ? clampNum(p.heightPx, minH, 560, 220) : clampNum(p.heightPx, 15, 100, 100),
      floatingX: clampNum(p.floatingX, 8, Math.max(40, viewportWidth - 280), 60),
      floatingY: clampNum(p.floatingY, 48, 520, 72),
    };
  });

  return {
    ...layout,
    gridColumns: clampNum(layout.gridColumns, 1, 4, 3),
    gridRows: clampNum(layout.gridRows, 1, 4, 2),
    panelGapPx: clampNum(layout.panelGapPx, 0, 16, 4),
    editorPaneCount: clampedPanes,
    editorSplitRatio: clampNum(layout.editorSplitRatio, 20, 80, 50),
    panels,
  };
}

export function filterSnippets(snippets: Snippet[], query: string, category: string): Snippet[] {
  const q = query.trim().toLowerCase();
  return snippets.filter((s) => {
    if (category !== 'ALL' && s.category !== category) return false;
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.description.toLowerCase().includes(q) ||
      s.category.toLowerCase().includes(q) ||
      s.tags.some((t) => t.toLowerCase().includes(q)) ||
      s.code.toLowerCase().includes(q)
    );
  });
}

export type ImportBundleKind = 'settings' | 'theme' | 'layout' | 'snippets';

export interface ImportValidationResult {
  valid: boolean;
  kind?: ImportBundleKind;
  error?: string;
  summary?: string[];
  payload?: unknown;
}

export function validateSettingsImportJson(rawText: string): ImportValidationResult {
  if (!rawText || typeof rawText !== 'string' || !rawText.trim()) {
    return { valid: false, error: 'JSON テキストが空です。' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (e) {
    return {
      valid: false,
      error: `JSON の構文エラー: ${e instanceof Error ? e.message : '解析できません'}`,
    };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { valid: false, error: 'JSON ルートはオブジェクトまたは配列である必要があります。' };
  }

  // Case 1: Array of snippets or { snippets: [...] }
  if (Array.isArray(parsed) || ('snippets' in parsed && Array.isArray((parsed as Record<string, unknown>).snippets))) {
    const arr = Array.isArray(parsed) ? parsed : (parsed as { snippets: unknown[] }).snippets;
    const validSnippets = arr.filter(
      (item): item is Snippet =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as Snippet).name === 'string' &&
        typeof (item as Snippet).code === 'string'
    );
    if (validSnippets.length === 0) {
      return { valid: false, error: '有効なスニペット定義が見つかりませんでした。' };
    }
    return {
      valid: true,
      kind: 'snippets',
      summary: [`スニペット ${validSnippets.length} 件をインポート`],
      payload: validSnippets,
    };
  }

  const obj = parsed as Record<string, unknown>;

  if (obj.exportType === 'orangecode-theme' && obj.theme && typeof obj.theme === 'object') {
    const theme = clampThemeValues(obj.theme as ThemeDefinition);
    return {
      valid: true,
      kind: 'theme',
      summary: [
        `テーマ名: ${theme.name}`,
        `モード: ${theme.mode}`,
        `アクセント: ${theme.accentColor} / ぼかし: ${theme.blurPx}px`,
      ],
      payload: theme,
    };
  }

  if (obj.exportType === 'orangecode-layout' && obj.layoutPreset && typeof obj.layoutPreset === 'object') {
    const lp = obj.layoutPreset as NamedLayoutPreset;
    if (typeof lp.name !== 'string' || !lp.layout || !Array.isArray(lp.layout.panels)) {
      return { valid: false, error: 'レイアウトプリセットの構造が不正です。' };
    }
    return {
      valid: true,
      kind: 'layout',
      summary: [
        `レイアウト名: ${lp.name}`,
        `パネル数: ${lp.layout.panels.length} / エディタ分割: ${lp.layout.editorPaneCount}`,
      ],
      payload: lp,
    };
  }

  if (typeof obj.schemaVersion === 'number' && obj.editor && obj.appearance && obj.compiler) {
    if (obj.schemaVersion > SCHEMA_VERSION) {
      return {
        valid: false,
        error: `非対応の設定バージョン (v${obj.schemaVersion}) です。現在のバージョンは v${SCHEMA_VERSION} です。`,
      };
    }
    const customCount = Array.isArray(obj.customThemes) ? obj.customThemes.length : 0;
    const layoutCount = Array.isArray(obj.layoutPresets) ? obj.layoutPresets.length : 0;
    return {
      valid: true,
      kind: 'settings',
      summary: [
        `設定スキーマ v${obj.schemaVersion}`,
        `アクティブテーマ: ${String(obj.activeThemeId || 'default')}`,
        `カスタムテーマ: ${customCount} 件 / レイアウトプリセット: ${layoutCount} 件`,
      ],
      payload: obj,
    };
  }

  return {
    valid: false,
    error: 'OrangeCode の設定・テーマ・レイアウト・スニペット形式と一致しません。',
  };
}

// ============================================================================
// Persistence Layer: LocalStorage (settings/backup) + IndexedDB (workspace data)
// ============================================================================

const LS_SETTINGS_KEY = 'orangecode.settings.v1';
const LS_SETTINGS_BACKUP_KEY = 'orangecode.settings.backup.v1';

export function loadSettingsFromStorage(): UserSettings {
  const defaults = createDefaultUserSettings();
  if (typeof window === 'undefined' || !window.localStorage) return defaults;
  try {
    const raw = window.localStorage.getItem(LS_SETTINGS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<UserSettings>;
    return {
      ...defaults,
      ...parsed,
      editor: { ...defaults.editor, ...(parsed.editor || {}) },
      appearance: { ...defaults.appearance, ...(parsed.appearance || {}) },
      compiler: {
        ...defaults.compiler,
        ...(parsed.compiler || {}),
        testComparison: {
          ...defaults.compiler.testComparison,
          ...(parsed.compiler?.testComparison || {}),
        },
      },
      customThemes: Array.isArray(parsed.customThemes)
        ? parsed.customThemes.map(clampThemeValues)
        : [],
      layoutPresets:
        Array.isArray(parsed.layoutPresets) && parsed.layoutPresets.length > 0
          ? parsed.layoutPresets
          : defaults.layoutPresets,
      breakpointLayouts: { ...defaults.breakpointLayouts, ...(parsed.breakpointLayouts || {}) },
    };
  } catch {
    return defaults;
  }
}

export function saveSettingsToStorage(settings: UserSettings): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(LS_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function backupSettingsBeforeImport(settings: UserSettings): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(LS_SETTINGS_BACKUP_KEY, JSON.stringify(settings));
  } catch {
    // Ignore
  }
}

export function restoreSettingsBackup(): UserSettings | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(LS_SETTINGS_BACKUP_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as UserSettings;
  } catch {
    return null;
  }
}

const DB_NAME = 'orangecode-db';
const DB_VERSION = 1;

function openIdeDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('projects')) {
        db.createObjectStore('projects', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('files')) {
        db.createObjectStore('files', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('testCases')) {
        db.createObjectStore('testCases', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('snippets')) {
        db.createObjectStore('snippets', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('history')) {
        db.createObjectStore('history', { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

async function idbGetAll<T>(storeName: string): Promise<T[]> {
  const db = await openIdeDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) || []);
    req.onerror = () => reject(req.error);
  });
}

async function idbPut<T>(storeName: string, item: T): Promise<void> {
  const db = await openIdeDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbDelete(storeName: string, id: string): Promise<void> {
  const db = await openIdeDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbClear(storeName: string): Promise<void> {
  const db = await openIdeDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export interface WorkspaceBootstrapData {
  projects: Project[];
  files: IdeFile[];
  testCases: TestCase[];
  snippets: Snippet[];
  history: ExecutionHistoryEntry[];
}

export async function loadOrSeedWorkspace(): Promise<WorkspaceBootstrapData> {
  const now = Date.now();
  const seedProjects: Project[] = [
    {
      id: 'proj-default',
      name: 'OrangeCode C++ Workspace',
      createdAt: now,
      updatedAt: now,
      fileIds: ['file-main-cpp', 'file-utils-hpp'],
    },
  ];
  const seedFiles: IdeFile[] = [
    {
      id: 'file-main-cpp',
      projectId: 'proj-default',
      name: 'main.cpp',
      content: DEFAULT_SEED_MAIN_CPP,
      language: 'cpp',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'file-utils-hpp',
      projectId: 'proj-default',
      name: 'math_utils.hpp',
      content: DEFAULT_SEED_UTILS_HPP,
      language: 'header',
      createdAt: now,
      updatedAt: now,
    },
  ];
  const seedTests: TestCase[] = [
    {
      id: 'tc-seed-1',
      fileId: 'file-main-cpp',
      name: 'Sample 1: Basic Sort & Sum',
      stdin: '5\n10 3 7 1 4\n',
      expectedOutput: 'Sorted: 1 3 4 7 10\nSum: 25\n',
      enabled: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tc-seed-2',
      fileId: 'file-main-cpp',
      name: 'Sample 2: Negative Values',
      stdin: '3\n-5 12 -2\n',
      expectedOutput: 'Sorted: -5 -2 12\nSum: 5\n',
      enabled: true,
      createdAt: now,
      updatedAt: now,
    },
  ];

  try {
    let [projects, files, testCases, snippets, history] = await Promise.all([
      idbGetAll<Project>('projects'),
      idbGetAll<IdeFile>('files'),
      idbGetAll<TestCase>('testCases'),
      idbGetAll<Snippet>('snippets'),
      idbGetAll<ExecutionHistoryEntry>('history'),
    ]);

    if (projects.length === 0 || files.length === 0) {
      projects = seedProjects;
      files = seedFiles;
      await Promise.all([
        ...projects.map((p) => idbPut('projects', p)),
        ...files.map((f) => idbPut('files', f)),
      ]);
      if (testCases.length === 0) {
        testCases = seedTests;
        await Promise.all(testCases.map((tc) => idbPut('testCases', tc)));
      }
    }

    if (snippets.length === 0) {
      snippets = BUILTIN_SNIPPETS;
      await Promise.all(snippets.map((s) => idbPut('snippets', s)));
    }

    history.sort((a, b) => b.createdAt - a.createdAt);
    return { projects, files, testCases, snippets, history };
  } catch {
    return {
      projects: seedProjects,
      files: seedFiles,
      testCases: seedTests,
      snippets: BUILTIN_SNIPPETS,
      history: [],
    };
  }
}

export const workspaceDb = {
  saveProject: (p: Project) => idbPut('projects', p).catch(() => undefined),
  saveFile: (f: IdeFile) => idbPut('files', f).catch(() => undefined),
  deleteFile: (id: string) => idbDelete('files', id).catch(() => undefined),
  saveTestCase: (tc: TestCase) => idbPut('testCases', tc).catch(() => undefined),
  deleteTestCase: (id: string) => idbDelete('testCases', id).catch(() => undefined),
  saveSnippet: (s: Snippet) => idbPut('snippets', s).catch(() => undefined),
  deleteSnippet: (id: string) => idbDelete('snippets', id).catch(() => undefined),
  addHistory: async (entry: ExecutionHistoryEntry) => {
    try {
      await idbPut('history', entry);
      const all = await idbGetAll<ExecutionHistoryEntry>('history');
      if (all.length > MAX_HISTORY_ENTRIES) {
        all.sort((a, b) => b.createdAt - a.createdAt);
        const toRemove = all.slice(MAX_HISTORY_ENTRIES);
        await Promise.all(toRemove.map((item) => idbDelete('history', item.id)));
      }
    } catch {
      // Ignore
    }
  },
  deleteHistory: (id: string) => idbDelete('history', id).catch(() => undefined),
  clearHistory: () => idbClear('history').catch(() => undefined),
};

export function inferLanguageFromFilename(name: string): IdeFile['language'] {
  const lower = name.toLowerCase();
  if (lower.endsWith('.h') || lower.endsWith('.hpp') || lower.endsWith('.hh')) return 'header';
  if (lower.endsWith('.txt') || lower.endsWith('.md')) return 'text';
  return 'cpp';
}
