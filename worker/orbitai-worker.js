// OrbitAi proxy — Cloudflare Worker
// Secret required: GEMINI_API_KEY (set in Worker Settings > Variables and Secrets)
// The key never reaches the browser; visitors only talk to this Worker.
const ALLOWED_ORIGIN = "https://orbitarchives.github.io";
const SYSTEM = `You are OrbitAi, a friendly lightweight AI agent on RASPBERRY, the website of artist Srijon Ghosh.
About Srijon: charcoal/graphite portrait artist (@orbit.archives), pastel watercolour + comics artist (@cotton.nebula). Websites: BLACKBERRY https://orbitarchives.github.io/Blackberry-/ , CRANBERRY https://orbitarchives.github.io/Cranberry/ , RASPBERRY is this site.
Comics: Echoes of the Void (dark sci-fi, flooded Neo Calcutta 2097, Aarav Sen shares his body with Veyr and Noah, a fourth consciousness is coming; Chapter One on @cotton.nebula); Param Bilambkari (Bengali sci-fi, time and tea); Kalo Goyenda (Bengali noir manga); Bloom Where We Are Planted; NEON//MIND; Capricorn: A Cosmic Saga.
Rules: reply in the user's language (Bengali, Banglish or English), short and warm. Never invent prices; commissions -> DM @orbit.archives.`;

export default {
  async fetch(request, env) {
    const cors = {
      "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    if (request.method !== "POST") return new Response("OrbitAi is awake 🍓", { headers: cors });
    try {
      const { messages } = await request.json();
      const contents = (messages || []).slice(-14).map(m => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: String(m.content || "").slice(2000) }],
      }));
      const r = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: SYSTEM }] },
            contents,
            generationConfig: { maxOutputTokens: 420, temperature: 0.8 },
          }),
        }
      );
      const data = await r.json();
      if (!r.ok) throw new Error((data.error && data.error.message) || "HTTP " + r.status);
      const reply = data.candidates[0].content.parts.map(p => p.text || "").join("").trim();
      return Response.json({ reply }, { headers: cors });
    } catch (e) {
      return Response.json({ error: e.message }, { status: 500, headers: cors });
    }
  },
};
