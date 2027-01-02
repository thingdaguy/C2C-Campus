import { createGoogle } from '@ai-sdk/google';
import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  tool,
  toUIMessageStream,
  type UIMessage,
} from 'ai';
import { z } from 'zod';
import { requirePermission } from '@/lib/auth/session';
import { AppError, handleApiError } from '@/lib/http/api-response';
import { getPrismaAiReadOnly, prisma } from '@/lib/prisma';
import { adminRepository } from '@/modules/admin/admin.repository';
import {
  buildAdminAssistantSystemPrompt,
  resolveAdminGeminiModel,
} from '@/modules/admin/ai-assistant.schema';
import { executeReadOnlySql } from '@/modules/admin/ai-sql-guard';
import { getAnalytics } from '@/modules/admin/analytics.service';

export const maxDuration = 30;

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 25;
const rateBuckets = new Map<string, number[]>();

function checkAdminAiRateLimit(userId: string) {
  const now = Date.now();
  const recent = (rateBuckets.get(userId) ?? []).filter(
    (t) => now - t < RATE_WINDOW_MS,
  );
  if (recent.length >= RATE_MAX_REQUESTS) {
    throw new AppError(
      429,
      'Bạn đang gửi quá nhiều yêu cầu tới Trợ lý AI. Vui lòng đợi 1 phút.',
      'AI_RATE_LIMITED',
    );
  }
  recent.push(now);
  rateBuckets.set(userId, recent);
}

const requestSchema = z.object({
  messages: z.array(z.unknown()).min(1).max(40),
  model: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const ip =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '127.0.0.1';
    const admin = await requirePermission(
      'admin:operations',
      ip,
      'Chỉ Quản trị viên (ADMIN) mới có quyền sử dụng Trợ lý AI BI.',
    );

    checkAdminAiRateLimit(admin.userId);

    const apiKey =
      process.env.GEMINI_API_KEY?.trim() ||
      process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();
    if (!apiKey) {
      throw new AppError(
        503,
        'Chưa cấu hình GEMINI_API_KEY trên máy chủ.',
        'GEMINI_KEY_MISSING',
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(400, 'Dữ liệu hội thoại không hợp lệ.', 'VALIDATION_ERROR');
    }

    const modelId = resolveAdminGeminiModel(parsed.data.model);
    const google = createGoogle({ apiKey });
    const aiDb = getPrismaAiReadOnly();
    const uiMessages = parsed.data.messages as UIMessage[];

    const result = streamText({
      model: google(modelId),
      system: buildAdminAssistantSystemPrompt(admin.fullName),
      messages: await convertToModelMessages(uiMessages),
      stopWhen: isStepCount(6),
      ...(modelId.startsWith('gemini-3')
        ? {
            providerOptions: {
              google: {
                thinkingConfig: {
                  thinkingLevel: 'low' as const,
                },
              },
            },
          }
        : {}),
      tools: {
        getLedgerAndOverview: tool({
          description:
            'Lấy toàn bộ số liệu tổng quan sàn, đối soát kế toán 2 dòng tiền (Doanh thu sàn từ quota, Tiền giữ hộ VietQR, Tổng ví người bán, Lệnh rút tiền PENDING/PAID, chênh lệch ngân hàng) khớp 100% với Dashboard /admin.',
          inputSchema: z.object({}),
          execute: async () => {
            const overview = await adminRepository.overview(aiDb);
            return {
              cashflow: overview.cashflow,
              ordersByStatus: overview.orders,
              withdrawals: {
                pending: overview.pending,
                paid: overview.paidWithdrawals,
                totalCount: overview.totalWithdrawals,
              },
              listings: {
                active: overview.active,
                hidden: overview.hidden,
                byCategory: overview.categories,
              },
              activeUsers: overview.users,
              highRiskAlerts: overview.alerts,
              crossFacultyPct: overview.crossFacultyPct,
              topCourse: overview.topCourse,
              monthlySummary: overview.monthly,
            };
          },
        }),
        getBiAnalytics: tool({
          description:
            'Lấy báo cáo BI từ /api/admin/bi gồm phễu chuyển đổi 5 bước, doanh thu theo tháng, nguồn UTM, hiệu suất điểm hẹn và nhu cầu theo mã học phần. Cho phép lọc tùy chọn.',
          inputSchema: z.object({
            faculty: z.string().optional().describe('Tên khoa, ví dụ: CNTT, Cơ khí'),
            courseCode: z.string().optional().describe('Mã học phần, ví dụ: ECOM430984'),
            utmSource: z.string().optional().describe('Nguồn traffic'),
            dateFrom: z.string().optional().describe('YYYY-MM-DD'),
            dateTo: z.string().optional().describe('YYYY-MM-DD'),
          }),
          execute: async (filter) => {
            const data = await getAnalytics(filter, aiDb);
            return {
              filters: data.filters,
              kpis: data.kpis,
              funnel: data.funnel,
              monthly: data.monthly,
              sources: data.sources,
              points: data.points,
              topDemand: [...data.demand]
                .sort((a, b) => b.count - a.count)
                .slice(0, 15),
              topFacultyFlows: [...data.network]
                .sort((a, b) => b.value - a.value)
                .slice(0, 15),
            };
          },
        }),
        runReadOnlySql: tool({
          description:
            'Chạy 1 câu SELECT hoặc WITH ... SELECT PostgreSQL chỉ-đọc trên Neon role ai_readonly để thống kê, xếp hạng hoặc tra cứu chi tiết. Tự động ép LIMIT 50, timeout 5-6s, cấm dấu chấm phẩy (;).',
          inputSchema: z.object({
            sql: z
              .string()
              .describe(
                'Câu SELECT/WITH PostgreSQL hợp lệ, KHÔNG có dấu ; hay comment, bọc tên bảng/cột camelCase trong dấu ngoặc kép.',
              ),
          }),
          execute: async ({ sql }) => {
            const outcome = await executeReadOnlySql(sql);
            await prisma.securityAuditLog
              .create({
                data: {
                  userId: admin.userId,
                  action: 'ADMIN_AI_SQL_QUERY',
                  targetType: 'AI_READONLY',
                  reason: outcome.sql.slice(0, 500),
                  ipAddress: ip,
                  riskLevel: 'LOW',
                },
              })
              .catch(() => undefined);
            return outcome;
          },
        }),
      },
    });

    return createUIMessageStreamResponse({
      stream: toUIMessageStream({ stream: result.stream }),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
