type LayaQuestion =
  | { type: "choice"; instructions: string; criteria: Record<string, string> }
  | { type: "score"; instructions: string; criteria: string[] }
  | { type: "noul"; instructions: string };

export type LayaResponse = {
  answers?: Record<
    string,
    {
      choice?: string;
      score?: number;
      noul?: number;
      answer_confidence?: number;
    }
  >;
  routing?: { model?: string; reason?: string };
};

export async function askLaya(
  state: string,
  questions: Record<string, LayaQuestion>,
): Promise<LayaResponse> {
  const baseUrl = process.env.LAYA_BASE_URL;
  const apiKey = process.env.LAYA_API_KEY;
  if (!baseUrl || !apiKey)
    throw new Error("Laya environment variables are not configured");

  const controller = new AbortController();
  const configuredTimeout = Number(process.env.LAYA_TIMEOUT_MS);
  const timeoutMs =
    Number.isFinite(configuredTimeout) && configuredTimeout > 0
      ? configuredTimeout
      : 60_000;
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${baseUrl.replace(/\/$/, "")}/v1/systemone`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ state, questions }),
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok)
      throw new Error(`Laya request failed: ${response.status}`);
    return (await response.json()) as LayaResponse;
  } finally {
    clearTimeout(timeout);
  }
}
