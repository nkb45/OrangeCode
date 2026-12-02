import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Code2,
  Copy,
  Download,
  FileCode2,
  FilePlus2,
  FolderOpen,
  History,
  LayoutGrid,
  Play,
  Plus,
  RotateCcw,
  Save,
  Search,
  Settings,
  Sliders,
  Star,
  Terminal,
  Trash2,
  Upload,
  X,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  Loader2,
  Edit3,
  Layers,
} from 'lucide-react';
import {
  BUILTIN_THEMES,
  DEFAULT_TOOLBAR_ACTIONS,
  MAX_AUX_PANELS,
  MAX_EDITOR_PANES,
  MAX_OUTPUT_PANELS,
  SCHEMA_VERSION,
  type AuxTabId,
  type BreakpointKey,
  type CommandItem,
  type CompileResult,
  type CompilerDiagnostic,
  type CppStandard,
  type DockRegion,
  type ExecutionHistoryEntry,
  type IdeFile,
  type LayoutConfig,
  type NamedLayoutPreset,
  type OutputTabId,
  type PanelInstance,
  type Project,
  type SidebarTabId,
  type Snippet,
  type TestCase,
  type TestRunResult,
  type ThemeDefinition,
  type ToolbarActionId,
  type UserSettings,
  clampThemeValues,
  filterSnippets,
  validateCompilerOptions,
  validateSettingsImportJson,
} from './ideCore';

// ============================================================================
// Sidebar Panel Content
// ============================================================================

interface SidebarContentProps {
  activeTab: SidebarTabId;
  onChangeTab: (tab: SidebarTabId) => void;
  tabOrder: SidebarTabId[];
  projects: Project[];
  activeProjectId: string;
  files: IdeFile[];
  activeFileId: string;
  dirtyFileIds: Set<string>;
  onSelectFile: (fileId: string) => void;
  onCreateFile: (name: string) => void;
  onRenameFile: (fileId: string, newName: string) => void;
  onDeleteFile: (fileId: string) => void;
  onOpenLocalFiles: () => void;
  onDownloadFile: (fileId: string) => void;
  onCreateProject: (name: string) => void;
  onSelectProject: (projectId: string) => void;
  snippets: Snippet[];
  onInsertSnippet: (code: string) => void;
  onSaveSnippet: (snippet: Snippet) => void;
  onDeleteSnippet: (id: string) => void;
  onImportSnippets: (list: Snippet[]) => void;
  testCases: TestCase[];
  activeTestCaseId: string | null;
  onSelectTestCase: (id: string | null) => void;
  onSaveTestCase: (tc: TestCase) => void;
  onDeleteTestCase: (id: string) => void;
  onRunAllTests: () => void;
  isRunningTests: boolean;
  testResults: TestRunResult[];
  settings: UserSettings;
  onUpdateSettings: (updater: (prev: UserSettings) => UserSettings) => void;
  history: ExecutionHistoryEntry[];
  onRestoreHistoryCode: (entry: ExecutionHistoryEntry) => void;
  onDeleteHistory: (id: string) => void;
  onClearHistory: () => void;
  onOpenSettingsModal: (tab?: 'editor' | 'appearance' | 'layout' | 'json') => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', message: string) => void;
}

const SIDEBAR_TAB_META: Record<SidebarTabId, { label: string; icon: React.ReactNode }> = {
  explorer: { label: 'ファイル', icon: <FileCode2 className="h-3.5 w-3.5" /> },
  snippets: { label: 'スニペット', icon: <Code2 className="h-3.5 w-3.5" /> },
  tests: { label: 'テスト', icon: <CheckCircle2 className="h-3.5 w-3.5" /> },
  history: { label: '履歴', icon: <History className="h-3.5 w-3.5" /> },
  settings: { label: '設定', icon: <Settings className="h-3.5 w-3.5" /> },
};

export const SidebarPanelContent: React.FC<SidebarContentProps> = (props) => {
  const {
    activeTab,
    onChangeTab,
    tabOrder,
    projects,
    activeProjectId,
    files,
    activeFileId,
    dirtyFileIds,
    onSelectFile,
    onCreateFile,
    onRenameFile,
    onDeleteFile,
    onOpenLocalFiles,
    onDownloadFile,
    onCreateProject,
    onSelectProject,
    snippets,
    onInsertSnippet,
    onSaveSnippet,
    onDeleteSnippet,
    onImportSnippets,
    testCases,
    activeTestCaseId,
    onSelectTestCase,
    onSaveTestCase,
    onDeleteTestCase,
    onRunAllTests,
    isRunningTests,
    testResults,
    settings,
    onUpdateSettings,
    history,
    onRestoreHistoryCode,
    onDeleteHistory,
    onClearHistory,
    onOpenSettingsModal,
    onNotify,
  } = props;

  // Explorer local states
  const [newFileName, setNewFileName] = useState('');
  const [showNewFileInput, setShowNewFileInput] = useState(false);
  const [renamingFileId, setRenamingFileId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteFileId, setConfirmDeleteFileId] = useState<string | null>(null);
  const [showNewProject, setShowNewProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');

  // Snippets local states
  const [snipQuery, setSnipQuery] = useState('');
  const [snipCategory, setSnipCategory] = useState('ALL');
  const [selectedSnippetId, setSelectedSnippetId] = useState<string | null>(snippets[0]?.id ?? null);
  const [editingSnippet, setEditingSnippet] = useState<Snippet | null>(null);
  const snipFileInputRef = useRef<HTMLInputElement | null>(null);

  // Test cases local states
  const [editingTest, setEditingTest] = useState<TestCase | null>(null);
  const [expandedDiffId, setExpandedDiffId] = useState<string | null>(null);

  // History local states
  const [selectedHistoryId, setSelectedHistoryId] = useState<string | null>(null);
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);

  const projectFiles = useMemo(
    () => files.filter((f) => f.projectId === activeProjectId),
    [files, activeProjectId]
  );
  const fileTestCases = useMemo(
    () => testCases.filter((tc) => tc.fileId === activeFileId),
    [testCases, activeFileId]
  );

  const snippetCategories = useMemo(() => {
    const cats = new Set(snippets.map((s) => s.category));
    return ['ALL', ...Array.from(cats)];
  }, [snippets]);

  const filteredSnippets = useMemo(
    () => filterSnippets(snippets, snipQuery, snipCategory),
    [snippets, snipQuery, snipCategory]
  );

  const selectedSnippet =
    filteredSnippets.find((s) => s.id === selectedSnippetId) || filteredSnippets[0] || null;

  const submitNewFile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newFileName.trim();
    if (!cleaned) return;
    onCreateFile(cleaned);
    setNewFileName('');
    setShowNewFileInput(false);
  };

  const submitRenameFile = (fileId: string) => {
    const cleaned = renameDraft.trim();
    if (cleaned) {
      onRenameFile(fileId, cleaned);
    }
    setRenamingFileId(null);
  };

  const handleExportSnippetsJson = () => {
    const payload = JSON.stringify({ exportType: 'orangecode-snippets', snippets }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'orangecode-snippets.json';
    a.click();
    URL.revokeObjectURL(url);
    onNotify('success', 'スニペットを JSON エクスポートしました。');
  };

  const handleImportSnippetsFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = validateSettingsImportJson(text);
    if (!res.valid || res.kind !== 'snippets') {
      onNotify('error', res.error || 'スニペット JSON の形式が正しくありません。');
      return;
    }
    onImportSnippets(res.payload as Snippet[]);
    e.target.value = '';
  };

  const passedCount = testResults.filter((r) => r.status === 'PASS').length;
  const failedCount = testResults.filter((r) => r.status !== 'PASS').length;

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Sidebar Tab Switcher */}
      <nav
        aria-label="サイドバー機能切り替え"
        className="grid shrink-0 grid-cols-5 border-b"
        style={{ borderColor: 'var(--oc-border)', backgroundColor: 'var(--oc-panel-sub)' }}
      >
        {tabOrder.map((tabId) => {
          const meta = SIDEBAR_TAB_META[tabId];
          const isActive = activeTab === tabId;
          return (
            <button
              key={tabId}
              type="button"
              onClick={() => onChangeTab(tabId)}
              aria-label={`サイドバー: ${meta.label}`}
              title={meta.label}
              className="flex flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[10px] font-medium whitespace-nowrap transition-colors"
              style={{
                borderBottom: isActive ? '2px solid var(--oc-accent)' : '2px solid transparent',
                color: isActive ? 'var(--oc-text)' : 'var(--oc-text-muted)',
                backgroundColor: isActive ? 'var(--oc-panel-float)' : 'transparent',
              }}
            >
              {meta.icon}
              <span className="truncate max-w-full">{meta.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Sidebar Body */}
      <div className="flex-1 overflow-y-auto p-2.5">
        {activeTab === 'explorer' && (
          <div className="space-y-2.5">
            {/* Project switcher */}
            <div className="space-y-1.5 border-b pb-2" style={{ borderColor: 'var(--oc-border)' }}>
              <div className="flex items-center justify-between gap-1">
                <label htmlFor="project-select" className="text-[11px] font-semibold" style={{ color: 'var(--oc-text-muted)' }}>
                  プロジェクト
                </label>
                <button
                  type="button"
                  onClick={() => setShowNewProject((v) => !v)}
                  className="oc-btn px-1.5 text-[11px]"
                  aria-label="新規プロジェクト"
                >
                  + 新規
                </button>
              </div>
              <select
                id="project-select"
                value={activeProjectId}
                onChange={(e) => onSelectProject(e.target.value)}
                className="oc-input w-full px-2 text-xs"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              {showNewProject && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (newProjectName.trim()) {
                      onCreateProject(newProjectName.trim());
                      setNewProjectName('');
                      setShowNewProject(false);
                    }
                  }}
                  className="flex gap-1"
                >
                  <input
                    type="text"
                    value={newProjectName}
                    onChange={(e) => setNewProjectName(e.target.value)}
                    placeholder="プロジェクト名"
                    aria-label="新規プロジェクト名"
                    className="oc-input flex-1 px-2 text-xs"
                  />
                  <button type="submit" className="oc-btn-primary px-2 text-xs">
                    作成
                  </button>
                </form>
              )}
            </div>

            {/* File Actions */}
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-semibold">ファイル一覧 ({projectFiles.length})</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setShowNewFileInput((v) => !v)}
                  className="oc-btn flex items-center gap-1 px-2 text-xs"
                  aria-label="新規ファイル作成"
                  title="新規ファイル"
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                  <span>新規</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenLocalFiles}
                  className="oc-btn flex items-center gap-1 px-2 text-xs"
                  aria-label="PCからファイルを開く"
                  title="開く"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {showNewFileInput && (
              <form onSubmit={submitNewFile} className="flex gap-1">
                <input
                  type="text"
                  value={newFileName}
                  onChange={(e) => setNewFileName(e.target.value)}
                  placeholder="例: solve.cpp"
                  aria-label="新しいファイル名"
                  className="oc-input flex-1 px-2 text-xs"
                  autoFocus
                />
                <button type="submit" className="oc-btn-primary px-2 text-xs">
                  追加
                </button>
              </form>
            )}

            {/* Files List */}
            <ul className="space-y-1" role="list" aria-label="プロジェクトファイル">
              {projectFiles.map((file) => {
                const isSelected = file.id === activeFileId;
                const isDirty = dirtyFileIds.has(file.id);
                const isRenaming = renamingFileId === file.id;
                const isConfirmDelete = confirmDeleteFileId === file.id;

                return (
                  <li
                    key={file.id}
                    className="group border transition-colors"
                    style={{
                      borderColor: isSelected ? 'var(--oc-accent)' : 'var(--oc-border)',
                      backgroundColor: isSelected ? 'var(--oc-panel-float)' : 'var(--oc-panel-sub)',
                    }}
                  >
                    {isRenaming ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          submitRenameFile(file.id);
                        }}
                        className="flex items-center gap-1 p-1"
                      >
                        <input
                          type="text"
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          aria-label={`ファイル名変更 ${file.name}`}
                          className="oc-input flex-1 px-1.5 text-xs"
                          autoFocus
                        />
                        <button type="submit" className="oc-btn-primary px-1.5 text-xs" aria-label="名前変更を確定">
                          <Check className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenamingFileId(null)}
                          className="oc-btn px-1.5 text-xs"
                          aria-label="名前変更をキャンセル"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </form>
                    ) : (
                      <div className="flex items-center justify-between gap-1 px-2 py-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectFile(file.id)}
                          className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-xs"
                        >
                          <FileCode2
                            className="h-3.5 w-3.5 shrink-0"
                            style={{ color: isSelected ? 'var(--oc-accent)' : 'var(--oc-text-muted)' }}
                          />
                          <span className="truncate font-medium">{file.name}</span>
                          {isDirty && (
                            <span
                              className="shrink-0 font-bold"
                              style={{ color: 'var(--oc-amber)' }}
                              title="未保存の変更"
                            >
                              *
                            </span>
                          )}
                        </button>
                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingFileId(file.id);
                              setRenameDraft(file.name);
                            }}
                            className="p-1 hover:opacity-80"
                            style={{ color: 'var(--oc-text-muted)' }}
                            aria-label={`${file.name} を名前変更`}
                            title="名前変更"
                          >
                            <Edit3 className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDownloadFile(file.id)}
                            className="p-1 hover:opacity-80"
                            style={{ color: 'var(--oc-text-muted)' }}
                            aria-label={`${file.name} をダウンロード`}
                            title="ダウンロード"
                          >
                            <Download className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteFileId(isConfirmDelete ? null : file.id)}
                            className="p-1 hover:opacity-80"
                            style={{ color: 'var(--oc-error)' }}
                            aria-label={`${file.name} を削除`}
                            title="削除"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    )}
                    {isConfirmDelete && (
                      <div
                        className="flex items-center justify-between gap-2 border-t px-2 py-1 text-[11px]"
                        style={{ borderColor: 'var(--oc-border)', backgroundColor: 'var(--oc-panel)' }}
                      >
                        <span>削除しますか？</span>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteFile(file.id);
                              setConfirmDeleteFileId(null);
                            }}
                            className="px-2 py-0.5 text-white"
                            style={{ backgroundColor: 'var(--oc-error)' }}
                          >
                            削除
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteFileId(null)}
                            className="oc-btn px-2 text-[11px]"
                          >
                            取消
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {activeTab === 'snippets' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-semibold">スニペット ({filteredSnippets.length})</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setEditingSnippet({
                      id: `snip-custom-${Date.now()}`,
                      name: '新しいスニペット',
                      description: '',
                      category: 'カスタム',
                      code: '',
                      tags: ['custom'],
                      createdAt: Date.now(),
                      updatedAt: Date.now(),
                    })
                  }
                  className="oc-btn flex items-center gap-1 px-1.5 text-[11px]"
                  aria-label="スニペット新規作成"
                >
                  <Plus className="h-3 w-3" />
                  <span>作成</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportSnippetsJson}
                  className="oc-btn px-1.5 text-[11px]"
                  aria-label="スニペットをJSONエクスポート"
                  title="JSONエクスポート"
                >
                  <Download className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => snipFileInputRef.current?.click()}
                  className="oc-btn px-1.5 text-[11px]"
                  aria-label="スニペットをJSONインポート"
                  title="JSONインポート"
                >
                  <Upload className="h-3 w-3" />
                </button>
                <input
                  ref={snipFileInputRef}
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={handleImportSnippetsFile}
                />
              </div>
            </div>

            {/* Search & Category */}
            <div className="space-y-1.5">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-2 h-3.5 w-3.5 -translate-y-1/2"
                  style={{ color: 'var(--oc-text-muted)' }}
                />
                <input
                  type="text"
                  value={snipQuery}
                  onChange={(e) => setSnipQuery(e.target.value)}
                  placeholder="スニペット検索..."
                  aria-label="スニペット検索"
                  className="oc-input w-full pr-2 pl-7 text-xs"
                />
              </div>
              <select
                value={snipCategory}
                onChange={(e) => setSnipCategory(e.target.value)}
                aria-label="スニペットカテゴリ"
                className="oc-input w-full px-2 text-xs"
              >
                {snippetCategories.map((c) => (
                  <option key={c} value={c}>
                    {c === 'ALL' ? 'すべてのカテゴリ' : c}
                  </option>
                ))}
              </select>
            </div>

            {editingSnippet && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!editingSnippet.name.trim() || !editingSnippet.code.trim()) {
                    onNotify('warning', 'スニペット名とコードを入力してください。');
                    return;
                  }
                  onSaveSnippet({ ...editingSnippet, updatedAt: Date.now() });
                  setSelectedSnippetId(editingSnippet.id);
                  setEditingSnippet(null);
                }}
                className="oc-glass-sub space-y-1.5 p-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">スニペット編集</span>
                  <button
                    type="button"
                    onClick={() => setEditingSnippet(null)}
                    aria-label="スニペット編集を閉じる"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <input
                  type="text"
                  value={editingSnippet.name}
                  onChange={(e) => setEditingSnippet({ ...editingSnippet, name: e.target.value })}
                  placeholder="スニペット名"
                  aria-label="スニペット名"
                  className="oc-input w-full px-2 text-xs"
                />
                <input
                  type="text"
                  value={editingSnippet.category}
                  onChange={(e) => setEditingSnippet({ ...editingSnippet, category: e.target.value })}
                  placeholder="カテゴリ"
                  aria-label="スニペットのカテゴリ"
                  className="oc-input w-full px-2 text-xs"
                />
                <input
                  type="text"
                  value={editingSnippet.description}
                  onChange={(e) => setEditingSnippet({ ...editingSnippet, description: e.target.value })}
                  placeholder="説明"
                  aria-label="スニペットの説明"
                  className="oc-input w-full px-2 text-xs"
                />
                <textarea
                  value={editingSnippet.code}
                  onChange={(e) => setEditingSnippet({ ...editingSnippet, code: e.target.value })}
                  rows={5}
                  placeholder="C++ コード..."
                  aria-label="スニペットのC++コード"
                  className="oc-input oc-mono w-full p-2 text-xs"
                />
                <button type="submit" className="oc-btn-primary w-full text-xs font-medium">
                  スニペットを保存
                </button>
              </form>
            )}

            {/* Snippet List */}
            <div className="max-h-52 space-y-1 overflow-y-auto">
              {filteredSnippets.length === 0 ? (
                <div className="py-4 text-center text-xs" style={{ color: 'var(--oc-text-muted)' }}>
                  該当するスニペットがありません。
                </div>
              ) : (
                filteredSnippets.map((s) => {
                  const isSel = selectedSnippet?.id === s.id;
                  return (
                    <div
                      key={s.id}
                      className="flex items-center justify-between gap-1 border px-2 py-1.5"
                      style={{
                        borderColor: isSel ? 'var(--oc-accent)' : 'var(--oc-border)',
                        backgroundColor: isSel ? 'var(--oc-panel-float)' : 'var(--oc-panel-sub)',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedSnippetId(s.id)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="truncate text-xs font-medium">{s.name}</div>
                        <div className="truncate text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>
                          {s.category} · {s.description}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onInsertSnippet(s.code)}
                        className="oc-btn-primary shrink-0 px-2 text-[11px] font-medium"
                        aria-label={`${s.name} をエディタに挿入`}
                      >
                        挿入
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            {/* Selected Snippet Preview */}
            {selectedSnippet && (
              <div className="oc-glass-sub space-y-1.5 p-2">
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate text-xs font-semibold">{selectedSnippet.name}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setEditingSnippet(selectedSnippet)}
                      className="oc-btn px-1.5 text-[11px]"
                      aria-label={`${selectedSnippet.name} を編集`}
                    >
                      編集
                    </button>
                    {!selectedSnippet.builtIn && (
                      <button
                        type="button"
                        onClick={() => onDeleteSnippet(selectedSnippet.id)}
                        className="oc-btn px-1.5 text-[11px]"
                        style={{ color: 'var(--oc-error)' }}
                        aria-label={`${selectedSnippet.name} を削除`}
                      >
                        削除
                      </button>
                    )}
                  </div>
                </div>
                <pre
                  className="oc-mono max-h-40 overflow-auto border p-2 text-[11px] leading-relaxed"
                  style={{ borderColor: 'var(--oc-border)', backgroundColor: 'var(--oc-bg)' }}
                >
                  {selectedSnippet.code}
                </pre>
              </div>
            )}
          </div>
        )}

        {activeTab === 'tests' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-semibold">テストケース ({fileTestCases.length})</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setEditingTest({
                      id: `tc-${Date.now()}`,
                      fileId: activeFileId,
                      name: `Test #${fileTestCases.length + 1}`,
                      stdin: '',
                      expectedOutput: '',
                      enabled: true,
                      createdAt: Date.now(),
                      updatedAt: Date.now(),
                    })
                  }
                  className="oc-btn flex items-center gap-1 px-2 text-xs"
                  aria-label="テストケースを追加"
                >
                  <Plus className="h-3 w-3" />
                  <span>追加</span>
                </button>
                <button
                  type="button"
                  onClick={onRunAllTests}
                  disabled={isRunningTests || fileTestCases.filter((t) => t.enabled).length === 0}
                  className="oc-btn-primary flex items-center gap-1 px-2 text-xs disabled:opacity-50"
                  aria-label="全テスト一括実行"
                >
                  {isRunningTests ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Play className="h-3 w-3" />
                  )}
                  <span>一括実行</span>
                </button>
              </div>
            </div>

            {/* Comparison Options */}
            <div className="oc-glass-sub space-y-1 p-2 text-[11px]">
              <div className="font-semibold" style={{ color: 'var(--oc-text-muted)' }}>
                出力比較オプション
              </div>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={settings.compiler.testComparison.ignoreTrailingNewline}
                  onChange={(e) =>
                    onUpdateSettings((prev) => ({
                      ...prev,
                      compiler: {
                        ...prev.compiler,
                        testComparison: {
                          ...prev.compiler.testComparison,
                          ignoreTrailingNewline: e.target.checked,
                        },
                      },
                    }))
                  }
                />
                <span>末尾の改行を無視</span>
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={settings.compiler.testComparison.ignoreTrailingWhitespace}
                  onChange={(e) =>
                    onUpdateSettings((prev) => ({
                      ...prev,
                      compiler: {
                        ...prev.compiler,
                        testComparison: {
                          ...prev.compiler.testComparison,
                          ignoreTrailingWhitespace: e.target.checked,
                        },
                      },
                    }))
                  }
                />
                <span>行末の空白を無視</span>
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={settings.compiler.testComparison.caseSensitive}
                  onChange={(e) =>
                    onUpdateSettings((prev) => ({
                      ...prev,
                      compiler: {
                        ...prev.compiler,
                        testComparison: {
                          ...prev.compiler.testComparison,
                          caseSensitive: e.target.checked,
                        },
                      },
                    }))
                  }
                />
                <span>大文字・小文字を区別</span>
              </label>
            </div>

            {testResults.length > 0 && (
              <div
                className="oc-tabular flex items-center justify-between border px-2 py-1.5 text-xs font-medium"
                style={{ borderColor: 'var(--oc-border)', backgroundColor: 'var(--oc-panel-float)' }}
              >
                <span style={{ color: 'var(--oc-success)' }}>PASS: {passedCount}</span>
                <span style={{ color: failedCount > 0 ? 'var(--oc-error)' : 'var(--oc-text-muted)' }}>
                  FAIL/ERR: {failedCount}
                </span>
              </div>
            )}

            {editingTest && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!editingTest.name.trim()) {
                    onNotify('warning', 'テストケース名を入力してください。');
                    return;
                  }
                  onSaveTestCase({ ...editingTest, updatedAt: Date.now() });
                  onSelectTestCase(editingTest.id);
                  setEditingTest(null);
                }}
                className="oc-glass-sub space-y-1.5 p-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">テストケース編集</span>
                  <button type="button" onClick={() => setEditingTest(null)} aria-label="テスト編集を閉じる">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <input
                  type="text"
                  value={editingTest.name}
                  onChange={(e) => setEditingTest({ ...editingTest, name: e.target.value })}
                  placeholder="テスト名"
                  aria-label="テストケース名"
                  className="oc-input w-full px-2 text-xs"
                />
                <label className="block text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>
                  標準入力 (stdin)
                  <textarea
                    value={editingTest.stdin}
                    onChange={(e) => setEditingTest({ ...editingTest, stdin: e.target.value })}
                    rows={3}
                    className="oc-input oc-mono mt-0.5 w-full p-1.5 text-xs"
                  />
                </label>
                <label className="block text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>
                  期待する出力
                  <textarea
                    value={editingTest.expectedOutput}
                    onChange={(e) => setEditingTest({ ...editingTest, expectedOutput: e.target.value })}
                    rows={3}
                    className="oc-input oc-mono mt-0.5 w-full p-1.5 text-xs"
                  />
                </label>
                <button type="submit" className="oc-btn-primary w-full text-xs font-medium">
                  テストケース保存
                </button>
              </form>
            )}

            {/* Test Cases List */}
            {fileTestCases.length === 0 ? (
              <div className="py-4 text-center text-xs" style={{ color: 'var(--oc-text-muted)' }}>
                このファイルにはテストケースがありません。「追加」から登録できます。
              </div>
            ) : (
              <div className="space-y-1.5">
                {fileTestCases.map((tc) => {
                  const res = testResults.find((r) => r.testCaseId === tc.id);
                  const isExpanded = expandedDiffId === tc.id;
                  const isSel = activeTestCaseId === tc.id;
                  return (
                    <div
                      key={tc.id}
                      className="border"
                      style={{
                        borderColor: isSel ? 'var(--oc-accent)' : 'var(--oc-border)',
                        backgroundColor: 'var(--oc-panel-sub)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-1 px-2 py-1.5">
                        <div className="flex min-w-0 flex-1 items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={tc.enabled}
                            onChange={(e) => onSaveTestCase({ ...tc, enabled: e.target.checked, updatedAt: Date.now() })}
                            aria-label={`${tc.name} を有効化`}
                          />
                          <button
                            type="button"
                            onClick={() => onSelectTestCase(tc.id)}
                            className="min-w-0 flex-1 truncate text-left text-xs font-medium"
                          >
                            {tc.name}
                          </button>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          {res && (
                            <span
                              className="oc-tabular text-[11px] font-bold"
                              style={{
                                color:
                                  res.status === 'PASS'
                                    ? 'var(--oc-success)'
                                    : res.status === 'TIMEOUT'
                                      ? 'var(--oc-warning)'
                                      : 'var(--oc-error)',
                              }}
                            >
                              {res.status}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => setEditingTest(tc)}
                            className="p-1"
                            aria-label={`${tc.name} を編集`}
                          >
                            <Edit3 className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTestCase(tc.id)}
                            className="p-1"
                            style={{ color: 'var(--oc-error)' }}
                            aria-label={`${tc.name} を削除`}
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                      {res && (
                        <div className="border-t px-2 py-1 text-[11px]" style={{ borderColor: 'var(--oc-border)' }}>
                          <button
                            type="button"
                            onClick={() => setExpandedDiffId(isExpanded ? null : tc.id)}
                            className="flex w-full items-center justify-between"
                            style={{ color: 'var(--oc-text-muted)' }}
                          >
                            <span>差分・詳細を表示</span>
                            {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                          </button>
                          {isExpanded && (
                            <div className="oc-mono mt-1.5 space-y-1 text-[11px]">
                              <div>
                                <div style={{ color: 'var(--oc-text-muted)' }}>期待値:</div>
                                <pre className="overflow-x-auto border p-1" style={{ borderColor: 'var(--oc-border)' }}>
                                  {res.expectedOutput || '(空)'}
                                </pre>
                              </div>
                              <div>
                                <div style={{ color: 'var(--oc-text-muted)' }}>実際の出力:</div>
                                <pre className="overflow-x-auto border p-1" style={{ borderColor: 'var(--oc-border)' }}>
                                  {res.actualOutput || res.stderr || res.compileOutput || '(空)'}
                                </pre>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'history' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">実行履歴 ({history.length})</span>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={() => setConfirmClearHistory((v) => !v)}
                  className="oc-btn px-2 text-[11px]"
                  style={{ color: 'var(--oc-error)' }}
                >
                  全削除
                </button>
              )}
            </div>
            {confirmClearHistory && (
              <div className="oc-glass-sub flex items-center justify-between p-2 text-xs">
                <span>すべての履歴を削除しますか？</span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      onClearHistory();
                      setConfirmClearHistory(false);
                    }}
                    className="px-2 py-0.5 text-white"
                    style={{ backgroundColor: 'var(--oc-error)' }}
                  >
                    実行
                  </button>
                  <button type="button" onClick={() => setConfirmClearHistory(false)} className="oc-btn px-2">
                    取消
                  </button>
                </div>
              </div>
            )}

            {history.length === 0 ? (
              <div className="py-4 text-center text-xs" style={{ color: 'var(--oc-text-muted)' }}>
                まだ実行履歴がありません。コードを実行するとここに記録されます。
              </div>
            ) : (
              <div className="space-y-1.5">
                {history.map((item) => {
                  const isOpen = selectedHistoryId === item.id;
                  const statusColor =
                    item.status === 'SUCCESS'
                      ? 'var(--oc-success)'
                      : item.status === 'TIMEOUT'
                        ? 'var(--oc-warning)'
                        : 'var(--oc-error)';
                  return (
                    <div
                      key={item.id}
                      className="border"
                      style={{ borderColor: 'var(--oc-border)', backgroundColor: 'var(--oc-panel-sub)' }}
                    >
                      <div className="flex items-center justify-between gap-1 px-2 py-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedHistoryId(isOpen ? null : item.id)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="flex items-center gap-1.5 text-xs">
                            <span className="font-bold" style={{ color: statusColor }}>
                              {item.status}
                            </span>
                            <span className="truncate font-medium">{item.fileName}</span>
                          </div>
                          <div className="oc-tabular text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>
                            {new Date(item.createdAt).toLocaleTimeString()} · {item.std.toUpperCase()} ·{' '}
                            {item.executionTime !== null ? `${item.executionTime}ms` : '-'}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteHistory(item.id)}
                          className="p-1"
                          style={{ color: 'var(--oc-text-muted)' }}
                          aria-label={`履歴 ${item.fileName} を削除`}
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                      {isOpen && (
                        <div className="space-y-1.5 border-t p-2 text-xs" style={{ borderColor: 'var(--oc-border)' }}>
                          <div className="oc-mono max-h-24 overflow-auto border p-1.5 text-[11px]" style={{ borderColor: 'var(--oc-border)' }}>
                            {item.stdout || item.stderr || item.compileOutput || '(出力なし)'}
                          </div>
                          <button
                            type="button"
                            onClick={() => onRestoreHistoryCode(item)}
                            className="oc-btn-primary w-full text-xs"
                          >
                            この時点のコードを復元
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="space-y-3">
            <div className="text-xs font-semibold">クイック設定</div>
            <label className="block space-y-1 text-xs">
              <span style={{ color: 'var(--oc-text-muted)' }}>テーマプリセット</span>
              <select
                value={settings.activeThemeId}
                onChange={(e) =>
                  onUpdateSettings((prev) => ({ ...prev, activeThemeId: e.target.value }))
                }
                className="oc-input w-full px-2 text-xs"
              >
                {[...BUILTIN_THEMES, ...settings.customThemes].map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 text-xs">
              <span style={{ color: 'var(--oc-text-muted)' }}>
                エディタ文字サイズ: <span className="oc-tabular">{settings.editor.fontSize}px</span>
              </span>
              <input
                type="range"
                min={11}
                max={24}
                value={settings.editor.fontSize}
                onChange={(e) =>
                  onUpdateSettings((prev) => ({
                    ...prev,
                    editor: { ...prev.editor, fontSize: Number(e.target.value) },
                  }))
                }
                className="w-full"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span style={{ color: 'var(--oc-text-muted)' }}>
                UI 密度
              </span>
              <select
                value={settings.appearance.density}
                onChange={(e) =>
                  onUpdateSettings((prev) => ({
                    ...prev,
                    appearance: {
                      ...prev.appearance,
                      density: e.target.value as UserSettings['appearance']['density'],
                    },
                  }))
                }
                className="oc-input w-full px-2 text-xs"
              >
                <option value="compact">コンパクト</option>
                <option value="standard">標準</option>
                <option value="comfortable">ゆったり</option>
              </select>
            </label>
            <button
              type="button"
              onClick={() => onOpenSettingsModal('appearance')}
              className="oc-btn-primary flex w-full items-center justify-center gap-1.5 text-xs font-medium"
            >
              <Sliders className="h-3.5 w-3.5" />
              <span>詳細設定スタジオを開く</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// Output Panel Content
// ============================================================================

interface OutputPanelContentProps {
  activeTab: OutputTabId;
  enabledTabs: OutputTabId[];
  onChangeTab: (tab: OutputTabId) => void;
  lastResult: CompileResult | null;
  diagnostics: CompilerDiagnostic[];
  testResults: TestRunResult[];
  isCompiling: boolean;
  onJumpToLine: (line: number, column: number) => void;
  onClearOutput: () => void;
}

const OUTPUT_TAB_LABELS: Record<OutputTabId, string> = {
  result: '実行結果',
  stdout: '標準出力',
  stderr: '標準エラー出力',
  compile: 'コンパイルログ',
  terminal: 'ターミナル',
  tests: 'テスト結果',
};

export const OutputPanelContent: React.FC<OutputPanelContentProps> = ({
  activeTab,
  enabledTabs,
  onChangeTab,
  lastResult,
  diagnostics,
  testResults,
  isCompiling,
  onJumpToLine,
  onClearOutput,
}) => {
  const verdictColor =
    lastResult?.verdict === 'SUCCESS'
      ? 'var(--oc-success)'
      : lastResult?.verdict === 'TIMEOUT'
        ? 'var(--oc-warning)'
        : 'var(--oc-error)';

  const tabsToShow = enabledTabs.length > 0 ? enabledTabs : (Object.keys(OUTPUT_TAB_LABELS) as OutputTabId[]);

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div
        className="flex shrink-0 items-center justify-between border-b px-2"
        style={{ borderColor: 'var(--oc-border)', backgroundColor: 'var(--oc-panel-sub)' }}
      >
        <div className="flex items-center overflow-x-auto">
          {tabsToShow.map((tab) => {
            const isAct = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => onChangeTab(tab)}
                className="px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors"
                style={{
                  borderBottom: isAct ? '2px solid var(--oc-accent)' : '2px solid transparent',
                  color: isAct ? 'var(--oc-text)' : 'var(--oc-text-muted)',
                }}
              >
                {OUTPUT_TAB_LABELS[tab]}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-2 py-1">
          {isCompiling && (
            <span className="flex items-center gap-1 text-xs" style={{ color: 'var(--oc-accent)' }}>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>処理中</span>
            </span>
          )}
          <button
            type="button"
            onClick={onClearOutput}
            className="oc-btn px-2 text-[11px]"
            aria-label="出力をクリア"
          >
            クリア
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-2.5">
        {activeTab === 'result' && (
          <div className="space-y-2">
            {!lastResult ? (
              <div className="text-xs" style={{ color: 'var(--oc-text-muted)' }}>
                「コンパイル＆実行」(Ctrl+Enter) を押すと、Judge0 サンドボックスでの実行結果がここに表示されます。
              </div>
            ) : (
              <>
                <div
                  className="flex flex-wrap items-center justify-between gap-2 border px-3 py-2"
                  style={{ borderColor: verdictColor, backgroundColor: 'var(--oc-panel-sub)' }}
                >
                  <div className="flex items-center gap-2">
                    {lastResult.verdict === 'SUCCESS' ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: verdictColor }} />
                    ) : lastResult.verdict === 'TIMEOUT' ? (
                      <Clock className="h-4 w-4 shrink-0" style={{ color: verdictColor }} />
                    ) : (
                      <XCircle className="h-4 w-4 shrink-0" style={{ color: verdictColor }} />
                    )}
                    <div>
                      <div className="text-xs font-bold" style={{ color: verdictColor }}>
                        {lastResult.verdict} — {lastResult.summary}
                      </div>
                      {lastResult.hint && (
                        <div className="text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>
                          対処方法: {lastResult.hint}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="oc-tabular oc-mono flex items-center gap-3 text-xs" style={{ color: 'var(--oc-text-muted)' }}>
                    <span>時間: {lastResult.executionTimeMs !== null ? `${lastResult.executionTimeMs} ms` : '-'}</span>
                    <span>メモリ: {lastResult.memoryKb !== null ? `${lastResult.memoryKb} KB` : '-'}</span>
                  </div>
                </div>

                {diagnostics.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-xs font-semibold">診断メッセージ (クリックで該当行へ移動)</div>
                    {diagnostics.map((d, idx) => (
                      <button
                        key={`${d.line}-${d.column}-${idx}`}
                        type="button"
                        onClick={() => onJumpToLine(d.line, d.column)}
                        className="oc-mono flex w-full items-start gap-2 border px-2 py-1 text-left text-xs hover:opacity-90"
                        style={{
                          borderColor: d.severity === 'error' ? 'var(--oc-error)' : 'var(--oc-warning)',
                          backgroundColor: 'var(--oc-panel-sub)',
                        }}
                      >
                        <span
                          className="shrink-0 font-bold"
                          style={{ color: d.severity === 'error' ? 'var(--oc-error)' : 'var(--oc-warning)' }}
                        >
                          L{d.line}:{d.column}
                        </span>
                        <span className="break-all">{d.message}</span>
                      </button>
                    ))}
                  </div>
                )}

                {lastResult.stdout && (
                  <div>
                    <div className="mb-1 text-[11px] font-semibold" style={{ color: 'var(--oc-text-muted)' }}>
                      標準出力
                    </div>
                    <pre
                      className="oc-mono overflow-auto border p-2 text-xs leading-relaxed"
                      style={{ borderColor: 'var(--oc-border)', backgroundColor: 'var(--oc-bg)' }}
                    >
                      {lastResult.stdout}
                    </pre>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {activeTab === 'stdout' && (
          <pre
            className="oc-mono min-h-full overflow-auto border p-2 text-xs leading-relaxed"
            style={{ borderColor: 'var(--oc-border)', backgroundColor: 'var(--oc-bg)' }}
          >
            {lastResult?.stdout || '(標準出力はありません)'}
          </pre>
        )}

        {activeTab === 'stderr' && (
          <pre
            className="oc-mono min-h-full overflow-auto border p-2 text-xs leading-relaxed"
            style={{
              borderColor: 'var(--oc-border)',
              backgroundColor: 'var(--oc-bg)',
              color: lastResult?.stderr ? 'var(--oc-error)' : 'var(--oc-text-muted)',
            }}
          >
            {lastResult?.stderr || '(標準エラー出力はありません)'}
          </pre>
        )}

        {activeTab === 'compile' && (
          <pre
            className="oc-mono min-h-full overflow-auto border p-2 text-xs leading-relaxed"
            style={{ borderColor: 'var(--oc-border)', backgroundColor: 'var(--oc-bg)' }}
          >
            {lastResult
              ? `[Options] ${lastResult.compilerOptions || ''}\n[Status] ${lastResult.statusDescription}\n\n${
                  lastResult.compileOutput || 'コンパイル出力はありません。'
                }`
              : '(コンパイルログはまだありません)'}
          </pre>
        )}

        {activeTab === 'terminal' && (
          <div
            className="oc-mono min-h-full border p-2.5 text-xs leading-relaxed"
            style={{ borderColor: 'var(--oc-border)', backgroundColor: '#0E1014', color: '#E4E4E7' }}
          >
            <div style={{ color: 'var(--oc-accent)' }}>
              $ g++ {lastResult?.compilerOptions || '-std=c++20 -O2'} main.cpp -o main && ./main
            </div>
            {lastResult ? (
              <>
                {lastResult.compileOutput && (
                  <pre className="mt-1 whitespace-pre-wrap text-amber-300">{lastResult.compileOutput}</pre>
                )}
                {lastResult.stdout && (
                  <pre className="mt-1 whitespace-pre-wrap text-zinc-100">{lastResult.stdout}</pre>
                )}
                {lastResult.stderr && (
                  <pre className="mt-1 whitespace-pre-wrap text-red-400">{lastResult.stderr}</pre>
                )}
                <div className="mt-2 text-[11px] text-zinc-400">
                  [Process finished: {lastResult.verdict} | {lastResult.executionTimeMs ?? '-'} ms |{' '}
                  {lastResult.memoryKb ?? '-'} KB]
                </div>
              </>
            ) : (
              <div className="mt-1 text-zinc-500">待機中...</div>
            )}
          </div>
        )}

        {activeTab === 'tests' && (
          <div className="space-y-2">
            {testResults.length === 0 ? (
              <div className="text-xs" style={{ color: 'var(--oc-text-muted)' }}>
                テストケースの一括実行結果がここに表示されます。
              </div>
            ) : (
              testResults.map((r) => (
                <div
                  key={r.testCaseId}
                  className="border p-2 text-xs"
                  style={{ borderColor: 'var(--oc-border)', backgroundColor: 'var(--oc-panel-sub)' }}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{r.testCaseName}</span>
                    <div className="oc-tabular flex items-center gap-3">
                      <span style={{ color: 'var(--oc-text-muted)' }}>
                        {r.executionTimeMs !== null ? `${r.executionTimeMs}ms` : '-'}
                      </span>
                      <span
                        className="font-bold"
                        style={{
                          color:
                            r.status === 'PASS'
                              ? 'var(--oc-success)'
                              : r.status === 'TIMEOUT'
                                ? 'var(--oc-warning)'
                                : 'var(--oc-error)',
                        }}
                      >
                        {r.status}
                      </span>
                    </div>
                  </div>
                  {r.status !== 'PASS' && (
                    <div className="oc-mono mt-1.5 grid grid-cols-1 gap-2 md:grid-cols-2">
                      <div>
                        <div className="text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>
                          期待する出力
                        </div>
                        <pre className="overflow-auto border p-1.5 text-[11px]" style={{ borderColor: 'var(--oc-border)' }}>
                          {r.expectedOutput || '(空)'}
                        </pre>
                      </div>
                      <div>
                        <div className="text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>
                          実際の出力
                        </div>
                        <pre className="overflow-auto border p-1.5 text-[11px]" style={{ borderColor: 'var(--oc-border)' }}>
                          {r.actualOutput || r.stderr || r.compileOutput || '(空)'}
                        </pre>
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// Auxiliary Panel Content
// ============================================================================

interface AuxPanelContentProps {
  activeTab: AuxTabId;
  enabledTabs: AuxTabId[];
  onChangeTab: (tab: AuxTabId) => void;
  stdin: string;
  onChangeStdin: (val: string) => void;
  activeTestCase: TestCase | null;
  activeFile: IdeFile | null;
  lastResult: CompileResult | null;
  settings: UserSettings;
  onUpdateSettings: (updater: (prev: UserSettings) => UserSettings) => void;
  availableCompilers: Array<{ id: number; name: string }>;
}

const AUX_TAB_LABELS: Record<AuxTabId, string> = {
  stdin: '標準入力',
  'test-detail': 'テスト詳細',
  'run-config': '実行設定',
  metrics: '実行計測',
};

export const AuxPanelContent: React.FC<AuxPanelContentProps> = ({
  activeTab,
  enabledTabs,
  onChangeTab,
  stdin,
  onChangeStdin,
  activeTestCase,
  activeFile,
  lastResult,
  settings,
  onUpdateSettings,
  availableCompilers,
}) => {
  const [flagError, setFlagError] = useState<string | null>(null);
  const tabsToShow = enabledTabs.length > 0 ? enabledTabs : (Object.keys(AUX_TAB_LABELS) as AuxTabId[]);

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div
        className="flex shrink-0 items-center overflow-x-auto border-b px-1"
        style={{ borderColor: 'var(--oc-border)', backgroundColor: 'var(--oc-panel-sub)' }}
      >
        {tabsToShow.map((tab) => {
          const isAct = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => onChangeTab(tab)}
              className="px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-colors"
              style={{
                borderBottom: isAct ? '2px solid var(--oc-accent)' : '2px solid transparent',
                color: isAct ? 'var(--oc-text)' : 'var(--oc-text-muted)',
              }}
            >
              {AUX_TAB_LABELS[tab]}
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-auto p-2.5">
        {activeTab === 'stdin' && (
          <div className="flex h-full flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="stdin-textarea" className="font-semibold">
                標準入力 (stdin)
              </label>
              <button
                type="button"
                onClick={() => onChangeStdin('')}
                className="oc-btn px-2 text-[11px]"
              >
                クリア
              </button>
            </div>
            <textarea
              id="stdin-textarea"
              value={stdin}
              onChange={(e) => onChangeStdin(e.target.value)}
              placeholder="プログラムに渡す標準入力をここに記述..."
              className="oc-input oc-mono flex-1 resize-none p-2 text-xs leading-relaxed"
            />
          </div>
        )}

        {activeTab === 'test-detail' && (
          <div className="space-y-2 text-xs">
            {!activeTestCase ? (
              <div style={{ color: 'var(--oc-text-muted)' }}>
                サイドバーのテストケースを選択すると詳細がここに表示されます。
              </div>
            ) : (
              <>
                <div className="font-semibold">{activeTestCase.name}</div>
                <div>
                  <div className="mb-1 text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>
                    標準入力
                  </div>
                  <pre className="oc-mono overflow-auto border p-2 text-[11px]" style={{ borderColor: 'var(--oc-border)' }}>
                    {activeTestCase.stdin || '(空)'}
                  </pre>
                </div>
                <div>
                  <div className="mb-1 text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>
                    期待する出力
                  </div>
                  <pre className="oc-mono overflow-auto border p-2 text-[11px]" style={{ borderColor: 'var(--oc-border)' }}>
                    {activeTestCase.expectedOutput || '(空)'}
                  </pre>
                </div>
                <button
                  type="button"
                  onClick={() => onChangeStdin(activeTestCase.stdin)}
                  className="oc-btn w-full text-xs"
                >
                  この標準入力を stdin 欄へコピー
                </button>
              </>
            )}
          </div>
        )}

        {activeTab === 'run-config' && (
          <div className="space-y-2.5 text-xs">
            <label className="block space-y-1">
              <span style={{ color: 'var(--oc-text-muted)' }}>C++ 標準規格</span>
              <select
                value={settings.compiler.std}
                onChange={(e) =>
                  onUpdateSettings((prev) => ({
                    ...prev,
                    compiler: { ...prev.compiler, std: e.target.value as CppStandard },
                  }))
                }
                className="oc-input w-full px-2 text-xs"
              >
                <option value="c++17">C++17</option>
                <option value="c++20">C++20</option>
                <option value="c++23">C++23</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span style={{ color: 'var(--oc-text-muted)' }}>コンパイラ (Judge0)</span>
              <select
                value={settings.compiler.languageId}
                onChange={(e) =>
                  onUpdateSettings((prev) => ({
                    ...prev,
                    compiler: { ...prev.compiler, languageId: Number(e.target.value) },
                  }))
                }
                className="oc-input w-full px-2 text-xs"
              >
                {availableCompilers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span style={{ color: 'var(--oc-text-muted)' }}>
                実行時間制限: <span className="oc-tabular">{settings.compiler.cpuTimeLimit} 秒</span>
              </span>
              <input
                type="range"
                min={1}
                max={10}
                step={0.5}
                value={settings.compiler.cpuTimeLimit}
                onChange={(e) =>
                  onUpdateSettings((prev) => ({
                    ...prev,
                    compiler: { ...prev.compiler, cpuTimeLimit: Number(e.target.value) },
                  }))
                }
                className="w-full"
              />
            </label>

            <label className="block space-y-1">
              <span style={{ color: 'var(--oc-text-muted)' }}>
                メモリ制限: <span className="oc-tabular">{Math.round(settings.compiler.memoryLimitKb / 1024)} MB</span>
              </span>
              <select
                value={settings.compiler.memoryLimitKb}
                onChange={(e) =>
                  onUpdateSettings((prev) => ({
                    ...prev,
                    compiler: { ...prev.compiler, memoryLimitKb: Number(e.target.value) },
                  }))
                }
                className="oc-input w-full px-2 text-xs"
              >
                <option value={65536}>64 MB</option>
                <option value={131072}>128 MB</option>
                <option value={262144}>256 MB</option>
                <option value={524288}>512 MB</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span style={{ color: 'var(--oc-text-muted)' }}>追加コンパイルオプション</span>
              <input
                type="text"
                value={settings.compiler.compilerOptions}
                onChange={(e) => {
                  const raw = e.target.value;
                  const check = validateCompilerOptions(raw);
                  setFlagError(check.valid ? null : check.error || '無効なオプション');
                  onUpdateSettings((prev) => ({
                    ...prev,
                    compiler: { ...prev.compiler, compilerOptions: raw },
                  }));
                }}
                placeholder="-O2 -Wall -Wextra"
                className="oc-input oc-mono w-full px-2 text-xs"
              />
              {flagError && <span style={{ color: 'var(--oc-error)' }}>{flagError}</span>}
            </label>
          </div>
        )}

        {activeTab === 'metrics' && (
          <div className="space-y-2 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <div className="oc-glass-sub p-2">
                <div className="text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>実行時間</div>
                <div className="oc-tabular oc-mono mt-0.5 text-sm font-bold">
                  {lastResult?.executionTimeMs !== null && lastResult?.executionTimeMs !== undefined
                    ? `${lastResult.executionTimeMs} ms`
                    : '-'}
                </div>
              </div>
              <div className="oc-glass-sub p-2">
                <div className="text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>メモリ使用量</div>
                <div className="oc-tabular oc-mono mt-0.5 text-sm font-bold">
                  {lastResult?.memoryKb !== null && lastResult?.memoryKb !== undefined
                    ? `${lastResult.memoryKb} KB`
                    : '-'}
                </div>
              </div>
              <div className="oc-glass-sub p-2">
                <div className="text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>行数</div>
                <div className="oc-tabular oc-mono mt-0.5 text-sm font-bold">
                  {activeFile ? activeFile.content.split('\n').length : 0}
                </div>
              </div>
              <div className="oc-glass-sub p-2">
                <div className="text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>バイト数</div>
                <div className="oc-tabular oc-mono mt-0.5 text-sm font-bold">
                  {activeFile ? new Blob([activeFile.content]).size : 0} B
                </div>
              </div>
            </div>
            <div className="oc-glass-sub p-2">
              <div className="text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>最終ステータス</div>
              <div className="mt-0.5 font-semibold">
                {lastResult ? `${lastResult.verdict} (${lastResult.statusDescription})` : '未実行'}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// Command Palette Modal
// ============================================================================

interface CommandPaletteModalProps {
  open: boolean;
  commands: CommandItem[];
  recentCommandIds: string[];
  onClose: () => void;
  onExecute: (commandId: string) => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  open,
  commands,
  recentCommandIds,
  onClose,
  onExecute,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      const recentSet = new Set(recentCommandIds);
      const recents = recentCommandIds
        .map((id) => commands.find((c) => c.id === id))
        .filter((c): c is CommandItem => Boolean(c));
      const rest = commands.filter((c) => !recentSet.has(c.id));
      return [...recents, ...rest];
    }
    return commands.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        (c.keywords || '').toLowerCase().includes(q)
    );
  }, [commands, recentCommandIds, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
    }
  }, [open]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => Math.min(filtered.length - 1, prev + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => Math.max(0, prev - 1));
    } else if (e.key === 'Enter' && filtered[selectedIndex]) {
      e.preventDefault();
      onExecute(filtered[selectedIndex].id);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 pt-20"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="コマンドパレット"
    >
      <div className="oc-glass-float w-full max-w-xl border shadow-2xl" onKeyDown={handleKeyDown}>
        <div className="flex items-center gap-2 border-b px-3 py-2" style={{ borderColor: 'var(--oc-border)' }}>
          <Terminal className="h-4 w-4 shrink-0" style={{ color: 'var(--oc-accent)' }} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="コマンドを検索... (Esc で閉じる)"
            aria-label="コマンド検索"
            className="w-full bg-transparent text-sm outline-none"
            autoFocus
          />
          <button type="button" onClick={onClose} aria-label="コマンドパレットを閉じる" className="p-1">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-80 overflow-y-auto p-1">
          {filtered.length === 0 ? (
            <div className="p-4 text-center text-xs" style={{ color: 'var(--oc-text-muted)' }}>
              一致するコマンドが見つかりません。
            </div>
          ) : (
            filtered.map((cmd, idx) => {
              const isRecent = !query.trim() && recentCommandIds.includes(cmd.id);
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={cmd.id}
                  type="button"
                  onClick={() => {
                    onExecute(cmd.id);
                    onClose();
                  }}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className="flex w-full items-center justify-between px-3 py-2 text-left text-xs"
                  style={{
                    backgroundColor: isSelected ? 'var(--oc-accent)' : 'transparent',
                    color: isSelected ? '#FFFFFF' : 'var(--oc-text)',
                  }}
                >
                  <div className="flex items-center gap-2">
                    <span className="opacity-75">[{cmd.category}]</span>
                    <span className="font-medium">{cmd.label}</span>
                    {isRecent && (
                      <span className="text-[10px] opacity-80">最近使用</span>
                    )}
                  </div>
                  {cmd.shortcut && (
                    <span className="oc-mono text-[11px] opacity-80">{cmd.shortcut}</span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Settings, Theme & Flexible Layout Studio Modal
// ============================================================================

interface SettingsModalProps {
  open: boolean;
  initialTab: 'editor' | 'appearance' | 'layout' | 'json';
  settings: UserSettings;
  previousSettingsSnapshot: UserSettings | null;
  activeTheme: ThemeDefinition;
  activeLayout: LayoutConfig;
  currentBreakpoint: BreakpointKey;
  onClose: () => void;
  onUpdateSettings: (updater: (prev: UserSettings) => UserSettings) => void;
  onUpdateActiveLayout: (updater: (prev: LayoutConfig) => LayoutConfig) => void;
  onUndoLastSettings: () => void;
  onResetCurrentTheme: () => void;
  onResetAllSettings: () => void;
  onSaveNamedLayout: (name: string) => void;
  onSwitchNamedLayout: (presetId: string) => void;
  onDuplicateNamedLayout: (presetId: string) => void;
  onRenameNamedLayout: (presetId: string, name: string) => void;
  onDeleteNamedLayout: (presetId: string) => void;
  onResetCurrentLayout: () => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', message: string) => void;
}

const TOOLBAR_LABELS: Record<ToolbarActionId, string> = {
  new_file: '新規ファイル',
  open_file: '開く',
  save_file: '保存',
  save_as: '名前を付けて保存',
  download_file: 'ダウンロード',
  undo: '元に戻す',
  redo: 'やり直し',
  compile: 'コンパイル',
  run: '実行',
  compile_run: 'コンパイル＆実行',
  std_select: 'C++標準規格',
  layout_edit: 'レイアウト編集',
  settings: '設定',
  command_palette: 'コマンドパレット',
};

export const SettingsStudioModal: React.FC<SettingsModalProps> = ({
  open,
  initialTab,
  settings,
  previousSettingsSnapshot,
  activeTheme,
  activeLayout,
  currentBreakpoint,
  onClose,
  onUpdateSettings,
  onUpdateActiveLayout,
  onUndoLastSettings,
  onResetCurrentTheme,
  onResetAllSettings,
  onSaveNamedLayout,
  onSwitchNamedLayout,
  onDuplicateNamedLayout,
  onRenameNamedLayout,
  onDeleteNamedLayout,
  onResetCurrentLayout,
  onNotify,
}) => {
  const [tab, setTab] = useState<'editor' | 'appearance' | 'layout' | 'json'>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [customThemeDraft, setCustomThemeDraft] = useState<ThemeDefinition>(activeTheme);
  const [newLayoutName, setNewLayoutName] = useState('');
  const [jsonInputText, setJsonInputText] = useState('');
  const [importPreview, setImportPreview] = useState<ReturnType<typeof validateSettingsImportJson> | null>(null);
  const [hasBackup, setHasBackup] = useState(false);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setCustomThemeDraft(activeTheme);
    }
  }, [open, initialTab, activeTheme]);

  if (!open) return null;

  const isFavorite = (key: string) => settings.favoriteSettingKeys.includes(key);
  const toggleFavorite = (key: string) => {
    onUpdateSettings((prev) => {
      const exists = prev.favoriteSettingKeys.includes(key);
      return {
        ...prev,
        favoriteSettingKeys: exists
          ? prev.favoriteSettingKeys.filter((k) => k !== key)
          : [...prev.favoriteSettingKeys, key],
      };
    });
  };

  const matchesSearch = (keywords: string) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return keywords.toLowerCase().includes(q);
  };

  const allThemes = [...BUILTIN_THEMES, ...settings.customThemes];

  const handleSaveCustomTheme = (asNew: boolean) => {
    const clamped = clampThemeValues({
      ...customThemeDraft,
      id: asNew || customThemeDraft.builtIn ? `theme-custom-${Date.now()}` : customThemeDraft.id,
      name: asNew && customThemeDraft.builtIn ? `${customThemeDraft.name} (Custom)` : customThemeDraft.name,
      builtIn: false,
    });

    onUpdateSettings((prev) => {
      const exists = prev.customThemes.some((t) => t.id === clamped.id);
      const nextCustom = exists
        ? prev.customThemes.map((t) => (t.id === clamped.id ? clamped : t))
        : [...prev.customThemes, clamped];
      return {
        ...prev,
        customThemes: nextCustom,
        activeThemeId: clamped.id,
      };
    });
    onNotify('success', `テーマ「${clamped.name}」を保存して適用しました。`);
  };

  const handleDeleteCustomTheme = (id: string) => {
    onUpdateSettings((prev) => ({
      ...prev,
      customThemes: prev.customThemes.filter((t) => t.id !== id),
      activeThemeId: prev.activeThemeId === id ? 'orangecode-glass-dark' : prev.activeThemeId,
    }));
    onNotify('info', 'カスタムテーマを削除しました。');
  };

  const updateThemeInline = (patch: Partial<ThemeDefinition>) => {
    const next = clampThemeValues({ ...customThemeDraft, ...patch });
    setCustomThemeDraft(next);
    if (!next.builtIn) {
      onUpdateSettings((prev) => ({
        ...prev,
        customThemes: prev.customThemes.map((t) => (t.id === next.id ? next : t)),
      }));
    } else {
      // Auto-create editable custom theme copy when user edits a preset directly
      const copy: ThemeDefinition = {
        ...next,
        id: `theme-custom-${Date.now()}`,
        name: `${next.name} (Custom)`,
        builtIn: false,
      };
      setCustomThemeDraft(copy);
      onUpdateSettings((prev) => ({
        ...prev,
        customThemes: [...prev.customThemes, copy],
        activeThemeId: copy.id,
      }));
    }
  };

  const handleBackgroundImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4_000_000) {
      onNotify('error', '背景画像は 4MB 以下のファイルを選択してください。');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      onUpdateSettings((prev) => ({
        ...prev,
        appearance: { ...prev.appearance, backgroundImageDataUrl: dataUrl },
      }));
      onNotify('success', '背景画像を設定しました。');
    };
    reader.readAsDataURL(file);
  };

  const handleAddPanel = (kind: 'output' | 'aux') => {
    const existing = activeLayout.panels.filter((p) => p.kind === kind);
    const limit = kind === 'output' ? MAX_OUTPUT_PANELS : MAX_AUX_PANELS;
    if (existing.length >= limit) {
      onNotify('warning', `${kind === 'output' ? '出力' : '補助'}パネルは最大 ${limit} 個まで追加できます。`);
      return;
    }
    const newPanel: PanelInstance =
      kind === 'output'
        ? {
            id: `panel-output-${Date.now()}`,
            kind: 'output',
            title: `出力ビュー #${existing.length + 1}`,
            region: 'bottom',
            order: existing.length,
            visible: true,
            collapsed: false,
            widthPx: 100,
            heightPx: 210,
            widthUnit: '%',
            heightUnit: 'px',
            minWidthPx: 220,
            minHeightPx: 120,
            activeTab: 'terminal',
            enabledTabs: ['result', 'stdout', 'stderr', 'compile', 'terminal', 'tests'],
            floatingX: 160,
            floatingY: 340,
          }
        : {
            id: `panel-aux-${Date.now()}`,
            kind: 'aux',
            title: `補助パネル #${existing.length + 1}`,
            region: 'right',
            order: existing.length,
            visible: true,
            collapsed: false,
            widthPx: 280,
            heightPx: 100,
            widthUnit: 'px',
            heightUnit: '%',
            minWidthPx: 200,
            minHeightPx: 140,
            activeTab: 'metrics',
            enabledTabs: ['stdin', 'test-detail', 'run-config', 'metrics'],
            floatingX: 780,
            floatingY: 100,
          };

    onUpdateActiveLayout((prev) => ({
      ...prev,
      panels: [...prev.panels, newPanel],
    }));
    onNotify('success', `${newPanel.title} を追加しました。`);
  };

  const handleExportJson = (kind: 'settings' | 'theme' | 'layout') => {
    let payload: unknown = settings;
    let filename = 'orangecode-settings.json';
    if (kind === 'theme') {
      payload = { exportType: 'orangecode-theme', schemaVersion: SCHEMA_VERSION, theme: activeTheme };
      filename = `orangecode-theme-${activeTheme.name.toLowerCase().replace(/\s+/g, '-')}.json`;
    } else if (kind === 'layout') {
      const activePreset = settings.layoutPresets.find((p) => p.id === settings.activeLayoutPresetId);
      payload = {
        exportType: 'orangecode-layout',
        schemaVersion: SCHEMA_VERSION,
        layoutPreset: activePreset || { id: 'custom', name: 'Custom Layout', layout: activeLayout },
      };
      filename = 'orangecode-layout.json';
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('success', `${filename} をエクスポートしました。`);
  };

  const handleApplyValidatedImport = () => {
    if (!importPreview || !importPreview.valid || !importPreview.payload) return;
    window.localStorage.setItem('orangecode.settings.backup.v1', JSON.stringify(settings));
    setHasBackup(true);

    if (importPreview.kind === 'theme') {
      const importedTheme = clampThemeValues({
        ...(importPreview.payload as ThemeDefinition),
        id: `theme-imported-${Date.now()}`,
        builtIn: false,
      });
      onUpdateSettings((prev) => ({
        ...prev,
        customThemes: [...prev.customThemes, importedTheme],
        activeThemeId: importedTheme.id,
      }));
      onNotify('success', `テーマ「${importedTheme.name}」をインポートしました。`);
    } else if (importPreview.kind === 'layout') {
      const lp = importPreview.payload as NamedLayoutPreset;
      const cloned: NamedLayoutPreset = {
        ...lp,
        id: `preset-imported-${Date.now()}`,
        builtIn: false,
      };
      onUpdateSettings((prev) => ({
        ...prev,
        layoutPresets: [...prev.layoutPresets, cloned],
        activeLayoutPresetId: cloned.id,
      }));
      onNotify('success', `レイアウト「${cloned.name}」をインポートしました。`);
    } else if (importPreview.kind === 'settings') {
      const imported = importPreview.payload as UserSettings;
      onUpdateSettings(() => imported);
      onNotify('success', '設定 JSON をインポートしました。');
    }
    setImportPreview(null);
    setJsonInputText('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 md:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="OrangeCode 設定スタジオ"
    >
      <div className="oc-glass-float flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden border">
        {/* Modal Header */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5"
          style={{ borderColor: 'var(--oc-border)', backgroundColor: 'var(--oc-panel-sub)' }}
        >
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4" style={{ color: 'var(--oc-accent)' }} />
            <h2 className="text-sm font-bold">OrangeCode 設定 & カスタマイズ</h2>
            <span className="text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>
              変更はリアルタイムにプレビュー・自動保存されます
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {previousSettingsSnapshot && (
              <button type="button" onClick={onUndoLastSettings} className="oc-btn flex items-center gap-1 px-2.5 text-xs">
                <RotateCcw className="h-3.5 w-3.5" />
                <span>変更を元に戻す</span>
              </button>
            )}
            <button type="button" onClick={onResetCurrentTheme} className="oc-btn px-2.5 text-xs">
              現在のテーマを戻す
            </button>
            <button
              type="button"
              onClick={onResetAllSettings}
              className="oc-btn px-2.5 text-xs"
              style={{ color: 'var(--oc-error)' }}
            >
              初期設定に戻す
            </button>
            <button type="button" onClick={onClose} aria-label="設定を閉じる" className="oc-btn px-2">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Search & Tab Bar */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2"
          style={{ borderColor: 'var(--oc-border)' }}
        >
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                ['editor', 'エディタ設定'],
                ['appearance', '外観・ガラス・テーマ'],
                ['layout', 'レイアウト・パネル配置'],
                ['json', 'JSON 設定入出力'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className="px-3 py-1.5 text-xs font-semibold transition-colors"
                style={{
                  backgroundColor: tab === id ? 'var(--oc-accent)' : 'var(--oc-panel-sub)',
                  color: tab === id ? '#FFFFFF' : 'var(--oc-text)',
                  border: '1px solid var(--oc-border)',
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2"
              style={{ color: 'var(--oc-text-muted)' }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="設定項目を検索..."
              aria-label="設定項目を検索"
              className="oc-input w-full pr-2 pl-8 text-xs"
            />
          </div>
        </div>

        {/* Modal Body + Live Preview Strip */}
        <div className="grid flex-1 grid-cols-1 overflow-hidden lg:grid-cols-12">
          <div className="overflow-y-auto p-4 lg:col-span-8">
            {tab === 'editor' && (
              <div className="space-y-4">
                <h3 className="border-b pb-1.5 text-xs font-bold" style={{ borderColor: 'var(--oc-border)' }}>
                  Monaco エディタ設定
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {matchesSearch('フォントサイズ fontSize') && (
                    <div className="oc-glass-sub p-3">
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span>フォントサイズ ({settings.editor.fontSize}px)</span>
                        <button type="button" onClick={() => toggleFavorite('fontSize')} aria-label="フォントサイズをお気に入り">
                          <Star className="h-3.5 w-3.5" style={{ color: isFavorite('fontSize') ? 'var(--oc-amber)' : 'var(--oc-text-muted)' }} />
                        </button>
                      </div>
                      <input
                        type="range"
                        min={11}
                        max={24}
                        value={settings.editor.fontSize}
                        onChange={(e) =>
                          onUpdateSettings((p) => ({
                            ...p,
                            editor: { ...p.editor, fontSize: Number(e.target.value) },
                          }))
                        }
                        className="w-full"
                      />
                    </div>
                  )}

                  {matchesSearch('行間 lineHeight') && (
                    <div className="oc-glass-sub p-3">
                      <div className="mb-1 text-xs">行間 ({settings.editor.lineHeight.toFixed(2)})</div>
                      <input
                        type="range"
                        min={1.2}
                        max={2.2}
                        step={0.05}
                        value={settings.editor.lineHeight}
                        onChange={(e) =>
                          onUpdateSettings((p) => ({
                            ...p,
                            editor: { ...p.editor, lineHeight: Number(e.target.value) },
                          }))
                        }
                        className="w-full"
                      />
                    </div>
                  )}

                  {matchesSearch('フォント種類 fontFamily') && (
                    <label className="oc-glass-sub block p-3 text-xs">
                      <span className="mb-1 block">フォント種類</span>
                      <select
                        value={settings.editor.fontFamily}
                        onChange={(e) =>
                          onUpdateSettings((p) => ({
                            ...p,
                            editor: { ...p.editor, fontFamily: e.target.value },
                          }))
                        }
                        className="oc-input w-full px-2 text-xs"
                      >
                        <option value='"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace'>JetBrains Mono</option>
                        <option value='ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace'>System Monospace</option>
                        <option value='"Fira Code", "JetBrains Mono", monospace'>Fira Code / Mono</option>
                      </select>
                    </label>
                  )}

                  {matchesSearch('タブサイズ tabSize') && (
                    <label className="oc-glass-sub block p-3 text-xs">
                      <span className="mb-1 block">タブサイズ</span>
                      <select
                        value={settings.editor.tabSize}
                        onChange={(e) =>
                          onUpdateSettings((p) => ({
                            ...p,
                            editor: { ...p.editor, tabSize: Number(e.target.value) },
                          }))
                        }
                        className="oc-input w-full px-2 text-xs"
                      >
                        <option value={2}>2 スペース</option>
                        <option value={4}>4 スペース</option>
                        <option value={8}>8 スペース</option>
                      </select>
                    </label>
                  )}

                  {matchesSearch('行番号 lineNumbers') && (
                    <label className="oc-glass-sub block p-3 text-xs">
                      <span className="mb-1 block">行番号表示</span>
                      <select
                        value={settings.editor.lineNumbers}
                        onChange={(e) =>
                          onUpdateSettings((p) => ({
                            ...p,
                            editor: { ...p.editor, lineNumbers: e.target.value as 'on' | 'off' | 'relative' },
                          }))
                        }
                        className="oc-input w-full px-2 text-xs"
                      >
                        <option value="on">通常 (on)</option>
                        <option value="relative">相対行番号 (relative)</option>
                        <option value="off">非表示 (off)</option>
                      </select>
                    </label>
                  )}

                  {matchesSearch('カーソル cursorStyle cursorBlinking') && (
                    <div className="oc-glass-sub grid grid-cols-2 gap-2 p-3 text-xs">
                      <label>
                        <span className="mb-1 block">カーソル形状</span>
                        <select
                          value={settings.editor.cursorStyle}
                          onChange={(e) =>
                            onUpdateSettings((p) => ({
                              ...p,
                              editor: { ...p.editor, cursorStyle: e.target.value as 'line' | 'block' | 'underline' },
                            }))
                          }
                          className="oc-input w-full px-2 text-xs"
                        >
                          <option value="line">線 (line)</option>
                          <option value="block">ブロック (block)</option>
                          <option value="underline">下線 (underline)</option>
                        </select>
                      </label>
                      <label>
                        <span className="mb-1 block">点滅</span>
                        <select
                          value={settings.editor.cursorBlinking}
                          onChange={(e) =>
                            onUpdateSettings((p) => ({
                              ...p,
                              editor: { ...p.editor, cursorBlinking: e.target.value as 'blink' | 'smooth' | 'phase' | 'solid' },
                            }))
                          }
                          className="oc-input w-full px-2 text-xs"
                        >
                          <option value="blink">標準</option>
                          <option value="smooth">滑らか</option>
                          <option value="solid">固定</option>
                        </select>
                      </label>
                    </div>
                  )}
                </div>

                {/* Boolean Toggles */}
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(
                    [
                      ['autoIndent', '自動インデント'],
                      ['minimap', 'ミニマップ表示'],
                      ['folding', 'コード折りたたみ'],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="oc-glass-sub flex items-center gap-2 p-2.5 text-xs">
                      <input
                        type="checkbox"
                        checked={settings.editor[key]}
                        onChange={(e) =>
                          onUpdateSettings((p) => ({
                            ...p,
                            editor: { ...p.editor, [key]: e.target.checked },
                          }))
                        }
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                  <label className="oc-glass-sub flex items-center gap-2 p-2.5 text-xs">
                    <input
                      type="checkbox"
                      checked={settings.editor.wordWrap === 'on'}
                      onChange={(e) =>
                        onUpdateSettings((p) => ({
                          ...p,
                          editor: { ...p.editor, wordWrap: e.target.checked ? 'on' : 'off' },
                        }))
                      }
                    />
                    <span>ワードラップ</span>
                  </label>
                </div>

                {/* Editor Glass Transparency */}
                <div className="oc-glass-sub grid grid-cols-1 gap-3 p-3 sm:grid-cols-2">
                  <label className="block text-xs">
                    <span className="mb-1 block">
                      エディタ背景の透明度 (不透明度: {Math.round(activeTheme.editorOpacity * 100)}%)
                    </span>
                    <input
                      type="range"
                      min={0.55}
                      max={1}
                      step={0.01}
                      value={activeTheme.editorOpacity}
                      onChange={(e) => updateThemeInline({ editorOpacity: Number(e.target.value) })}
                      className="w-full"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="mb-1 block">エディタ背景ぼかし ({activeTheme.editorBlurPx}px)</span>
                    <input
                      type="range"
                      min={0}
                      max={16}
                      value={activeTheme.editorBlurPx}
                      onChange={(e) => updateThemeInline({ editorBlurPx: Number(e.target.value) })}
                      className="w-full"
                    />
                  </label>
                </div>
              </div>
            )}

            {tab === 'appearance' && (
              <div className="space-y-4">
                {/* Theme Presets */}
                <div>
                  <h3 className="mb-2 text-xs font-bold">テーマプリセット & カスタムテーマ</h3>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {allThemes.map((t) => {
                      const isSelected = settings.activeThemeId === t.id;
                      return (
                        <div
                          key={t.id}
                          className="flex items-center justify-between border p-2.5"
                          style={{
                            borderColor: isSelected ? 'var(--oc-accent)' : 'var(--oc-border)',
                            backgroundColor: 'var(--oc-panel-sub)',
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateSettings((p) => ({ ...p, activeThemeId: t.id }));
                              setCustomThemeDraft(t);
                            }}
                            className="flex min-w-0 flex-1 items-center gap-2 text-left text-xs"
                          >
                            <span
                              className="h-4 w-4 shrink-0 border"
                              style={{ backgroundColor: t.bgColor, borderColor: t.accentColor }}
                            />
                            <div className="min-w-0">
                              <div className="truncate font-semibold">{t.name}</div>
                              <div className="text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>
                                {t.mode === 'dark' ? 'ダーク' : 'ライト'} · ぼかし {t.blurPx}px
                              </div>
                            </div>
                          </button>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setCustomThemeDraft({
                                  ...t,
                                  id: `theme-custom-${Date.now()}`,
                                  name: `${t.name} Copy`,
                                  builtIn: false,
                                });
                              }}
                              className="oc-btn px-1.5 text-[11px]"
                              title="複製して編集"
                            >
                              複製
                            </button>
                            {!t.builtIn && (
                              <button
                                type="button"
                                onClick={() => handleDeleteCustomTheme(t.id)}
                                className="oc-btn px-1.5 text-[11px]"
                                style={{ color: 'var(--oc-error)' }}
                                aria-label={`${t.name} を削除`}
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Theme Editor */}
                <div className="oc-glass-sub space-y-3 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold">ガラス質感 & カラーカスタマイズ</span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={customThemeDraft.name}
                        onChange={(e) => setCustomThemeDraft({ ...customThemeDraft, name: e.target.value })}
                        aria-label="カスタムテーマ名"
                        className="oc-input px-2 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveCustomTheme(false)}
                        className="oc-btn-primary px-2.5 text-xs"
                      >
                        保存して適用
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {(
                      [
                        ['bgColor', '背景色'],
                        ['panelColor', 'ベースパネル'],
                        ['floatingPanelColor', '浮遊パネル'],
                        ['textColor', '通常テキスト'],
                        ['mutedTextColor', '補助テキスト'],
                        ['accentColor', 'アクセント色'],
                        ['accentBrightColor', '明るいアクセント'],
                        ['borderColor', '境界線色'],
                        ['editorBgColor', 'エディタ背景'],
                      ] as const
                    ).map(([field, label]) => (
                      <div key={field} className="border p-1.5 text-xs" style={{ borderColor: 'var(--oc-border)' }}>
                        <div className="mb-1 text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>
                          {label}
                        </div>
                        <div className="flex items-center gap-1">
                          <input
                            type="color"
                            value={customThemeDraft[field]}
                            onChange={(e) => updateThemeInline({ [field]: e.target.value })}
                            aria-label={`${label} カラーピッカー`}
                            className="h-6 w-7 cursor-pointer border-0 bg-transparent p-0"
                          />
                          <input
                            type="text"
                            value={customThemeDraft[field]}
                            onChange={(e) => updateThemeInline({ [field]: e.target.value })}
                            aria-label={`${label} HEX値`}
                            className="oc-input oc-mono w-full px-1.5 text-[11px]"
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Sliders */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="text-xs">
                      <span className="mb-1 block">パネル不透明度 ({Math.round(customThemeDraft.panelOpacity * 100)}%)</span>
                      <input
                        type="range"
                        min={0.45}
                        max={0.98}
                        step={0.01}
                        value={customThemeDraft.panelOpacity}
                        onChange={(e) => updateThemeInline({ panelOpacity: Number(e.target.value) })}
                        className="w-full"
                      />
                    </label>
                    <label className="text-xs">
                      <span className="mb-1 block">背景ぼかし ({customThemeDraft.blurPx}px)</span>
                      <input
                        type="range"
                        min={0}
                        max={24}
                        value={customThemeDraft.blurPx}
                        onChange={(e) => updateThemeInline({ blurPx: Number(e.target.value) })}
                        className="w-full"
                      />
                    </label>
                    <label className="text-xs">
                      <span className="mb-1 block">境界線の濃さ ({Math.round(customThemeDraft.borderOpacity * 100)}%)</span>
                      <input
                        type="range"
                        min={0.05}
                        max={0.45}
                        step={0.01}
                        value={customThemeDraft.borderOpacity}
                        onChange={(e) => updateThemeInline({ borderOpacity: Number(e.target.value) })}
                        className="w-full"
                      />
                    </label>
                    <label className="text-xs">
                      <span className="mb-1 block">影の強さ ({Math.round(customThemeDraft.shadowStrength * 100)}%)</span>
                      <input
                        type="range"
                        min={0}
                        max={0.6}
                        step={0.02}
                        value={customThemeDraft.shadowStrength}
                        onChange={(e) => updateThemeInline({ shadowStrength: Number(e.target.value) })}
                        className="w-full"
                      />
                    </label>
                  </div>

                  {/* Strict Square Radius Guard */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2 text-xs" style={{ borderColor: 'var(--oc-border)' }}>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={customThemeDraft.allowCustomRadius}
                        onChange={(e) =>
                          updateThemeInline({
                            allowCustomRadius: e.target.checked,
                            borderRadiusPx: e.target.checked ? customThemeDraft.borderRadiusPx : 0,
                          })
                        }
                      />
                      <span>角丸 0px 固定を解除する (既定は完全スクエア 0px)</span>
                    </label>
                    {customThemeDraft.allowCustomRadius && (
                      <label className="flex items-center gap-2">
                        <span>角丸: {customThemeDraft.borderRadiusPx}px</span>
                        <input
                          type="range"
                          min={0}
                          max={12}
                          value={customThemeDraft.borderRadiusPx}
                          onChange={(e) => updateThemeInline({ borderRadiusPx: Number(e.target.value) })}
                        />
                      </label>
                    )}
                  </div>
                </div>

                {/* UI Density, Typography, Background Image */}
                <div className="oc-glass-sub grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 text-xs">
                  <label>
                    <span className="mb-1 block">UI 密度</span>
                    <select
                      value={settings.appearance.density}
                      onChange={(e) =>
                        onUpdateSettings((p) => ({
                          ...p,
                          appearance: { ...p.appearance, density: e.target.value as UserSettings['appearance']['density'] },
                        }))
                      }
                      className="oc-input w-full px-2"
                    >
                      <option value="compact">コンパクト</option>
                      <option value="standard">標準</option>
                      <option value="comfortable">ゆったり</option>
                    </select>
                  </label>
                  <label>
                    <span className="mb-1 block">UI 文字サイズ ({settings.appearance.uiFontSize}px)</span>
                    <input
                      type="range"
                      min={11}
                      max={16}
                      value={settings.appearance.uiFontSize}
                      onChange={(e) =>
                        onUpdateSettings((p) => ({
                          ...p,
                          appearance: { ...p.appearance, uiFontSize: Number(e.target.value) },
                        }))
                      }
                      className="w-full"
                    />
                  </label>
                  <label>
                    <span className="mb-1 block">ボタン・入力欄の高さ ({settings.appearance.controlHeight}px)</span>
                    <input
                      type="range"
                      min={24}
                      max={40}
                      value={settings.appearance.controlHeight}
                      onChange={(e) =>
                        onUpdateSettings((p) => ({
                          ...p,
                          appearance: { ...p.appearance, controlHeight: Number(e.target.value) },
                        }))
                      }
                      className="w-full"
                    />
                  </label>
                  <div>
                    <span className="mb-1 block">背景画像 (ローカルファイル)</span>
                    <div className="flex items-center gap-1.5">
                      <label className="oc-btn flex cursor-pointer items-center gap-1 px-2.5">
                        <Upload className="h-3.5 w-3.5" />
                        <span>画像選択</span>
                        <input type="file" accept="image/*" className="hidden" onChange={handleBackgroundImageUpload} />
                      </label>
                      {settings.appearance.backgroundImageDataUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSettings((p) => ({
                              ...p,
                              appearance: { ...p.appearance, backgroundImageDataUrl: '' },
                            }))
                          }
                          className="oc-btn px-2 text-xs"
                        >
                          クリア
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === 'layout' && (
              <div className="space-y-4 text-xs">
                {/* Named Layout Presets */}
                <div className="oc-glass-sub space-y-2.5 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold">名前付きレイアウトプリセット (現在: {currentBreakpoint})</span>
                    <button type="button" onClick={onResetCurrentLayout} className="oc-btn px-2.5">
                      初期配置に戻す
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {settings.layoutPresets.map((preset) => {
                      const isAct = settings.activeLayoutPresetId === preset.id;
                      return (
                        <div
                          key={preset.id}
                          className="flex items-center justify-between border px-2 py-1.5"
                          style={{
                            borderColor: isAct ? 'var(--oc-accent)' : 'var(--oc-border)',
                            backgroundColor: isAct ? 'var(--oc-panel-float)' : 'var(--oc-panel)',
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => onSwitchNamedLayout(preset.id)}
                            className="min-w-0 flex-1 truncate text-left font-medium"
                          >
                            {preset.name}
                          </button>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onDuplicateNamedLayout(preset.id)}
                              className="oc-btn px-1.5 text-[11px]"
                              title="複製"
                            >
                              複製
                            </button>
                            {!preset.builtIn && (
                              <button
                                type="button"
                                onClick={() => onDeleteNamedLayout(preset.id)}
                                className="oc-btn px-1.5 text-[11px]"
                                style={{ color: 'var(--oc-error)' }}
                                aria-label={`${preset.name} を削除`}
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (newLayoutName.trim()) {
                        onSaveNamedLayout(newLayoutName.trim());
                        setNewLayoutName('');
                      }
                    }}
                    className="flex gap-1.5"
                  >
                    <input
                      type="text"
                      value={newLayoutName}
                      onChange={(e) => setNewLayoutName(e.target.value)}
                      placeholder="現在の配置を新しい名前で保存..."
                      aria-label="新しいレイアウト名"
                      className="oc-input flex-1 px-2"
                    />
                    <button type="submit" className="oc-btn-primary px-3 font-medium">
                      新規保存
                    </button>
                  </form>

                  {/* Breakpoint Mapping */}
                  <div className="grid grid-cols-1 gap-2 border-t pt-2 sm:grid-cols-3" style={{ borderColor: 'var(--oc-border)' }}>
                    {(['desktop', 'tablet', 'mobile'] as const).map((bp) => (
                      <label key={bp} className="block">
                        <span className="mb-1 block text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>
                          {bp} 用レイアウト
                        </span>
                        <select
                          value={settings.breakpointLayouts[bp]}
                          onChange={(e) =>
                            onUpdateSettings((p) => ({
                              ...p,
                              breakpointLayouts: { ...p.breakpointLayouts, [bp]: e.target.value },
                            }))
                          }
                          className="oc-input w-full px-1.5 text-xs"
                        >
                          {settings.layoutPresets.map((pr) => (
                            <option key={pr.id} value={pr.id}>
                              {pr.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Editor Split & Grid Metrics */}
                <div className="oc-glass-sub space-y-2.5 p-3">
                  <div className="font-bold">エディタ分割・グリッド・余白設定</div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <label>
                      <span className="mb-1 block text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>
                        エディタ分割数 (1–{MAX_EDITOR_PANES})
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={MAX_EDITOR_PANES}
                        value={activeLayout.editorPaneCount}
                        onChange={(e) =>
                          onUpdateActiveLayout((prev) => ({
                            ...prev,
                            editorPaneCount: Math.min(MAX_EDITOR_PANES, Math.max(1, Number(e.target.value) || 1)),
                            editorSplitMode:
                              Number(e.target.value) <= 1
                                ? 'single'
                                : prev.editorSplitMode === 'single'
                                  ? 'horizontal'
                                  : prev.editorSplitMode,
                          }))
                        }
                        className="oc-input oc-tabular w-full px-2"
                      />
                    </label>
                    <label>
                      <span className="mb-1 block text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>
                        分割方向
                      </span>
                      <select
                        value={activeLayout.editorSplitMode}
                        onChange={(e) =>
                          onUpdateActiveLayout((prev) => ({
                            ...prev,
                            editorSplitMode: e.target.value as LayoutConfig['editorSplitMode'],
                            editorPaneCount:
                              e.target.value === 'single' ? 1 : Math.max(2, prev.editorPaneCount),
                          }))
                        }
                        className="oc-input w-full px-2"
                      >
                        <option value="single">1画面</option>
                        <option value="horizontal">左右分割</option>
                        <option value="vertical">上下分割</option>
                        <option value="grid">グリッド</option>
                      </select>
                    </label>
                    <label>
                      <span className="mb-1 block text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>
                        分割比率 ({activeLayout.editorSplitRatio}%)
                      </span>
                      <input
                        type="range"
                        min={20}
                        max={80}
                        value={activeLayout.editorSplitRatio}
                        onChange={(e) =>
                          onUpdateActiveLayout((prev) => ({
                            ...prev,
                            editorSplitRatio: Number(e.target.value),
                          }))
                        }
                        className="w-full"
                      />
                    </label>
                    <label>
                      <span className="mb-1 block text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>
                        パネル間隔 ({activeLayout.panelGapPx}px)
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={16}
                        value={activeLayout.panelGapPx}
                        onChange={(e) =>
                          onUpdateActiveLayout((prev) => ({
                            ...prev,
                            panelGapPx: Number(e.target.value),
                          }))
                        }
                        className="w-full"
                      />
                    </label>
                  </div>
                </div>

                {/* Panel Instances Direct Placement & Size Controls */}
                <div className="oc-glass-sub space-y-2.5 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold">パネル配置・サイズ・インスタンス管理</span>
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => handleAddPanel('output')} className="oc-btn px-2">
                        + 出力パネル追加
                      </button>
                      <button type="button" onClick={() => handleAddPanel('aux')} className="oc-btn px-2">
                        + 補助パネル追加
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {activeLayout.panels.map((p) => (
                      <div key={p.id} className="border p-2.5" style={{ borderColor: 'var(--oc-border)' }}>
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={p.visible}
                              onChange={(e) =>
                                onUpdateActiveLayout((prev) => ({
                                  ...prev,
                                  panels: prev.panels.map((item) =>
                                    item.id === p.id ? { ...item, visible: e.target.checked } : item
                                  ),
                                }))
                              }
                              aria-label={`${p.title} を表示`}
                            />
                            <span className="font-semibold">{p.title}</span>
                          </div>
                          {activeLayout.panels.filter((x) => x.kind === p.kind).length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateActiveLayout((prev) => ({
                                  ...prev,
                                  panels: prev.panels.filter((item) => item.id !== p.id),
                                }))
                              }
                              className="oc-btn px-2 text-[11px]"
                              style={{ color: 'var(--oc-error)' }}
                            >
                              インスタンス削除
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                          <label>
                            <span className="block text-[10px]" style={{ color: 'var(--oc-text-muted)' }}>配置先</span>
                            <select
                              value={p.region}
                              onChange={(e) =>
                                onUpdateActiveLayout((prev) => ({
                                  ...prev,
                                  panels: prev.panels.map((item) =>
                                    item.id === p.id ? { ...item, region: e.target.value as DockRegion } : item
                                  ),
                                }))
                              }
                              className="oc-input w-full px-1.5 text-xs"
                            >
                              <option value="left">左 (left)</option>
                              <option value="right">右 (right)</option>
                              <option value="bottom">下 (bottom)</option>
                              <option value="top">上 (top)</option>
                              <option value="floating">フローティング</option>
                            </select>
                          </label>
                          <label>
                            <span className="block text-[10px]" style={{ color: 'var(--oc-text-muted)' }}>並び順</span>
                            <input
                              type="number"
                              min={0}
                              max={20}
                              value={p.order}
                              onChange={(e) =>
                                onUpdateActiveLayout((prev) => ({
                                  ...prev,
                                  panels: prev.panels.map((item) =>
                                    item.id === p.id ? { ...item, order: Number(e.target.value) || 0 } : item
                                  ),
                                }))
                              }
                              className="oc-input oc-tabular w-full px-1.5 text-xs"
                            />
                          </label>
                          <label>
                            <span className="block text-[10px]" style={{ color: 'var(--oc-text-muted)' }}>幅 ({p.widthUnit})</span>
                            <input
                              type="number"
                              min={15}
                              max={1200}
                              value={p.widthPx}
                              onChange={(e) =>
                                onUpdateActiveLayout((prev) => ({
                                  ...prev,
                                  panels: prev.panels.map((item) =>
                                    item.id === p.id ? { ...item, widthPx: Number(e.target.value) || 260 } : item
                                  ),
                                }))
                              }
                              className="oc-input oc-tabular w-full px-1.5 text-xs"
                            />
                          </label>
                          <label>
                            <span className="block text-[10px]" style={{ color: 'var(--oc-text-muted)' }}>高さ ({p.heightUnit})</span>
                            <input
                              type="number"
                              min={15}
                              max={900}
                              value={p.heightPx}
                              onChange={(e) =>
                                onUpdateActiveLayout((prev) => ({
                                  ...prev,
                                  panels: prev.panels.map((item) =>
                                    item.id === p.id ? { ...item, heightPx: Number(e.target.value) || 200 } : item
                                  ),
                                }))
                              }
                              className="oc-input oc-tabular w-full px-1.5 text-xs"
                            />
                          </label>
                          <label>
                            <span className="block text-[10px]" style={{ color: 'var(--oc-text-muted)' }}>最小幅 px</span>
                            <input
                              type="number"
                              min={160}
                              max={420}
                              value={p.minWidthPx}
                              onChange={(e) =>
                                onUpdateActiveLayout((prev) => ({
                                  ...prev,
                                  panels: prev.panels.map((item) =>
                                    item.id === p.id ? { ...item, minWidthPx: Number(e.target.value) || 200 } : item
                                  ),
                                }))
                              }
                              className="oc-input oc-tabular w-full px-1.5 text-xs"
                            />
                          </label>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Toolbar Buttons Customization */}
                <div className="oc-glass-sub space-y-2 p-3">
                  <div className="font-bold">ツールバー表示項目のカスタマイズ</div>
                  <div className="flex flex-wrap gap-1.5">
                    {DEFAULT_TOOLBAR_ACTIONS.map((action) => {
                      const active = activeLayout.toolbarActions.includes(action);
                      return (
                        <button
                          key={action}
                          type="button"
                          onClick={() =>
                            onUpdateActiveLayout((prev) => ({
                              ...prev,
                              toolbarActions: active
                                ? prev.toolbarActions.filter((a) => a !== action)
                                : [...prev.toolbarActions, action],
                            }))
                          }
                          className="border px-2 py-1 text-[11px]"
                          style={{
                            borderColor: active ? 'var(--oc-accent)' : 'var(--oc-border)',
                            backgroundColor: active ? 'var(--oc-panel-float)' : 'transparent',
                          }}
                        >
                          {active ? '✓ ' : '+ '}
                          {TOOLBAR_LABELS[action]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {tab === 'json' && (
              <div className="space-y-4 text-xs">
                <div className="oc-glass-sub space-y-2 p-3">
                  <div className="font-bold">JSON エクスポート</div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => handleExportJson('settings')} className="oc-btn-primary flex items-center gap-1.5 px-3">
                      <Download className="h-3.5 w-3.5" />
                      <span>全設定をエクスポート</span>
                    </button>
                    <button type="button" onClick={() => handleExportJson('theme')} className="oc-btn flex items-center gap-1.5 px-3">
                      <Download className="h-3.5 w-3.5" />
                      <span>現在のテーマのみ</span>
                    </button>
                    <button type="button" onClick={() => handleExportJson('layout')} className="oc-btn flex items-center gap-1.5 px-3">
                      <Download className="h-3.5 w-3.5" />
                      <span>現在のレイアウトのみ</span>
                    </button>
                  </div>
                </div>

                <div className="oc-glass-sub space-y-2 p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold">JSON インポート (検証・プレビュー・バックアップ付き)</span>
                    <label className="oc-btn flex cursor-pointer items-center gap-1 px-2.5">
                      <Upload className="h-3.5 w-3.5" />
                      <span>ファイル選択</span>
                      <input
                        type="file"
                        accept=".json"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          const txt = await f.text();
                          setJsonInputText(txt);
                          setImportPreview(validateSettingsImportJson(txt));
                        }}
                      />
                    </label>
                  </div>
                  <textarea
                    value={jsonInputText}
                    onChange={(e) => {
                      setJsonInputText(e.target.value);
                      setImportPreview(e.target.value.trim() ? validateSettingsImportJson(e.target.value) : null);
                    }}
                    rows={7}
                    placeholder="エクスポートした設定 / テーマ / レイアウト JSON を貼り付け..."
                    aria-label="インポートするJSONテキスト"
                    className="oc-input oc-mono w-full p-2 text-xs"
                  />
                  {importPreview && (
                    <div
                      className="border p-2.5"
                      style={{
                        borderColor: importPreview.valid ? 'var(--oc-success)' : 'var(--oc-error)',
                        backgroundColor: 'var(--oc-panel)',
                      }}
                    >
                      {importPreview.valid ? (
                        <div className="space-y-1.5">
                          <div className="font-bold" style={{ color: 'var(--oc-success)' }}>
                            検証 OK ({importPreview.kind}) — 適用前プレビュー:
                          </div>
                          <ul className="list-inside list-disc space-y-0.5">
                            {(importPreview.summary || []).map((line) => (
                              <li key={line}>{line}</li>
                            ))}
                          </ul>
                          <button type="button" onClick={handleApplyValidatedImport} className="oc-btn-primary px-3 font-medium">
                            現在の設定をバックアップして適用
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2" style={{ color: 'var(--oc-error)' }}>
                          <AlertTriangle className="h-4 w-4 shrink-0" />
                          <span>{importPreview.error}</span>
                        </div>
                      )}
                    </div>
                  )}
                  {hasBackup && (
                    <button
                      type="button"
                      onClick={() => {
                        const raw = window.localStorage.getItem('orangecode.settings.backup.v1');
                        if (!raw) return;
                        onUpdateSettings(() => JSON.parse(raw) as UserSettings);
                        onNotify('info', 'インポート前のバックアップ設定へ復元しました。');
                      }}
                      className="oc-btn px-3"
                    >
                      インポート前のバックアップから復元
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Live Theme & Glass Preview */}
          <div
            className="hidden flex-col justify-between border-l p-4 lg:col-span-4 lg:flex"
            style={{ borderColor: 'var(--oc-border)', backgroundColor: 'var(--oc-panel-sub)' }}
          >
            <div className="space-y-3">
              <div className="text-xs font-bold">リアルタイム外観プレビュー</div>
              <div
                className="border p-3"
                style={{
                  backgroundColor: activeTheme.bgColor,
                  borderColor: 'var(--oc-border-strong)',
                  color: activeTheme.textColor,
                }}
              >
                <div
                  className="mb-2 flex items-center justify-between border px-2 py-1 text-[11px]"
                  style={{
                    backgroundColor: 'var(--oc-panel)',
                    borderColor: 'var(--oc-border)',
                    backdropFilter: `blur(${activeTheme.blurPx}px)`,
                  }}
                >
                  <span className="font-bold" style={{ color: activeTheme.accentColor }}>
                    OrangeCode
                  </span>
                  <span style={{ color: activeTheme.mutedTextColor }}>main.cpp</span>
                </div>
                <div
                  className="oc-mono border p-2 text-[11px]"
                  style={{
                    backgroundColor: 'var(--oc-editor-bg)',
                    borderColor: 'var(--oc-border)',
                    fontSize: `${Math.min(15, settings.editor.fontSize)}px`,
                    lineHeight: settings.editor.lineHeight,
                  }}
                >
                  <div>
                    <span style={{ color: activeTheme.accentBrightColor }}>int</span> main() {'{'}
                  </div>
                  <div className="pl-3">
                    std::cout &lt;&lt; <span style={{ color: activeTheme.amberColor }}>"Glass"</span>;
                  </div>
                  <div>{'}'}</div>
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px]">
                  <span style={{ color: activeTheme.mutedTextColor }}>
                    角丸: {activeTheme.borderRadiusPx}px / ぼかし: {activeTheme.blurPx}px
                  </span>
                  <span
                    className="px-2 py-0.5 font-semibold text-white"
                    style={{ backgroundColor: activeTheme.accentColor }}
                  >
                    実行
                  </span>
                </div>
              </div>

              <div className="space-y-1 text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>
                <div>お気に入り設定 ({settings.favoriteSettingKeys.length})</div>
                <div className="flex flex-wrap gap-1">
                  {settings.favoriteSettingKeys.map((k) => (
                    <span key={k} className="border px-1.5 py-0.5" style={{ borderColor: 'var(--oc-border)' }}>
                      {k}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <button type="button" onClick={onClose} className="oc-btn-primary w-full text-xs font-semibold">
              完了して閉じる
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
