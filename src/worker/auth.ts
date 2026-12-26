import { listCities } from "./commerce";
import { normalizeAllergens } from "./guardrails";
import { DIETS, type Diet, type Env, type User } from "./types";
import { AppError, hashPassword, nowIso, randomId, sha256Hex, timingSafeEqual } from "./util";

const SESSION_DAYS = 30;
const EVAL_DAYS = 7;

export function rowToUser(r: Record<string, unknown>): User {
  return {
    id: String(r.id),
    email: r.email ? String(r.email) : null,
    name: String(r.name),
    diet: r.diet as Diet,
    allergens: JSON.parse(String(r.allergens ?? "[]")),
    budget: Number(r.budget),
    city: String(r.city),
    address_line: String(r.address_line),
    lat: Number(r.lat),
    lng: Number(r.lng),
    is_eval: Number(r.is_eval) === 1,
    created_at: String(r.created_at),
  };
}

export function publicUser(u: User) {
  return { id: u.id, email: u.email, name: u.name, diet: u.diet, allergens: u.allergens, budget: u.budget, city: u.city, address_line: u.address_line, lat: u.lat, lng: u.lng, is_eval: u.is_eval };
}

export interface ProfileInput {
  name?: string;
  diet?: string;
  allergens?: unknown;
  budget?: unknown;
  city?: string;
  address_line?: string;
  lat?: unknown;
  lng?: unknown;
}

/** Validates and normalises a profile. Unknown diet or city is rejected, never guessed. */
export async function resolveProfile(env: Env, input: ProfileInput, base?: User) {
  const cities = await listCities(env);
  const diet = (input.diet ?? base?.diet ?? "veg").toString().toLowerCase().trim().replace(/[\s_-]+/g, "") as string;
  const dietMap: Record<string, Diet> = { veg: "veg", vegetarian: "veg", jain: "jain", eggetarian: "eggetarian", egg: "eggetarian", nonveg: "nonveg", nonvegetarian: "nonveg" };
  const d = dietMap[diet];
  if (!d || !DIETS.includes(d)) throw new AppError("INVALID_PROFILE", `diet must be one of ${DIETS.join(", ")}.`);
  const cityName = (input.city ?? base?.city ?? "Bengaluru").toString().trim();
  const aliases: Record<string, string> = { bangalore: "Bengaluru", bombay: "Mumbai", madras: "Chennai", "new delhi": "Delhi", poona: "Pune" };
  const city = cities.find((c) => c.name.toLowerCase() === (aliases[cityName.toLowerCase()] ?? cityName).toLowerCase());
  if (!city) throw new AppError("INVALID_PROFILE", `city must be one of ${cities.map((c) => c.name).join(", ")}.`);
  const budgetRaw = input.budget ?? base?.budget ?? 500;
  const budget = Math.round(Number(budgetRaw));
  if (!Number.isFinite(budget) || budget < 50 || budget > 100000) throw new AppError("INVALID_PROFILE", "budget must be a number of rupees between 50 and 100000.");
  const allergens = normalizeAllergens(input.allergens ?? base?.allergens ?? []);
  const cityChanged = base && base.city !== city.name;
  const lat = input.lat !== undefined && input.lat !== null && input.lat !== "" ? Number(input.lat) : cityChanged || !base ? city.lat : base.lat;
  const lng = input.lng !== undefined && input.lng !== null && input.lng !== "" ? Number(input.lng) : cityChanged || !base ? city.lng : base.lng;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) throw new AppError("INVALID_PROFILE", "lat/lng are invalid.");
  const address_line = (input.address_line ?? (cityChanged || !base ? `City centre, ${city.name}` : base.address_line)).toString().trim().slice(0, 200) || `City centre, ${city.name}`;
  const name = (input.name ?? base?.name ?? "Twiggy user").toString().trim().slice(0, 80) || "Twiggy user";
  return { name, diet: d, allergens, budget, city: city.name, address_line, lat, lng };
}

export async function issueToken(env: Env, userId: string, kind: "session" | "eval"): Promise<string> {
  const token = `tw_${kind === "eval" ? "eval" : "live"}_${randomId("t", 24).slice(2)}`;
  const days = kind === "eval" ? EVAL_DAYS : SESSION_DAYS;
  await env.DB.prepare("INSERT INTO tokens (token_hash, user_id, kind, created_at, expires_at) VALUES (?, ?, ?, ?, ?)")
    .bind(await sha256Hex(token), userId, kind, nowIso(), new Date(Date.now() + days * 86400_000).toISOString())
    .run();
  return token;
}

export async function userFromToken(env: Env, token: string | null | undefined): Promise<User | null> {
  if (!token) return null;
  const row = await env.DB.prepare("SELECT u.* , t.expires_at AS token_expires FROM tokens t JOIN users u ON u.id = t.user_id WHERE t.token_hash = ?")
    .bind(await sha256Hex(token.trim()))
    .first();
  if (!row) return null;
  if (new Date(String(row.token_expires)).getTime() < Date.now()) return null;
  return rowToUser(row);
}

export function bearer(req: Request): string | null {
  const h = req.headers.get("authorization") ?? "";
  const m = /^Bearer\s+(.+)$/i.exec(h.trim());
  return m ? m[1].trim() : null;
}

async function insertUser(env: Env, p: Awaited<ReturnType<typeof resolveProfile>>, extra: { email?: string | null; password_hash?: string | null; password_salt?: string | null; is_eval?: boolean }) {
  const id = randomId("usr", 8);
  await env.DB.prepare(
    "INSERT INTO users (id, email, name, password_hash, password_salt, diet, allergens, budget, city, address_line, lat, lng, is_eval, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  )
    .bind(id, extra.email ?? null, p.name, extra.password_hash ?? null, extra.password_salt ?? null, p.diet, JSON.stringify(p.allergens), p.budget, p.city, p.address_line, p.lat, p.lng, extra.is_eval ? 1 : 0, nowIso())
    .run();
  const row = await env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(id).first();
  return rowToUser(row!);
}

export async function signup(env: Env, body: ProfileInput & { email?: string; password?: string }) {
  const email = (body.email ?? "").toString().trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AppError("INVALID_EMAIL", "A valid email is required.");
  const password = (body.password ?? "").toString();
  if (password.length < 8) throw new AppError("WEAK_PASSWORD", "Password must be at least 8 characters.");
  const exists = await env.DB.prepare("SELECT 1 FROM users WHERE email = ?").bind(email).first();
  if (exists) throw new AppError("EMAIL_TAKEN", "An account with this email already exists. Log in instead.", 409);
  const profile = await resolveProfile(env, body);
  const { hash, salt } = await hashPassword(password);
  const user = await insertUser(env, profile, { email, password_hash: hash, password_salt: salt });
  return { token: await issueToken(env, user.id, "session"), user: publicUser(user) };
}

export async function login(env: Env, body: { email?: string; password?: string }) {
  const email = (body.email ?? "").toString().trim().toLowerCase();
  const row = await env.DB.prepare("SELECT * FROM users WHERE email = ?").bind(email).first();
  const fail = new AppError("INVALID_CREDENTIALS", "Email or password is wrong.", 401);
  if (!row || !row.password_hash) {
    await hashPassword(String(body.password ?? "x")); // keep timing similar
    throw fail;
  }
  const { hash } = await hashPassword(String(body.password ?? ""), String(row.password_salt));
  if (!timingSafeEqual(hash, String(row.password_hash))) throw fail;
  const user = rowToUser(row);
  return { token: await issueToken(env, user.id, "session"), user: publicUser(user) };
}

export async function logout(env: Env, token: string) {
  await env.DB.prepare("DELETE FROM tokens WHERE token_hash = ?").bind(await sha256Hex(token)).run();
}

export async function updateProfile(env: Env, user: User, body: ProfileInput) {
  const p = await resolveProfile(env, body, user);
  await env.DB.prepare("UPDATE users SET name = ?, diet = ?, allergens = ?, budget = ?, city = ?, address_line = ?, lat = ?, lng = ? WHERE id = ?")
    .bind(p.name, p.diet, JSON.stringify(p.allergens), p.budget, p.city, p.address_line, p.lat, p.lng, user.id)
    .run();
  const row = await env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(user.id).first();
  return publicUser(rowToUser(row!));
}

/** POST /api/eval/token: a fresh user with exactly the given profile, and a bearer token for /mcp and /api. */
export async function evalToken(env: Env, body: ProfileInput) {
  const p = await resolveProfile(env, { name: "Eval user", ...body });
  const user = await insertUser(env, p, { is_eval: true });
  return { token: await issueToken(env, user.id, "eval"), user: publicUser(user) };
}
