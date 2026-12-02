import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Columns,
  Command,
  Download,
  FilePlus2,
  FolderOpen,
  GripVertical,
  Hammer,
  LayoutGrid,
  Loader2,
  Maximize2,
  Minimize2,
  PanelBottom,
  PanelLeft,
  PanelRight,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Settings,
  Terminal,
  Undo2,
  X,
} from 'lucide-react';
import {
  BUILTIN_THEMES,
  MAX_EDITOR_PANES,
  type AuxTabId,
  type BreakpointKey,
  type CommandItem,
  type CompileResult,
  type CppStandard,
  type DockRegion,
  type EditorPaneConfig,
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
  type ToastItem,
  type ToolbarActionId,
  type UserSettings,
  backupSettingsBeforeImport,
  buildCssVariablesFromSettings,
  compareTestOutput,
  createBuiltInLayoutPresets,
  createDefaultLayoutConfig,
  createDefaultUserSettings,
  inferLanguageFromFilename,
  loadOrSeedWorkspace,
  loadSettingsFromStorage,
  normalizeLayoutConfig,
  parseGccDiagnostics,
  resolveBreakpoint,
  saveSettingsToStorage,
  validateCompilerOptions,
  workspaceDb,
} from './ideCore';
import {
  MonacoPane,
  type MonacoPaneHandle,
  openLocalCppFiles,
  saveFileWithPickerOrDownload,
} from './MonacoPane';
import {
  AuxPanelContent,
  CommandPaletteModal,
  OutputPanelContent,
  SettingsStudioModal,
  SidebarPanelContent,
} from './IdePanels';

export default function App() {
  // Settings & Theme State
  const [settings, setSettings] = useState<UserSettings>(() => loadSettingsFromStorage());
  const [previousSettingsSnapshot, setPreviousSettingsSnapshot] = useState<UserSettings | null>(null);
  const [previousLayoutSnapshot, setPreviousLayoutSnapshot] = useState<LayoutConfig | null>(null);
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1440
  );

  // Workspace Data State
  const [projects, setProjects] = useState<Project[]>([]);
  const [files, setFiles] = useState<IdeFile[]>([]);
  const [testCases, setTestCases] = useState<TestCase[]>([]);
  const [snippets, setSnippets] = useState<Snippet[]>([]);
  const [history, setHistory] = useState<ExecutionHistoryEntry[]>([]);
  const [dirtyFileIds, setDirtyFileIds] = useState<Set<string>>(new Set());
  const [isWorkspaceReady, setIsWorkspaceReady] = useState(false);

  // Editor Panes & Focus State
  const [editorPanes, setEditorPanes] = useState<EditorPaneConfig[]>([
    { id: 'pane-1', tabFileIds: [], activeFileId: null },
  ]);
  const [focusedPaneId, setFocusedPaneId] = useState<string>('pane-1');
  const monacoRefs = useRef<Record<string, MonacoPaneHandle | null>>({});

  // Execution & Test State
  const [stdin, setStdin] = useState<string>('5\n10 3 7 1 4\n');
  const [isCompiling, setIsCompiling] = useState(false);
  const [isRunningTests, setIsRunningTests] = useState(false);
  const [lastResult, setLastResult] = useState<CompileResult | null>(null);
  const [testResults, setTestResults] = useState<TestRunResult[]>([]);
  const [activeTestCaseId, setActiveTestCaseId] = useState<string | null>(null);
  const [availableCompilers, setAvailableCompilers] = useState<Array<{ id: number; name: string }>>([
    { id: 105, name: 'C++ (GCC 14.1.0)' },
    { id: 54, name: 'C++ (GCC 9.2.0)' },
    { id: 76, name: 'C++ (Clang 7.0.1)' },
  ]);

  // UI Overlays & Layout Editing State
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<'editor' | 'appearance' | 'layout' | 'json'>('appearance');
  const [isLayoutEditMode, setIsLayoutEditMode] = useState(false);
  const [isEditorFullscreen, setIsEditorFullscreen] = useState(false);
  const [draggingPanelId, setDraggingPanelId] = useState<string | null>(null);
  const [dragHoverRegion, setDragHoverRegion] = useState<DockRegion | null>(null);
  const [mobileSection, setMobileSection] = useState<'editor' | 'sidebar' | 'output' | 'aux'>('editor');
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Active Theme & Active Layout
  const activeTheme = useMemo(() => {
    const all = [...BUILTIN_THEMES, ...settings.customThemes];
    return all.find((t) => t.id === settings.activeThemeId) || BUILTIN_THEMES[0];
  }, [settings.activeThemeId, settings.customThemes]);

  const currentBreakpoint: BreakpointKey = useMemo(
    () => resolveBreakpoint(viewportWidth),
    [viewportWidth]
  );

  const activeLayoutPreset = useMemo(() => {
    return (
      settings.layoutPresets.find((p) => p.id === settings.activeLayoutPresetId) ||
      settings.layoutPresets[0] ||
      createBuiltInLayoutPresets()[0]
    );
  }, [settings.layoutPresets, settings.activeLayoutPresetId]);

  const activeLayout = useMemo(
    () => normalizeLayoutConfig(activeLayoutPreset.layout, viewportWidth),
    [activeLayoutPreset, viewportWidth]
  );

  const activeFile = useMemo(() => {
    const focusedPane = editorPanes.find((p) => p.id === focusedPaneId) || editorPanes[0];
    const targetId = focusedPane?.activeFileId || settings.activeFileId;
    return files.find((f) => f.id === targetId) || files[0] || null;
  }, [editorPanes, focusedPaneId, files, settings.activeFileId]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === settings.activeProjectId) || projects[0] || null,
    [projects, settings.activeProjectId]
  );

  const diagnostics = useMemo(
    () => (lastResult?.compileOutput ? parseGccDiagnostics(lastResult.compileOutput) : []),
    [lastResult]
  );

  // Toast Notification helper
  const notify = useCallback((type: ToastItem['type'], message: string) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message, createdAt: Date.now() }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  // Update Settings helper with undo snapshot + LocalStorage persistence
  const updateSettings = useCallback((updater: (prev: UserSettings) => UserSettings) => {
    setSettings((prev) => {
      setPreviousSettingsSnapshot(prev);
      const next = updater(prev);
      saveSettingsToStorage(next);
      return next;
    });
  }, []);

  const updateActiveLayout = useCallback(
    (updater: (prev: LayoutConfig) => LayoutConfig) => {
      setSettings((prev) => {
        setPreviousLayoutSnapshot(activeLayout);
        const nextPresets = prev.layoutPresets.map((preset) =>
          preset.id === prev.activeLayoutPresetId
            ? { ...preset, layout: normalizeLayoutConfig(updater(preset.layout), viewportWidth) }
            : preset
        );
        const next = { ...prev, layoutPresets: nextPresets };
        saveSettingsToStorage(next);
        return next;
      });
    },
    [activeLayout, viewportWidth]
  );

  // Apply CSS Custom Properties & Light/Dark mode class to <html>
  useEffect(() => {
    const vars = buildCssVariablesFromSettings(settings, activeTheme);
    const root = document.documentElement;
    for (const [k, v] of Object.entries(vars)) {
      root.style.setProperty(k, v);
    }
    if (activeTheme.mode === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings, activeTheme]);

  // Bootstrap Workspace from IndexedDB + Fetch available Judge0 C++ compilers
  useEffect(() => {
    let mounted = true;
    loadOrSeedWorkspace().then((data) => {
      if (!mounted) return;
      setProjects(data.projects);
      setFiles(data.files);
      setTestCases(data.testCases);
      setSnippets(data.snippets);
      setHistory(data.history);

      const initialFile =
        data.files.find((f) => f.id === settings.activeFileId) || data.files[0] || null;
      const initialProject =
        data.projects.find((p) => p.id === settings.activeProjectId) || data.projects[0] || null;

      if (initialProject && initialFile) {
        setEditorPanes([
          {
            id: 'pane-1',
            tabFileIds: data.files
              .filter((f) => f.projectId === initialProject.id)
              .slice(0, 4)
              .map((f) => f.id),
            activeFileId: initialFile.id,
          },
        ]);
      }
      setIsWorkspaceReady(true);
    });

    fetch('/api/languages')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (mounted && data && Array.isArray(data.languages) && data.languages.length > 0) {
          setAvailableCompilers(data.languages);
        }
      })
      .catch(() => undefined);

    return () => {
      mounted = false;
    };
  }, []);

  // Keep split editor pane array aligned with activeLayout.editorPaneCount
  useEffect(() => {
    setEditorPanes((prev) => {
      const targetCount = activeLayout.editorPaneCount;
      if (prev.length === targetCount) return prev;
      if (prev.length < targetCount) {
        const next = [...prev];
        for (let i = prev.length; i < targetCount; i++) {
          const fallbackFileId = activeFile?.id || files[0]?.id || null;
          next.push({
            id: `pane-${i + 1}`,
            tabFileIds: fallbackFileId ? [fallbackFileId] : [],
            activeFileId: fallbackFileId,
          });
        }
        return next;
      }
      return prev.slice(0, targetCount);
    });
  }, [activeLayout.editorPaneCount, activeFile?.id, files]);

  // Responsive viewport listener + breakpoint auto-switch
  useEffect(() => {
    let lastBp = resolveBreakpoint(window.innerWidth);
    const onResize = () => {
      const w = window.innerWidth;
      setViewportWidth(w);
      const nextBp = resolveBreakpoint(w);
      if (nextBp !== lastBp) {
        lastBp = nextBp;
        setSettings((prev) => {
          if (!prev.autoSwitchBreakpointLayout) return prev;
          const targetPresetId = prev.breakpointLayouts[nextBp];
          if (!targetPresetId || targetPresetId === prev.activeLayoutPresetId) return prev;
          const exists = prev.layoutPresets.some((p) => p.id === targetPresetId);
          if (!exists) return prev;
          const updated = { ...prev, activeLayoutPresetId: targetPresetId };
          saveSettingsToStorage(updated);
          return updated;
        });
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // File Handlers
  const openFileInFocusedPane = useCallback(
    (fileId: string) => {
      setEditorPanes((prev) =>
        prev.map((pane) => {
          if (pane.id !== focusedPaneId) return pane;
          const hasTab = pane.tabFileIds.includes(fileId);
          return {
            ...pane,
            tabFileIds: hasTab ? pane.tabFileIds : [...pane.tabFileIds, fileId],
            activeFileId: fileId,
          };
        })
      );
      updateSettings((prev) => ({ ...prev, activeFileId: fileId }));
    },
    [focusedPaneId, updateSettings]
  );

  const handleCloseTab = (paneId: string, fileId: string) => {
    setEditorPanes((prev) =>
      prev.map((pane) => {
        if (pane.id !== paneId) return pane;
        const remaining = pane.tabFileIds.filter((id) => id !== fileId);
        const nextActive =
          pane.activeFileId === fileId ? remaining[remaining.length - 1] || null : pane.activeFileId;
        return { ...pane, tabFileIds: remaining, activeFileId: nextActive };
      })
    );
  };

  const handleEditorContentChange = useCallback((fileId: string, nextContent: string) => {
    setFiles((prev) =>
      prev.map((f) => (f.id === fileId ? { ...f, content: nextContent, updatedAt: Date.now() } : f))
    );
    setDirtyFileIds((prev) => {
      const next = new Set(prev);
      next.add(fileId);
      return next;
    });
  }, []);

  const handleSaveActiveFile = useCallback(async () => {
    if (!activeFile) return;
    await workspaceDb.saveFile(activeFile);
    setDirtyFileIds((prev) => {
      const next = new Set(prev);
      next.delete(activeFile.id);
      return next;
    });
    notify('success', `${activeFile.name} を保存しました。`);
  }, [activeFile, notify]);

  const handleCreateFile = useCallback(
    async (rawName: string) => {
      const name = rawName.trim() || `file_${Date.now().toString().slice(-4)}.cpp`;
      const projectId = activeProject?.id || 'proj-default';
      const now = Date.now();
      const newFile: IdeFile = {
        id: `file-${now}-${Math.random().toString(36).slice(2, 6)}`,
        projectId,
        name,
        content: name.endsWith('.hpp') || name.endsWith('.h')
          ? '#pragma once\n\n'
          : '#include <iostream>\n\nint main() {\n    \n    return 0;\n}\n',
        language: inferLanguageFromFilename(name),
        createdAt: now,
        updatedAt: now,
      };
      setFiles((prev) => [...prev, newFile]);
      await workspaceDb.saveFile(newFile);
      if (activeProject) {
        const updatedProj: Project = {
          ...activeProject,
          fileIds: [...activeProject.fileIds, newFile.id],
          updatedAt: now,
        };
        setProjects((prev) => prev.map((p) => (p.id === updatedProj.id ? updatedProj : p)));
        await workspaceDb.saveProject(updatedProj);
      }
      openFileInFocusedPane(newFile.id);
      notify('success', `${name} を作成しました。`);
    },
    [activeProject, openFileInFocusedPane, notify]
  );

  const handleRenameFile = async (fileId: string, newName: string) => {
    const target = files.find((f) => f.id === fileId);
    if (!target) return;
    const updated: IdeFile = {
      ...target,
      name: newName,
      language: inferLanguageFromFilename(newName),
      updatedAt: Date.now(),
    };
    setFiles((prev) => prev.map((f) => (f.id === fileId ? updated : f)));
    await workspaceDb.saveFile(updated);
    notify('info', `${newName} に名前を変更しました。`);
  };

  const handleDeleteFile = async (fileId: string) => {
    const target = files.find((f) => f.id === fileId);
    if (!target) return;
    setFiles((prev) => prev.filter((f) => f.id !== fileId));
    setEditorPanes((prev) =>
      prev.map((pane) => {
        const nextTabs = pane.tabFileIds.filter((id) => id !== fileId);
        return {
          ...pane,
          tabFileIds: nextTabs,
          activeFileId: pane.activeFileId === fileId ? nextTabs[0] || null : pane.activeFileId,
        };
      })
    );
    await workspaceDb.deleteFile(fileId);
    notify('info', `${target.name} を削除しました。`);
  };

  const handleOpenLocalFiles = async () => {
    const loaded = await openLocalCppFiles();
    if (loaded.length === 0) return;
    const projectId = activeProject?.id || 'proj-default';
    const now = Date.now();
    const createdFiles: IdeFile[] = loaded.map((item, idx) => ({
      id: `file-${now}-${idx}`,
      projectId,
      name: item.name,
      content: item.content,
      language: inferLanguageFromFilename(item.name),
      createdAt: now,
      updatedAt: now,
    }));
    setFiles((prev) => [...prev, ...createdFiles]);
    await Promise.all(createdFiles.map((f) => workspaceDb.saveFile(f)));
    openFileInFocusedPane(createdFiles[0].id);
    notify('success', `${createdFiles.length} 件のファイルを読み込みました。`);
  };

  const handleSaveAs = async () => {
    if (!activeFile) return;
    const method = await saveFileWithPickerOrDownload(activeFile.name, activeFile.content, false);
    if (method !== 'cancelled') {
      await handleSaveActiveFile();
    }
  };

  const handleDownloadFile = async (fileId: string) => {
    const target = files.find((f) => f.id === fileId);
    if (!target) return;
    await saveFileWithPickerOrDownload(target.name, target.content, true);
    notify('info', `${target.name} をダウンロードしました。`);
  };

  // Compile & Run Handler (Real Judge0 Backend)
  const executeCpp = useCallback(
    async (mode: 'compile' | 'run' | 'compile_and_run') => {
      if (!activeFile || isCompiling) return;
      const flagCheck = validateCompilerOptions(settings.compiler.compilerOptions);
      if (!flagCheck.valid) {
        notify('error', flagCheck.error || 'コンパイルオプションが不正です。');
        return;
      }

      setIsCompiling(true);
      if (mode === 'compile') {
        notify('info', 'コンパイルを開始しました...');
      }

      // Ensure output panel is visible and expanded
      updateActiveLayout((prev) => ({
        ...prev,
        panels: prev.panels.map((p) =>
          p.kind === 'output' ? { ...p, visible: true, collapsed: false } : p
        ),
      }));

      try {
        const res = await fetch('/api/compile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code: activeFile.content,
            stdin,
            std: settings.compiler.std,
            mode,
            cpuTimeLimit: settings.compiler.cpuTimeLimit,
            memoryLimitKb: settings.compiler.memoryLimitKb,
            compilerOptions: flagCheck.sanitized,
            languageId: settings.compiler.languageId,
          }),
        });

        const data = (await res.json()) as Omit<CompileResult, 'timestamp'>;
        const fullResult: CompileResult = { ...data, timestamp: Date.now() };
        setLastResult(fullResult);

        // Switch first output panel to compile log on compile error, or result otherwise
        updateActiveLayout((prev) => ({
          ...prev,
          panels: prev.panels.map((p, idx) =>
            p.kind === 'output' && idx === prev.panels.findIndex((x) => x.kind === 'output')
              ? {
                  ...p,
                  activeTab:
                    fullResult.verdict === 'COMPILE_ERROR' ? 'compile' : 'result',
                }
              : p
          ),
        }));

        if (mode !== 'compile') {
          const histEntry: ExecutionHistoryEntry = {
            id: `hist-${Date.now()}`,
            fileId: activeFile.id,
            fileName: activeFile.name,
            code: activeFile.content,
            std: settings.compiler.std,
            stdin,
            stdout: fullResult.stdout,
            stderr: fullResult.stderr,
            compileOutput: fullResult.compileOutput,
            status: fullResult.verdict,
            executionTime: fullResult.executionTimeMs,
            memory: fullResult.memoryKb,
            createdAt: Date.now(),
          };
          setHistory((prev) => [histEntry, ...prev].slice(0, 100));
          await workspaceDb.addHistory(histEntry);
        }

        if (fullResult.verdict === 'SUCCESS') {
          notify(
            'success',
            mode === 'compile' ? 'コンパイルに成功しました。' : '実行が完了しました。'
          );
        } else if (fullResult.verdict === 'COMPILE_ERROR') {
          notify('error', 'コンパイルに失敗しました。');
        } else {
          notify('warning', fullResult.summary);
        }
      } catch {
        notify('error', 'API通信に失敗しました。サーバー接続を確認してください。');
      } finally {
        setIsCompiling(false);
      }
    },
    [activeFile, isCompiling, settings.compiler, stdin, notify, updateActiveLayout]
  );

  // Batch Test Cases Execution
  const handleRunAllTests = useCallback(async () => {
    if (!activeFile || isRunningTests) return;
    const enabledTests = testCases.filter((tc) => tc.fileId === activeFile.id && tc.enabled);
    if (enabledTests.length === 0) {
      notify('warning', '有効なテストケースがありません。');
      return;
    }

    const flagCheck = validateCompilerOptions(settings.compiler.compilerOptions);
    if (!flagCheck.valid) {
      notify('error', flagCheck.error || 'コンパイルオプションが不正です。');
      return;
    }

    setIsRunningTests(true);
    setTestResults([]);
    const results: TestRunResult[] = [];

    updateActiveLayout((prev) => ({
      ...prev,
      panels: prev.panels.map((p) =>
        p.kind === 'output'
          ? { ...p, visible: true, collapsed: false, activeTab: 'tests' }
          : p
      ),
    }));

    try {
      for (const tc of enabledTests) {
        const res = await fetch('/api/compile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code: activeFile.content,
            stdin: tc.stdin,
            std: settings.compiler.std,
            mode: 'compile_and_run',
            cpuTimeLimit: settings.compiler.cpuTimeLimit,
            memoryLimitKb: settings.compiler.memoryLimitKb,
            compilerOptions: flagCheck.sanitized,
            languageId: settings.compiler.languageId,
          }),
        });
        const data = (await res.json()) as CompileResult;

        let status: TestRunResult['status'] = 'ERROR';
        let diffs: TestRunResult['diffs'] = [];

        if (data.verdict === 'TIMEOUT') {
          status = 'TIMEOUT';
        } else if (data.verdict === 'SUCCESS') {
          const cmp = compareTestOutput(
            tc.expectedOutput,
            data.stdout,
            settings.compiler.testComparison
          );
          status = cmp.pass ? 'PASS' : 'FAIL';
          diffs = cmp.diffs;
        } else {
          status = 'ERROR';
        }

        const row: TestRunResult = {
          testCaseId: tc.id,
          testCaseName: tc.name,
          status,
          actualOutput: data.stdout,
          expectedOutput: tc.expectedOutput,
          stderr: data.stderr,
          compileOutput: data.compileOutput,
          executionTimeMs: data.executionTimeMs,
          memoryKb: data.memoryKb,
          diffs,
        };
        results.push(row);
        setTestResults([...results]);
      }

      const passCount = results.filter((r) => r.status === 'PASS').length;
      notify('success', `テストが完了しました (${passCount}/${results.length} PASS)`);
    } catch {
      notify('error', 'テスト実行中に API 通信エラーが発生しました。');
    } finally {
      setIsRunningTests(false);
    }
  }, [activeFile, isRunningTests, testCases, settings.compiler, notify, updateActiveLayout]);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.shiftKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setIsCommandPaletteOpen(true);
      } else if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSaveActiveFile();
      } else if (mod && e.key === 'Enter') {
        e.preventDefault();
        executeCpp('compile_and_run');
      } else if (mod && e.key === ',') {
        e.preventDefault();
        setSettingsInitialTab('appearance');
        setIsSettingsOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSaveActiveFile, executeCpp]);

  // Command Palette Registry
  const commands: CommandItem[] = useMemo(
    () => [
      { id: 'new_file', label: '新規ファイルを作成', category: 'ファイル', keywords: 'new file' },
      { id: 'save_file', label: '現在のファイルを保存', category: 'ファイル', shortcut: 'Ctrl+S', keywords: 'save' },
      { id: 'open_file', label: 'PCからファイルを開く', category: 'ファイル', keywords: 'open' },
      { id: 'compile', label: 'コンパイルチェック', category: 'ビルド', keywords: 'compile build' },
      { id: 'compile_run', label: 'コンパイル＆実行', category: 'ビルド', shortcut: 'Ctrl+Enter', keywords: 'run execute' },
      { id: 'run_tests', label: 'すべてのテストケースを実行', category: 'テスト', keywords: 'test run all' },
      { id: 'show_snippets', label: 'スニペットパネルを表示', category: '表示', keywords: 'snippets' },
      { id: 'toggle_sidebar', label: 'サイドバー表示切り替え', category: '表示', keywords: 'sidebar' },
      { id: 'toggle_output', label: '出力パネル表示切り替え', category: '表示', keywords: 'output terminal' },
      { id: 'toggle_aux', label: '補助パネル表示切り替え', category: '表示', keywords: 'aux stdin' },
      { id: 'toggle_fullscreen', label: 'エディタ全画面切り替え', category: '表示', keywords: 'fullscreen' },
      { id: 'toggle_layout_edit', label: 'レイアウト編集モード切り替え', category: 'レイアウト', keywords: 'layout edit drag' },
      { id: 'open_settings', label: '設定スタジオを開く', category: '設定', shortcut: 'Ctrl+,', keywords: 'settings' },
      ...BUILTIN_THEMES.map((t) => ({
        id: `theme:${t.id}`,
        label: `テーマ変更: ${t.name}`,
        category: 'テーマ',
        keywords: `theme ${t.mode}`,
      })),
    ],
    []
  );

  const executeCommand = (cmdId: string) => {
    updateSettings((prev) => ({
      ...prev,
      recentCommands: [cmdId, ...prev.recentCommands.filter((id) => id !== cmdId)].slice(0, 6),
    }));

    if (cmdId === 'new_file') handleCreateFile(`solve_${Date.now().toString().slice(-3)}.cpp`);
    else if (cmdId === 'save_file') handleSaveActiveFile();
    else if (cmdId === 'open_file') handleOpenLocalFiles();
    else if (cmdId === 'compile') executeCpp('compile');
    else if (cmdId === 'compile_run') executeCpp('compile_and_run');
    else if (cmdId === 'run_tests') handleRunAllTests();
    else if (cmdId === 'show_snippets') {
      updateActiveLayout((prev) => ({
        ...prev,
        panels: prev.panels.map((p) =>
          p.kind === 'sidebar' ? { ...p, visible: true, collapsed: false, activeTab: 'snippets' } : p
        ),
      }));
    } else if (cmdId === 'toggle_sidebar') {
      updateActiveLayout((prev) => ({
        ...prev,
        panels: prev.panels.map((p) => (p.kind === 'sidebar' ? { ...p, visible: !p.visible } : p)),
      }));
    } else if (cmdId === 'toggle_output') {
      updateActiveLayout((prev) => ({
        ...prev,
        panels: prev.panels.map((p) => (p.kind === 'output' ? { ...p, visible: !p.visible } : p)),
      }));
    } else if (cmdId === 'toggle_aux') {
      updateActiveLayout((prev) => ({
        ...prev,
        panels: prev.panels.map((p) => (p.kind === 'aux' ? { ...p, visible: !p.visible } : p)),
      }));
    } else if (cmdId === 'toggle_fullscreen') {
      setIsEditorFullscreen((v) => !v);
    } else if (cmdId === 'toggle_layout_edit') {
      setIsLayoutEditMode((v) => !v);
    } else if (cmdId === 'open_settings') {
      setSettingsInitialTab('appearance');
      setIsSettingsOpen(true);
    } else if (cmdId.startsWith('theme:')) {
      const themeId = cmdId.slice('theme:'.length);
      updateSettings((prev) => ({ ...prev, activeThemeId: themeId }));
      notify('info', 'テーマを変更しました。');
    }
  };

  // Drag & Drop + Resize Handlers for Flexible Panels
  const movePanelToRegion = (panelId: string, region: DockRegion) => {
    updateActiveLayout((prev) => ({
      ...prev,
      panels: prev.panels.map((p) => (p.id === panelId ? { ...p, region, visible: true, collapsed: false } : p)),
    }));
    notify('info', `パネルを ${region} 領域へ移動しました。`);
  };

  const startResizePanel = (
    e: React.MouseEvent,
    panel: PanelInstance,
    axis: 'width' | 'height',
    invert = false
  ) => {
    e.preventDefault();
    const startPos = axis === 'width' ? e.clientX : e.clientY;
    const initialSize = axis === 'width' ? panel.widthPx : panel.heightPx;

    const onMouseMove = (ev: MouseEvent) => {
      const delta = (axis === 'width' ? ev.clientX : ev.clientY) - startPos;
      const nextVal = initialSize + (invert ? -delta : delta);
      updateActiveLayout((prev) => ({
        ...prev,
        panels: prev.panels.map((p) => {
          if (p.id !== panel.id) return p;
          if (axis === 'width') {
            return {
              ...p,
              widthUnit: 'px',
              widthPx: Math.max(p.minWidthPx, Math.min(viewportWidth - 200, nextVal)),
            };
          }
          return {
            ...p,
            heightUnit: 'px',
            heightPx: Math.max(p.minHeightPx, Math.min(540, nextVal)),
          };
        }),
      }));
    };

    const onMouseUp = () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  const startDragFloatingPanel = (e: React.MouseEvent, panel: PanelInstance) => {
    if (panel.region !== 'floating') return;
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = panel.floatingX;
    const origY = panel.floatingY;

    const onMove = (ev: MouseEvent) => {
      const nextX = Math.max(8, Math.min(viewportWidth - 240, origX + (ev.clientX - startX)));
      const nextY = Math.max(48, Math.min(window.innerHeight - 160, origY + (ev.clientY - startY)));
      updateActiveLayout((prev) => ({
        ...prev,
        panels: prev.panels.map((p) =>
          p.id === panel.id ? { ...p, floatingX: nextX, floatingY: nextY } : p
        ),
      }));
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  // Render any PanelInstance cleanly regardless of where it is docked
  const renderPanel = (panel: PanelInstance) => {
    const isNarrow = viewportWidth < 768;
    const panelStyle: React.CSSProperties =
      panel.region === 'floating'
        ? {
            position: 'fixed',
            left: `${panel.floatingX}px`,
            top: `${panel.floatingY}px`,
            width: `${Math.max(panel.minWidthPx, panel.widthUnit === 'px' ? panel.widthPx : 340)}px`,
            height: panel.collapsed ? 'auto' : `${Math.max(panel.minHeightPx, panel.heightUnit === 'px' ? panel.heightPx : 320)}px`,
            zIndex: 40,
          }
        : panel.region === 'left' || panel.region === 'right'
          ? {
              width: isNarrow ? '100%' : `${panel.widthPx}${panel.widthUnit}`,
              minWidth: isNarrow ? undefined : `${panel.minWidthPx}px`,
            }
          : {
              height: panel.collapsed ? 'auto' : `${panel.heightPx}${panel.heightUnit}`,
              minHeight: panel.collapsed ? undefined : `${panel.minHeightPx}px`,
            };

    return (
      <section
        key={panel.id}
        aria-label={panel.title}
        style={panelStyle}
        className={`relative flex shrink-0 flex-col overflow-hidden ${
          panel.region === 'floating' ? 'oc-glass-float' : 'oc-glass'
        } ${panel.region === 'left' || panel.region === 'right' ? 'h-full' : 'w-full'}`}
      >
        {/* Panel Header (Drag source for layout rearrangement) */}
        <div
          draggable
          onDragStart={() => setDraggingPanelId(panel.id)}
          onDragEnd={() => {
            setDraggingPanelId(null);
            setDragHoverRegion(null);
          }}
          onMouseDown={(e) => {
            if (panel.region === 'floating') startDragFloatingPanel(e, panel);
          }}
          className="flex shrink-0 cursor-grab items-center justify-between gap-1 border-b px-2 py-1 text-[11px]"
          style={{ borderColor: 'var(--oc-border)', backgroundColor: 'var(--oc-panel-sub)' }}
        >
          <div className="flex min-w-0 items-center gap-1">
            <GripVertical className="h-3 w-3 shrink-0" style={{ color: 'var(--oc-text-muted)' }} />
            <span className="truncate font-semibold">{panel.title}</span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {isLayoutEditMode && (
              <select
                value={panel.region}
                onChange={(e) => movePanelToRegion(panel.id, e.target.value as DockRegion)}
                aria-label={`${panel.title} 配置先`}
                className="oc-input h-5 px-1 text-[10px]"
              >
                <option value="left">左</option>
                <option value="right">右</option>
                <option value="bottom">下</option>
                <option value="top">上</option>
                <option value="floating">浮遊</option>
              </select>
            )}
            <button
              type="button"
              onClick={() =>
                updateActiveLayout((prev) => ({
                  ...prev,
                  panels: prev.panels.map((p) =>
                    p.id === panel.id ? { ...p, collapsed: !p.collapsed } : p
                  ),
                }))
              }
              className="p-0.5 hover:opacity-80"
              aria-label={`${panel.title} を折りたたみ`}
              title="折りたたみ"
            >
              {panel.collapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() =>
                updateActiveLayout((prev) => ({
                  ...prev,
                  panels: prev.panels.map((p) =>
                    p.id === panel.id ? { ...p, visible: false } : p
                  ),
                }))
              }
              className="p-0.5 hover:opacity-80"
              aria-label={`${panel.title} を閉じる`}
              title="非表示"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Panel Body */}
        {!panel.collapsed && (
          <div className="min-h-0 flex-1 overflow-hidden">
            {panel.kind === 'sidebar' && (
              <SidebarPanelContent
                activeTab={panel.activeTab as SidebarTabId}
                onChangeTab={(nextTab) =>
                  updateActiveLayout((prev) => ({
                    ...prev,
                    panels: prev.panels.map((p) =>
                      p.id === panel.id ? { ...p, activeTab: nextTab } : p
                    ),
                  }))
                }
                tabOrder={activeLayout.sidebarOrder}
                projects={projects}
                activeProjectId={activeProject?.id || ''}
                files={files}
                activeFileId={activeFile?.id || ''}
                dirtyFileIds={dirtyFileIds}
                onSelectFile={openFileInFocusedPane}
                onCreateFile={handleCreateFile}
                onRenameFile={handleRenameFile}
                onDeleteFile={handleDeleteFile}
                onOpenLocalFiles={handleOpenLocalFiles}
                onDownloadFile={handleDownloadFile}
                onCreateProject={async (name) => {
                  const now = Date.now();
                  const projId = `proj-${now}`;
                  const starterFile: IdeFile = {
                    id: `file-${now}`,
                    projectId: projId,
                    name: 'main.cpp',
                    content: '#include <iostream>\n\nint main() {\n    std::cout << "New Project\\n";\n    return 0;\n}\n',
                    language: 'cpp',
                    createdAt: now,
                    updatedAt: now,
                  };
                  const proj: Project = {
                    id: projId,
                    name,
                    createdAt: now,
                    updatedAt: now,
                    fileIds: [starterFile.id],
                  };
                  setProjects((prev) => [...prev, proj]);
                  setFiles((prev) => [...prev, starterFile]);
                  await Promise.all([workspaceDb.saveProject(proj), workspaceDb.saveFile(starterFile)]);
                  updateSettings((prev) => ({ ...prev, activeProjectId: projId, activeFileId: starterFile.id }));
                  openFileInFocusedPane(starterFile.id);
                  notify('success', `プロジェクト「${name}」を作成しました。`);
                }}
                onSelectProject={(projectId) => {
                  const first = files.find((f) => f.projectId === projectId);
                  updateSettings((prev) => ({
                    ...prev,
                    activeProjectId: projectId,
                    activeFileId: first?.id || prev.activeFileId,
                  }));
                  if (first) openFileInFocusedPane(first.id);
                }}
                snippets={snippets}
                onInsertSnippet={(code) => {
                  const handle = monacoRefs.current[focusedPaneId];
                  if (handle) {
                    handle.insertSnippet(code);
                    notify('info', 'スニペットをカーソル位置に挿入しました。');
                  }
                }}
                onSaveSnippet={async (snip) => {
                  setSnippets((prev) => {
                    const exists = prev.some((s) => s.id === snip.id);
                    return exists ? prev.map((s) => (s.id === snip.id ? snip : s)) : [snip, ...prev];
                  });
                  await workspaceDb.saveSnippet(snip);
                  notify('success', `スニペット「${snip.name}」を保存しました。`);
                }}
                onDeleteSnippet={async (id) => {
                  setSnippets((prev) => prev.filter((s) => s.id !== id));
                  await workspaceDb.deleteSnippet(id);
                  notify('info', 'スニペットを削除しました。');
                }}
                onImportSnippets={async (list) => {
                  const imported = list.map((s, idx) => ({
                    ...s,
                    id: s.id || `snip-imp-${Date.now()}-${idx}`,
                    builtIn: false,
                    createdAt: s.createdAt || Date.now(),
                    updatedAt: Date.now(),
                  }));
                  setSnippets((prev) => [...imported, ...prev]);
                  await Promise.all(imported.map((s) => workspaceDb.saveSnippet(s)));
                  notify('success', `${imported.length} 件のスニペットをインポートしました。`);
                }}
                testCases={testCases}
                activeTestCaseId={activeTestCaseId}
                onSelectTestCase={setActiveTestCaseId}
                onSaveTestCase={async (tc) => {
                  setTestCases((prev) => {
                    const exists = prev.some((t) => t.id === tc.id);
                    return exists ? prev.map((t) => (t.id === tc.id ? tc : t)) : [...prev, tc];
                  });
                  await workspaceDb.saveTestCase(tc);
                  notify('success', `テストケース「${tc.name}」を保存しました。`);
                }}
                onDeleteTestCase={async (id) => {
                  setTestCases((prev) => prev.filter((t) => t.id !== id));
                  await workspaceDb.deleteTestCase(id);
                  notify('info', 'テストケースを削除しました。');
                }}
                onRunAllTests={handleRunAllTests}
                isRunningTests={isRunningTests}
                testResults={testResults}
                settings={settings}
                onUpdateSettings={updateSettings}
                history={history}
                onRestoreHistoryCode={(entry) => {
                  if (!activeFile) return;
                  handleEditorContentChange(activeFile.id, entry.code);
                  setStdin(entry.stdin);
                  notify('info', `${entry.fileName} に履歴のコードを復元しました。`);
                }}
                onDeleteHistory={async (id) => {
                  setHistory((prev) => prev.filter((h) => h.id !== id));
                  await workspaceDb.deleteHistory(id);
                }}
                onClearHistory={async () => {
                  setHistory([]);
                  await workspaceDb.clearHistory();
                  notify('info', '実行履歴をすべて削除しました。');
                }}
                onOpenSettingsModal={(t) => {
                  setSettingsInitialTab(t || 'appearance');
                  setIsSettingsOpen(true);
                }}
                onNotify={notify}
              />
            )}

            {panel.kind === 'output' && (
              <OutputPanelContent
                activeTab={panel.activeTab as OutputTabId}
                enabledTabs={panel.enabledTabs as OutputTabId[]}
                onChangeTab={(nextTab) =>
                  updateActiveLayout((prev) => ({
                    ...prev,
                    panels: prev.panels.map((p) =>
                      p.id === panel.id ? { ...p, activeTab: nextTab } : p
                    ),
                  }))
                }
                lastResult={lastResult}
                diagnostics={diagnostics}
                testResults={testResults}
                isCompiling={isCompiling || isRunningTests}
                onJumpToLine={(line, col) => monacoRefs.current[focusedPaneId]?.revealLine(line, col)}
                onClearOutput={() => setLastResult(null)}
              />
            )}

            {panel.kind === 'aux' && (
              <AuxPanelContent
                activeTab={panel.activeTab as AuxTabId}
                enabledTabs={panel.enabledTabs as AuxTabId[]}
                onChangeTab={(nextTab) =>
                  updateActiveLayout((prev) => ({
                    ...prev,
                    panels: prev.panels.map((p) =>
                      p.id === panel.id ? { ...p, activeTab: nextTab } : p
                    ),
                  }))
                }
                stdin={stdin}
                onChangeStdin={setStdin}
                activeTestCase={testCases.find((tc) => tc.id === activeTestCaseId) || null}
                activeFile={activeFile}
                lastResult={lastResult}
                settings={settings}
                onUpdateSettings={updateSettings}
                availableCompilers={availableCompilers}
              />
            )}
          </div>
        )}

        {/* Resize Handles */}
        {!isNarrow && !panel.collapsed && panel.region === 'left' && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label={`${panel.title} の幅を調整`}
            onMouseDown={(e) => startResizePanel(e, panel, 'width', false)}
            className="absolute top-0 right-0 bottom-0 w-1 cursor-col-resize hover:bg-[var(--oc-accent)]"
          />
        )}
        {!isNarrow && !panel.collapsed && panel.region === 'right' && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label={`${panel.title} の幅を調整`}
            onMouseDown={(e) => startResizePanel(e, panel, 'width', true)}
            className="absolute top-0 bottom-0 left-0 w-1 cursor-col-resize hover:bg-[var(--oc-accent)]"
          />
        )}
        {!panel.collapsed && panel.region === 'bottom' && (
          <div
            role="separator"
            aria-orientation="horizontal"
            aria-label={`${panel.title} の高さを調整`}
            onMouseDown={(e) => startResizePanel(e, panel, 'height', true)}
            className="absolute top-0 right-0 left-0 h-1 cursor-row-resize hover:bg-[var(--oc-accent)]"
          />
        )}
        {!panel.collapsed && panel.region === 'top' && (
          <div
            role="separator"
            aria-orientation="horizontal"
            aria-label={`${panel.title} の高さを調整`}
            onMouseDown={(e) => startResizePanel(e, panel, 'height', false)}
            className="absolute right-0 bottom-0 left-0 h-1 cursor-row-resize hover:bg-[var(--oc-accent)]"
          />
        )}
      </section>
    );
  };

  // Partition visible panels by DockRegion
  const visiblePanels = useMemo(
    () => activeLayout.panels.filter((p) => p.visible).sort((a, b) => a.order - b.order),
    [activeLayout.panels]
  );

  const leftPanels = isEditorFullscreen ? [] : visiblePanels.filter((p) => p.region === 'left');
  const rightPanels = isEditorFullscreen ? [] : visiblePanels.filter((p) => p.region === 'right');
  const topPanels = isEditorFullscreen ? [] : visiblePanels.filter((p) => p.region === 'top');
  const bottomPanels = isEditorFullscreen ? [] : visiblePanels.filter((p) => p.region === 'bottom');
  const floatingPanels = isEditorFullscreen ? [] : visiblePanels.filter((p) => p.region === 'floating');

  const showAction = (id: ToolbarActionId) => activeLayout.toolbarActions.includes(id);

  // Drop zone overlay helper
  const renderDropZone = (region: DockRegion, label: string, className: string) => {
    if (!draggingPanelId) return null;
    const isHovered = dragHoverRegion === region;
    return (
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragHoverRegion(region);
        }}
        onDragLeave={() => setDragHoverRegion(null)}
        onDrop={(e) => {
          e.preventDefault();
          if (draggingPanelId) movePanelToRegion(draggingPanelId, region);
          setDraggingPanelId(null);
          setDragHoverRegion(null);
        }}
        className={`pointer-events-auto z-40 flex items-center justify-center border-2 border-dashed text-xs font-bold ${className}`}
        style={{
          borderColor: 'var(--oc-accent)',
          backgroundColor: isHovered ? 'rgba(249, 115, 22, 0.28)' : 'rgba(249, 115, 22, 0.10)',
          color: 'var(--oc-text)',
        }}
      >
        {label}
      </div>
    );
  };

  const splitGridClass =
    activeLayout.editorPaneCount === 1
      ? 'grid-cols-1 grid-rows-1'
      : activeLayout.editorSplitMode === 'vertical'
        ? 'grid-cols-1'
        : activeLayout.editorSplitMode === 'grid' && activeLayout.editorPaneCount >= 3
          ? 'grid-cols-1 md:grid-cols-2 grid-rows-2'
          : 'grid-cols-1 md:grid-cols-2';

  const splitGridStyle: React.CSSProperties =
    activeLayout.editorPaneCount === 2 && activeLayout.editorSplitMode === 'horizontal' && viewportWidth >= 768
      ? { gridTemplateColumns: `${activeLayout.editorSplitRatio}% ${100 - activeLayout.editorSplitRatio}%` }
      : activeLayout.editorPaneCount === 2 && activeLayout.editorSplitMode === 'vertical'
        ? { gridTemplateRows: `${activeLayout.editorSplitRatio}% ${100 - activeLayout.editorSplitRatio}%` }
        : {};

  return (
    <div
      className="oc-square relative flex h-screen w-screen flex-col overflow-hidden select-none"
      style={{ backgroundColor: 'var(--oc-bg)', color: 'var(--oc-text)' }}
    >
      {/* Static Ambient Depth Backdrop for Glass Translucency */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          backgroundImage:
            activeTheme.mode === 'dark'
              ? `radial-gradient(640px 420px at 84% 12%, ${activeTheme.accentColor}16, transparent 70%), radial-gradient(560px 380px at 14% 88%, ${activeTheme.amberColor}12, transparent 70%)`
              : `radial-gradient(640px 420px at 84% 12%, ${activeTheme.accentColor}12, transparent 70%), radial-gradient(560px 380px at 14% 88%, ${activeTheme.amberColor}0E, transparent 70%)`,
        }}
      />

      {/* Optional User Background Image Layer */}
      {settings.appearance.backgroundImageDataUrl && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0"
          style={{
            backgroundImage: `url(${settings.appearance.backgroundImageDataUrl})`,
            backgroundSize: settings.appearance.backgroundFit,
            backgroundPosition: 'center',
            filter: `blur(${settings.appearance.backgroundBlurPx}px)`,
          }}
        >
          <div
            className="absolute inset-0"
            style={{ backgroundColor: `rgba(0,0,0,${settings.appearance.backgroundDim})` }}
          />
        </div>
      )}

      {/* Top Menu Bar / Toolbar */}
      <header
        className="oc-glass relative z-20 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-3 py-1.5"
        style={{ borderColor: 'var(--oc-border)' }}
      >
        {/* Left: Brand & Active File Indicator */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="2" y="2" width="20" height="20" stroke="var(--oc-accent)" strokeWidth="2" />
              <rect x="6" y="6" width="12" height="12" fill="var(--oc-accent)" fillOpacity="0.22" />
              <path d="M9 9L13 12L9 15" stroke="var(--oc-accent)" strokeWidth="2" strokeLinecap="square" />
              <path d="M13.5 15H16.5" stroke="var(--oc-amber)" strokeWidth="2" strokeLinecap="square" />
            </svg>
            <span className="text-sm font-bold tracking-tight">OrangeCode</span>
          </div>

          <div className="hidden items-center gap-1.5 text-xs md:flex" style={{ color: 'var(--oc-text-muted)' }}>
            <span>{activeProject?.name || 'Workspace'}</span>
            <span>/</span>
            <span className="font-semibold" style={{ color: 'var(--oc-text)' }}>
              {activeFile?.name || 'No file'}
              {activeFile && dirtyFileIds.has(activeFile.id) ? ' *' : ''}
            </span>
          </div>
        </div>

        {/* Center/Right: Customizable Action Toolbar */}
        <div className="flex flex-wrap items-center gap-1">
          {showAction('new_file') && (
            <button
              type="button"
              onClick={() => handleCreateFile(`solve_${files.length + 1}.cpp`)}
              className="oc-btn flex items-center gap-1 px-2 text-xs whitespace-nowrap"
              title="新規ファイル"
              aria-label="新規ファイル"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">新規</span>
            </button>
          )}
          {showAction('open_file') && (
            <button
              type="button"
              onClick={handleOpenLocalFiles}
              className="oc-btn flex items-center gap-1 px-2 text-xs whitespace-nowrap"
              title="ファイルを開く"
              aria-label="ファイルを開く"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">開く</span>
            </button>
          )}
          {showAction('save_file') && (
            <button
              type="button"
              onClick={handleSaveActiveFile}
              className="oc-btn flex items-center gap-1 px-2 text-xs whitespace-nowrap"
              title="保存 (Ctrl+S)"
              aria-label="保存"
            >
              <Save className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">保存</span>
            </button>
          )}
          {showAction('save_as') && (
            <button
              type="button"
              onClick={handleSaveAs}
              className="oc-btn hidden items-center gap-1 px-2 text-xs whitespace-nowrap lg:flex"
              title="名前を付けて保存"
              aria-label="名前を付けて保存"
            >
              <span>別名保存</span>
            </button>
          )}
          {showAction('download_file') && (
            <button
              type="button"
              onClick={() => activeFile && handleDownloadFile(activeFile.id)}
              className="oc-btn hidden items-center gap-1 px-2 text-xs whitespace-nowrap lg:flex"
              title="ダウンロード"
              aria-label="ダウンロード"
            >
              <Download className="h-3.5 w-3.5" />
            </button>
          )}
          {showAction('undo') && (
            <button
              type="button"
              onClick={() => monacoRefs.current[focusedPaneId]?.undo()}
              className="oc-btn hidden px-2 sm:inline-flex items-center"
              title="元に戻す (Ctrl+Z)"
              aria-label="元に戻す"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
          )}
          {showAction('redo') && (
            <button
              type="button"
              onClick={() => monacoRefs.current[focusedPaneId]?.redo()}
              className="oc-btn hidden px-2 sm:inline-flex items-center"
              title="やり直し (Ctrl+Shift+Z)"
              aria-label="やり直し"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          )}

          {showAction('std_select') && (
            <select
              value={settings.compiler.std}
              onChange={(e) =>
                updateSettings((prev) => ({
                  ...prev,
                  compiler: { ...prev.compiler, std: e.target.value as CppStandard },
                }))
              }
              aria-label="C++標準規格"
              className="oc-input px-2 text-xs font-medium"
            >
              <option value="c++17">C++17</option>
              <option value="c++20">C++20</option>
              <option value="c++23">C++23</option>
            </select>
          )}

          {showAction('compile') && (
            <button
              type="button"
              onClick={() => executeCpp('compile')}
              disabled={isCompiling || !activeFile}
              className="oc-btn flex items-center gap-1 px-2.5 text-xs font-medium whitespace-nowrap disabled:opacity-50"
              title="コンパイルのみ"
              aria-label="コンパイル"
            >
              <Hammer className="h-3.5 w-3.5" />
              <span className="hidden md:inline">コンパイル</span>
            </button>
          )}
          {showAction('run') && (
            <button
              type="button"
              onClick={() => executeCpp('run')}
              disabled={isCompiling || !activeFile}
              className="oc-btn hidden items-center gap-1 px-2 text-xs font-medium whitespace-nowrap disabled:opacity-50 xl:flex"
              title="実行"
              aria-label="実行"
            >
              <Play className="h-3.5 w-3.5" />
              <span>実行</span>
            </button>
          )}
          {showAction('compile_run') && (
            <button
              type="button"
              onClick={() => executeCpp('compile_and_run')}
              disabled={isCompiling || !activeFile}
              className="oc-btn-primary flex items-center gap-1.5 px-3 text-xs font-semibold whitespace-nowrap disabled:opacity-60"
              title="コンパイル＆実行 (Ctrl+Enter)"
              aria-label="コンパイル＆実行"
            >
              {isCompiling ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              <span>コンパイル＆実行</span>
            </button>
          )}

          {/* Panel visibility quick toggles */}
          <div className="flex items-center gap-0.5 border-l pl-1.5" style={{ borderColor: 'var(--oc-border)' }}>
            <button
              type="button"
              onClick={() =>
                updateActiveLayout((prev) => ({
                  ...prev,
                  panels: prev.panels.map((p) => (p.kind === 'sidebar' ? { ...p, visible: !p.visible } : p)),
                }))
              }
              className="oc-btn px-1.5"
              title="サイドバー表示切り替え"
              aria-label="サイドバー表示切り替え"
            >
              <PanelLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                updateActiveLayout((prev) => ({
                  ...prev,
                  panels: prev.panels.map((p) => (p.kind === 'output' ? { ...p, visible: !p.visible } : p)),
                }))
              }
              className="oc-btn px-1.5"
              title="出力パネル表示切り替え"
              aria-label="出力パネル表示切り替え"
            >
              <PanelBottom className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                updateActiveLayout((prev) => ({
                  ...prev,
                  panels: prev.panels.map((p) => (p.kind === 'aux' ? { ...p, visible: !p.visible } : p)),
                }))
              }
              className="oc-btn px-1.5"
              title="補助パネル表示切り替え"
              aria-label="補助パネル表示切り替え"
            >
              <PanelRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {showAction('layout_edit') && (
            <button
              type="button"
              onClick={() => setIsLayoutEditMode((v) => !v)}
              className="oc-btn flex items-center gap-1 px-2 text-xs whitespace-nowrap"
              style={{
                borderColor: isLayoutEditMode ? 'var(--oc-accent)' : 'var(--oc-border)',
                color: isLayoutEditMode ? 'var(--oc-accent)' : 'var(--oc-text)',
              }}
              title="レイアウト編集モード"
              aria-label="レイアウト編集"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">配置編集</span>
            </button>
          )}
          {showAction('command_palette') && (
            <button
              type="button"
              onClick={() => setIsCommandPaletteOpen(true)}
              className="oc-btn flex items-center gap-1 px-2 text-xs whitespace-nowrap"
              title="コマンドパレット (Ctrl+Shift+P)"
              aria-label="コマンドパレット"
            >
              <Command className="h-3.5 w-3.5" />
            </button>
          )}
          {showAction('settings') && (
            <button
              type="button"
              onClick={() => {
                setSettingsInitialTab('appearance');
                setIsSettingsOpen(true);
              }}
              className="oc-btn flex items-center gap-1 px-2 text-xs whitespace-nowrap"
              title="設定 (Ctrl+,)"
              aria-label="設定"
            >
              <Settings className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </header>

      {/* Layout Edit Mode Bar */}
      {isLayoutEditMode && (
        <div
          className="oc-glass-float relative z-20 flex flex-wrap items-center justify-between gap-2 border-b px-3 py-1.5 text-xs"
          style={{ borderColor: 'var(--oc-accent)' }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold" style={{ color: 'var(--oc-accent)' }}>
              レイアウト編集モード
            </span>
            <span style={{ color: 'var(--oc-text-muted)' }}>
              パネル見出しをドラッグするか、各パネルの配置先を選択してカスタマイズできます
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                updateActiveLayout((prev) => ({
                  ...prev,
                  editorPaneCount: Math.min(MAX_EDITOR_PANES, prev.editorPaneCount + 1),
                  editorSplitMode: prev.editorSplitMode === 'single' ? 'horizontal' : prev.editorSplitMode,
                }))
              }
              className="oc-btn flex items-center gap-1 px-2 text-xs"
            >
              <Columns className="h-3.5 w-3.5" />
              <span>エディタ分割 +1 ({activeLayout.editorPaneCount})</span>
            </button>
            <button
              type="button"
              onClick={() =>
                updateActiveLayout((prev) => ({
                  ...prev,
                  editorPaneCount: Math.max(1, prev.editorPaneCount - 1),
                  editorSplitMode: prev.editorPaneCount - 1 <= 1 ? 'single' : prev.editorSplitMode,
                }))
              }
              className="oc-btn px-2 text-xs"
            >
              分割 -1
            </button>
            {previousLayoutSnapshot && (
              <button
                type="button"
                onClick={() => {
                  updateActiveLayout(() => previousLayoutSnapshot);
                  setPreviousLayoutSnapshot(null);
                  notify('info', '直前のレイアウトに戻しました。');
                }}
                className="oc-btn flex items-center gap-1 px-2 text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>直前に戻す</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                updateActiveLayout(() => createDefaultLayoutConfig());
                notify('info', '初期レイアウトに戻しました。');
              }}
              className="oc-btn px-2 text-xs"
            >
              初期配置に戻す
            </button>
            <button
              type="button"
              onClick={() => {
                setSettingsInitialTab('layout');
                setIsSettingsOpen(true);
              }}
              className="oc-btn-primary px-2.5 text-xs"
            >
              詳細レイアウト設定
            </button>
            <button
              type="button"
              onClick={() => setIsLayoutEditMode(false)}
              className="oc-btn px-2 text-xs"
            >
              編集終了
            </button>
          </div>
        </div>
      )}

      {/* Mobile Section Switcher (< 768px) */}
      {viewportWidth < 768 && (
        <nav
          aria-label="モバイル表示切り替え"
          className="oc-glass relative z-20 grid shrink-0 grid-cols-4 border-b text-xs"
          style={{ borderColor: 'var(--oc-border)' }}
        >
          {(
            [
              ['editor', 'エディタ'],
              ['sidebar', 'ファイル'],
              ['output', '出力'],
              ['aux', '入力/設定'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setMobileSection(id)}
              className="py-2 font-semibold whitespace-nowrap"
              style={{
                borderBottom: mobileSection === id ? '2px solid var(--oc-accent)' : '2px solid transparent',
                color: mobileSection === id ? 'var(--oc-text)' : 'var(--oc-text-muted)',
                backgroundColor: mobileSection === id ? 'var(--oc-panel-float)' : 'transparent',
              }}
            >
              {label}
            </button>
          ))}
        </nav>
      )}

      {/* Main Flexible Workspace Area */}
      <main
        className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden"
        style={{ padding: `${activeLayout.panelGapPx}px`, gap: `${activeLayout.panelGapPx}px` }}
      >
        {/* Drag-and-Drop Region Targets */}
        {renderDropZone('top', '上部にドロップ', 'absolute top-2 left-12 right-12 h-12')}
        {renderDropZone('left', '左側にドロップ', 'absolute top-16 bottom-16 left-2 w-28')}
        {renderDropZone('right', '右側にドロップ', 'absolute top-16 bottom-16 right-2 w-28')}
        {renderDropZone('bottom', '下部にドロップ', 'absolute bottom-2 left-12 right-12 h-14')}
        {renderDropZone('floating', 'フローティング化', 'absolute top-16 left-1/2 -translate-x-1/2 w-44 h-10')}

        {viewportWidth < 768 ? (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {mobileSection === 'sidebar' && (
              <div className="min-h-0 flex-1 overflow-hidden">
                {visiblePanels.filter((p) => p.kind === 'sidebar').map(renderPanel)}
              </div>
            )}
            {mobileSection === 'output' && (
              <div className="min-h-0 flex-1 overflow-hidden">
                {visiblePanels.filter((p) => p.kind === 'output').map(renderPanel)}
              </div>
            )}
            {mobileSection === 'aux' && (
              <div className="min-h-0 flex-1 overflow-hidden">
                {visiblePanels.filter((p) => p.kind === 'aux').map(renderPanel)}
              </div>
            )}
            {mobileSection === 'editor' && (
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                {editorPanes.slice(0, 1).map((pane) => {
                  const paneFile = files.find((f) => f.id === pane.activeFileId) || activeFile;
                  return (
                    <div key={pane.id} className="oc-glass flex min-h-0 flex-1 flex-col overflow-hidden border" style={{ borderColor: 'var(--oc-border-strong)' }}>
                      <div className="flex shrink-0 items-center overflow-x-auto border-b px-2 py-1 text-xs" style={{ borderColor: 'var(--oc-border)', backgroundColor: 'var(--oc-panel-sub)' }}>
                        <span className="font-semibold">{paneFile?.name || 'No file'}</span>
                      </div>
                      <div className="min-h-0 flex-1">
                        <MonacoPane
                          ref={(inst) => {
                            monacoRefs.current[pane.id] = inst;
                          }}
                          paneId={pane.id}
                          file={paneFile || null}
                          editorSettings={settings.editor}
                          theme={activeTheme}
                          diagnostics={diagnostics}
                          onChange={handleEditorContentChange}
                          onSave={handleSaveActiveFile}
                          onCompileAndRun={() => executeCpp('compile_and_run')}
                          onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
                          onFocusPane={() => setFocusedPaneId(pane.id)}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Top Docked Panels */}
            {topPanels.length > 0 && (
              <div className="flex shrink-0 flex-col" style={{ gap: `${activeLayout.panelGapPx}px` }}>
                {topPanels.map(renderPanel)}
              </div>
            )}

            {/* Middle Row: Left Panels + Center Editor Workspace + Right Panels */}
            <div
              className="flex min-h-0 flex-1 flex-row overflow-hidden"
              style={{ gap: `${activeLayout.panelGapPx}px` }}
            >
              {/* Left Docked Panels */}
              {leftPanels.length > 0 && (
                <div
                  className="flex h-full shrink-0 flex-row"
                  style={{ gap: `${activeLayout.panelGapPx}px` }}
                >
                  {leftPanels.map(renderPanel)}
                </div>
              )}

              {/* Center: Split Monaco Editor(s) + Bottom Docked Panels */}
              <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden" style={{ gap: `${activeLayout.panelGapPx}px` }}>
                <div
                  className={`grid min-h-0 flex-1 overflow-hidden ${splitGridClass}`}
                  style={{ gap: `${activeLayout.panelGapPx}px`, ...splitGridStyle }}
                >
                  {editorPanes.map((pane, idx) => {
                    const paneFile = files.find((f) => f.id === pane.activeFileId) || activeFile;
                    const isFocused = pane.id === focusedPaneId;
                    return (
                      <div
                        key={pane.id}
                        className="oc-glass flex min-h-0 min-w-0 flex-col overflow-hidden border"
                        style={{
                          borderColor: isFocused ? 'var(--oc-border-strong)' : 'var(--oc-border)',
                        }}
                        onMouseDown={() => setFocusedPaneId(pane.id)}
                      >
                        {/* Editor Tab Bar */}
                        <div
                          className="flex shrink-0 items-center justify-between border-b"
                          style={{ borderColor: 'var(--oc-border)', backgroundColor: 'var(--oc-panel-sub)' }}
                        >
                          <div className="flex min-w-0 flex-1 items-center overflow-x-auto">
                            {(pane.tabFileIds.length > 0 ? pane.tabFileIds : paneFile ? [paneFile.id] : []).map(
                              (tabFileId) => {
                                const tf = files.find((f) => f.id === tabFileId);
                                if (!tf) return null;
                                const isTabActive = tf.id === paneFile?.id;
                                const isDirty = dirtyFileIds.has(tf.id);
                                return (
                                  <div
                                    key={`${pane.id}-${tf.id}`}
                                    className="flex shrink-0 items-center border-r"
                                    style={{
                                      borderColor: 'var(--oc-border)',
                                      borderTop: isTabActive ? '2px solid var(--oc-accent)' : '2px solid transparent',
                                      backgroundColor: isTabActive ? 'var(--oc-panel-float)' : 'transparent',
                                    }}
                                  >
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setFocusedPaneId(pane.id);
                                        setEditorPanes((prev) =>
                                          prev.map((p) => (p.id === pane.id ? { ...p, activeFileId: tf.id } : p))
                                        );
                                        updateSettings((prev) => ({ ...prev, activeFileId: tf.id }));
                                      }}
                                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs whitespace-nowrap"
                                      style={{ color: isTabActive ? 'var(--oc-text)' : 'var(--oc-text-muted)' }}
                                    >
                                      <span>{tf.name}</span>
                                      {isDirty && (
                                        <span className="font-bold" style={{ color: 'var(--oc-amber)' }}>
                                          *
                                        </span>
                                      )}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleCloseTab(pane.id, tf.id)}
                                      className="pr-2 pl-0.5 opacity-70 hover:opacity-100"
                                      aria-label={`タブ ${tf.name} を閉じる`}
                                    >
                                      <X className="h-3 w-3" />
                                    </button>
                                  </div>
                                );
                              }
                            )}
                          </div>
                          <div className="flex shrink-0 items-center gap-1 px-1.5">
                            {editorPanes.length > 1 && (
                              <span className="text-[10px]" style={{ color: 'var(--oc-text-muted)' }}>
                                Pane {idx + 1}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => setIsEditorFullscreen((v) => !v)}
                              className="p-1 opacity-80 hover:opacity-100"
                              title={isEditorFullscreen ? '全画面を終了' : 'エディタ全画面'}
                              aria-label="エディタ全画面切り替え"
                            >
                              {isEditorFullscreen ? (
                                <Minimize2 className="h-3.5 w-3.5" />
                              ) : (
                                <Maximize2 className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        </div>

                        {/* Monaco Editor Instance */}
                        <div className="min-h-0 flex-1">
                          {!isWorkspaceReady ? (
                            <div className="flex h-full items-center justify-center text-xs" style={{ color: 'var(--oc-text-muted)' }}>
                              ワークスペースを読み込み中...
                            </div>
                          ) : (
                            <MonacoPane
                              ref={(inst) => {
                                monacoRefs.current[pane.id] = inst;
                              }}
                              paneId={pane.id}
                              file={paneFile || null}
                              editorSettings={settings.editor}
                              theme={activeTheme}
                              diagnostics={paneFile?.id === activeFile?.id ? diagnostics : []}
                              onChange={handleEditorContentChange}
                              onSave={handleSaveActiveFile}
                              onCompileAndRun={() => executeCpp('compile_and_run')}
                              onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
                              onFocusPane={() => setFocusedPaneId(pane.id)}
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Bottom Docked Panels */}
                {bottomPanels.length > 0 && (
                  <div
                    className={`flex shrink-0 ${bottomPanels.length > 1 ? 'flex-row' : 'flex-col'}`}
                    style={{ gap: `${activeLayout.panelGapPx}px` }}
                  >
                    {bottomPanels.map(renderPanel)}
                  </div>
                )}
              </div>

              {/* Right Docked Panels */}
              {rightPanels.length > 0 && (
                <div
                  className="flex h-full shrink-0 flex-row"
                  style={{ gap: `${activeLayout.panelGapPx}px` }}
                >
                  {rightPanels.map(renderPanel)}
                </div>
              )}
            </div>

            {/* Floating Panels */}
            {floatingPanels.map(renderPanel)}
          </>
        )}
      </main>

      {/* Toast Notifications */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed right-3 bottom-3 z-50 flex flex-col gap-1.5"
      >
        {toasts.map((t) => {
          const borderCol =
            t.type === 'success'
              ? 'var(--oc-success)'
              : t.type === 'error'
                ? 'var(--oc-error)'
                : t.type === 'warning'
                  ? 'var(--oc-warning)'
                  : 'var(--oc-accent)';
          return (
            <div
              key={t.id}
              className="oc-glass-float pointer-events-auto flex items-center gap-2 border px-3 py-2 text-xs font-medium shadow-lg"
              style={{ borderColor: borderCol }}
            >
              <span>{t.message}</span>
              <button
                type="button"
                onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
                aria-label="通知を閉じる"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Command Palette Modal */}
      <CommandPaletteModal
        open={isCommandPaletteOpen}
        commands={commands}
        recentCommandIds={settings.recentCommands}
        onClose={() => setIsCommandPaletteOpen(false)}
        onExecute={executeCommand}
      />

      {/* Settings, Theme & Layout Studio Modal */}
      <SettingsStudioModal
        open={isSettingsOpen}
        initialTab={settingsInitialTab}
        settings={settings}
        previousSettingsSnapshot={previousSettingsSnapshot}
        activeTheme={activeTheme}
        activeLayout={activeLayout}
        currentBreakpoint={currentBreakpoint}
        onClose={() => setIsSettingsOpen(false)}
        onUpdateSettings={updateSettings}
        onUpdateActiveLayout={updateActiveLayout}
        onUndoLastSettings={() => {
          if (!previousSettingsSnapshot) return;
          setSettings(previousSettingsSnapshot);
          saveSettingsToStorage(previousSettingsSnapshot);
          setPreviousSettingsSnapshot(null);
          notify('info', '直前の設定へ元に戻しました。');
        }}
        onResetCurrentTheme={() => {
          updateSettings((prev) => ({
            ...prev,
            activeThemeId: 'orangecode-glass-dark',
          }));
          notify('info', 'テーマを OrangeCode Glass Dark に戻しました。');
        }}
        onResetAllSettings={() => {
          backupSettingsBeforeImport(settings);
          const defaults = createDefaultUserSettings();
          setSettings(defaults);
          saveSettingsToStorage(defaults);
          notify('info', '設定を初期状態へリセットしました。');
        }}
        onSaveNamedLayout={(name) => {
          const id = `preset-${Date.now()}`;
          const newPreset: NamedLayoutPreset = {
            id,
            name,
            builtIn: false,
            layout: JSON.parse(JSON.stringify(activeLayout)) as LayoutConfig,
          };
          updateSettings((prev) => ({
            ...prev,
            layoutPresets: [...prev.layoutPresets, newPreset],
            activeLayoutPresetId: id,
          }));
          notify('success', `レイアウト「${name}」を保存しました。`);
        }}
        onSwitchNamedLayout={(presetId) => {
          updateSettings((prev) => ({ ...prev, activeLayoutPresetId: presetId }));
          notify('info', 'レイアウトを切り替えました。');
        }}
        onDuplicateNamedLayout={(presetId) => {
          const target = settings.layoutPresets.find((p) => p.id === presetId);
          if (!target) return;
          const copy: NamedLayoutPreset = {
            id: `preset-${Date.now()}`,
            name: `${target.name} Copy`,
            builtIn: false,
            layout: JSON.parse(JSON.stringify(target.layout)) as LayoutConfig,
          };
          updateSettings((prev) => ({
            ...prev,
            layoutPresets: [...prev.layoutPresets, copy],
            activeLayoutPresetId: copy.id,
          }));
          notify('success', `レイアウト「${copy.name}」を複製しました。`);
        }}
        onRenameNamedLayout={(presetId, name) => {
          updateSettings((prev) => ({
            ...prev,
            layoutPresets: prev.layoutPresets.map((p) =>
              p.id === presetId ? { ...p, name } : p
            ),
          }));
        }}
        onDeleteNamedLayout={(presetId) => {
          updateSettings((prev) => ({
            ...prev,
            layoutPresets: prev.layoutPresets.filter((p) => p.id !== presetId),
            activeLayoutPresetId:
              prev.activeLayoutPresetId === presetId ? 'preset-standard' : prev.activeLayoutPresetId,
          }));
          notify('info', 'レイアウトプリセットを削除しました。');
        }}
        onResetCurrentLayout={() => {
          updateActiveLayout(() => createDefaultLayoutConfig());
          notify('info', '現在のレイアウトを初期配置にリセットしました。');
        }}
        onNotify={notify}
      />
    </div>
  );
}
