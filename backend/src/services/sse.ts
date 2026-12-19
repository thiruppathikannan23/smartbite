import { Response } from 'express';

interface SseClient {
  id: string;
  res: Response;
  userId?: string;
  outletId?: string | null;
  role?: string;
}

const clients = new Map<string, SseClient>();
let clientSeq = 1;

export function addSseClient(res: Response, meta: { userId?: string; outletId?: string | null; role?: string }): string {
  const id = `sse-${clientSeq++}`;
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  res.write(`event: connected\ndata: ${JSON.stringify({ id, ts: Date.now() })}\n\n`);
  clients.set(id, { id, res, ...meta });

  const heartbeat = setInterval(() => {
    try {
      res.write(`: heartbeat ${Date.now()}\n\n`);
    } catch {
      clearInterval(heartbeat);
      clients.delete(id);
    }
  }, 25_000);

  res.on('close', () => {
    clearInterval(heartbeat);
    clients.delete(id);
  });

  return id;
}

export function broadcastEvent(event: string, data: unknown): void {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const [id, client] of clients) {
    try {
      client.res.write(payload);
    } catch {
      clients.delete(id);
    }
  }
}
