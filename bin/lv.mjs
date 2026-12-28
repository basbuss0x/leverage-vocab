#!/usr/bin/env node
/**
 * lv — CLI companion for Leverage Vocabulary Workbench (v1.2).
 * Usage:
 *   node bin/lv.mjs pack <id1> <id2> [--evidence "..."]
 *   node bin/lv.mjs search <query>
 *   node bin/lv.mjs inbox "<raw annoyance>" [context]
 *   node bin/lv.mjs stats
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const INDEX_PATH = path.join(ROOT, 'dist', 'index.json');
const INBOX_PATH = path.join(ROOT, 'inbox.md');
const REPORTS_DIR = path.join(ROOT, 'research', 'reports');

function listReports() {
  if (!fs.existsSync(REPORTS_DIR)) return [];
  return fs
    .readdirSync(REPORTS_DIR)
    .filter((f) => f.endsWith('.md') && !f.startsWith('_'))
    .sort()
    .map((file) => {
      const content = fs.readFileSync(path.join(REPORTS_DIR, file), 'utf8');
      const statusMatch = content.match(/^status:\s*["']?([a-z-]+)["']?/m);
      const pillarMatch = content.match(/^target_pillar:\s*["']?([a-z-]+)["']?/m);
      return {
        file,
        status: statusMatch ? statusMatch[1] : 'unknown',
        pillar: pillarMatch ? pillarMatch[1] : 'unknown',
      };
    });
}

function loadIndex() {
  if (!fs.existsSync(INDEX_PATH)) {
    console.error('dist/index.json not found. Run `node build.mjs` first.');
    process.exit(1);
  }
  return JSON.parse(fs.readFileSync(INDEX_PATH, 'utf8'));
}

function estimateTokens(text) {
  const s = text.trim();
  if (!s) return 0;
  const wsWords = s.split(/\s+/).length;
  const nonAscii = (s.match(/[^\x00-\x7F]/g) || []).length;
  return Math.ceil(Math.max(s.length / 4, wsWords * 1.25) + nonAscii * 0.4);
}

const [, , cmd, ...args] = process.argv;

if (!cmd || cmd === 'help' || cmd === '--help') {
  console.log(`Usage:
  lv pack <id1> [id2...] [--evidence "..."]
  lv search <query>
  lv inbox "<raw annoyance>" [repo/context]
  lv reports
  lv stats`);
  process.exit(0);
}

if (cmd === 'reports') {
  const reports = listReports();
  if (reports.length === 0) {
    console.log('No scout reports in research/reports/ yet (copy research/briefs/_template.md to start a Scout session).');
    process.exit(0);
  }
  for (const r of reports) {
    console.log(`[${r.status}]  ${r.file}  (${r.pillar})`);
  }
  process.exit(0);
}

if (cmd === 'stats') {
  const idx = loadIndex();
  const reports = listReports();
  const pending = reports.filter((r) => r.status === 'pending-review').length;
  console.log(`Leverage Vocabulary v${idx.version}`);
  console.log(`  cards:           ${idx.stats.total_cards}`);
  console.log(`  routing mode:    ${idx.stats.routing_mode}`);
  console.log(`  llms.txt tokens: ~${idx.stats.llms_tokens}`);
  console.log(`  avg raw/stub:    ~${idx.stats.avg_raw_tokens} -> ~${idx.stats.avg_stub_tokens} tok`);
  console.log(`  scout reports:   ${reports.length} total (${pending} pending-review)`);
  process.exit(0);
}

if (cmd === 'inbox') {
  const text = args[0];
  const ctx = args[1] || 'local';
  if (!text) {
    console.error('Provide a note: lv inbox "what felt wrong" [context]');
    process.exit(1);
  }
  const date = new Date().toISOString().slice(0, 10);
  const line = `- ${date} | ${text.replace(/\r?\n/g, ' ').trim()} | ${ctx}\n`;
  fs.appendFileSync(INBOX_PATH, line, 'utf8');
  console.log('Appended to inbox.md:\n  ' + line.trim());
  process.exit(0);
}

if (cmd === 'search') {
  const q = args.join(' ').toLowerCase().trim();
  if (!q) {
    console.error('Provide a search query.');
    process.exit(1);
  }
  const idx = loadIndex();
  const tokens = q.split(/\s+/).filter(Boolean);
  const ranked = idx.cards
    .map((c) => {
      let score = 0;
      const aliasBlob = c.symptom_aliases.join(' ').toLowerCase();
      const nounBlob = c.context_nouns.join(' ').toLowerCase();
      const enBlob = c.symptom_en.toLowerCase();
      const vocabBlob = [...c.general_vocab, ...c.technical_vocab, c.id, c.title].join(' ').toLowerCase();
      for (const t of tokens) {
        if (aliasBlob.includes(t)) score += 6;
        if (nounBlob.includes(t)) score += 4;
        if (enBlob.includes(t)) score += 4;
        if (vocabBlob.includes(t)) score += 3;
      }
      return { card: c, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  if (ranked.length === 0) {
    console.log(`No match for "${q}". Capture it:\n  node bin/lv.mjs inbox "${q}"`);
    process.exit(0);
  }
  for (const r of ranked.slice(0, 5)) {
    console.log(`${r.card.id} [${r.card.pillar} | ~${r.card.stub_tokens} tok]  ${r.card.symptom_en}`);
  }
  process.exit(0);
}

if (cmd === 'pack') {
  const idx = loadIndex();
  const byId = new Map(idx.cards.map((c) => [c.id, c]));
  let evidence = '<paste failing trace / viewport / repro line>';
  const ids = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--evidence' && args[i + 1]) {
      evidence = args[++i];
    } else if (args[i].startsWith('--evidence=')) {
      evidence = args[i].slice('--evidence='.length);
    } else {
      ids.push(args[i]);
    }
  }
  if (ids.length === 0) {
    console.error('Provide at least one concept ID.');
    process.exit(1);
  }
  const missing = [];
  const stubs = [];
  for (const id of ids) {
    if (byId.has(id)) stubs.push(byId.get(id).agent_stub);
    else missing.push(id);
  }
  if (missing.length > 0) {
    console.error(`WARNING: skipped unknown concept ID(s): ${missing.join(', ')}`);
  }
  if (stubs.length === 0) process.exit(1);
  const out = [
    '# Active Review Constraints (lv-pack v1.2 — apply strictly)',
    `Evidence provided: ${evidence}`,
    '',
    stubs.join('\n\n'),
    '',
    'If any rule conflicts with repo constraints, stop and flag the trade-off instead of silently dropping it.',
  ].join('\n');
  console.log(out);
  console.error(`\n-- ~${estimateTokens(out)} tokens (${stubs.length} cards) --`);
  process.exit(0);
}

console.error(`Unknown command: ${cmd}`);
process.exit(1);
