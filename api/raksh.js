// Vercel serverless function: POST /api/raksh  (GET returns live/offline status)
import { rakshCompletion, status } from '../server/raksh-core.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') return res.status(200).json(await status(process.env));
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body;
  const out = await rakshCompletion(body, process.env);
  return res.status(out.status).json(out.body);
}
