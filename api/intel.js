export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return res.status(500).json({ error: "ANTHROPIC_API_KEY not configured" });

  try {
    const { playerName } = req.body;
    if (!playerName) return res.status(400).json({ error: "playerName required" });

    const today = new Date().toISOString().split("T")[0];

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 2000,
        system: `You are an elite fantasy baseball analyst. Respond ONLY with valid JSON, no other text. Current date: ${today}.`,
        messages: [
          {
            role: "user",
            content: `Provide a 2026 fantasy baseball analysis for "${playerName}".

IMPORTANT: Use CBS Sports positional eligibility for "pos".

Respond with ONLY this JSON, no markdown, no backticks:
{
  "name": "Full Player Name",
  "team": "MLB Team Abbreviation",
  "pos": "CBS Sports eligible position(s), e.g. SS, OF, 1B/OF, SP",
  "age": 25,
  "strategic": "3-4 paragraph analysis: 2026 status, 2025 stats/trends, fantasy strengths/risks, points league value (HR=4, K=-1 batters; W=10, QS=4, K=1, L=-5, ER=-1 pitchers). Be specific.",
  "sentiment_3day": "positive OR neutral OR negative",
  "sentiment_3day_reason": "One sentence",
  "sentiment_week": "positive OR neutral OR negative",
  "sentiment_week_reason": "One sentence",
  "role_security": "green OR yellow OR red",
  "role_security_reason": "One sentence",
  "verdict": "RISER or FALLER or HOLD",
  "proj_points": 350,
  "key_risk": "One sentence",
  "key_upside": "One sentence"
}`,
          },
        ],
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      return res.status(response.status).json({ error: errText });
    }

    const data = await response.json();
    let text = (data.content || [])
      .filter((item) => item.type === "text" && item.text)
      .map((item) => item.text)
      .join("");

    const cleaned = text.replace(/```json\s*/g, "").replace(/```\s*/g, "").trim();
    try {
      return res.status(200).json({ parsed: JSON.parse(cleaned) });
    } catch {
      return res.status(200).json({ rawText: text });
    }
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
