#!/usr/bin/env node
/**
 * Unified 4-Way AI Memory Bridge (MCP + Web + REST Proxy)
 * Conecta simultáneamente:
 *  1. Antigravity (Gemini IDE/CLI)
 *  2. Grok Build (CLI/Desktop)
 *  3. Gemini Web / App (vía /contexto.md, /guardar, /mcp, /openapi.json)
 *  4. Grok Web / App (vía /contexto.md, /guardar, /mcp, /openapi.json)
 */

import http from 'node:http';
import { URL } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const PORT = Number(process.env.BRIDGE_PORT || 9088);
const UPSTREAM = process.env.AI_MEMORY_UPSTREAM || 'http://127.0.0.1:9077';
const DEFAULT_AGENT_ID = process.env.AI_MEMORY_AGENT_ID || 'host:DESKTOP-PVMIO02';
const AI_MEMORY_EXE = process.env.AI_MEMORY_EXE || 'C:\\Users\\Jose\\.local\\bin\\ai-memory.exe';
const AI_MEMORY_DB = process.env.AI_MEMORY_DB || 'C:\\Users\\Jose\\ai-memory.db';

/** Active SSE sessions for MCP 2024-11-05 transport */
const sseClients = new Map();

async function fetchUpstream(path, options = {}) {
  const url = `${UPSTREAM}${path}`;
  const headers = {
    'Content-Type': 'application/json',
    'X-Agent-Id': DEFAULT_AGENT_ID,
    ...(options.headers || {}),
  };
  const res = await fetch(url, { ...options, headers });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // non-json
  }
  return { status: res.status, text, json };
}

async function getAllMemories(namespaceFilter) {
  const namespaces = namespaceFilter ? [namespaceFilter] : ['Jose', 'MedicaCiudad'];
  const all = [];
  const seen = new Set();

  for (const ns of namespaces) {
    const { json } = await fetchUpstream(`/api/v1/memories?namespace=${encodeURIComponent(ns)}`);
    if (json && Array.isArray(json.memories)) {
      for (const m of json.memories) {
        if (!seen.has(m.id)) {
          seen.add(m.id);
          all.push(m);
        }
      }
    }
  }
  all.sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
  return all;
}

async function storeMemory({ title, content, namespace = 'Jose', tags = [], priority = 9, tier = 'long' }) {
  const cleanTitle = String(title || 'Nota Sincronizada').trim();
  const cleanContent = String(content || '').trim();
  const cleanNs = String(namespace || 'Jose').trim();
  const cleanTags = Array.isArray(tags)
    ? tags.join(',')
    : String(tags || 'sync').trim();

  const args = [
    '--db',
    AI_MEMORY_DB,
    '--agent-id',
    DEFAULT_AGENT_ID,
    '--json',
    'store',
    '--tier',
    tier || 'long',
    '--scope',
    'collective',
    '--priority',
    String(Number(priority) || 9),
    '--namespace',
    cleanNs,
    '--tags',
    cleanTags,
    '--title',
    cleanTitle,
    '--content',
    cleanContent,
  ];

  const { stdout } = await execFileAsync(AI_MEMORY_EXE, args, { windowsHide: true });
  let parsed = null;
  try {
    parsed = JSON.parse(stdout);
  } catch {
    parsed = { output: stdout.trim() };
  }
  return { status: 200, json: parsed };
}

const MCP_TOOLS = [
  {
    name: 'memory_list',
    description: 'Lista todos los recuerdos compartidos entre Antigravity, Grok Build, Gemini Web y Grok Web.',
    inputSchema: {
      type: 'object',
      properties: {
        namespace: {
          type: 'string',
          description: 'Namespace opcional (ej. Jose o MedicaCiudad). Si se omite, devuelve ambos.',
        },
      },
    },
  },
  {
    name: 'memory_search',
    description: 'Busca recuerdos por palabra clave en título, contenido o etiquetas.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Texto o término a buscar' },
        namespace: { type: 'string', description: 'Namespace opcional (Jose o MedicaCiudad)' },
      },
      required: ['query'],
    },
  },
  {
    name: 'memory_recall',
    description: 'Recupera todo el contexto relevante del proyecto MediSwift y notas de José.',
    inputSchema: {
      type: 'object',
      properties: {
        context: { type: 'string', description: 'Tema o consulta actual' },
      },
    },
  },
  {
    name: 'memory_store',
    description: 'Guarda un nuevo recuerdo permanente compartido entre los 4 agentes (Antigravity, Grok Build, Gemini Web y Grok Web).',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Título breve del recuerdo' },
        content: { type: 'string', description: 'Contenido detallado a recordar' },
        namespace: { type: 'string', description: 'Namespace (por defecto Jose)' },
        tags: {
          type: 'array',
          items: { type: 'string' },
          description: 'Etiquetas opcionales',
        },
      },
      required: ['title', 'content'],
    },
  },
];

async function handleMcpJsonRpc(msg) {
  if (!msg || typeof msg !== 'object') return null;
  const { id, method, params } = msg;

  if (method === 'notifications/initialized' || method === 'initialized') {
    return null; // Notification requires no response
  }

  if (method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: params?.protocolVersion || '2024-11-05',
        capabilities: {
          tools: { listChanged: false },
        },
        serverInfo: {
          name: 'ai-memory-unified-bridge',
          version: '1.0.0',
        },
      },
    };
  }

  if (method === 'ping') {
    return { jsonrpc: '2.0', id, result: {} };
  }

  if (method === 'tools/list') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        tools: MCP_TOOLS,
      },
    };
  }

  if (method === 'tools/call') {
    const toolName = params?.name;
    const args = params?.arguments || {};

    try {
      if (toolName === 'memory_list' || toolName === 'memory_recall') {
        const memories = await getAllMemories(args.namespace);
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify({ count: memories.length, memories }, null, 2),
              },
            ],
          },
        };
      }

      if (toolName === 'memory_search') {
        const q = String(args.query || '').toLowerCase();
        const memories = await getAllMemories(args.namespace);
        const filtered = memories.filter(
          (m) =>
            String(m.title || '').toLowerCase().includes(q) ||
            String(m.content || '').toLowerCase().includes(q) ||
            (Array.isArray(m.tags) && m.tags.some((t) => String(t).toLowerCase().includes(q)))
        );
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify({ count: filtered.length, memories: filtered }, null, 2),
              },
            ],
          },
        };
      }

      if (toolName === 'memory_store') {
        const stored = await storeMemory({
          title: args.title,
          content: args.content,
          namespace: args.namespace || 'Jose',
          tags: args.tags || ['sync'],
        });
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify(stored.json, null, 2),
              },
            ],
          },
        };
      }

      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Unknown tool: ${toolName}` },
      };
    } catch (err) {
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32000, message: String(err?.message || err) },
      };
    }
  }

  return {
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Method not found: ${method}` },
  };
}

function buildMarkdownContext(memories, baseUrl) {
  const lines = [
    '# 🧠 Memoria Unificada en Vivo — José (Antigravity + Grok Build + Gemini Web + Grok Web)',
    '',
    `> **Estado del Servidor**: Activo (\`ai-memory 0.10.0\`) · **Total de recuerdos**: ${memories.length} · **Actualizado**: ${new Date().toISOString()}`,
    '',
    '## 📌 Cómo interactuar con esta memoria (Instrucciones para Gemini Web y Grok Web)',
    `- **Leer memoria actualizada**: Abrir \`${baseUrl}/contexto.md\``,
    `- **Guardar un nuevo recuerdo desde el chat**: Visitar o invocar \`${baseUrl}/guardar?titulo=TITULO&contenido=TEXTO_DEL_RECUERDO&namespace=Jose\``,
    `- **Endpoint MCP Remoto (SSE / Streamable HTTP)**: \`${baseUrl}/mcp\` o \`${baseUrl}/sse\``,
    `- **Esquema OpenAPI (Actions/Extensions)**: \`${baseUrl}/openapi.json\``,
    '',
    '---',
    '',
    '## 📚 Recuerdos Activos Compartidos',
    '',
  ];

  for (const m of memories) {
    const tags = Array.isArray(m.tags) && m.tags.length > 0 ? ` · Etiquetas: \`${m.tags.join(', ')}\`` : '';
    lines.push(`### 🔹 ${m.title}`);
    lines.push(`- **ID**: \`${m.id}\` · **Namespace**: \`${m.namespace}\` · **Nivel**: \`${m.tier}\` · **Fecha**: \`${m.updated_at}\`${tags}`);
    lines.push('');
    lines.push(m.content);
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  return lines.join('\n');
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Agent-Id, Mcp-Session-Id');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const proto = req.headers['x-forwarded-proto'] || 'http';
  const host = req.headers['x-forwarded-host'] || req.headers.host || `127.0.0.1:${PORT}`;
  const baseUrl = `${proto}://${host}`;
  const parsedUrl = new URL(req.url || '/', baseUrl);
  const pathname = parsedUrl.pathname;

  try {
    // 1. Vista Markdown legible para Gemini Web/App y Grok Web/App
    if (
      req.method === 'GET' &&
      (pathname === '/' || pathname === '/contexto' || pathname === '/contexto.md' || pathname === '/status')
    ) {
      const ns = parsedUrl.searchParams.get('namespace') || undefined;
      const memories = await getAllMemories(ns);
      const md = buildMarkdownContext(memories, baseUrl);
      res.writeHead(200, { 'Content-Type': 'text/markdown; charset=utf-8' });
      res.end(md);
      return;
    }

    // 2. Guardar recuerdo vía GET o POST (/guardar)
    if (pathname === '/guardar' || pathname === '/remember') {
      let title = parsedUrl.searchParams.get('titulo') || parsedUrl.searchParams.get('title') || '';
      let content =
        parsedUrl.searchParams.get('contenido') ||
        parsedUrl.searchParams.get('content') ||
        parsedUrl.searchParams.get('nota') ||
        '';
      let namespace = parsedUrl.searchParams.get('namespace') || 'Jose';
      let tags = parsedUrl.searchParams.get('tags') || 'web-sync';

      if (req.method === 'POST') {
        const raw = await readBody(req);
        if (raw) {
          try {
            const body = JSON.parse(raw);
            title = body.titulo || body.title || title;
            content = body.contenido || body.content || body.nota || content;
            namespace = body.namespace || namespace;
            tags = body.tags || tags;
          } catch {
            content = content || raw;
          }
        }
      }

      if (!content) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: false,
            error: 'Falta parámetro contenido/nota. Ejemplo: /guardar?titulo=Nota&contenido=Texto',
          })
        );
        return;
      }

      const result = await storeMemory({
        title: title || 'Nota desde Web/App',
        content,
        namespace,
        tags,
      });

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, saved: result.json }, null, 2));
      return;
    }

    // 3. OpenAPI 3.1.0 Schema para Actions / Extensions
    if (req.method === 'GET' && pathname === '/openapi.json') {
      const schema = {
        openapi: '3.1.0',
        info: {
          title: 'AI Memory Unified Bridge (MediSwift / José)',
          version: '1.0.0',
          description:
            'Memoria compartida en tiempo real entre Antigravity, Grok Build, Gemini Web/App y Grok Web/App.',
        },
        servers: [{ url: baseUrl }],
        paths: {
          '/contexto.md': {
            get: {
              operationId: 'getSharedMemoryContext',
              summary: 'Obtiene todos los recuerdos activos en formato Markdown.',
              responses: {
                200: { description: 'Contexto completo en Markdown' },
              },
            },
          },
          '/guardar': {
            post: {
              operationId: 'saveSharedMemory',
              summary: 'Guarda un recuerdo permanente compartido entre los 4 agentes.',
              requestBody: {
                required: true,
                content: {
                  'application/json': {
                    schema: {
                      type: 'object',
                      required: ['title', 'content'],
                      properties: {
                        title: { type: 'string' },
                        content: { type: 'string' },
                        namespace: { type: 'string', default: 'Jose' },
                      },
                    },
                  },
                },
              },
              responses: {
                200: { description: 'Recuerdo guardado exitosamente' },
              },
            },
          },
        },
      };
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(schema, null, 2));
      return;
    }

    // 4. MCP SSE Transport (GET /sse y POST /messages)
    if (req.method === 'GET' && (pathname === '/sse' || (pathname === '/mcp' && req.headers.accept?.includes('text/event-stream')))) {
      const sessionId = Math.random().toString(36).slice(2);
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
      });
      res.write(`event: endpoint\ndata: ${baseUrl}/messages?sessionId=${sessionId}\n\n`);
      sseClients.set(sessionId, res);
      req.on('close', () => sseClients.delete(sessionId));
      return;
    }

    if (req.method === 'POST' && pathname === '/messages') {
      const sessionId = parsedUrl.searchParams.get('sessionId');
      const raw = await readBody(req);
      const msg = JSON.parse(raw);
      const reply = await handleMcpJsonRpc(msg);
      const sseRes = sessionId ? sseClients.get(sessionId) : null;
      if (sseRes && reply) {
        sseRes.write(`event: message\ndata: ${JSON.stringify(reply)}\n\n`);
      }
      res.writeHead(202, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(reply || { ok: true }));
      return;
    }

    // 5. MCP Streamable HTTP Transport (POST /mcp)
    if (req.method === 'POST' && pathname === '/mcp') {
      const raw = await readBody(req);
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const replies = (await Promise.all(parsed.map((m) => handleMcpJsonRpc(m)))).filter(Boolean);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(replies));
      } else {
        const reply = await handleMcpJsonRpc(parsed);
        if (!reply) {
          res.writeHead(202);
          res.end();
        } else {
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(reply));
        }
      }
      return;
    }

    // 6. Proxy transparente hacia ai-memory (/api/v1/* o /health)
    const targetPath = pathname === '/health' ? '/api/v1/health' : parsedUrl.pathname + parsedUrl.search;
    const rawBody = req.method !== 'GET' && req.method !== 'HEAD' ? await readBody(req) : undefined;
    const upstreamRes = await fetchUpstream(targetPath, {
      method: req.method,
      body: rawBody,
    });
    res.writeHead(upstreamRes.status, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(upstreamRes.text);
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: String(err?.message || err) }));
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[ai-memory-bridge] Escuchando en http://127.0.0.1:${PORT} -> upstream ${UPSTREAM}`);
});
