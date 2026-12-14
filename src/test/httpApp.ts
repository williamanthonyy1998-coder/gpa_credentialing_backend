import http from 'node:http';
import type { AddressInfo } from 'node:net';
import app from '../server';
import { createAuthSession } from '../services/authSession';
import { Role } from '@prisma/client';

let server: http.Server | null = null;
let baseUrl = '';

async function ensureServer() {
  if (server && baseUrl) return baseUrl;
  server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server!.listen(0, '127.0.0.1', () => resolve());
  });
  const address = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${address.port}`;
  return baseUrl;
}

export async function closeTestServer() {
  if (!server) return;
  await new Promise<void>((resolve, reject) => {
    server!.close((err) => (err ? reject(err) : resolve()));
  });
  server = null;
  baseUrl = '';
}

export type TestResponse = {
  status: number;
  body: any;
  headers: Record<string, string | string[] | undefined>;
};

export async function issueAdminBearer(input: { userId: string; email: string }) {
  const session = await createAuthSession({
    userId: input.userId,
    email: input.email,
    role: Role.ADMIN,
    ipAddress: '127.0.0.1',
    userAgent: 'directory-api-test'
  });
  return session.token;
}

export async function request(
  method: string,
  path: string,
  options?: {
    token?: string;
    body?: unknown;
    headers?: Record<string, string>;
  }
): Promise<TestResponse> {
  const root = await ensureServer();
  const headers: Record<string, string> = {
    ...(options?.headers || {})
  };
  if (options?.token) headers.Authorization = `Bearer ${options.token}`;
  let body: string | undefined;
  if (options?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  const res = await fetch(`${root}${path}`, {
    method,
    headers,
    body
  });

  const text = await res.text();
  let parsed: any = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = text;
  }

  const headerMap: Record<string, string | string[] | undefined> = {};
  res.headers.forEach((value, key) => {
    headerMap[key] = value;
  });

  return {
    status: res.status,
    body: parsed,
    headers: headerMap
  };
}
