export async function onRequestGet() {
  return new Response(
    JSON.stringify({ status: "ok", message: "AI endpoint is live" }),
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
        JSON.stringify({ error: "AI_API_KEY is not configured in Cloudflare Pages." }),
        { status: 500, headers: corsHeaders }
      );
    }

    const body = await request.json();
    const text = (body.text || "").trim();
    const type = body.type || "summary";
    const role = (body.role || "Entry-Level Role").trim();

    if (!text || text.length < 5) {
      return new Response(
        JSON.stringify({ error: "Please write a few words first so AI can improve it." }),
        { status: 400, headers: corsHeaders }
      );
    }

    // Cap input length to protect your free API quota
    const safeText = text.slice(0, 1200);

    const instructions = {
      summary: `Rewrite this as a crisp, confident 2 to 3 sentence ATS-friendly CV summary for an Indian job seeker targeting "${role}". Plain professional English, no robotic buzzwords, no quotes around the answer. Return only the rewritten paragraph.`,
      project: `Rewrite this project or work description into 2 to 3 punchy, action-oriented resume lines for a candidate targeting "${role}". Focus on what they built or achieved. Return only the rewritten lines without introductory text.`,
      story: `Rewrite this candidate's personal journey into a warm, authentic, professional 3 to 4 sentence "About My Journey" story for recruiters scanning their QR profile page. Keep it genuine and easy to scan on mobile. Return only the rewritten text.`,
      why_hire_me: `Rewrite this into a sharp, confident 3-sentence "Why Hire Me" pitch for an Indian fresher/candidate targeting "${role}". Focus on attitude, reliability, and value they bring. Return only the rewritten text.`
    };

    const prompt = `${instructions[type] || instructions.summary}\n\nCandidate's rough draft:\n${safeText}`;

    const geminiUrl =
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent";

    const apiResponse = await fetch(geminiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": env.AI_API_KEY
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.6,
          maxOutputTokens: 250
        }
      })
    });

    const data = await apiResponse.json();

    if (!apiResponse.ok) {
      return new Response(
        JSON.stringify({
          error: data.error?.message || "AI service returned an error. Please try again."
        }),
        { status: 502, headers: corsHeaders }
      );
    }

    const rewritten =
      data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";

    if (!rewritten) {
      return new Response(
        JSON.stringify({ error: "AI returned an empty response. Try adding a little more detail." }),
        { status: 500, headers: corsHeaders }
      );
    }

    return new Response(JSON.stringify({ rewritten }), {
      status: 200,
      headers: corsHeaders
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: "Server error: " + err.message }),
      { status: 500, headers: corsHeaders }
    );
  }
}
