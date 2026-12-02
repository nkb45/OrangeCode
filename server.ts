import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DEFAULT_JUDGE0_URL = 'https://ce.judge0.com';
const MAX_CODE_BYTES = 100_000;
const MAX_STDIN_BYTES = 100_000;
const MAX_POLL_ATTEMPTS = 15;
const POLL_INTERVAL_MS = 750;
const REQUEST_TIMEOUT_MS = 10_000;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;

type CppStandard = 'c++17' | 'c++20' | 'c++23';
type CompileMode = 'compile' | 'run' | 'compile_and_run';

interface CompilePayload {
  code: string;
  stdin?: string;
  std?: CppStandard;
  mode?: CompileMode;
  cpuTimeLimit?: number;
  memoryLimitKb?: number;
  compilerOptions?: string;
  languageId?: number;
}

interface Judge0SubmissionResponse {
  token?: string;
  stdout?: string | null;
  stderr?: string | null;
  compile_output?: string | null;
  message?: string | null;
  time?: string | null;
  memory?: number | null;
  status?: {
    id: number;
    description: string;
  };
}

const rateBuckets = new Map<string, number[]>();

function checkRateLimit(clientKey: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const timestamps = (rateBuckets.get(clientKey) || []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  );
  if (timestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    const oldest = timestamps[0] || now;
    const retryAfterSec = Math.max(1, Math.ceil((RATE_LIMIT_WINDOW_MS - (now - oldest)) / 1000));
    rateBuckets.set(clientKey, timestamps);
    return { allowed: false, retryAfterSec };
  }
  timestamps.push(now);
  rateBuckets.set(clientKey, timestamps);
  return { allowed: true, retryAfterSec: 0 };
}

function getJudge0BaseUrl(): string {
  const configured = (process.env.JUDGE0_API_URL || DEFAULT_JUDGE0_URL).trim().replace(/\/+$/, '');
  try {
    const parsed = new URL(configured);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return DEFAULT_JUDGE0_URL;
    }
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return DEFAULT_JUDGE0_URL;
  }
}

function buildJudge0Headers(): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  const apiKey = (process.env.JUDGE0_API_KEY || '').trim();
  const rapidHost = (process.env.JUDGE0_RAPIDAPI_HOST || '').trim();
  if (apiKey) {
    if (rapidHost) {
      headers['X-RapidAPI-Key'] = apiKey;
      headers['X-RapidAPI-Host'] = rapidHost;
    } else {
      headers['X-Auth-Token'] = apiKey;
    }
  }
  return headers;
}

function sanitizeCompilerFlags(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const tokens = raw
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .filter((token) => /^-[A-Za-z0-9_=+.,-]+$/.test(token))
    .filter((token) => !token.startsWith('-std='))
    .slice(0, 12);
  return tokens.join(' ');
}

function decodeBase64(val: string | null | undefined): string {
  if (!val) return '';
  try {
    return Buffer.from(val, 'base64').toString('utf8');
  } catch {
    return val;
  }
}

function encodeBase64(val: string): string {
  return Buffer.from(val, 'utf8').toString('base64');
}

function mapJudge0Verdict(
  statusId: number,
  description: string,
  stderrText: string,
  compileText: string,
  memoryKb: number | null,
  memoryLimitKb: number
): {
  verdict: 'SUCCESS' | 'COMPILE_ERROR' | 'RUNTIME_ERROR' | 'TIMEOUT' | 'MEMORY_LIMIT' | 'API_ERROR';
  summary: string;
  hint: string;
} {
  if (statusId === 3) {
    return {
      verdict: 'SUCCESS',
      summary: 'コンパイル・実行が正常に完了しました。',
      hint: '',
    };
  }
  if (statusId === 6) {
    return {
      verdict: 'COMPILE_ERROR',
      summary: 'コンパイルエラーが発生しました。',
      hint: compileText
        ? 'エラー行・構文・ヘッダファイルのインクルードを確認してください。'
        : 'コンパイル出力を確認して構文エラーを修正してください。',
    };
  }
  if (statusId === 5) {
    return {
      verdict: 'TIMEOUT',
      summary: '実行時間制限を超過しました (Time Limit Exceeded)。',
      hint: '無限ループや計算量 (O(N^2) など) を見直すか、実行時間制限を調整してください。',
    };
  }
  if (
    statusId === 7 ||
    statusId === 8 ||
    statusId === 9 ||
    statusId === 10 ||
    statusId === 11 ||
    statusId === 12
  ) {
    const looksLikeOom =
      (memoryKb !== null && memoryKb >= memoryLimitKb * 0.98) ||
      /bad_alloc|out of memory|cannot allocate/i.test(stderrText);
    if (looksLikeOom) {
      return {
        verdict: 'MEMORY_LIMIT',
        summary: 'メモリ制限を超過した可能性があります (Memory Limit Exceeded)。',
        hint: '大きな配列や再帰の深さを抑えるか、メモリ制限の設定を確認してください。',
      };
    }
    return {
      verdict: 'RUNTIME_ERROR',
      summary: `実行時エラーが発生しました (${description})。`,
      hint: '配列の範囲外アクセス、ゼロ除算、未初期化ポインタ、または非ゼロ終了コードを確認してください。',
    };
  }
  return {
    verdict: 'API_ERROR',
    summary: `実行ステータス: ${description || '不明なエラー'}`,
    hint: 'コードと実行設定を確認して再試行してください。',
  };
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = REQUEST_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function submitToJudge0(body: Record<string, unknown>): Promise<Judge0SubmissionResponse> {
  const baseUrl = getJudge0BaseUrl();
  const headers = buildJudge0Headers();
  const submitUrl = `${baseUrl}/submissions?base64_encoded=true&wait=false`;

  let submitRes: Response | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    submitRes = await fetchWithTimeout(submitUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
    if (submitRes.status < 500) break;
    await sleep(400);
  }

  if (!submitRes) {
    throw new Error('Judge0 API への接続に失敗しました。');
  }

  if (submitRes.status === 429) {
    throw new Error('JUDGE0_RATE_LIMIT: Judge0 API のリクエスト制限に達しました。数秒待ってから再試行してください。');
  }

  if (submitRes.status === 401 || submitRes.status === 403) {
    throw new Error('JUDGE0_AUTH_ERROR: Judge0 API の認証に失敗しました。サーバー側の JUDGE0_API_KEY 設定を確認してください。');
  }

  if (!submitRes.ok) {
    const errText = await submitRes.text().catch(() => '');
    throw new Error(`JUDGE0_HTTP_${submitRes.status}: ${errText.slice(0, 300) || submitRes.statusText}`);
  }

  const created = (await submitRes.json()) as { token?: string };
  if (!created || typeof created.token !== 'string' || !created.token) {
    throw new Error('JUDGE0_INVALID_RESPONSE: Judge0 から有効な実行トークンが返されませんでした。');
  }

  const pollUrl = `${baseUrl}/submissions/${encodeURIComponent(created.token)}?base64_encoded=true&fields=token,stdout,stderr,compile_output,message,time,memory,status`;

  for (let poll = 0; poll < MAX_POLL_ATTEMPTS; poll++) {
    await sleep(poll === 0 ? 450 : POLL_INTERVAL_MS);
    const pollRes = await fetchWithTimeout(pollUrl, { method: 'GET', headers });
    if (pollRes.status === 429) {
      throw new Error('JUDGE0_RATE_LIMIT: 結果取得中に Judge0 API のレート制限に達しました。');
    }
    if (!pollRes.ok) {
      if (pollRes.status >= 500 && poll < MAX_POLL_ATTEMPTS - 1) continue;
      throw new Error(`JUDGE0_POLL_${pollRes.status}: 実行結果の取得に失敗しました。`);
    }
    const result = (await pollRes.json()) as Judge0SubmissionResponse;
    const statusId = result?.status?.id ?? 0;
    if (statusId !== 1 && statusId !== 2) {
      return result;
    }
  }

  throw new Error('JUDGE0_POLL_TIMEOUT: 実行結果の取得がタイムアウトしました。時間をおいて再試行してください。');
}

let cachedLanguages: { data: Array<{ id: number; name: string }>; fetchedAt: number } | null = null;

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '512kb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      judge0Url: getJudge0BaseUrl(),
      hasApiKey: Boolean((process.env.JUDGE0_API_KEY || '').trim()),
    });
  });

  app.get('/api/languages', async (_req, res) => {
    try {
      const now = Date.now();
      if (cachedLanguages && now - cachedLanguages.fetchedAt < 300_000) {
        res.json({ languages: cachedLanguages.data });
        return;
      }
      const r = await fetchWithTimeout(`${getJudge0BaseUrl()}/languages`, {
        method: 'GET',
        headers: buildJudge0Headers(),
      });
      if (!r.ok) {
        throw new Error(`HTTP ${r.status}`);
      }
      const all = (await r.json()) as Array<{ id: number; name: string }>;
      const cpp = Array.isArray(all)
        ? all.filter((l) => typeof l?.name === 'string' && l.name.includes('C++'))
        : [];
      cachedLanguages = { data: cpp, fetchedAt: now };
      res.json({ languages: cpp });
    } catch {
      res.json({
        languages: [
          { id: 105, name: 'C++ (GCC 14.1.0)' },
          { id: 54, name: 'C++ (GCC 9.2.0)' },
          { id: 76, name: 'C++ (Clang 7.0.1)' },
        ],
        fallback: true,
      });
    }
  });

  app.post('/api/compile', async (req, res) => {
    const clientIp = req.ip || 'local';
    const rate = checkRateLimit(clientIp);
    if (!rate.allowed) {
      res.status(429).json({
        verdict: 'API_ERROR',
        summary: 'リクエスト頻度が上限を超えました。',
        hint: `${rate.retryAfterSec} 秒待ってから再実行してください。`,
        stdout: '',
        stderr: '',
        compileOutput: '',
        executionTimeMs: null,
        memoryKb: null,
      });
      return;
    }

    const payload = req.body as CompilePayload;
    if (!payload || typeof payload.code !== 'string' || !payload.code.trim()) {
      res.status(400).json({
        verdict: 'API_ERROR',
        summary: 'コンパイルする C++ コードが空です。',
        hint: 'エディタに有効な C++ コードを入力してください。',
        stdout: '',
        stderr: '',
        compileOutput: '',
        executionTimeMs: null,
        memoryKb: null,
      });
      return;
    }

    if (Buffer.byteLength(payload.code, 'utf8') > MAX_CODE_BYTES) {
      res.status(413).json({
        verdict: 'API_ERROR',
        summary: 'コードサイズが上限 (100KB) を超えています。',
        hint: 'コード量を減らしてから再試行してください。',
        stdout: '',
        stderr: '',
        compileOutput: '',
        executionTimeMs: null,
        memoryKb: null,
      });
      return;
    }

    const stdin = typeof payload.stdin === 'string' ? payload.stdin : '';
    if (Buffer.byteLength(stdin, 'utf8') > MAX_STDIN_BYTES) {
      res.status(413).json({
        verdict: 'API_ERROR',
        summary: '標準入力サイズが上限 (100KB) を超えています。',
        hint: '標準入力データを小さくしてください。',
        stdout: '',
        stderr: '',
        compileOutput: '',
        executionTimeMs: null,
        memoryKb: null,
      });
      return;
    }

    const std: CppStandard =
      payload.std === 'c++17' || payload.std === 'c++20' || payload.std === 'c++23'
        ? payload.std
        : 'c++20';
    const mode: CompileMode =
      payload.mode === 'compile' || payload.mode === 'run' || payload.mode === 'compile_and_run'
        ? payload.mode
        : 'compile_and_run';

    const cpuTimeLimit = Math.min(10, Math.max(0.5, Number(payload.cpuTimeLimit) || 5));
    const memoryLimitKb = Math.min(524288, Math.max(16384, Number(payload.memoryLimitKb) || 262144));
    const extraFlags = sanitizeCompilerFlags(payload.compilerOptions);
    const languageId =
      typeof payload.languageId === 'number' && [105, 54, 53, 52, 76].includes(payload.languageId)
        ? payload.languageId
        : 105;

    const stdFlag = languageId === 54 || languageId === 53 || languageId === 52
      ? (std === 'c++23' ? '-std=c++2a' : std === 'c++20' ? '-std=c++2a' : '-std=c++17')
      : `-std=${std}`;

    const compilerOptions = [stdFlag, extraFlags || '-O2 -Wall -Wextra']
      .filter(Boolean)
      .join(' ')
      .trim();

    try {
      const submissionBody = {
        language_id: languageId,
        source_code: encodeBase64(payload.code),
        stdin: mode === 'compile' ? encodeBase64('') : encodeBase64(stdin),
        compiler_options: compilerOptions,
        cpu_time_limit: mode === 'compile' ? 1.5 : cpuTimeLimit,
        wall_time_limit: mode === 'compile' ? 3 : Math.min(15, cpuTimeLimit + 5),
        memory_limit: memoryLimitKb,
      };

      const raw = await submitToJudge0(submissionBody);
      const stdout = decodeBase64(raw.stdout);
      const stderr = decodeBase64(raw.stderr);
      const compileOutput = decodeBase64(raw.compile_output);
      const message = decodeBase64(raw.message);
      const statusId = raw.status?.id ?? 0;
      const statusDescription = raw.status?.description ?? 'Unknown';
      const executionTimeMs =
        raw.time !== null && raw.time !== undefined && !Number.isNaN(Number(raw.time))
          ? Math.round(Number(raw.time) * 1000)
          : null;
      const memoryKb = typeof raw.memory === 'number' ? raw.memory : null;

      if (mode === 'compile') {
        if (statusId === 6) {
          res.json({
            verdict: 'COMPILE_ERROR',
            statusDescription,
            summary: 'コンパイルエラーが発生しました。',
            hint: 'コンパイルログとエディタ内のエラー表示を確認してください。',
            stdout: '',
            stderr: '',
            compileOutput,
            executionTimeMs,
            memoryKb,
            compilerOptions,
            languageId,
          });
          return;
        }
        res.json({
          verdict: 'SUCCESS',
          statusDescription: 'Compiled',
          summary: 'コンパイルチェックに成功しました（警告はコンパイルログで確認できます）。',
          hint: '',
          stdout: '',
          stderr: '',
          compileOutput: compileOutput || '0 errors.',
          executionTimeMs,
          memoryKb,
          compilerOptions,
          languageId,
        });
        return;
      }

      const mapped = mapJudge0Verdict(
        statusId,
        statusDescription,
        stderr || message,
        compileOutput,
        memoryKb,
        memoryLimitKb
      );

      res.json({
        verdict: mapped.verdict,
        statusDescription,
        summary: mapped.summary,
        hint: mapped.hint,
        stdout,
        stderr: [stderr, message].filter(Boolean).join('\n'),
        compileOutput,
        executionTimeMs,
        memoryKb,
        compilerOptions,
        languageId,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Judge0 API との通信中に予期せぬエラーが発生しました。';
      const isTimeout = msg.includes('abort') || msg.includes('TIMEOUT');
      const isRate = msg.includes('RATE_LIMIT');
      res.status(isRate ? 429 : 502).json({
        verdict: isTimeout ? 'TIMEOUT' : 'API_ERROR',
        statusDescription: 'API Error',
        summary: msg.replace(/^JUDGE0_[A-Z0-9_]+:\s*/, ''),
        hint: isTimeout
          ? '外部コンパイルAPIの応答が遅延しています。数秒後に再実行してください。'
          : isRate
            ? 'しばらく待ってから再実行するか、APIキー設定を確認してください。'
            : 'ネットワーク接続または Judge0 API の稼働状況を確認してください。',
        stdout: '',
        stderr: '',
        compileOutput: '',
        executionTimeMs: null,
        memoryKb: null,
        compilerOptions,
        languageId,
      });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    process.stdout.write(`OrangeCode server listening on http://localhost:${PORT}\n`);
  });
}

startServer().catch((err) => {
  process.stderr.write(`Failed to start OrangeCode server: ${String(err)}\n`);
  process.exit(1);
});
