#!/usr/bin/env node
/**
 * Leverage Vocabulary Workbench — v1.2 zero-dependency compiler & linter.
 * Single authoring source: concepts/*.md
 * Outputs:
 *   dist/index.json          (human bilingual search + UI data)
 *   dist/llms.txt            (EN-only stage-1 index, <=800 tokens)
 *   dist/llms/index.tsv      (EN-only grep-friendly index for shell agents)
 *   dist/llms/<pillar>.txt   (EN-only stage-2 per-pillar index, <=900 tokens)
 *   dist/agent/<id>.md       (template-resolved, stripped stubs with CHECK FIRST)
 *   dist/index.html          (self-contained editorial monochrome prototype)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const CONCEPTS_DIR = path.join(ROOT, 'concepts');
const TEMPLATE_PATH = path.join(ROOT, 'src', 'template.html');
const DIST_DIR = path.join(ROOT, 'dist');

const LIMITS = {
  llmsRootTokens: 800,
  pillarIndexTokens: 900,
  agentStubTokens: 160,
  splitFlatThreshold: 35,
};

const PILLAR_META = {
  'orchestration-context': {
    label: 'Orchestration & Context',
    scope: 'Long-horizon context rot, tool compaction, progressive index loading',
  },
  'routing-economics': {
    label: 'Routing & Economics',
    scope: 'Model routing, silent fallback degradation, effective cost per success',
  },
  'eval-trace-qa': {
    label: 'Eval, Trace & QA',
    scope: 'pass@k vs pass^k reliability gates, deterministic fixtures, trace inspection',
  },
  'ui-ux-taste': {
    label: 'UI/UX Taste & Motion',
    scope: 'Hover corridors, spring physics, empty/loading/error state completeness',
  },
  'scraping-infra': {
    label: 'Scraping & Infra',
    scope: 'Idempotent retries, dedup windows, DLQ, isolated sandbox boundaries',
  },
};

function estimateTokens(text) {
  // Approximate BPE: ~4 chars/token for English ASCII, heavier for non-ASCII / Indonesian words
  const s = text.trim();
  if (!s) return 0;
  const wsWords = s.split(/\s+/).length;
  const nonAscii = (s.match(/[^\x00-\x7F]/g) || []).length;
  return Math.ceil(Math.max(s.length / 4, wsWords * 1.25) + nonAscii * 0.4);
}

function unquote(val) {
  const s = val.trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1);
  }
  return s;
}

function parseScalar(val) {
  const s = val.trim();
  if (s === '') return '';
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1);
  }
  if (s.startsWith('[') && s.endsWith(']')) {
    const inner = s.slice(1, -1).trim();
    if (!inner) return [];
    return inner.split(',').map((item) => parseScalar(item));
  }
  if (s.startsWith('{') && s.endsWith('}')) {
    const obj = {};
    const inner = s.slice(1, -1).trim();
    // Split on commas not inside quotes
    const parts = inner.match(/(?:[^,"']|"[^"]*"|'[^']*')+/g) || [];
    for (const part of parts) {
      const idx = part.indexOf(':');
      if (idx === -1) continue;
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      obj[k] = parseScalar(v);
    }
    return obj;
  }
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  if (s === 'true') return true;
  if (s === 'false') return false;
  return s;
}

function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) throw new Error('Missing YAML frontmatter delimiters (---)');
  const [, yamlText, body] = match;
  const lines = yamlText.split(/\r?\n/);
  const data = {};

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim() || line.trim().startsWith('#')) {
      i++;
      continue;
    }
    const topMatch = line.match(/^([A-Za-z0-9_]+):(.*)$/);
    if (!topMatch) throw new Error(`Invalid YAML line: "${line}"`);
    const key = topMatch[1];
    const rest = topMatch[2].replace(/\s+#.*$/, '').trim();
    if (rest !== '') {
      data[key] = parseScalar(rest);
      i++;
      continue;
    }
    // Nested block (list, list of maps, or map)
    i++;
    const block = [];
    while (i < lines.length && (lines[i].startsWith('  ') || !lines[i].trim() || lines[i].trim().startsWith('#'))) {
      if (lines[i].trim() && !lines[i].trim().startsWith('#')) {
        block.push(lines[i]);
      }
      i++;
    }
    if (block.length === 0) {
      data[key] = [];
    } else if (block[0].trim().startsWith('- ')) {
      const arr = [];
      let j = 0;
      while (j < block.length) {
        const trimmed = block[j].trim();
        if (!trimmed.startsWith('- ')) break;
        const itemRest = trimmed.slice(2).trim();
        const objMatch = itemRest.match(/^([A-Za-z0-9_]+):(.*)$/);
        if (objMatch && !itemRest.startsWith('"') && !itemRest.startsWith("'")) {
          const obj = {};
          obj[objMatch[1]] = parseScalar(objMatch[2]);
          j++;
          while (j < block.length && !block[j].trim().startsWith('- ')) {
            const sub = block[j].trim().match(/^([A-Za-z0-9_]+):(.*)$/);
            if (sub) obj[sub[1]] = parseScalar(sub[2]);
            j++;
          }
          arr.push(obj);
        } else {
          arr.push(parseScalar(itemRest));
          j++;
        }
      }
      data[key] = arr;
    } else {
      const map = {};
      for (const bLine of block) {
        const m = bLine.trim().match(/^([A-Za-z0-9_]+):(.*)$/);
        if (!m) throw new Error(`Invalid nested YAML line under "${key}": "${bLine}"`);
        map[m[1]] = parseScalar(m[2]);
      }
      data[key] = map;
    }
  }
  return { data, body: body.trim() };
}

function parseSections(body) {
  const titleMatch = body.match(/^#\s+(.+)$/m);
  const title = titleMatch ? titleMatch[1].trim() : '';
  const withoutTitle = body.replace(/^#\s+.+\r?\n?/, '').trim();
  const parts = withoutTitle.split(/\r?\n##\s+/);
  const summary = parts[0].startsWith('## ') ? '' : parts[0].trim();
  const sections = {};
  const startIdx = parts[0].startsWith('## ') ? 0 : 1;
  for (let i = startIdx; i < parts.length; i++) {
    const chunk = i === 0 && parts[0].startsWith('## ') ? parts[0].slice(3) : parts[i];
    const nl = chunk.indexOf('\n');
    if (nl === -1) {
      sections[chunk.trim()] = '';
    } else {
      sections[chunk.slice(0, nl).trim()] = chunk.slice(nl + 1).trim();
    }
  }
  return { title, summary, sections };
}

function getParamDefault(val) {
  if (val && typeof val === 'object' && 'default' in val) return val.default;
  return val;
}

function interpolate(text, params, usedKeys) {
  return String(text).replace(/\{\{params\.([A-Za-z0-9_]+)\}\}/g, (_, key) => {
    if (!(key in params)) {
      throw new Error(`Unknown template reference {{params.${key}}}`);
    }
    usedKeys.add(key);
    return String(getParamDefault(params[key]));
  });
}

function assertNoTemplates(text, label) {
  const left = text.match(/\{\{[^}]+\}\}/g);
  if (left) {
    throw new Error(`Unresolved template(s) in ${label}: ${left.join(', ')}`);
  }
}

function parseBullets(md) {
  return md
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.startsWith('- '))
    .map((l) => l.slice(2).trim());
}

function buildAgentStub(card) {
  const note = card.params_note ? ` (${card.params_note})` : '';
  const lines = [
    `## [${card.id}] ${card.title} (${card.pillar} | ${card.verify_type})`,
    `- CHECK FIRST: ${card.disprove_first}`,
    `- MUST: ${card.agent_must}${note}`,
    `- MUST NOT: ${card.agent_must_not}`,
    `- VERIFY: ${card.agent_verify}`,
  ];
  return lines.join('\n');
}

function main() {
  if (!fs.existsSync(CONCEPTS_DIR)) {
    throw new Error(`Missing concepts directory: ${CONCEPTS_DIR}`);
  }
  const files = fs
    .readdirSync(CONCEPTS_DIR)
    .filter((f) => f.endsWith('.md'))
    .sort();
  if (files.length === 0) throw new Error('No concept markdown files found.');

  const errors = [];
  const cards = [];
  const seenIds = new Set();

  for (const file of files) {
    const filePath = path.join(CONCEPTS_DIR, file);
    const raw = fs.readFileSync(filePath, 'utf8');
    try {
      const { data, body } = parseFrontmatter(raw);
      const required = [
        'id',
        'pillar',
        'status',
        'verify_type',
        'general_vocab',
        'technical_vocab',
        'symptom_en',
        'symptom_aliases',
        'disprove_first',
        'agent_must',
        'agent_must_not',
        'agent_verify',
        'params_note',
      ];
      for (const req of required) {
        if (data[req] === undefined || data[req] === '') {
          throw new Error(`Missing required field "${req}"`);
        }
      }
      if ('severity' in data) {
        throw new Error('Forbidden field "severity" in concept YAML (context-dependent; pass at pack time instead)');
      }
      if (!PILLAR_META[data.pillar]) {
        throw new Error(`Unknown pillar "${data.pillar}"`);
      }
      if (!['draft', 'proven', 'deprecated'].includes(data.status)) {
        throw new Error(`Invalid status "${data.status}"`);
      }
      if (!['deterministic', 'trace', 'perceptual'].includes(data.verify_type)) {
        throw new Error(`Invalid verify_type "${data.verify_type}"`);
      }
      if (seenIds.has(data.id)) {
        throw new Error(`Duplicate id "${data.id}"`);
      }
      seenIds.add(data.id);
      if (path.basename(file, '.md') !== data.id) {
        throw new Error(`Filename "${file}" does not match id "${data.id}"`);
      }

      const params = data.params && typeof data.params === 'object' ? data.params : {};
      const usedKeys = new Set();
      const { title, summary, sections } = parseSections(body);
      if (!title) throw new Error('Missing "# Title" heading');

      const rawPrompt = unquote(sections['Prompt Koreksi'] || '');
      const promptResolved = interpolate(rawPrompt, params, usedKeys);
      const agentMust = interpolate(data.agent_must, params, usedKeys);
      const agentMustNot = interpolate(data.agent_must_not, params, usedKeys);
      const agentVerify = interpolate(data.agent_verify, params, usedKeys);
      const bodyResolved = interpolate(body, params, usedKeys);

      // Dead-param linter
      for (const key of Object.keys(params)) {
        if (!usedKeys.has(key)) {
          throw new Error(`Unused param "${key}" (not referenced in body, Prompt Koreksi, or agent_* fields)`);
        }
      }

      assertNoTemplates(promptResolved, `${file}:Prompt Koreksi`);
      assertNoTemplates(agentMust, `${file}:agent_must`);
      assertNoTemplates(agentMustNot, `${file}:agent_must_not`);
      assertNoTemplates(agentVerify, `${file}:agent_verify`);
      assertNoTemplates(bodyResolved, `${file}:body`);

      // Extract Normal vs Failure Mode
      const nfBullets = parseBullets(sections['Normal vs Failure Mode'] || '');
      let failureMode = '';
      let normalMode = '';
      for (const b of nfBullets) {
        if (/^\*\*Failure:?\*\*/i.test(b)) failureMode = b.replace(/^\*\*Failure:?\*\*\s*/i, '');
        if (/^\*\*Normal:?\*\*/i.test(b)) normalMode = b.replace(/^\*\*Normal:?\*\*\s*/i, '');
      }

      const card = {
        id: data.id,
        pillar: data.pillar,
        pillar_label: PILLAR_META[data.pillar].label,
        status: data.status,
        verify_type: data.verify_type,
        title,
        summary,
        general_vocab: data.general_vocab || [],
        technical_vocab: data.technical_vocab || [],
        context_nouns: data.context_nouns || [],
        symptom_en: data.symptom_en,
        symptom_aliases: data.symptom_aliases || [],
        disprove_first: data.disprove_first,
        contrast_with: data.contrast_with || [],
        related: data.related || [],
        params,
        params_note: data.params_note,
        visual: data.visual || 'none',
        evidence: data.evidence || [],
        failure_mode: failureMode,
        normal_mode: normalMode,
        when_not_to_use: parseBullets(sections['When Not To Use'] || ''),
        verify_checks: parseBullets(sections['Verify'] || ''),
        prompt_koreksi: promptResolved,
        agent_must: agentMust,
        agent_must_not: agentMustNot,
        agent_verify: agentVerify,
      };
      card.agent_stub = buildAgentStub(card);
      card.raw_tokens = estimateTokens(raw);
      card.stub_tokens = estimateTokens(card.agent_stub);
      if (card.stub_tokens > LIMITS.agentStubTokens) {
        throw new Error(`Agent stub exceeds ${LIMITS.agentStubTokens} token cap (${card.stub_tokens})`);
      }
      cards.push(card);
    } catch (err) {
      errors.push(`[${file}] ${err.message}`);
    }
  }

  if (errors.length > 0) {
    console.error('BUILD FAILED:\n' + errors.map((e) => '  - ' + e).join('\n'));
    process.exit(1);
  }

  // Ensure output dirs
  fs.mkdirSync(path.join(DIST_DIR, 'agent'), { recursive: true });
  fs.mkdirSync(path.join(DIST_DIR, 'llms'), { recursive: true });

  // Write dist/agent/<id>.md
  for (const card of cards) {
    const out = path.join(DIST_DIR, 'agent', `${card.id}.md`);
    fs.writeFileSync(out, card.agent_stub + '\n', 'utf8');
  }

  // Write EN-only per-pillar indexes dist/llms/<pillar>.txt
  const pillarGroups = {};
  for (const pillar of Object.keys(PILLAR_META)) {
    pillarGroups[pillar] = cards.filter((c) => c.pillar === pillar);
    const lines = [
      `# ${PILLAR_META[pillar].label} (${pillar})`,
      `> ${PILLAR_META[pillar].scope}. Read only matching dist/agent/<id>.md stubs.`,
      '',
      ...pillarGroups[pillar].map(
        (c) => `- ${c.id} [${c.verify_type}] | ${c.symptom_en} -> dist/agent/${c.id}.md`
      ),
    ];
    const txt = lines.join('\n') + '\n';
    const tok = estimateTokens(txt);
    if (tok > LIMITS.pillarIndexTokens) {
      throw new Error(`Pillar index ${pillar}.txt exceeds ${LIMITS.pillarIndexTokens} tokens (${tok})`);
    }
    fs.writeFileSync(path.join(DIST_DIR, 'llms', `${pillar}.txt`), txt, 'utf8');
  }

  // Write EN-only root dist/llms.txt
  const useTwoStage = cards.length > LIMITS.splitFlatThreshold;
  const llmsLines = [
    '# Leverage Vocabulary Index (v1.2 | EN-only agent routing)',
    '> Read ONLY 1-3 matching dist/agent/<id>.md stubs. Always execute CHECK FIRST before applying fixes.',
    '',
    '## Pillars',
    ...Object.entries(PILLAR_META).map(
      ([k, v]) => `- ${k}: ${v.scope} (${pillarGroups[k].length} ${pillarGroups[k].length === 1 ? 'card' : 'cards'} -> dist/llms/${k}.txt)`
    ),
    '',
  ];
  if (!useTwoStage) {
    llmsLines.push('## Concepts (Flat — split activates above 35 cards)');
    for (const c of cards) {
      llmsLines.push(`- ${c.id} [${c.pillar}|${c.verify_type}] | ${c.symptom_en} -> dist/agent/${c.id}.md`);
    }
  } else {
    llmsLines.push('## Routing');
    llmsLines.push('Open the matching dist/llms/<pillar>.txt first, then load <=3 dist/agent/<id>.md stubs.');
  }
  const llmsTxt = llmsLines.join('\n') + '\n';
  const llmsTokens = estimateTokens(llmsTxt);
  if (llmsTokens > LIMITS.llmsRootTokens) {
    throw new Error(`dist/llms.txt exceeds ${LIMITS.llmsRootTokens} tokens (${llmsTokens})`);
  }
  fs.writeFileSync(path.join(DIST_DIR, 'llms.txt'), llmsTxt, 'utf8');

  // Write dist/llms/index.tsv (for 1-call shell grep lookup)
  const tsvLines = [
    'id\tpillar\tstatus\tverify_type\tsymptom_en\tfile',
    ...cards.map(
      (c) => `${c.id}\t${c.pillar}\t${c.status}\t${c.verify_type}\t${c.symptom_en}\tdist/agent/${c.id}.md`
    ),
  ];
  fs.writeFileSync(path.join(DIST_DIR, 'llms', 'index.tsv'), tsvLines.join('\n') + '\n', 'utf8');

  // Write dist/index.json (human bilingual ⌘K + UI)
  const indexPayload = {
    version: '1.2',
    generated_at: new Date().toISOString(),
    repo_slug: 'basbuss0x/leverage-vocab',
    pillars: PILLAR_META,
    llms_txt: llmsTxt.trim(),
    stats: {
      total_cards: cards.length,
      llms_tokens: llmsTokens,
      avg_raw_tokens: Math.round(cards.reduce((a, c) => a + c.raw_tokens, 0) / cards.length),
      avg_stub_tokens: Math.round(cards.reduce((a, c) => a + c.stub_tokens, 0) / cards.length),
      routing_mode: useTwoStage ? 'two-stage' : 'flat',
    },
    cards,
  };
  fs.writeFileSync(path.join(DIST_DIR, 'index.json'), JSON.stringify(indexPayload, null, 2) + '\n', 'utf8');

  // Build self-contained dist/index.html if template exists
  if (fs.existsSync(TEMPLATE_PATH)) {
    const tpl = fs.readFileSync(TEMPLATE_PATH, 'utf8');
    const safeJson = JSON.stringify(indexPayload).replace(/</g, '\\u003c');
    const html = tpl.replace('/*__LV_DATA__*/null', safeJson);
    fs.writeFileSync(path.join(DIST_DIR, 'index.html'), html, 'utf8');
  }

  console.log(`Built ${cards.length} concepts (v1.2):`);
  console.log(`  dist/llms.txt        ~${llmsTokens} tok (cap: ${LIMITS.llmsRootTokens}, mode: ${indexPayload.stats.routing_mode})`);
  console.log(`  avg raw source       ~${indexPayload.stats.avg_raw_tokens} tok/card`);
  console.log(`  avg compiled stub    ~${indexPayload.stats.avg_stub_tokens} tok/card (3-card pack ≈ ~${indexPayload.stats.avg_stub_tokens * 3} tok)`);
  console.log(`  compression ratio    ${((1 - indexPayload.stats.avg_stub_tokens / indexPayload.stats.avg_raw_tokens) * 100).toFixed(0)}% smaller for agents`);
  for (const c of cards) {
    console.log(`    - ${c.id.padEnd(28)} raw:~${String(c.raw_tokens).padStart(3)}  stub:~${String(c.stub_tokens).padStart(3)} tok  [${c.status}/${c.verify_type}]`);
  }
}

main();
