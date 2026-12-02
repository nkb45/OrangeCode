import React, { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import * as monaco from 'monaco-editor';
import editorWorker from 'monaco-editor/editor/editor.worker?worker';
import Editor, { loader, type OnMount } from '@monaco-editor/react';
import {
  type CompilerDiagnostic,
  type EditorSettings,
  type IdeFile,
  type ThemeDefinition,
} from './ideCore';

if (typeof self !== 'undefined') {
  (self as unknown as { MonacoEnvironment?: unknown }).MonacoEnvironment = {
    getWorker: () => new editorWorker(),
  };
}

loader.config({ monaco });

let cppCompletionsRegistered = false;
function ensureCppCompletions() {
  if (cppCompletionsRegistered) return;
  cppCompletionsRegistered = true;
  monaco.languages.registerCompletionItemProvider('cpp', {
    provideCompletionItems: (model, position) => {
      const word = model.getWordUntilPosition(position);
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };
      const items: Array<{ label: string; insertText: string; detail: string; kind: monaco.languages.CompletionItemKind }> = [
        { label: 'std::vector', insertText: 'std::vector<${1:int}> ${2:v}(${3:n});', detail: 'STL dynamic array', kind: monaco.languages.CompletionItemKind.Class },
        { label: 'std::sort', insertText: 'std::sort(${1:v}.begin(), ${1:v}.end());', detail: 'Sort range ascending', kind: monaco.languages.CompletionItemKind.Function },
        { label: 'std::lower_bound', insertText: 'std::lower_bound(${1:v}.begin(), ${1:v}.end(), ${2:x})', detail: 'Binary search >= x', kind: monaco.languages.CompletionItemKind.Function },
        { label: 'std::upper_bound', insertText: 'std::upper_bound(${1:v}.begin(), ${1:v}.end(), ${2:x})', detail: 'Binary search > x', kind: monaco.languages.CompletionItemKind.Function },
        { label: 'std::map', insertText: 'std::map<${1:int}, ${2:int}> ${3:mp};', detail: 'Ordered associative map', kind: monaco.languages.CompletionItemKind.Class },
        { label: 'std::unordered_map', insertText: 'std::unordered_map<${1:long long}, ${2:int}> ${3:ump};', detail: 'Hash map', kind: monaco.languages.CompletionItemKind.Class },
        { label: 'std::set', insertText: 'std::set<${1:long long}> ${2:st};', detail: 'Ordered unique set', kind: monaco.languages.CompletionItemKind.Class },
        { label: 'std::priority_queue', insertText: 'std::priority_queue<${1:long long}> ${2:pq};', detail: 'Heap queue', kind: monaco.languages.CompletionItemKind.Class },
        { label: 'std::queue', insertText: 'std::queue<${1:int}> ${2:q};', detail: 'FIFO queue', kind: monaco.languages.CompletionItemKind.Class },
        { label: 'std::cin', insertText: 'std::cin >> ${1:x};', detail: 'Standard input', kind: monaco.languages.CompletionItemKind.Variable },
        { label: 'std::cout', insertText: "std::cout << ${1:ans} << '\\n';", detail: 'Standard output', kind: monaco.languages.CompletionItemKind.Variable },
        { label: 'std::ranges::sort', insertText: 'std::ranges::sort(${1:v});', detail: 'C++20 ranges sort', kind: monaco.languages.CompletionItemKind.Function },
        { label: '#include <iostream>', insertText: '#include <iostream>', detail: 'Standard I/O header', kind: monaco.languages.CompletionItemKind.Snippet },
        { label: '#include <vector>', insertText: '#include <vector>', detail: 'Vector header', kind: monaco.languages.CompletionItemKind.Snippet },
        { label: '#include <algorithm>', insertText: '#include <algorithm>', detail: 'Algorithm header', kind: monaco.languages.CompletionItemKind.Snippet },
        { label: '#include <bits/stdc++.h>', insertText: '#include <bits/stdc++.h>', detail: 'GCC all standard headers', kind: monaco.languages.CompletionItemKind.Snippet },
        { label: 'fastio', insertText: 'std::ios::sync_with_stdio(false);\nstd::cin.tie(nullptr);', detail: 'Fast C++ I/O setup', kind: monaco.languages.CompletionItemKind.Snippet },
      ];
      return {
        suggestions: items.map((item) => ({
          label: item.label,
          kind: item.kind,
          insertText: item.insertText,
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          detail: item.detail,
          range,
        })),
      };
    },
  });
}

function applyMonacoTheme(theme: ThemeDefinition) {
  const isLight = theme.mode === 'light';
  const bgHex = theme.editorOpacity < 0.99
    ? hexToRgbaForMonaco(theme.editorBgColor, theme.editorOpacity)
    : theme.editorBgColor;

  monaco.editor.defineTheme('orangecode-active', {
    base: isLight ? 'vs' : 'vs-dark',
    inherit: true,
    rules: [
      { token: 'keyword', foreground: theme.accentBrightColor.replace('#', ''), fontStyle: 'bold' },
      { token: 'type', foreground: theme.amberColor.replace('#', '') },
      { token: 'number', foreground: isLight ? 'B45309' : 'FDBA74' },
      { token: 'string', foreground: isLight ? '15803D' : '86EFAC' },
      { token: 'comment', foreground: theme.mutedTextColor.replace('#', ''), fontStyle: 'italic' },
    ],
    colors: {
      'editor.background': bgHex,
      'editor.foreground': theme.textColor,
      'editorLineNumber.foreground': theme.mutedTextColor,
      'editorLineNumber.activeForeground': theme.accentColor,
      'editorCursor.foreground': theme.accentColor,
      'editor.selectionBackground': isLight ? '#F9731633' : '#F9731644',
      'editor.lineHighlightBackground': isLight ? '#00000008' : '#FFFFFF08',
      'editorGutter.background': '#00000000',
      'editorBracketMatch.background': '#F9731633',
      'editorBracketMatch.border': theme.accentColor,
    },
  });
  monaco.editor.setTheme('orangecode-active');
}

function hexToRgbaForMonaco(hex: string, alpha: number): string {
  const clean = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex.slice(1) : '181A20';
  const aByte = Math.round(Math.min(1, Math.max(0.45, alpha)) * 255)
    .toString(16)
    .padStart(2, '0');
  return `#${clean}${aByte}`;
}

export interface MonacoPaneHandle {
  insertSnippet: (code: string) => void;
  undo: () => void;
  redo: () => void;
  focus: () => void;
  revealLine: (line: number, column?: number) => void;
  openFind: () => void;
  openReplace: () => void;
}

interface MonacoPaneProps {
  paneId: string;
  file: IdeFile | null;
  editorSettings: EditorSettings;
  theme: ThemeDefinition;
  diagnostics: CompilerDiagnostic[];
  onChange: (fileId: string, nextContent: string) => void;
  onSave: () => void;
  onCompileAndRun: () => void;
  onOpenCommandPalette: () => void;
  onFocusPane: () => void;
}

export const MonacoPane = forwardRef<MonacoPaneHandle, MonacoPaneProps>(function MonacoPane(
  {
    paneId,
    file,
    editorSettings,
    theme,
    diagnostics,
    onChange,
    onSave,
    onCompileAndRun,
    onOpenCommandPalette,
    onFocusPane,
  },
  ref
) {
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const actionsRef = useRef({ onSave, onCompileAndRun, onOpenCommandPalette, onFocusPane });

  useEffect(() => {
    actionsRef.current = { onSave, onCompileAndRun, onOpenCommandPalette, onFocusPane };
  }, [onSave, onCompileAndRun, onOpenCommandPalette, onFocusPane]);

  useEffect(() => {
    applyMonacoTheme(theme);
  }, [theme]);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    const model = editor.getModel();
    if (!model) return;
    const markers: monaco.editor.IMarkerData[] = diagnostics.map((d) => ({
      startLineNumber: d.line,
      startColumn: d.column,
      endLineNumber: d.line,
      endColumn: Math.max(d.column + 1, model.getLineMaxColumn(Math.min(d.line, model.getLineCount()))),
      message: d.message,
      severity:
        d.severity === 'error'
          ? monaco.MarkerSeverity.Error
          : monaco.MarkerSeverity.Warning,
    }));
    monaco.editor.setModelMarkers(model, 'orangecode-gcc', markers);
  }, [diagnostics, file?.id]);

  useImperativeHandle(ref, () => ({
    insertSnippet: (code: string) => {
      const editor = editorRef.current;
      if (!editor) return;
      const selection = editor.getSelection();
      if (!selection) return;
      editor.executeEdits('orangecode-snippet', [
        {
          range: selection,
          text: code,
          forceMoveMarkers: true,
        },
      ]);
      editor.focus();
    },
    undo: () => {
      editorRef.current?.trigger('orangecode', 'undo', null);
    },
    redo: () => {
      editorRef.current?.trigger('orangecode', 'redo', null);
    },
    focus: () => {
      editorRef.current?.focus();
    },
    revealLine: (line: number, column = 1) => {
      const editor = editorRef.current;
      if (!editor) return;
      editor.revealLineInCenter(line);
      editor.setPosition({ lineNumber: line, column });
      editor.focus();
    },
    openFind: () => {
      editorRef.current?.trigger('orangecode', 'actions.find', null);
    },
    openReplace: () => {
      editorRef.current?.trigger('orangecode', 'editor.action.startFindReplaceAction', null);
    },
  }));

  const handleMount: OnMount = (editor) => {
    editorRef.current = editor;
    ensureCppCompletions();
    applyMonacoTheme(theme);

    editor.onDidFocusEditorText(() => {
      actionsRef.current.onFocusPane();
    });

    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
      actionsRef.current.onSave();
    });
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
      actionsRef.current.onCompileAndRun();
    });
    editor.addCommand(
      monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.KeyP,
      () => {
        actionsRef.current.onOpenCommandPalette();
      }
    );
  };

  if (!file) {
    return (
      <div
        className="flex h-full w-full items-center justify-center text-sm"
        style={{ color: 'var(--oc-text-muted)' }}
      >
        ファイルが選択されていません。エクスプローラーからファイルを開くか新規作成してください。
      </div>
    );
  }

  const monacoLanguage = file.language === 'text' ? 'plaintext' : 'cpp';

  return (
    <div
      className="relative h-full w-full overflow-hidden"
      data-testid={`monaco-pane-${paneId}`}
      style={{
        backdropFilter: theme.editorBlurPx > 0 ? `blur(${theme.editorBlurPx}px)` : undefined,
        WebkitBackdropFilter: theme.editorBlurPx > 0 ? `blur(${theme.editorBlurPx}px)` : undefined,
      }}
      onMouseDown={onFocusPane}
    >
      <Editor
        key={`${paneId}-${file.id}`}
        path={`orangecode://${paneId}/${file.id}/${file.name}`}
        language={monacoLanguage}
        value={file.content}
        theme="orangecode-active"
        onMount={handleMount}
        onChange={(val) => onChange(file.id, val ?? '')}
        loading={
          <div className="flex h-full w-full items-center justify-center text-xs" style={{ color: 'var(--oc-text-muted)' }}>
            エディタを読み込み中...
          </div>
        }
        options={{
          fontSize: editorSettings.fontSize,
          fontFamily: editorSettings.fontFamily,
          lineHeight: Math.round(editorSettings.fontSize * editorSettings.lineHeight),
          tabSize: editorSettings.tabSize,
          insertSpaces: true,
          autoIndent: editorSettings.autoIndent ? 'full' : 'none',
          minimap: { enabled: editorSettings.minimap },
          lineNumbers: editorSettings.lineNumbers,
          folding: editorSettings.folding,
          cursorStyle: editorSettings.cursorStyle,
          cursorBlinking: editorSettings.cursorBlinking,
          wordWrap: editorSettings.wordWrap,
          automaticLayout: true,
          scrollBeyondLastLine: false,
          matchBrackets: 'always',
          autoClosingBrackets: 'always',
          multiCursorModifier: 'ctrlCmd',
          smoothScrolling: false,
          padding: { top: 8, bottom: 8 },
          fontLigatures: true,
          renderWhitespace: 'selection',
        }}
      />
    </div>
  );
});

// ============================================================================
// File System Access API + Download Fallback Helpers
// ============================================================================

export async function openLocalCppFiles(): Promise<Array<{ name: string; content: string }>> {
  const win = window as unknown as {
    showOpenFilePicker?: (opts: unknown) => Promise<Array<{ getFile: () => Promise<File> }>>;
  };

  if (typeof win.showOpenFilePicker === 'function') {
    try {
      const handles = await win.showOpenFilePicker({
        multiple: true,
        types: [
          {
            description: 'C++ / Header / Text Files',
            accept: { 'text/plain': ['.cpp', '.cc', '.cxx', '.h', '.hpp', '.hh', '.txt'] },
          },
        ],
      });
      const results: Array<{ name: string; content: string }> = [];
      for (const h of handles) {
        const f = await h.getFile();
        results.push({ name: f.name, content: await f.text() });
      }
      return results;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return [];
      // Fall through to input fallback if blocked by iframe permissions
    }
  }

  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.accept = '.cpp,.cc,.cxx,.h,.hpp,.hh,.txt';
    input.onchange = async () => {
      const files = Array.from(input.files || []);
      const loaded = await Promise.all(
        files.map(async (f) => ({ name: f.name, content: await f.text() }))
      );
      resolve(loaded);
    };
    input.click();
  });
}

export async function saveFileWithPickerOrDownload(
  filename: string,
  content: string,
  forceDownload = false
): Promise<'picker' | 'download' | 'cancelled'> {
  const win = window as unknown as {
    showSaveFilePicker?: (opts: unknown) => Promise<{
      createWritable: () => Promise<{ write: (data: string) => Promise<void>; close: () => Promise<void> }>;
    }>;
  };

  if (!forceDownload && typeof win.showSaveFilePicker === 'function') {
    try {
      const handle = await win.showSaveFilePicker({
        suggestedName: filename,
        types: [
          {
            description: 'C++ / Text File',
            accept: { 'text/plain': ['.cpp', '.h', '.hpp', '.txt'] },
          },
        ],
      });
      const writable = await handle.createWritable();
      await writable.write(content);
      await writable.close();
      return 'picker';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled';
      // Fall through to download fallback
    }
  }

  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return 'download';
}
