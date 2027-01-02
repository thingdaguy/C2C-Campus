import { Parser } from 'node-sql-parser';
import { AppError } from '@/lib/http/api-response';
import { getPrismaAiReadOnly } from '@/lib/prisma';

export const AI_SQL_MAX_ROWS = 50;
export const AI_SQL_TX_TIMEOUT_MS = 6000;
export const AI_SQL_MAX_PAYLOAD_CHARS = 6000;

const parser = new Parser();

const AI_ALLOWED_TABLES = new Set([
  'Course',
  'MeetingPoint',
  'Listing',
  'ListingImage',
  'Order',
  'OrderItem',
  'Payment',
  'Dispute',
  'TransactionReview',
  'BehaviorEvent',
  'ListingQuotaPurchase',
  'WalletTransaction',
  'WithdrawalRequest',
  'SecurityAuditLog',
  'StudentUser',
  'SepayWebhookEvent',
]);

const FORBIDDEN_SQL_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  { pattern: /;/, reason: 'Không cho phép dấu chấm phẩy (;).' },
  { pattern: /--|\/\*/, reason: 'Không cho phép SQL comment (-- hoặc /*).' },
  {
    pattern:
      /\b(insert|update|delete|drop|alter|create|truncate|grant|revoke|copy|vacuum|analyze|explain|call|do|execute|prepare|deallocate|listen|notify|lock)\b/i,
    reason: 'Chỉ cho phép truy vấn đọc SELECT/WITH.',
  },
  {
    pattern: /\binto\s+(outfile|dumpfile|temp|temporary)\b|\bselect\b[\s\S]*\binto\b/i,
    reason: 'Không cho phép SELECT INTO.',
  },
  {
    pattern: /\bfor\s+(update|share|no\s+key\s+update|key\s+share)\b/i,
    reason: 'Không cho phép khóa dòng (FOR UPDATE/SHARE).',
  },
  {
    pattern:
      /\b(pg_sleep|pg_read_file|pg_read_binary_file|pg_ls_dir|pg_stat_file|pg_terminate_backend|pg_cancel_backend|dblink|lo_import|lo_export|lo_get|lo_put|set_config)\b/i,
    reason: 'Không cho phép hàm hệ thống hoặc hàm gây trễ/ngoại tuyến.',
  },
];

function extractCteNames(stmt: unknown): Set<string> {
  const cteNames = new Set<string>();
  if (!stmt || typeof stmt !== 'object') return cteNames;
  const maybeWith = (stmt as { with?: unknown }).with;
  if (!Array.isArray(maybeWith)) return cteNames;
  for (const item of maybeWith) {
    if (item && typeof item === 'object') {
      const nameObj = (item as { name?: { value?: unknown } | string }).name;
      if (typeof nameObj === 'string') cteNames.add(nameObj);
      else if (nameObj && typeof nameObj.value === 'string') {
        cteNames.add(nameObj.value);
      }
    }
  }
  return cteNames;
}

export function validateAndWrapReadOnlySql(rawSql: string): {
  originalSql: string;
  wrappedSql: string;
} {
  const sql = rawSql.trim();
  if (!sql) {
    throw new AppError(400, 'Câu SQL không được rỗng.', 'INVALID_AI_SQL');
  }
  if (sql.length > 4000) {
    throw new AppError(400, 'Câu SQL quá dài (tối đa 4.000 ký tự).', 'INVALID_AI_SQL');
  }

  for (const rule of FORBIDDEN_SQL_PATTERNS) {
    if (rule.pattern.test(sql)) {
      throw new AppError(400, rule.reason, 'FORBIDDEN_AI_SQL');
    }
  }

  let ast: unknown;
  try {
    ast = parser.astify(sql, { database: 'Postgresql' });
  } catch (err) {
    throw new AppError(
      400,
      `Cú pháp PostgreSQL không hợp lệ: ${err instanceof Error ? err.message : 'parse error'}`,
      'INVALID_AI_SQL',
    );
  }

  const statements = Array.isArray(ast) ? ast : [ast];
  if (statements.length !== 1) {
    throw new AppError(
      400,
      'Chỉ cho phép đúng 1 câu truy vấn SELECT/WITH duy nhất.',
      'FORBIDDEN_AI_SQL',
    );
  }

  const root = statements[0] as { type?: string };
  if (!root || root.type !== 'select') {
    throw new AppError(
      400,
      'Chỉ cho phép câu truy vấn SELECT/WITH.',
      'FORBIDDEN_AI_SQL',
    );
  }

  const cteNames = extractCteNames(root);
  const refs = parser.tableList(sql, { database: 'Postgresql' });
  for (const ref of refs) {
    const parts = ref.split('::');
    const op = parts[0] ?? '';
    const schema = parts[1] ?? 'null';
    const table = parts[2] ?? '';

    if (op !== 'select') {
      throw new AppError(
        400,
        `Thao tác không hợp lệ trên bảng ${table}: chỉ cho phép SELECT.`,
        'FORBIDDEN_AI_SQL',
      );
    }
    if (schema !== 'null') {
      throw new AppError(
        400,
        `Không được phép truy vấn schema hệ thống (${schema}.${table}).`,
        'FORBIDDEN_AI_SQL',
      );
    }
    if (!AI_ALLOWED_TABLES.has(table) && !cteNames.has(table)) {
      throw new AppError(
        400,
        `Bảng "${table}" không nằm trong danh sách cho phép của Trợ lý AI.`,
        'FORBIDDEN_AI_TABLE',
      );
    }
  }

  const wrappedSql = `SELECT * FROM (\n${sql}\n) AS _ai_readonly_sub LIMIT ${AI_SQL_MAX_ROWS}`;
  return { originalSql: sql, wrappedSql };
}

function normalizeSqlValue(val: unknown): unknown {
  if (typeof val === 'bigint') {
    return val <= BigInt(Number.MAX_SAFE_INTEGER) &&
      val >= BigInt(Number.MIN_SAFE_INTEGER)
      ? Number(val)
      : val.toString();
  }
  if (val instanceof Date) {
    return val.toISOString();
  }
  if (typeof val === 'string') {
    return val.length > 240 ? `${val.slice(0, 237)}...` : val;
  }
  if (Array.isArray(val)) {
    return val.slice(0, 20).map(normalizeSqlValue);
  }
  if (val && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      out[k] = normalizeSqlValue(v);
    }
    return out;
  }
  return val;
}

export function truncateRowsPayload(
  rawRows: Array<Record<string, unknown>>,
  maxChars = AI_SQL_MAX_PAYLOAD_CHARS,
): {
  rows: Array<Record<string, unknown>>;
  rowCount: number;
  totalFetched: number;
  truncated: boolean;
} {
  const normalized = rawRows.map(
    (r) => normalizeSqlValue(r) as Record<string, unknown>,
  );

  const kept: Array<Record<string, unknown>> = [];
  let truncated = false;

  for (const row of normalized) {
    kept.push(row);
    const size = JSON.stringify(kept).length;
    if (size > maxChars) {
      kept.pop();
      truncated = true;
      break;
    }
  }

  return {
    rows: kept,
    rowCount: kept.length,
    totalFetched: normalized.length,
    truncated: truncated || rawRows.length >= AI_SQL_MAX_ROWS,
  };
}

export async function executeReadOnlySql(rawSql: string) {
  const { originalSql, wrappedSql } = validateAndWrapReadOnlySql(rawSql);
  const db = getPrismaAiReadOnly();

  const rawRows = await db.$transaction(
    async (tx) => {
      await tx.$executeRawUnsafe('SET LOCAL TRANSACTION READ ONLY');
      return tx.$queryRawUnsafe<Array<Record<string, unknown>>>(wrappedSql);
    },
    { timeout: AI_SQL_TX_TIMEOUT_MS },
  );

  const safePayload = truncateRowsPayload(rawRows);
  return {
    sql: originalSql,
    maxRowsEnforced: AI_SQL_MAX_ROWS,
    ...safePayload,
  };
}
