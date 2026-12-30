#!/usr/bin/env node
// Source inventory. Run with Node from any directory. No build or browser required.
// Usage: node scripts/index_reader_ui.cjs [--ref revision] [--output path]
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {execFileSync} = require('node:child_process');

function loadParser() {
  try {
    return require('acorn');
  } catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND') throw error;
  }
  // Node ships Acorn. Use it when the project has no separately installed copy.
  const bundled = process.binding('natives')['internal/deps/acorn/acorn/dist/acorn'];
  if (!bundled) throw new Error('No Acorn parser found. Run with Node that ships Acorn, or install Acorn.');
  const exports = {};
  vm.runInNewContext(bundled, {exports, module: {exports}}, {filename: 'node-bundled-acorn.js'});
  return exports;
}

const acorn = loadParser();
const root = path.resolve(__dirname, '..');
const options = new Map();
for (let index = 2; index < process.argv.length; index += 2) {
  const [flag, value] = process.argv.slice(index, index + 2);
  if (!['--ref', '--output'].includes(flag) || !value || value.startsWith('--') || options.has(flag)) {
    throw new Error('Usage: node scripts/index_reader_ui.cjs [--ref revision] [--output path]');
  }
  options.set(flag, value);
}
const output = options.has('--output') ? path.resolve(options.get('--output')) : path.join(root, 'dist/editorial/ui.tsv');
const git = args => execFileSync('git', args, {cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024});
const revision = options.has('--ref') ? git(['rev-parse', '--verify', '--end-of-options', options.get('--ref') + '^{tree}']).trim() : '';
const rows = [];
const seen = new Set();
const counts = new Map();
const candidateStatus = '候选 · 未审';
const outputStatus = '有输出入口 · 未审';
const referenceStatus = '动态引用 · 未审';
const textAttributes = new Set(['aria-label', 'aria-description', 'aria-valuetext', 'aria-roledescription',
  'alt', 'title', 'placeholder', 'label', 'data-label', 'data-caption', 'data-credit', 'content']);
const accessibility = name => name.startsWith('aria-') || name === 'alt';
const han = /\p{Script=Han}/u;
const compact = value => value.replace(/[\t\r\n ]+/gu, ' ').trim();
const entities = {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0'};
const decode = value => value.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (entity, key) => {
  if (key[0] !== '#') return entities[key.toLowerCase()];
  const hex = key[1].toLowerCase() === 'x';
  const code = Number.parseInt(key.slice(hex ? 2 : 1), hex ? 16 : 10);
  return code <= 0x10ffff ? String.fromCodePoint(code) : entity;
});
const blank = value => value.replace(/[^\r\n]/g, ' ');
const lineAt = (source, offset) => 1 + (source.slice(0, offset).match(/\n/g) || []).length;

function inventory(file, source) {
  return (offset, context, category, value, status) => {
    value = compact(value);
    if (!value) return;
    // The same output site can be shared by the ordinary and mobile builds.
    const signature = JSON.stringify([file, offset, category, value]);
    if (seen.has(signature)) return;
    seen.add(signature);
    const base = file + '#' + context;
    const number = (counts.get(base) || 0) + 1;
    counts.set(base, number);
    rows.push([base + '/' + number, category, file + ':' + lineAt(source, offset), value, status]);
  };
}

function walkDirectory(directory) {
  return fs.readdirSync(path.join(root, directory), {withFileTypes: true}).flatMap(entry => {
    const file = path.posix.join(directory, entry.name);
    return entry.isDirectory() ? walkDirectory(file) : entry.isFile() ? [file] : [];
  });
}

const tagPattern = /<!--[\s\S]*?-->|<![^>]*>|<\?[^>]*\?>|<\/?[a-z][\w:-]*(?:"[^"]*"|'[^']*'|[^"'<>])*?>|[^<]+|</gi;
const attributePattern = /([^\s="'<>/`]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
const voidElements = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
const noTextElements = new Set(['script', 'style', 'path', 'circle', 'polygon', 'polyline', 'line', 'rect',
  'ellipse', 'stop', 'use', 'symbol', 'defs', 'clippath', 'mask', 'metadata', 'filter']);
const keyAttributes = ['data-mode', 'data-story', 'data-mobile-view', 'data-open', 'data-flow',
  'data-scope', 'data-view', 'data-theme', 'data-appearance', 'data-map-scale', 'data-section-scale'];

function inspectMarkup(markup, base, add, {mapOffset, javascript, stylesheet, attributesOnly} = {}) {
  const frames = [];
  const category = base ? '运行期模板' : '页面文字';
  const offsetAt = mapOffset || (offset => offset);
  const context = () => [base, ...frames.map(frame => frame.anchor)].filter(Boolean).slice(-4).join('/');
  // Embedded code is scanned separately. Masking preserves source offsets.
  const masked = markup.replace(/\/\* @include(?:-line)? [^*\s]+ \*\//g, blank)
    .replace(/<(script|style)(?:\s[^<>]*?)?>([\s\S]*?)<\/\1>/gi, (all, tag, body, start) => {
    const offset = start + all.indexOf('>') + 1;
    if (tag.toLowerCase() === 'script') javascript?.(body, offsetAt(offset));
    else stylesheet?.(body, offsetAt(offset));
    return all.slice(0, offset - start) + blank(body) + all.slice(offset - start + body.length);
  });
  for (const match of masked.matchAll(tagPattern)) {
    const token = match[0];
    if (token.startsWith('<!') || token.startsWith('<?')) continue;
    const name = /^<\/?([a-z][\w:-]*)/i.exec(token);
    if (!name) {
      if (attributesOnly || frames.some(frame => noTextElements.has(frame.tag)) || !/[\p{L}\p{N}]/u.test(token)) continue;
      const rendered = decode(token);
      add(offsetAt(match.index + token.search(/\S/u)), context() + '/text', category, rendered,
        /^\s*⟦[^⟦⟧]+⟧\s*$/u.test(rendered) ? referenceStatus : outputStatus);
      continue;
    }
    const tag = name[1].toLowerCase();
    if (token.startsWith('</')) {
      const index = frames.findLastIndex(frame => frame.tag === tag);
      if (index >= 0) frames.length = index;
      continue;
    }
    const attributes = new Map();
    for (const attr of token.slice(name[0].length, -1).matchAll(attributePattern)) {
      const key = attr[1].toLowerCase();
      const value = attr[2] ?? attr[3] ?? attr[4] ?? '';
      attributes.set(key, {value, offset: match.index + name[0].length + attr.index});
    }
    const identifier = attributes.get('id')?.value.replace(/⟦[^⟧]*⟧/g, '');
    const selector = keyAttributes.find(key => attributes.has(key));
    const className = attributes.get('class')?.value.replace(/⟦[^⟧]*⟧/g, '').split(/\s/)[0];
    const anchor = identifier ? '#' + identifier :
      selector ? tag + '[' + selector + '=' + attributes.get(selector).value + ']' :
      className ? tag + '.' + className : tag;
    frames.push({tag, anchor});
    for (const [key, {value, offset}] of attributes) {
      if (!textAttributes.has(key)) continue;
      if (key === 'content' && !['description', 'og:description', 'og:title', 'application-name', 'twitter:title',
        'twitter:description'].includes(attributes.get('name')?.value ?? attributes.get('property')?.value)) continue;
      const status = key.startsWith('data-') ? candidateStatus :
        /^⟦[^⟦⟧]+⟧$/u.test(value) ? referenceStatus : outputStatus;
      add(offsetAt(offset), context() + '/@' + key, accessibility(key) ? '无障碍' : '页面属性', decode(value), status);
    }
    if (voidElements.has(tag) || /\/\s*>$/.test(token)) frames.pop();
  }
}

function inspectCSS(source, add, offset = 0) {
  const css = source.replace(/\/\*[\s\S]*?\*\//g, blank);
  const quote = /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g;
  const withoutStrings = css.replace(quote, blank);
  for (const match of withoutStrings.matchAll(/(?:[;{])\s*(content)\s*:/g)) {
    const start = match.index + match[0].length;
    const stop = withoutStrings.slice(start).search(/[;}]/);
    if (stop < 0) continue;
    const value = css.slice(start, start + stop).trim();
    if (!/[\p{L}\p{N}]/u.test((value.match(quote) || []).join('')) && !value.startsWith('attr(')) continue;
    const selectorEnd = css.lastIndexOf('{', start);
    const selectorStart = Math.max(css.lastIndexOf('}', selectorEnd), css.lastIndexOf('{', selectorEnd - 1)) + 1;
    const selector = compact(css.slice(selectorStart, selectorEnd));
    add(offset + start, selector + '/content', '样式生成', value, outputStatus);
  }
}

const textProperties = new Map([
  ['textContent', '运行期文字'], ['innerText', '运行期文字'], ['innerHTML', '运行期模板'],
  ['outerHTML', '运行期模板'], ['placeholder', '页面属性'], ['alt', '无障碍'],
  ['title', '页面属性'], ['ariaLabel', '无障碍'], ['ariaDescription', '无障碍'], ['ariaValueText', '无障碍']
]);
const stringCalls = new Map([
  ['createTextNode', 0], ['fillText', 0], ['strokeText', 0], ['alert', 0], ['confirm', 0],
  ['modeButton', 0], ['guideSection', 1], ['saddleElement', 2], ['sourceReference', 1], ['offlineCredit', 2],
  ['setReadout', 1]
]);
const technicalProperties = new Set(['className', 'rel', 'target', 'id', 'font', 'fillStyle', 'strokeStyle',
  'lineJoin', 'lineCap', 'vertexShader', 'fragmentShader', 'transform', 'shader']);
const technicalCalls = new Set(['querySelector', 'querySelectorAll', 'createElement', 'createElementNS', 'createComment', 'closest',
  'toggleAttribute', 'hasAttribute', 'getAttribute', 'matches', 'matchMedia', 'require', 'assert', 'warn']);
const templateElement = /<\/?(?:a|article|aside|b|button|caption|dd|details|div|dl|dt|em|fieldset|figcaption|figure|form|g|h[1-6]|header|iframe|img|input|label|li|nav|ol|option|output|p|picture|section|small|span|strong|summary|svg|table|text|time|title|ul)\b/i;

const prop = node => node?.type === 'Identifier' ? node.name : node?.value ?? '';
const member = node => node?.type === 'MemberExpression' ? prop(node.property) : prop(node);
const stringValue = node => node?.type === 'Literal' && typeof node.value === 'string' ? node.value : null;

function partsFor(node, source) {
  if (typeof stringValue(node) === 'string') return [[node.value, node.start]];
  if (node.type === 'TemplateLiteral') {
    return node.quasis.flatMap((part, index) => {
      const items = [[part.value.cooked ?? part.value.raw, part.start]];
      if (node.expressions[index]) items.push(placeholder(node.expressions[index], source));
      return items;
    });
  }
  if (node.type === 'BinaryExpression' && node.operator === '+') {
    return [...partsFor(node.left, source), ...partsFor(node.right, source)];
  }
  return [placeholder(node, source)];
}

function placeholder(node, source) {
  // Unicode markers also work inside quoted attributes and do not parse as elements.
  return ['⟦' + compact(source.slice(node.start, node.end)) + '⟧', node.start];
}

function inspectJS(source, add, file, offset = 0) {
  const structured = new Set(file === 'src/connections.js' ? ['placeConnections', 'articleObservations'] : []);
  const seenExpressions = new Set();
  const covered = new Set();
  const literalCandidates = [];

  function record(node, context, category, status = outputStatus) {
    if (!node) return;
    const signature = node.start + '/' + node.end;
    if (seenExpressions.has(signature)) return;
    seenExpressions.add(signature);
    if (node.type === 'ConditionalExpression' && category === '运行期模板') {
      record(node.consequent, context + '/true', category, status);
      record(node.alternate, context + '/false', category, status);
      return;
    }
    const parts = partsFor(node, source);
    const rendered = parts.map(([value]) => value).join('');
    if (templateElement.test(rendered.replace(/⟦[^⟧]*⟧/g, ''))) {
      let end = 0;
      const offsets = parts.map(([value, begin]) => ({begin, start: end, end: end += value.length}));
      // Keep template attribute quoting intact without changing the expression
      // displayed in the inventory or shifting following source offsets.
      const escaped = new Map();
      const markup = rendered.replace(/⟦[^⟧]*⟧/g, expression => {
        const safe = expression.replace(/[<>"']/g, character => ({'<': '‹', '>': '›', '"': '＂', "'": '＇'})[character]);
        if (safe !== expression) escaped.set(safe, expression);
        return safe;
      });
      inspectMarkup(markup, context, (position, childContext, childCategory, text, childStatus) => {
        for (const [safe, expression] of escaped) text = text.replaceAll(safe, expression);
        add(position, childContext, childCategory, text, status === candidateStatus ? status : childStatus);
      }, {mapOffset(position) {
        const part = offsets.find(fragment => fragment.end > position);
        return offset + (part ? part.begin + position - part.start : node.start);
      }});
    } else if (category !== '运行期模板' || !/<[a-z][^>]*>/i.test(rendered)) {
      const value = stringValue(node);
      // Selectors, empty strings, pure icons and mutations which just copy the existing text.
      if (value !== null && !/[\p{L}\p{N}]/u.test(value)) return;
      if (value === null && node.type === 'Literal') return;
      const expression = source.slice(node.start, node.end);
      const hasCopy = han.test(expression) || !rendered.startsWith('⟦') ||
        rendered.indexOf('⟧') < rendered.length - 1;
      const reference = !hasCopy && value === null;
      add(offset + node.start, context, category,
        value ?? ((node.type === 'TemplateLiteral' || node.type === 'BinaryExpression') ? rendered : expression),
        status === outputStatus && reference ? referenceStatus : status);
    }
    const cover = child => {
      covered.add(child.start + '/' + child.end);
      if (child.type === 'TemplateLiteral') return;
      if (child.type === 'BinaryExpression' && child.operator === '+') {
        cover(child.left);
        cover(child.right);
      }
      if (child.type === 'ConditionalExpression') {
        cover(child.consequent);
        cover(child.alternate);
      }
      if (child.type === 'LogicalExpression') {
        cover(child.left);
        cover(child.right);
      }
    };
    cover(node);
  }

  function visit(node, parents, scope) {
    const parent = parents.at(-1);
    if (node.type === 'VariableDeclarator' && structured.has(prop(node.id))) return;
    if (node.type === 'VariableDeclarator' && prop(node.id)) {
      scope = scope === 'root' ? prop(node.id) || scope : scope + '/' + prop(node.id);
    } else if (node.type === 'FunctionDeclaration' && node.id) {
      scope = scope === 'root' ? node.id.name : scope + '/' + node.id.name;
    }
    if (node.type === 'AssignmentExpression' && node.left.type === 'MemberExpression') {
      const key = member(node.left);
      const category = textProperties.get(key);
      if (category) {
        const destination = compact(source.slice(node.left.start, node.left.end));
        if (destination !== compact(source.slice(node.right.start, node.right.end))) {
          record(node.right, scope + '/' + destination, category);
        }
      }
    }
    if (node.type === 'CallExpression') {
      const method = member(node.callee);
      const attribute = stringValue(node.arguments[0]);
      const call = compact(source.slice(node.callee.start, node.callee.end));
      if (method === 'setAttribute' && textAttributes.has(attribute)) {
        record(node.arguments[1], scope + '/' + call + '/@' + attribute,
          accessibility(attribute) ? '无障碍' : '页面属性', attribute.startsWith('data-') ? candidateStatus : outputStatus);
      } else if (method === 'insertAdjacentHTML') {
        record(node.arguments[1], scope + '/' + call, '运行期模板');
      } else if (stringCalls.has(method)) {
        record(node.arguments[stringCalls.get(method)], scope + '/' + call,
          method === 'fillText' || method === 'strokeText' ? '画布标注' : '运行期文字');
      } else if (['append', 'prepend', 'before', 'after', 'replaceChildren', 'appendChild'].includes(method)) {
        for (const child of node.arguments) {
          if (typeof stringValue(child) === 'string' || child.type === 'TemplateLiteral' ||
              ['ConditionalExpression', 'BinaryExpression'].includes(child.type) && han.test(source.slice(child.start, child.end))) {
            record(child, scope + '/' + call, '运行期文字');
          }
        }
      }
    }
    if ((node.type === 'TemplateLiteral' || stringValue(node) !== null) &&
        !(parent?.type === 'Property' && parent.key === node)) {
      const diagnostic = parents.some(ancestor => ancestor.type === 'ThrowStatement' ||
        ['CallExpression', 'NewExpression'].includes(ancestor.type) &&
        (['Error', 'TypeError', 'RangeError', 'SyntaxError'].includes(member(ancestor.callee)) ||
          prop(ancestor.callee.object) === 'console'));
      const implementation = parent?.type === 'AssignmentExpression' && technicalProperties.has(member(parent.left)) ||
        parent?.type === 'Property' && technicalProperties.has(prop(parent.key)) ||
        parent?.type === 'CallExpression' && technicalCalls.has(member(parent.callee));
      if (!diagnostic && !implementation) {
        const property = [...parents].reverse().find(ancestor => ancestor.type === 'Property');
        const context = property && prop(property.key) ? scope + '/' + prop(property.key) : scope;
        literalCandidates.push({node, context});
      }
    }
    for (const value of Object.values(node)) {
      if (Array.isArray(value)) {
        for (const child of value) if (child?.type) visit(child, [...parents, node], scope);
      } else if (value?.type) {
        visit(value, [...parents, node], scope);
      }
    }
  }

  for (const branch of branches(source)) {
    const ast = acorn.parse(branch, {ecmaVersion: 'latest', allowReturnOutsideFunction: true,
      allowAwaitOutsideFunction: true, sourceType: 'module'});
    visit(ast, [], 'root');
  }
  for (const {node, context} of literalCandidates) {
    if (covered.has(node.start + '/' + node.end)) continue;
    const value = stringValue(node) ?? node.quasis.map(part => part.value.cooked ?? part.value.raw).join('');
    if (/^\s*(?:precision |#version\b)/.test(value)) continue;
    if (han.test(value) || templateElement.test(value) ||
        /^(?:[A-Z][A-Za-z0-9.-]*|[©®])(?:[ /·–-]+[A-Za-z0-9©®][A-Za-z0-9.:/()-]*){1,12}$/.test(compact(value)) ||
        /^(?:°|°[NSEW]|N|NE|E|SE|S|SW|W|NW|m|km|%)$/.test(value)) {
      record(node, context + '/literal', '代码候选', candidateStatus);
    }
  }
}

function branches(source) {
  const mobileDirective = /^[ \t]*\/\* @mobile ([\s\S]*?) \*\/(?=\r?$)/gm;
  const webDirective = /^[ \t]*\/\* @web \*\/\r?\n([\s\S]*?)^[ \t]*\/\* @end-web \*\/(?=\r?$)/gm;
  if (!source.includes('/* @mobile') && !source.includes('/* @web')) return [source];
  const web = source.replace(mobileDirective, blank).replace(webDirective, (match, body) => {
    const start = match.indexOf('\n') + 1;
    return blank(match.slice(0, start)) + body + blank(match.slice(start + body.length));
  });
  const mobile = source.replace(webDirective, blank).replace(mobileDirective, (match, body) => {
    if (/^(?:include |deadlines$)/.test(body)) return blank(match);
    const start = match.indexOf('/* @mobile ') + '/* @mobile '.length;
    return blank(match.slice(0, start)) + body + blank(match.slice(start + body.length));
  });
  return [web, mobile];
}

function inspectBuildPython(source, add) {
  // AST extraction avoids comments, docs and diagnostics. These scripts emit
  // targets conditionally, so retain only HTML produced from actual string nodes.
  const parser = [
    'import ast, json, sys',
    'tree = ast.parse(sys.stdin.read())',
    'strings = [(node.lineno, node.value) for node in ast.walk(tree)',
    '           if isinstance(node, ast.Constant) and isinstance(node.value, str) and "<" in node.value]',
    'print(json.dumps(strings))'
  ].join('\n');
  const strings = JSON.parse(execFileSync('python3', ['-c', parser], {input: source, encoding: 'utf8'}));
  const lines = [0, ...Array.from(source.matchAll(/\n/g), match => match.index + 1)];
  for (const [line, value] of strings) {
    // The build assembles start tags with URLs in adjacent literals or
    // expressions. A truncated tag can still carry a complete alt or label.
    const fragment = /^<[a-z]+\b[^<>]*$/i.test(value) ? value + '">': value;
    inspectMarkup(fragment, '构建注入', add, {
      attributesOnly: true,
      mapOffset: () => lines[line - 1]
    });
  }
}

const unsupported = [];
const buildScripts = ['scripts/build.py', 'scripts/build_mobile.py'];
const sources = revision ? git(['ls-tree', '-r', '-z', '--name-only', revision, '--', 'src', ...buildScripts]).split('\0') :
  [...walkDirectory('src'), ...buildScripts];
const textSources = sources.filter(file => /\.(?:html|svg|css|js|py)$/.test(file)).sort();
for (const file of textSources) {
  const source = revision ? git(['show', revision + ':' + file]) : fs.readFileSync(path.join(root, file), 'utf8');
  const add = inventory(file, source);
  try {
    if (file.endsWith('.js')) inspectJS(source, add, file);
    else if (file.endsWith('.css')) inspectCSS(source, add);
    else if (file.endsWith('.py')) inspectBuildPython(source, add);
    else {
      for (const branch of branches(source)) {
        inspectMarkup(branch, '', add, {
          javascript: (script, offset) => inspectJS(script, add, file, offset),
          stylesheet: (css, offset) => inspectCSS(css, add, offset)
        });
      }
    }
  } catch (error) {
    unsupported.push([file, error.message]);
  }
}

const cell = value => value.replaceAll('\t', '\\t').replaceAll('\n', '\\n').replaceAll('\r', '\\r');
if (unsupported.length) {
  for (const [file, error] of unsupported) console.error(file + ': ' + error);
  process.exitCode = 1;
} else {
  fs.mkdirSync(path.dirname(output), {recursive: true});
  rows.sort((a, b) => {
    const [, aFile, aLine] = /^(.*):(\d+)$/.exec(a[2]);
    const [, bFile, bLine] = /^(.*):(\d+)$/.exec(b[2]);
    return aFile.localeCompare(bFile) || Number(aLine) - Number(bLine) || a[0].localeCompare(b[0], 'en', {numeric: true});
  });
  const heading = ['id', '类别', '来源', '原文或模板', '状态'];
  fs.writeFileSync(output, [heading, ...rows].map(row => row.map(cell).join('\t')).join('\n') + '\n');
  const tally = column => Object.fromEntries(
    [...new Set(rows.map(row => row[column]))].map(key => [key, rows.filter(row => row[column] === key).length])
  );
  console.log(JSON.stringify({sources: textSources.length, rows: rows.length, categories: tally(1), status: tally(4)}, null, 2));
}
