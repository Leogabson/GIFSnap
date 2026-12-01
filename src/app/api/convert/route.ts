import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import { runConversionPipeline } from "@/lib/pipeline";
import {
  buildRateLimitHeaders,
  checkRateLimit,
  extractClientIp,
} from "@/lib/rate-limit";
import { verifyTurnstileToken } from "@/lib/turnstile";

export const runtime = "nodejs";
export const maxDuration = 60;

const convertRequestSchema = z.object({
  url: z.string().trim().min(1, "Please enter a Twitter/X post URL."),
  turnstileToken: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const clientIp = extractClientIp(req.headers);
  const rateLimit = await checkRateLimit(`ip:${clientIp}`);
  const rateLimitHeaders = buildRateLimitHeaders(rateLimit);

  if (!rateLimit.success) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "RATE_LIMITED",
          message:
            "Too many conversions from your IP. Please wait a few minutes and try again.",
        },
      },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          ...rateLimitHeaders,
        },
      }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "INVALID_URL",
          message: "Invalid JSON request body.",
        },
      },
      {
        status: 400,
        headers: { "Cache-Control": "no-store", ...rateLimitHeaders },
      }
    );
  }

  const parsed = convertRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "INVALID_URL",
          message:
            parsed.error.issues[0]?.message ??
            "Please provide a valid Twitter/X post URL.",
        },
      },
      {
        status: 400,
        headers: { "Cache-Control": "no-store", ...rateLimitHeaders },
      }
    );
  }

  try {
    await verifyTurnstileToken(parsed.data.turnstileToken, clientIp);

    const result = await runConversionPipeline(parsed.data.url);

    return NextResponse.json(
      {
        id: result.id,
        sourceUrl: result.sourceUrl,
        sticker: result.sticker,
        gif: result.gif,
        gifImage: result.gifImage,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
          ...rateLimitHeaders,
        },
      }
    );
  } catch (err: unknown) {
    if (err instanceof AppError) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: err.code,
            message: err.message,
          },
        },
        {
          status: err.statusCode,
          headers: {
            "Cache-Control": "no-store",
            ...rateLimitHeaders,
          },
        }
      );
    }

    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "CONVERSION_FAILED",
          message:
            err instanceof Error
              ? err.message
              : "An unexpected error occurred during conversion.",
        },
      },
      {
        status: 500,
        headers: {
          "Cache-Control": "no-store",
          ...rateLimitHeaders,
        },
      }
    );
  }
}
