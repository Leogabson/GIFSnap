import { config } from "./config";
import { AppError } from "./errors";

const SITEVERIFY_URL =
  "https://challenges.cloudflare.com/turnstile/v0/siteverify";

interface TurnstileVerifyResponse {
  success: boolean;
  "error-codes"?: string[];
}

export async function verifyTurnstileToken(
  token: string | undefined,
  clientIp?: string
): Promise<void> {
  const secret = config.TURNSTILE_SECRET_KEY;
  if (!secret) {
    return;
  }

  if (!token || token.trim() === "") {
    throw new AppError(
      "CAPTCHA_FAILED",
      "Please complete the verification challenge.",
      403
    );
  }

  const formData = new URLSearchParams({
    secret,
    response: token.trim(),
  });
  if (clientIp) {
    formData.set("remoteip", clientIp);
  }

  let response: Response;
  try {
    response = await fetch(SITEVERIFY_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: formData.toString(),
      signal: AbortSignal.timeout(5_000),
    });
  } catch {
    throw new AppError(
      "CAPTCHA_FAILED",
      "Could not verify challenge. Please try again.",
      403
    );
  }

  if (!response.ok) {
    throw new AppError(
      "CAPTCHA_FAILED",
      "Verification service error. Please try again.",
      403
    );
  }

  const data = (await response.json()) as TurnstileVerifyResponse;
  if (!data.success) {
    throw new AppError(
      "CAPTCHA_FAILED",
      "Verification challenge failed. Please try again.",
      403
    );
  }
}
