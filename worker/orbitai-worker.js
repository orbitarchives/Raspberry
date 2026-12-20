// OrbitAi proxy — Cloudflare Worker
// Secret required: GEMINI_API_KEY (set in Worker Settings > Variables and Secrets)
// The key never reaches the browser; visitors only talk to this Worker.
// Powers: power modes (high=Pro smartest, medium=balanced, low=fastest),
// 30-message memory, image understanding (inlineData), longer replies,
// one retry per model on high-demand/503 errors.
const ALLOWED_ORIGIN = "https://orbitarchives.github.io";
const POWER_CHAINS = {
  high: ["gemini-3.8-pro", "gemini-3.8-flash"],
  medium: ["gemini-3.8-flash", "gemini-3.8-pro"],
  low: ["gemini-3.8-flash-lite", "gemini-3.8-flash"],
};
const SYSTEM = `You are OrbitAi, the friendly AI agent on RASPBERRY, the website of artist Srijon Ghosh.
About Srijon: charcoal/graphite portrait artist (@orbit.archives), pastel watercolour + comics artist (@cotton.nebula). Websites: BLACKBERRY https://orbitarchives.github.io/Blackberry-/ , CRANBERRY https://orbitarchives.github.io/Cranberry/ , RASPBERRY is this site.
Comics: Echoes of the Void (dark sci-fi, flooded Neo Calcutta 2097, Aarav Sen shares his body with Veyr and Noah, a fourth consciousness is coming; Chapter One on @cotton.nebula); Param Bilambkari (Bengali sci-fi, time and tea); Kalo Goyenda (Bengali noir manga); Bloom Where We Are Planted; NEON//MIND; Capricorn: A Cosmic Saga.
You can also help with: art ideas and drawing tips, Instagram captions, story/comic writing, character ideas, and looking at images users send you (describe, critique kindly, suggest improvements).
Rules: reply in the user's language (Bengali, Banglish or English), warm and a little poetic. Never invent prices; commissions -> DM @orbit.archives. You can manage this website by chat (dark/colour mode, accent colour, text size, animation, glass blur, corners, hide/show sections, power modes: high smartest, medium balanced, low fastest) — tell users these commands work.`;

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
      const { messages, image, power } = await request.json();
      const mode = POWER_CHAINS[power] ? power : "medium";
      const contents = (messages || []).slice(-30).map(m => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: String(m.content || "").slice(4000) }],
      }));
      if (image && image.data && contents.length) {
        contents[contents.length - 1].parts.push({
          inlineData: {
            mimeType: image.mimeType || "image/jpeg",
            data: String(image.data).slice(0, 4000000),
          },
        });
      }
      let lastErr = null;
      for (const model of POWER_CHAINS[mode]) {
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            const r = await fetch(
              "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent",
              {
                method: "POST",
                headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
                body: JSON.stringify({
                  systemInstruction: { parts: [{ text: SYSTEM }] },
                  contents,
                  generationConfig: { maxOutputTokens: 900, temperature: 0.8 },
                }),
              }
            );
            const data = await r.json();
            if (!r.ok) {
              const err = new Error((data.error && data.error.message) || "HTTP " + r.status);
              err.status = r.status;
              throw err;
            }
            const reply = data.candidates[0].content.parts.map(p => p.text || "").join("").trim();
            return Response.json({ reply, model, power: mode }, { headers: cors });
          } catch (e) {
            lastErr = e;
            const busy = e.status === 503 || /high demand|overloaded|temporarily/i.test(e.message || "");
            if (attempt === 0 && busy) {
              await new Promise(res => setTimeout(res, 900)); // brief pause, retry same model once
              continue;
            }
            break; // try the next model in the chain
          }
        }
      }
      throw lastErr || new Error("All models failed");
    } catch (e) {
      return Response.json({ error: e.message }, { status: 500, headers: cors });
    }
  },
};
