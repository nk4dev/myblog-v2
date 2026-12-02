import { Hono, type Context } from "hono";
import {
  getBlogDetail,
  getBlogs,
  getScrapDetail,
  getScraps,
  type PageOptions,
} from "../lib/microcms";

type ApiBindings = Env & {
  DISCORD_BOT_TOKEN?: string;
  DISCORD_OWNER_USER_ID?: string;
};

/** JSON API for the microCMS content and contact form, mounted at /api by src/worker.ts */
export const api = new Hono<{ Bindings: ApiBindings }>({ strict: false });

const PUBLIC_CACHE = "public, s-maxage=300";
// Draft content must never be stored by a shared cache
const PRIVATE_CACHE = "private, no-store";

/** Read ?limit= and ?offset=, clamped to what microCMS accepts (limit 1-100) */
const pageOptions = (c: Context): PageOptions => {
  const limit = Number(c.req.query("limit") ?? 10);
  const offset = Number(c.req.query("offset") ?? 0);
  return {
    limit: Number.isInteger(limit) ? Math.min(Math.max(limit, 1), 100) : 10,
    offset: Number.isInteger(offset) ? Math.max(offset, 0) : 0,
  };
};

const list =
  (fetchPage: (options: PageOptions) => Promise<unknown>) =>
  async (c: Context) => {
    c.header("Cache-Control", PUBLIC_CACHE);
    return c.json(await fetchPage(pageOptions(c)));
  };

const detail =
  (fetchOne: (id: string, draftKey?: string) => Promise<unknown | null>) =>
  async (c: Context) => {
    const draftKey = c.req.query("draftKey");
    const item = await fetchOne(c.req.param("id")!, draftKey);
    c.header("Cache-Control", draftKey ? PRIVATE_CACHE : PUBLIC_CACHE);
    if (!item) return c.json({ error: "Not found" }, 404);
    return c.json(item);
  };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_ORIGINS = new Set([
  "https://nknighta.me",
  "https://pctunnel.nknighta.me",
]);
const DISCORD_API_BASE = "https://discord.com/api/v10";

const isAllowedOrigin = (
  origin: string | undefined,
  requestUrl: string,
): boolean => {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  try {
    return new URL(requestUrl).origin === origin;
  } catch {
    return false;
  }
};

const readTrimmedString = (
  value: unknown,
  maxLength: number,
): string | null => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLength) return null;
  return trimmed;
};

api.get("/blogs", list(getBlogs));
api.get("/blogs/:id", detail(getBlogDetail));
api.get("/scraps", list(getScraps));
api.get("/scraps/:id", detail(getScrapDetail));

api.post("/contact", async (c) => {
  if (!isAllowedOrigin(c.req.header("Origin"), c.req.url)) {
    return c.json({ error: "Forbidden" }, 403);
  }

  let body: Record<string, unknown>;
  try {
    const parsed = await c.req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return c.json({ error: "Invalid request body" }, 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return c.json({ error: "Invalid JSON" }, 400);
  }

  // Silently accept honeypot submissions so bots cannot tell they were filtered
  if (typeof body.website === "string" && body.website.trim().length > 0) {
    return c.json({ ok: true });
  }

  const name = readTrimmedString(body.name, 120);
  const email = readTrimmedString(body.email, 254);
  const subject = readTrimmedString(body.subject, 200);
  const message = readTrimmedString(body.message, 5000);
  const privacy = body.privacy === true;

  if (
    !name ||
    !email ||
    !EMAIL_PATTERN.test(email) ||
    !subject ||
    !message ||
    !privacy
  ) {
    return c.json({ error: "Invalid input" }, 400);
  }

  const botToken = c.env.DISCORD_BOT_TOKEN;
  const ownerUserId = c.env.DISCORD_OWNER_USER_ID;
  if (!botToken || !ownerUserId) {
    console.error("Missing DISCORD_BOT_TOKEN or DISCORD_OWNER_USER_ID");
    return c.json({ error: "Server configuration error" }, 500);
  }

  const discordHeaders = {
    Authorization: `Bot ${botToken}`,
    "Content-Type": "application/json",
  };

  try {
    const channelRes = await fetch(`${DISCORD_API_BASE}/users/@me/channels`, {
      method: "POST",
      headers: discordHeaders,
      body: JSON.stringify({ recipient_id: ownerUserId }),
    });
    if (!channelRes.ok) {
      console.error(
        "Discord DM channel creation failed",
        channelRes.status,
        await channelRes.text(),
      );
      return c.json({ error: "Failed to deliver message" }, 502);
    }

    const channel = (await channelRes.json()) as { id?: string };
    if (!channel.id) {
      console.error("Discord DM channel response missing id");
      return c.json({ error: "Failed to deliver message" }, 502);
    }

    // Discord embed descriptions are capped at 4096 chars; split longer messages across embeds
    const embeds: Record<string, unknown>[] = [
      {
        title: `Contact: ${subject}`,
        description: message.slice(0, 4096),
        color: 0x2f00ad,
        fields: [
          { name: "Name", value: name, inline: true },
          { name: "Email", value: email, inline: true },
        ],
        timestamp: new Date().toISOString(),
      },
    ];
    if (message.length > 4096) {
      embeds.push({
        description: message.slice(4096),
        color: 0x2f00ad,
      });
    }

    const messageRes = await fetch(
      `${DISCORD_API_BASE}/channels/${channel.id}/messages`,
      {
        method: "POST",
        headers: discordHeaders,
        body: JSON.stringify({ embeds }),
      },
    );
    if (!messageRes.ok) {
      console.error(
        "Discord DM message send failed",
        messageRes.status,
        await messageRes.text(),
      );
      return c.json({ error: "Failed to deliver message" }, 502);
    }

    return c.json({ ok: true });
  } catch (err) {
    console.error("Discord DM delivery error", err);
    return c.json({ error: "Failed to deliver message" }, 502);
  }
});

// A mounted app's notFound() is not used by the parent, so catch unknown /api paths here
api.all("*", (c) => c.json({ error: "Not found" }, 404));
api.onError((err, c) => {
  console.error(err);
  return c.json({ error: "Failed to fetch content" }, 502);
});
