const PRIORITY_MODELS = [
  "gemini-flash-latest",
  "gemini-flash-lite-latest",
  "gemini-3.5-flash-lite",
  "gemini-4-hydrogen",
  "gemini-3.8-flash",
  "gemini-3.6-flash",
  "gemini-3.1-flash-lite"
];

const EXCLUDED_PATTERN =
  /embedding|imagen|veo|tts|audio|live|image|banana|transcribe|translate|robotics|deep-research|antigravity|decision|aqa|computer-use|omni|genie/i;

function extractVersionScore(modelId) {
  const match = modelId.match(/gemini-(\d+(?:\.\d+)?)/i);
  return match ? parseFloat(match[1]) : 0;
}

async function fetchWithTimeout(url, options, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function tryModel(modelId, prompt, apiKey) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:generateContent`;

  try {
    const res = await fetchWithTimeout(
      url,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.6,
            maxOutputTokens: 1024
          }
        })
      },
      8000
    );

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: data.error?.message || `HTTP ${res.status}`
      };
    }

    const parts = data.candidates?.[0]?.content?.parts || [];
    const answerPart =
      parts.find((p) => p.text && !p.thought) || parts.find((p) => p.text);
    const rewritten = (answerPart?.text || "")
      .trim()
      .replace(/^["'`]+|["'`]+$/g, "")
      .trim();

    if (!rewritten) {
      return { ok: false, status: 500, error: "Empty response from model" };
    }

    return { ok: true, rewritten, modelUsed: modelId };
  } catch (err) {
    return {
      ok: false,
      status: 504,
      error: err.name === "AbortError" ? "Model timed out" : err.message
    };
  }
}

async function discoverLatestModels(apiKey, alreadyTried) {
  try {
    const res = await fetchWithTimeout(
      "https://generativelanguage.googleapis.com/v1beta/models?pageSize=100",
      {
        method: "GET",
        headers: { "x-goog-api-key": apiKey }
      },
      5000
    );

    if (!res.ok) return [];
    const data = await res.json();

    return (data.models || [])
      .filter((m) =>
        (m.supportedGenerationMethods || []).includes("generateContent")
      )
      .map((m) => String(m.name || "").replace(/^models\//, ""))
      .filter(
        (id) =>
          /^(gemini|gemma)-/i.test(id) &&
          !EXCLUDED_PATTERN.test(id) &&
          !alreadyTried.has(id)
      )
      .sort((a, b) => {
        // Prefer latest aliases, then highest Gemini version, then fast flash/lite models
        const aLatest = a.includes("latest") ? 1 : 0;
        const bLatest = b.includes("latest") ? 1 : 0;
        if (bLatest !== aLatest) return bLatest - aLatest;

        const verDiff = extractVersionScore(b) - extractVersionScore(a);
        if (verDiff !== 0) return verDiff;

        const aFast = /flash|lite|hydrogen/i.test(a) ? 1 : 0;
        const bFast = /flash|lite|hydrogen/i.test(b) ? 1 : 0;
        return bFast - aFast;
      })
      .slice(0, 4);
  } catch {
    return [];
  }
}

export async function onRequestGet() {
  return new Response(
    JSON.stringify({
      status: "ok",
      message: "Break-proof AI auto-router is live"
    }),
    { headers: { "Content-Type": "application/json" } }
  );
}

export async function onRequestPost(context) {
  const { request, env } = context;

  const corsHeaders = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*"
  };

  try {
    if (!env.AI_API_KEY) {
      return new Response(
        JSON.stringify({
          error: "AI_API_KEY is not configured in Cloudflare Pages."
        }),
        { status: 500, headers: corsHeaders }
      );
    }

    const body = await request.json();
    const text = (body.text || "").trim();
    const type = body.type || "summary";
    const role = (body.role || "Entry-Level Role").trim();

    if (!text || text.length < 5) {
      return new Response(
        JSON.stringify({
          error: "Please write a few words first so AI can improve it."
        }),
        { status: 400, headers: corsHeaders }
      );
    }

    const safeText = text.slice(0, 1200);

    const instructions = {
      summary: `Rewrite this as a crisp, confident 2 to 3 sentence ATS-friendly CV summary for an Indian job seeker targeting "${role}". Plain professional English, no robotic buzzwords, no quotes around the answer. Return only the rewritten paragraph.`,
      project: `Rewrite this project or work description into 2 to 3 punchy, action-oriented resume lines for a candidate targeting "${role}". Focus on what they built or achieved. Return only the rewritten lines without introductory text.`,
      story: `Rewrite this candidate's personal journey into a warm, authentic, professional 3 to 4 sentence "About My Journey" story for recruiters scanning their QR profile page. Keep it genuine and easy to scan on mobile. Return only the rewritten text.`,
      why_hire_me: `Rewrite this into a sharp, confident 3-sentence "Why Hire Me" pitch for an Indian fresher/candidate targeting "${role}". Focus on attitude, reliability, and value they bring. Return only the rewritten text.`
    };

    const prompt = `${instructions[type] || instructions.summary}\n\nCandidate's rough draft:\n${safeText}`;

    const tried = new Set();
    let lastError = "All AI models are temporarily busy. Please try again in a moment.";

    // Phase 1: Try priority rolling aliases and fast free-tier models
    for (const modelId of PRIORITY_MODELS) {
      tried.add(modelId);
      const result = await tryModel(modelId, prompt, env.AI_API_KEY);
      if (result.ok) {
        return new Response(
          JSON.stringify({
            rewritten: result.rewritten,
            modelUsed: result.modelUsed
          }),
          { status: 200, headers: corsHeaders }
        );
      }
      lastError = result.error;
      // Stop immediately only if the API key itself is invalid
      if (result.status === 401) break;
    }

    // Phase 2: Auto-discover any newer models live from Google's API
    if (lastError && !/API key not valid/i.test(lastError)) {
      const discovered = await discoverLatestModels(env.AI_API_KEY, tried);
      for (const modelId of discovered) {
        const result = await tryModel(modelId, prompt, env.AI_API_KEY);
        if (result.ok) {
          return new Response(
            JSON.stringify({
              rewritten: result.rewritten,
              modelUsed: result.modelUsed
            }),
            { status: 200, headers: corsHeaders }
          );
        }
        lastError = result.error;
      }
    }

    return new Response(
      JSON.stringify({
        error: "AI servers are busy right now. Please tap Polish again in a few seconds.",
        details: lastError
      }),
      { status: 503, headers: corsHeaders }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: "Server error: " + err.message }),
      { status: 500, headers: corsHeaders }
    );
  }
}
