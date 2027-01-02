'use client';

import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, type UIMessage } from 'ai';
import {
  ArrowUp,
  Bot,
  ChevronDown,
  Database,
  RotateCcw,
  Sparkles,
  Square,
  Terminal,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ADMIN_AI_ALLOWED_MODELS } from '@/modules/admin/ai-assistant.schema';

const QUICK_PROMPTS = [
  {
    title: 'Đối soát 2 dòng tiền',
    prompt:
      'Đối soát 2 dòng tiền hiện tại: doanh thu sàn, tiền giữ hộ VietQR và tổng số dư ví người bán.',
  },
  {
    title: 'Top 5 khoa có nhiều đơn nhất',
    prompt:
      'Dùng SQL thống kê top 5 khoa của người bán có số lượng đơn hàng và doanh thu cao nhất.',
  },
  {
    title: 'Đơn VietQR đang giữ tiền lớn nhất',
    prompt:
      'Liệt kê tối đa 10 đơn VietQR đang PAID hoặc DISPUTED có giá trị cao nhất.',
  },
  {
    title: 'Phễu chuyển đổi & điểm hẹn',
    prompt:
      'Thống kê phễu chuyển đổi BehaviorEvent và tỷ lệ hoàn tất tại từng điểm hẹn.',
  },
];

function getToolLabel(toolName: string): string {
  if (toolName === 'getLedgerAndOverview') {
    return 'Số liệu đối soát & tổng quan sàn';
  }
  if (toolName === 'getBiAnalytics') {
    return 'Báo cáo phân tích BI';
  }
  if (toolName === 'runReadOnlySql') {
    return 'Truy vấn dữ liệu trực tiếp';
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
    <details className="my-2 rounded-xl border border-brand-border/80 bg-surface px-3 py-2 text-xs">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-ink-secondary hover:text-foreground">
        <span className="flex items-center gap-2 font-medium text-foreground">
          <Database className="h-3.5 w-3.5 text-brand" />
          <span>{getToolLabel(toolName)}</span>
        </span>
        <span className="flex items-center gap-1.5 text-[11px]">
          {isRunning ? (
            <span className="text-brand">Đang xử lý…</span>
          ) : isError ? (
            <span className="text-danger">Không hợp lệ</span>
          ) : rowCount !== null ? (
            <span className="text-success tabular-nums">{rowCount} dòng</span>
          ) : (
            <span className="text-success">Xong</span>
          )}
          <ChevronDown className="h-3.5 w-3.5 text-brand-muted" />
        </span>
      </summary>

      <div className="mt-2.5 space-y-2 border-t border-brand-border/70 pt-2.5">
        {sqlText && (
          <div>
            <p className="mb-1 flex items-center gap-1 text-[11px] font-medium text-brand-muted">
              <Terminal className="h-3 w-3" /> SQL đã thực thi
            </p>
            <pre className="overflow-x-auto rounded-lg bg-[#f6f7f9] p-2.5 font-mono text-[11px] leading-relaxed text-foreground">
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
          <pre className="max-h-56 overflow-auto rounded-lg bg-[#f6f7f9] p-2.5 font-mono text-[11px] leading-relaxed text-ink-secondary">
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
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
      return (
        <strong key={i} className="font-semibold text-foreground">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith('*') && tok.endsWith('*') && tok.length > 2) {
      return (
        <em key={i} className="italic text-ink-secondary">
          {tok.slice(1, -1)}
        </em>
      );
    }
    if (tok.startsWith('`') && tok.endsWith('`') && tok.length > 2) {
      return (
        <code
          key={i}
          className="rounded bg-[#eef0f4] px-1.5 py-0.5 font-mono text-[12px] text-foreground"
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
          className="my-2.5 overflow-x-auto rounded-xl border border-brand-border bg-surface"
        >
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-brand-border bg-[#f8f9fb]">
                {headers.map((h, hi) => (
                  <th
                    key={hi}
                    className="px-3.5 py-2.5 font-semibold text-foreground"
                  >
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border/60">
              {rows.map((r, ri) => (
                <tr key={ri} className="hover:bg-[#fafbfc]">
                  {headers.map((_, ci) => (
                    <td
                      key={ci}
                      className="px-3.5 py-2 text-ink-secondary tabular-nums"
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
        <ul key={`ul-${i}`} className="my-2 list-disc space-y-1.5 pl-5">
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
        <p key={`h-${i}`} className="mt-3 text-[15px] font-semibold text-foreground">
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
      <p key={`p-${i}`} className="leading-[1.65]">
        {renderInline(line)}
      </p>,
    );
    i++;
  }

  return <div className="space-y-1.5">{blocks}</div>;
}

export function AdminAssistantClient() {
  const [selectedModel, setSelectedModel] = useState<string>(
    ADMIN_AI_ALLOWED_MODELS[0].id,
  );
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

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
    if (messages.length > 0) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages, status]);

  function handleAsk(text: string) {
    const clean = text.trim();
    if (!clean || isBusy) return;
    setInput('');
    void sendMessage({ text: clean }, { body: { model: selectedModel } });
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-136px)] max-w-4xl flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-brand-border/70 pb-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Trợ lý AI BI
          </h1>
          <p className="mt-0.5 text-xs text-ink-secondary">
            Hỏi đáp số liệu vận hành và đối soát dòng tiền trực tiếp
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            id="admin-ai-model"
            aria-label="Chọn model Gemini"
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            disabled={isBusy}
            className="h-9 cursor-pointer rounded-xl border border-brand-border bg-surface px-3 text-xs font-medium text-foreground shadow-2xs focus:border-brand focus:outline-none"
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
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-brand-border bg-surface px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-foreground hover:text-foreground"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Cuộc mới
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col py-6">
        {messages.length === 0 ? (
          <div className="my-auto flex flex-col items-center justify-center py-8">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-[#111318] text-white shadow-xs">
              <Sparkles className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-center text-lg font-semibold tracking-tight text-foreground">
              Bạn muốn kiểm tra số liệu nào hôm nay?
            </h2>
            <p className="mt-1 max-w-md text-center text-xs leading-relaxed text-ink-secondary">
              Chọn nhanh một gợi ý bên dưới hoặc đặt câu hỏi thống kê bất kỳ về
              đơn hàng, dòng tiền và hành vi người dùng.
            </p>
            <div className="mt-6 grid w-full max-w-2xl gap-2.5 sm:grid-cols-2">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q.title}
                  type="button"
                  onClick={() => handleAsk(q.prompt)}
                  className="group cursor-pointer rounded-2xl border border-brand-border bg-surface p-4 text-left transition-colors hover:border-[#cfd5e2] hover:bg-[#fafbfc]"
                >
                  <p className="text-[13px] font-semibold text-foreground group-hover:text-brand">
                    {q.title}
                  </p>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-secondary">
                    {q.prompt}
                  </p>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {messages.map((message) => {
              const isUser = message.role === 'user';
              if (isUser) {
                return (
                  <div key={message.id} className="flex justify-end">
                    <div className="max-w-[78%] rounded-2xl rounded-tr-sm bg-[#111318] px-4 py-2.5 text-sm leading-relaxed text-white shadow-2xs">
                      {message.parts.map((part, idx) =>
                        part.type === 'text' ? (
                          <div
                            key={`${message.id}-${idx}`}
                            className="whitespace-pre-wrap break-words"
                          >
                            {part.text}
                          </div>
                        ) : null,
                      )}
                    </div>
                  </div>
                );
              }

              return (
                <div key={message.id} className="flex items-start gap-3.5">
                  <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl border border-brand-border bg-surface text-foreground shadow-2xs">
                    <Bot className="h-4 w-4 text-brand" />
                  </span>
                  <div className="min-w-0 flex-1 space-y-2 pt-0.5 text-[14px] text-foreground">
                    {message.parts.map((part, idx) => {
                      if (part.type === 'text') {
                        return (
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
                                | { type: `tool-${string}` }
                                | { type: 'dynamic-tool' }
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
            })}

            {status === 'submitted' && (
              <div className="flex items-center gap-3 text-xs text-ink-secondary">
                <span className="flex size-8 items-center justify-center rounded-xl border border-brand-border bg-surface">
                  <Bot className="h-4 w-4 animate-pulse text-brand" />
                </span>
                <span>Đang phân tích dữ liệu…</span>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-danger-border bg-danger-soft px-4 py-3 text-xs text-danger"
              >
                Không thể phản hồi: {error.message || 'Lỗi kết nối máy chủ AI.'}
              </div>
            )}
          </div>
        )}
        <div ref={bottomRef} className="h-4" />
      </div>

      <div className="sticky bottom-0 mt-auto bg-canvas pb-3 pt-2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAsk(input);
          }}
          className="flex items-end gap-2 rounded-2xl border border-brand-border bg-surface p-2 shadow-sm focus-within:border-brand"
        >
          <textarea
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleAsk(input);
              }
            }}
            placeholder="Hỏi về doanh thu, đối soát VietQR, đơn hàng hoặc thống kê…"
            className="max-h-36 min-h-[42px] flex-1 resize-none bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-brand-muted focus:outline-none"
          />
          {isBusy ? (
            <button
              type="button"
              onClick={() => void stop()}
              aria-label="Dừng"
              className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-danger-soft px-3.5 text-xs font-semibold text-danger hover:bg-danger/15"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              Dừng
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              aria-label="Hỏi AI"
              className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[#111318] text-white transition-colors hover:bg-brand disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
