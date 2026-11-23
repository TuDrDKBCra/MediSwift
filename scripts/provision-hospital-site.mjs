#!/usr/bin/env node
/**
 * Aprovisiona y genera sitios web independientes por hospital usando Firebase Hosting Multi-Site.
 * Garantiza 0ms de aislamiento por origen mediante <meta name="ms-locked-tenant" content="...">
 * y precarga prioritaria de marca (sin modificar ni afectar a otros hospitales).
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const eqIdx = token.indexOf('=');
    if (eqIdx > 0) {
      out[token.slice(2, eqIdx)] = token.slice(eqIdx + 1);
    } else {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) {
        out[key] = next;
        i++;
      } else {
        out[key] = true;
      }
    }
  }
  return out;
}

function normalizeSlug(raw) {
  const clean = String(raw || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return clean.slice(0, 27);
}

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function resolveAcheSwiftDir(explicitDir) {
  const candidates = [
    explicitDir,
    process.env.ACHESWIFT_DIR,
    path.join(os.homedir(), 'OneDrive', 'Desktop', 'ache-swift'),
    path.join(os.homedir(), 'Desktop', 'ache-swift'),
    path.resolve(repoRoot, 'public', 'ache-swift'),
  ].filter(Boolean);
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'index.html'))) return dir;
  }
  return candidates[0];
}

function injectLockedTenantHtml(html, { id, name, logoUrl }) {
  let out = html.replace(/<meta\s+name=["']ms-locked-tenant["'][^>]*>\s*/gi, '');
  const metaTag = `    <meta name="ms-locked-tenant" content="${escapeHtml(id)}" />\n`;
  const preloadTag =
    logoUrl && !logoUrl.startsWith('data:') && !logoUrl.includes('mediswift-logo')
      ? `    <link rel="preload" as="image" href="${escapeHtml(logoUrl)}" fetchpriority="high" />\n`
      : '';

  if (/<head[^>]*>/i.test(out)) {
    out = out.replace(/<head[^>]*>/i, (m) => `${m}\n${metaTag}${preloadTag}`);
  } else {
    out = `${metaTag}${preloadTag}${out}`;
  }
  if (name) {
    out = out.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(name)}</title>`);
  }
  return out;
}

function copyDirRecursive(srcDir, destDir, excludeNames = new Set()) {
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (excludeNames.has(entry.name)) continue;
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath, excludeNames);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function upsertFirebaseMultiSite(firebaseJsonPath, defaultSiteId, newSiteId, newPublicRel, defaultPublic) {
  const raw = fs.readFileSync(firebaseJsonPath, 'utf8');
  const parsed = JSON.parse(raw);
  const baseHosting = Array.isArray(parsed.hosting) ? parsed.hosting : [parsed.hosting].filter(Boolean);
  const primaryTemplate = baseHosting.find((h) => h.site === defaultSiteId || !h.site) || baseHosting[0] || {};
  const headers = primaryTemplate.headers || [];
  const rewrites = primaryTemplate.rewrites || [{ source: '**', destination: '/index.html' }];
  const ignore = primaryTemplate.ignore || ['firebase.json', '**/.*', '**/node_modules/**'];

  const nextList = [];
  let hasPrimary = false;
  let hasNew = false;

  for (const entry of baseHosting) {
    const copy = { ...entry };
    if (!copy.site || copy.site === defaultSiteId) {
      copy.site = defaultSiteId;
      if (!copy.public) copy.public = defaultPublic;
      hasPrimary = true;
    }
    if (copy.site === newSiteId) {
      copy.public = newPublicRel;
      hasNew = true;
    }
    nextList.push(copy);
  }
  if (!hasPrimary) {
    nextList.unshift({ ...primaryTemplate, site: defaultSiteId, public: defaultPublic });
  }
  if (!hasNew) {
    nextList.push({
      site: newSiteId,
      public: newPublicRel,
      ignore,
      headers,
      rewrites,
    });
  }
  parsed.hosting = nextList;
  fs.writeFileSync(firebaseJsonPath, JSON.stringify(parsed, null, 2) + '\n', 'utf8');
}

function runFirebaseCmd(cmd, cwd) {
  const env = {
    ...process.env,
    NODE_OPTIONS: [process.env.NODE_OPTIONS, '--dns-result-order=ipv4first'].filter(Boolean).join(' '),
  };
  return execSync(cmd, { cwd, env, stdio: 'pipe', encoding: 'utf8' });
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const rawId = args.id || '';
  const id = normalizeSlug(rawId);
  if (!id) {
    console.error('Uso: node scripts/provision-hospital-site.mjs --id <hospital-slug> [--name "Nombre"] [--logo URL] [--domain-ms host] [--domain-as host] [--dry-run] [--deploy]');
    process.exit(1);
  }
  const name = typeof args.name === 'string' && args.name.trim() ? args.name.trim() : id;
  const logoUrl = typeof args.logo === 'string' ? args.logo.trim() : '';
  const domainMs = typeof args['domain-ms'] === 'string' ? args['domain-ms'].trim().toLowerCase() : '';
  const domainAs = typeof args['domain-as'] === 'string' ? args['domain-as'].trim().toLowerCase() : '';
  const dryRun = Boolean(args['dry-run']);
  const doDeploy = Boolean(args.deploy) && !dryRun;

  const siteIdMs = `ms-${id}`.slice(0, 30);
  const siteIdAs = `as-${id}`.slice(0, 30);
  const acheDir = resolveAcheSwiftDir(typeof args['ache-dir'] === 'string' ? args['ache-dir'] : undefined);

  const plan = {
    institutionId: id,
    name,
    siteIdMediSwift: siteIdMs,
    siteIdAcheSwift: siteIdAs,
    urls: {
      mediswift: `https://${siteIdMs}.web.app`,
      acheSwift: `https://${siteIdAs}.web.app`,
      customDomainMediSwift: domainMs || null,
      customDomainAcheSwift: domainAs || null,
    },
    metaTag: `<meta name="ms-locked-tenant" content="${id}" />`,
    commands: [
      `npx firebase-tools hosting:sites:create ${siteIdMs} --project mediswift-hospital`,
      `npx firebase-tools hosting:sites:create ${siteIdAs} --project ache-swift`,
      `npx firebase-tools deploy --only hosting:${siteIdMs} --project mediswift-hospital --non-interactive`,
      `npx firebase-tools deploy --only hosting:${siteIdAs} --project ache-swift --non-interactive`,
    ],
  };

  if (dryRun) {
    console.log(JSON.stringify({ ok: true, dryRun: true, ...plan }, null, 2));
    return;
  }

  // 1. Empaquetar MediSwift para sitio independiente
  const distDir = path.join(repoRoot, 'dist');
  if (!fs.existsSync(path.join(distDir, 'index.html'))) {
    console.log('Ejecutando npm run build antes de generar el sitio MediSwift...');
    execSync('npm run build', { cwd: repoRoot, stdio: 'inherit', encoding: 'utf8' });
  }
  const msOutDir = path.join(repoRoot, '.site-builds', siteIdMs);
  fs.rmSync(msOutDir, { recursive: true, force: true });
  copyDirRecursive(distDir, msOutDir, new Set(['.site-builds']));
  const msHtmlPath = path.join(msOutDir, 'index.html');
  fs.writeFileSync(
    msHtmlPath,
    injectLockedTenantHtml(fs.readFileSync(msHtmlPath, 'utf8'), { id, name, logoUrl }),
    'utf8',
  );
  upsertFirebaseMultiSite(path.join(repoRoot, 'firebase.json'), 'mediswift-hospital', siteIdMs, `.site-builds/${siteIdMs}`, 'dist');

  // 2. Empaquetar Ache-Swift para sitio independiente
  if (!fs.existsSync(path.join(acheDir, 'index.html'))) {
    console.error('No se encontró directorio Ache-Swift en:', acheDir);
    process.exit(1);
  }
  const asOutDir = path.join(acheDir, '.site-builds', siteIdAs);
  fs.rmSync(asOutDir, { recursive: true, force: true });
  copyDirRecursive(
    acheDir,
    asOutDir,
    new Set(['.git', '.firebase', '.site-builds', 'node_modules', 'test-results', 'playwright-report', '.playwright']),
  );
  const asHtmlPath = path.join(asOutDir, 'index.html');
  fs.writeFileSync(
    asHtmlPath,
    injectLockedTenantHtml(fs.readFileSync(asHtmlPath, 'utf8'), { id, name: `${name} · Historia Clínica`, logoUrl }),
    'utf8',
  );
  upsertFirebaseMultiSite(path.join(acheDir, 'firebase.json'), 'ache-swift', siteIdAs, `.site-builds/${siteIdAs}`, '.');

  if (doDeploy) {
    try {
      runFirebaseCmd(`npx firebase-tools hosting:sites:create ${siteIdMs} --project mediswift-hospital`, repoRoot);
    } catch {}
    runFirebaseCmd(`npx firebase-tools deploy --only hosting:${siteIdMs} --project mediswift-hospital --non-interactive`, repoRoot);

    try {
      runFirebaseCmd(`npx firebase-tools hosting:sites:create ${siteIdAs} --project ache-swift`, acheDir);
    } catch {}
    runFirebaseCmd(`npx firebase-tools deploy --only hosting:${siteIdAs} --project ache-swift --non-interactive`, acheDir);
  }

  console.log(JSON.stringify({ ok: true, dryRun: false, deployed: doDeploy, ...plan }, null, 2));
}

main();
