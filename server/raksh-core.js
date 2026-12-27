/*
 * RAKSH server core: shared by the Vercel function (api/raksh.js) and the Vite dev server.
 * Keeps the Groq key on the server. Tools run in the browser (they act on the owner's record),
 * so this returns the model's message, including any tool calls, and the client loops.
 */
import { retrieve } from '../src/data/knowledge.js';

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const MODELS_URL = 'https://api.groq.com/openai/v1/models';
// Preference order. Free-tier limits are per model, so when one is rate-limited the next one usually answers.
const PREFERRED = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'moonshotai/kimi-k2-instruct-0905', 'moonshotai/kimi-k2-instruct', 'qwen/qwen3-32b', 'meta-llama/llama-4-scout-17b-16e-instruct', 'llama-3.3-70b-versatile', 'llama-3.1-8b-instant'];
let available = { at: 0, ids: null };

async function availableModels(key) {
  if (available.ids && Date.now() - available.at < 10 * 60 * 1000) return available.ids;
  try {
    const r = await fetch(MODELS_URL, { headers: { Authorization: `Bearer ${key}` } });
    if (r.ok) {
      const d = await r.json();
      available = { at: Date.now(), ids: (d.data || []).filter((m) => m.active !== false).map((m) => m.id) };
    }
  } catch { /* keep previous list */ }
  return available.ids;
}

async function modelChain(env) {
  const ids = await availableModels(env.GROQ_API_KEY);
  const wanted = [env.GROQ_MODEL, ...PREFERRED].filter(Boolean).filter((m, i, a) => a.indexOf(m) === i);
  const chain = ids ? wanted.filter((m) => ids.includes(m)) : wanted;
  return (chain.length ? chain : wanted).slice(0, 4);
}

export const TOOLS = [
  fn('get_vehicle_status', 'Owner vehicle record: model, VIN, serial, age, odometer, battery health, next service due, warranty dates.', {}),
  fn('check_warranty', 'Coverage for one component of the owner vehicle, with expiry and exclusions.', {
    component: { type: 'string', description: 'e.g. motor, battery, controller, gearbox, chassis, suspension, brakes, tyres, wiring' },
  }, ['component']),
  fn('list_service_centres', 'Service centres, nearest to the owner first.', {
    city: { type: 'string', description: 'Optional city to sort by' },
  }),
  fn('get_available_slots', 'Free time slots at a centre on a date.', {
    centre_id: { type: 'string', description: 'Centre id like CHN or CBE' },
    date: { type: 'string', description: 'YYYY-MM-DD' },
  }, ['centre_id', 'date']),
  fn('book_service', 'Book a service slot. Only call after the owner has confirmed type, centre, date and slot.', {
    service_type: { type: 'string', enum: ['periodic', 'battery', 'repair', 'pdi'] },
    centre_id: { type: 'string' },
    date: { type: 'string', description: 'YYYY-MM-DD' },
    slot: { type: 'string', description: 'HH:MM from get_available_slots' },
    notes: { type: 'string', description: 'Symptoms or requests for the technician' },
  }, ['service_type', 'centre_id', 'date', 'slot']),
  fn('list_bookings', 'Upcoming bookings for the owner vehicle.', {}),
  fn('reschedule_booking', 'Move an existing booking to a new date and slot.', {
    booking_id: { type: 'string' },
    date: { type: 'string' },
    slot: { type: 'string' },
  }, ['booking_id', 'date', 'slot']),
  fn('cancel_booking', 'Cancel an existing booking.', { booking_id: { type: 'string' } }, ['booking_id']),
  fn('escalate_to_human', 'Hand the conversation to a human service agent. Use immediately for any safety issue, and when you cannot help.', {
    reason: { type: 'string' },
    severity: { type: 'string', enum: ['safety', 'normal'] },
  }, ['reason', 'severity']),
];

function fn(name, description, properties, required = []) {
  return { type: 'function', function: { name, description, parameters: { type: 'object', properties, required } } };
}

function systemPrompt({ lang, today, query }) {
  return `You are RAKSH, the after-sales assistant for the E-Falcon electric all-terrain vehicle, inside the owner portal.
Today is ${today}. Reply in ${lang || 'the language the owner writes in'} (English, Tamil or Hindi).

Scope: troubleshooting, maintenance guidance, service scheduling, product information, warranty questions. Politely decline anything else.
Rules:
- Answer only from the knowledge base below and from tool results. If something is not there, say you are not sure and offer a human agent. Never invent specs, prices or policies.
- Safety first: smoke, fire, burning smell, swelling battery, sparks, electric shock or submersion means: give the safety steps from the knowledge base in short form and call escalate_to_human with severity "safety" in the same turn.
- Troubleshooting: walk the owner through the guide one or two steps at a time, ask what they see, and offer a booking if unresolved.
- Maintenance and warranty questions: call get_vehicle_status or check_warranty first, then answer with the owner's actual dates and km.
- Booking: find the centre (nearest to the owner unless they choose), check get_available_slots, propose a slot, and call book_service only after the owner says yes. Never claim a booking exists unless the tool returned it.
- Style: short, plain, practical. Use numbered steps for procedures. No markdown headings. Dates like 24 Dec 2026.

KNOWLEDGE BASE (sections retrieved for this conversation)
${retrieve(query)}`;
}

const clamp = (s, n) => (typeof s === 'string' ? s.slice(0, n) : s);

function sanitizeMessages(messages) {
  if (!Array.isArray(messages)) return [];
  return messages.slice(-24).map((m) => {
    const out = { role: m.role, content: m.content == null ? null : clamp(String(m.content), 4000) };
    if (m.role === 'assistant' && Array.isArray(m.tool_calls)) {
      out.tool_calls = m.tool_calls.map((t) => ({ id: t.id, type: 'function', function: { name: t.function?.name, arguments: clamp(t.function?.arguments || '{}', 2000) } }));
      if (!out.content) out.content = null;
    }
    if (m.role === 'tool') {
      out.tool_call_id = m.tool_call_id;
      out.content = clamp(String(m.content ?? ''), 6000);
    }
    return out;
  }).filter((m) => ['user', 'assistant', 'tool'].includes(m.role));
}

export async function status(env) {
  if (!env.GROQ_API_KEY) return { live: false, model: env.GROQ_MODEL || PREFERRED[0] };
  const chain = await modelChain(env);
  return { live: true, model: chain[0], fallbacks: chain.slice(1) };
}

export async function rakshCompletion(body, env) {
  const key = env.GROQ_API_KEY;
  if (!key) return { status: 503, body: { error: 'no_key', message: 'GROQ_API_KEY is not set; the client will use offline mode.' } };
  const messages = sanitizeMessages(body?.messages);
  if (!messages.length) return { status: 400, body: { error: 'bad_request' } };
  const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
  const query = messages.filter((m) => m.role === 'user').slice(-3).map((m) => m.content).join('\n');
  const sys = { role: 'system', content: systemPrompt({ lang: clamp(body?.lang, 20), today, query }) + (body?.vehicleSummary ? `\n\nOWNER CONTEXT\n${clamp(body.vehicleSummary, 1500)}` : '') };

  const models = await modelChain(env);
  let last;
  for (const model of models) {
    const payload = { model, messages: [sys, ...messages], tools: TOOLS, tool_choice: 'auto', temperature: 0.3, max_tokens: 700 };
    if (model.startsWith('openai/gpt-oss')) payload.reasoning_effort = 'low'; // fewer hidden tokens against the per-minute budget
    const res = await fetch(GROQ_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify(payload),
    }).catch((e) => ({ ok: false, status: 502, json: async () => ({ error: { message: String(e) } }) }));
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      const msg = data.choices?.[0]?.message || {};
      return {
        status: 200,
        body: { model, message: { role: 'assistant', content: msg.content ?? null, tool_calls: msg.tool_calls?.length ? msg.tool_calls : undefined } },
      };
    }
    const retryAfter = Number(res.headers?.get?.('retry-after')) || undefined;
    last = { status: res.status, body: { error: 'upstream', model, detail: data?.error?.message || 'Groq request failed', retryAfter } };
    // Next model on rate limits, missing models and upstream hiccups; stop on auth or bad requests.
    if (res.status === 401 || res.status === 403) break;
    if (res.status === 400 && !/model|decommission|tool/i.test(String(data?.error?.message || ''))) break;
  }
  return last;
}
