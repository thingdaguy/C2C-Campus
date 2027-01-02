'use client';

import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, type UIMessage } from 'ai';
import {
  Bot,
  ChevronDown,
  Database,
  RotateCcw,
  SendHorizontal,
  ShieldCheck,
  Sparkles,
  Square,
  Terminal,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ADMIN_AI_ALLOWED_MODELS } from '@/modules/admin/ai-assistant.schema';

const QUICK_PROMPTS = [
  'Đối soát 2 dòng tiền hiện tại: doanh thu sàn, tiền giữ hộ VietQR và tổng số dư ví người bán.',
  'Top 5 khoa có nhiều đơn hàng và doanh thu cao nhất từ trước đến nay?',
  'Liệt kê tối đa 10 đơn VietQR đang PAID hoặc DISPUTED có giá trị cao nhất.',
  'Thống kê phễu chuyển đổi BehaviorEvent và tỷ lệ hoàn tất tại từng điểm hẹn.',
];

function getToolLabel(toolName: string): string {
  if (toolName === 'getLedgerAndOverview') {
    return 'Đối soát 2 dòng tiền & KPI sàn (Prisma ai_readonly)';
  }
  if (toolName === 'getBiAnalytics') {
    return 'Phân tích BI (/api/admin/bi · Prisma ai_readonly)';
  }
  if (toolName === 'runReadOnlySql') {
    return 'PostgreSQL Read-Only (ai_readonly · LIMIT 50 · 5s)';
  }
  return toolName;
}

function ToolCallCard({
  part,
}: {
  part: Extract<
    UIMessage['parts'][number],
    { type: `tool-${string}` } | { type: 'dynamic-tool' }
  >;
}) {
  const toolName =
    part.type === 'dynamic-tool'
      ? part.toolName
      : part.type.replace(/^tool-/, '');
  const state = part.state;
  const inputObj =
    'input' in part && part.input && typeof part.input === 'object'
      ? (part.input as Record<string, unknown>)
      : null;
  const outputObj =
    'output' in part && part.output && typeof part.output === 'object'
      ? (part.output as Record<string, unknown>)
      : null;

  const isRunning = state === 'input-streaming' || state === 'input-available';
  const isError = state === 'output-error';
  const rowCount =
    outputObj && typeof outputObj.rowCount === 'number'
      ? outputObj.rowCount
      : null;
  const sqlText =
    (outputObj && typeof outputObj.sql === 'string' && outputObj.sql) ||
    (inputObj && typeof inputObj.sql === 'string' && inputObj.sql) ||
    null;

  return (
    <details className="my-2 rounded-xl border border-brand-border bg-surface-subtle/70 px-3.5 py-2.5 text-xs">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-medium text-foreground">
        <span className="flex items-center gap-2">
          <Database className="h-3.5 w-3.5 text-brand" />
          <span>{getToolLabel(toolName)}</span>
        </span>
        <span className="flex items-center gap-1.5 text-[11px] font-normal text-ink-secondary">
          {isRunning ? (
            <span className="text-brand">Đang truy vấn…</span>
          ) : isError ? (
            <span className="text-danger">Bị từ chối / Lỗi</span>
          ) : rowCount !== null ? (
            <span className="text-success tabular-nums">
              {rowCount} dòng (tối đa 50)
            </span>
          ) : (
            <span className="text-success">Hoàn tất</span>
          )}
          <ChevronDown className="h-3.5 w-3.5 text-brand-muted" />
        </span>
      </summary>

      <div className="mt-2.5 space-y-2 border-t border-brand-border/70 pt-2.5">
        {sqlText && (
          <div>
            <p className="mb-1 flex items-center gap-1 text-[11px] font-medium text-brand-muted">
              <Terminal className="h-3 w-3" /> SQL đã kiểm duyệt AST &amp; thực thi
            </p>
            <pre className="overflow-x-auto rounded-lg border border-brand-border bg-surface p-2.5 font-mono text-[11px] leading-relaxed text-foreground">
              {sqlText}
            </pre>
          </div>
        )}
        {isError && 'errorText' in part && part.errorText && (
          <p className="rounded-lg bg-danger-soft px-2.5 py-1.5 text-[11px] text-danger">
            {part.errorText}
          </p>
        )}
        {state === 'output-available' && 'output' in part && (
          <pre className="max-h-56 overflow-auto rounded-lg border border-brand-border bg-surface p-2.5 font-mono text-[11px] leading-relaxed text-ink-secondary">
            {JSON.stringify(
              outputObj
                ? Object.fromEntries(
                    Object.entries(outputObj).filter(([k]) => k !== 'sql'),
                  )
                : part.output,
              null,
              2,
            )}
          </pre>
        )}
      </div>
    </details>
  );
}

function renderInline(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
      return (
        <strong key={i} className="font-semibold text-foreground">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith('`') && tok.endsWith('`') && tok.length > 2) {
      return (
        <code
          key={i}
          className="rounded bg-surface-muted px-1.5 py-0.5 font-mono text-[12px] text-foreground"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    return tok;
  });
}

function parseTableCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}

function FormattedMarkdown({ text }: { text: string }) {
  const lines = text.split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i] ?? '';
    const next = lines[i + 1] ?? '';

    if (
      line.trim().startsWith('|') &&
      next.trim().startsWith('|') &&
      /^[\s|:-]+$/.test(next.trim())
    ) {
      const headers = parseTableCells(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && (lines[i] ?? '').trim().startsWith('|')) {
        rows.push(parseTableCells(lines[i]!));
        i++;
      }
      blocks.push(
        <div
          key={`tbl-${i}`}
          className="my-2 overflow-x-auto rounded-xl border border-brand-border bg-surface"
        >
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-brand-border bg-surface-subtle/70">
                {headers.map((h, hi) => (
                  <th
                    key={hi}
                    className="px-3 py-2 font-semibold text-foreground"
                  >
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border/60">
              {rows.map((r, ri) => (
                <tr key={ri}>
                  {headers.map((_, ci) => (
                    <td
                      key={ci}
                      className="px-3 py-1.5 text-ink-secondary tabular-nums"
                    >
                      {renderInline(r[ci] ?? '')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    if (/^[-*]\s+/.test(line.trim())) {
      const listItems: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test((lines[i] ?? '').trim())) {
        listItems.push(lines[i]!.trim().replace(/^[-*]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="my-1.5 list-disc space-y-1 pl-5">
          {listItems.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    if (/^#{1,3}\s+/.test(line.trim())) {
      const heading = line.trim().replace(/^#{1,3}\s+/, '');
      blocks.push(
        <p key={`h-${i}`} className="mt-2 font-semibold text-foreground">
          {renderInline(heading)}
        </p>,
      );
      i++;
      continue;
    }

    if (line.trim() === '') {
      blocks.push(<div key={`sp-${i}`} className="h-1.5" />);
      i++;
      continue;
    }

    blocks.push(
      <p key={`p-${i}`} className="leading-relaxed">
        {renderInline(line)}
      </p>,
    );
    i++;
  }

  return <div className="space-y-1">{blocks}</div>;
}

export function AdminAssistantClient() {
  const [selectedModel, setSelectedModel] = useState<string>(
    ADMIN_AI_ALLOWED_MODELS[0].id,
  );
  const [input, setInput] = useState('');
  const listRef = useRef<HTMLDivElement | null>(null);

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: '/api/admin/assistant',
      }),
    [],
  );

  const { messages, sendMessage, status, stop, setMessages, error } = useChat({
    transport,
  });

  const isBusy = status === 'submitted' || status === 'streaming';

  useEffect(() => {
    listRef.current?.scrollTo({
      top: listRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages, status]);

  function handleAsk(text: string) {
    const clean = text.trim();
    if (!clean || isBusy) return;
    setInput('');
    void sendMessage({ text: clean }, { body: { model: selectedModel } });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-border bg-surface px-4 py-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-success-border bg-success-soft px-2.5 py-1 text-[11px] font-medium text-success">
            <ShieldCheck className="h-3.5 w-3.5" />
            Role: ai_readonly · SELECT only
          </span>
          <span className="rounded-full border border-brand-border bg-surface-subtle px-2.5 py-1 text-[11px]">
            Timeout: 5s / 6s
          </span>
          <span className="rounded-full border border-brand-border bg-surface-subtle px-2.5 py-1 text-[11px]">
            Auto LIMIT 50
          </span>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="admin-ai-model"
            className="text-xs font-medium text-ink-secondary"
          >
            Model:
          </label>
          <select
            id="admin-ai-model"
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            disabled={isBusy}
            className="h-9 rounded-xl border border-brand-border bg-surface px-2.5 text-xs font-medium text-foreground focus:border-brand focus:outline-none"
          >
            {ADMIN_AI_ALLOWED_MODELS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                if (isBusy) void stop();
                setMessages([]);
              }}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-brand-border bg-surface px-3 text-xs font-medium text-ink-secondary hover:border-foreground hover:text-foreground"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Mới
            </button>
          )}
        </div>
      </div>

      <div className="flex h-[calc(100vh-290px)] min-h-[460px] flex-col overflow-hidden rounded-2xl border border-brand-border bg-surface">
        <div ref={listRef} className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.length === 0 ? (
            <div className="mx-auto max-w-2xl space-y-5 py-8 text-center">
              <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-brand-soft text-brand">
                <Sparkles className="h-6 w-6" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-base font-semibold text-foreground">
                  Hỏi đáp số liệu thật &amp; đối soát vận hành CampusC2C
                </h2>
                <p className="text-xs leading-relaxed text-ink-secondary">
                  Trợ lý tự động chọn giữa tool đối soát 2 dòng tiền/BI có sẵn
                  hoặc viết truy vấn SQL chỉ-đọc qua role{' '}
                  <code>ai_readonly</code> trên Neon để trả lời tức thì.
                </p>
              </div>
              <div className="grid gap-2 text-left sm:grid-cols-2">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handleAsk(q)}
                    className="cursor-pointer rounded-xl border border-brand-border bg-surface-subtle/50 p-3 text-xs leading-relaxed text-foreground transition-colors hover:border-brand hover:bg-brand-soft/40"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message) => {
              const isUser = message.role === 'user';
              return (
                <div
                  key={message.id}
                  className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl bg-nocturne text-surface">
                      <Bot className="h-4 w-4" />
                    </span>
                  )}
                  <div
                    className={`max-w-[85%] space-y-1 rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      isUser
                        ? 'rounded-tr-sm bg-brand text-surface'
                        : 'rounded-tl-sm border border-brand-border bg-canvas/40 text-foreground'
                    }`}
                  >
                    {message.parts.map((part, idx) => {
                      if (part.type === 'text') {
                        return isUser ? (
                          <div
                            key={`${message.id}-${idx}`}
                            className="whitespace-pre-wrap break-words"
                          >
                            {part.text}
                          </div>
                        ) : (
                          <FormattedMarkdown
                            key={`${message.id}-${idx}`}
                            text={part.text}
                          />
                        );
                      }
                      if (
                        part.type === 'dynamic-tool' ||
                        part.type.startsWith('tool-')
                      ) {
                        return (
                          <ToolCallCard
                            key={`${message.id}-${idx}`}
                            part={
                              part as Extract<
                                UIMessage['parts'][number],
                                { type: `tool-${string}` } | { type: 'dynamic-tool' }
                              >
                            }
                          />
                        );
                      }
                      return null;
                    })}
                  </div>
                </div>
              );
            })
          )}

          {status === 'submitted' && (
            <div className="flex items-center gap-2 text-xs text-brand-muted">
              <Bot className="h-4 w-4 animate-pulse text-brand" />
              Gemini đang phân tích câu hỏi và truy vấn dữ liệu…
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-danger-border bg-danger-soft px-3.5 py-2.5 text-xs text-danger"
            >
              Không thể phản hồi: {error.message || 'Lỗi kết nối máy chủ AI.'}
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAsk(input);
          }}
          className="flex items-end gap-2.5 border-t border-brand-border bg-surface p-3.5"
        >
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleAsk(input);
              }
            }}
            placeholder="Đặt câu hỏi thống kê, đối soát dòng tiền, đơn quá hạn… (Enter để gửi)"
            className="min-h-[48px] flex-1 resize-none rounded-xl border border-brand-border bg-surface-subtle/40 px-3.5 py-2.5 text-sm text-foreground placeholder:text-brand-muted focus:border-brand focus:bg-surface focus:outline-none"
          />
          {isBusy ? (
            <button
              type="button"
              onClick={() => void stop()}
              className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-danger-border bg-danger-soft px-4 text-xs font-semibold text-danger hover:bg-danger/10"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              Dừng
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-nocturne px-4 text-xs font-semibold text-surface transition-colors hover:bg-brand disabled:cursor-not-allowed disabled:opacity-45"
            >
              <SendHorizontal className="h-3.5 w-3.5" />
              Hỏi AI
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
