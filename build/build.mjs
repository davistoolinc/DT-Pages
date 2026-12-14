import fs from 'node:fs/promises';
import pth from 'node:path';
import { fileURLToPath } from 'node:url';

const root = pth.resolve(pth.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = pth.join(root, 'dist');
const buildMS = Date.now();
const startMS = performance.now();

const htmlCommRx = /<!--(?!-|>)(?:[^<-]|<(?!!--(?!>))|-(?!-!>))*?(?<!<!-)-->/g;
const excludedFolders = new Set([
	'node_modules', '.git', '.github', '.vscode', '.wrangler',
	'functions', 'workers', 'build', 'dist',
]);
const excludedFiles = new Set([
	'package.json', 'package-lock.json', 'wrangler.jsonc',
	'wrangler.toml', 'wrangler.json', 'todo', 'TODO',
	'buildOutput.json', 'ls.json',
]);
const regexBeforeKeywords = new Set([
	'return', 'throw', 'case', 'default', 'delete', 'void',
	'typeof', 'instanceof', 'in', 'of', 'new', 'else', 'do',
	'yield', 'await', 'export',
]);

function isExcludedFile(name) {
	return (
		name.startsWith('.') ||
		name.endsWith('.md') ||
		name.endsWith('.local') ||
		name.endsWith('.example') ||
		excludedFiles.has(name)
	);
}

/**
 * Strip CSS /* ... *\/ comments while preserving strings (including empty '' / "")
 * and keeping line breaks for readable line numbers.
 */
function stripCssComments(source) {
	let out = '';
	let i = 0;
	const len = source.length;

	while (i < len) {
		const ch = source[i];
		if (ch === "'" || ch === '"') {
			const quote = ch;
			out += ch;
			i++;
			while (i < len) {
				const c = source[i];
				out += c;
				i++;
				if (c === '\\' && i < len) {
					out += source[i];
					i++;
				} else if (c === quote) {
					break;
				}
			}
			continue;
		}

		if (ch === '/' && source[i + 1] === '*') {
			i += 2;
			while (i < len && !(source[i] === '*' && source[i + 1] === '/')) {
				if (source[i] === '\n') out += '\n';
				i++;
			}
			i += 2;
			continue;
		}

		out += ch;
		i++;
	}

	return out;
}

/**
 * Strip JS // and /* ... *\/ comments while preserving single/double strings,
 * nested template literals (`...${...}...`), and regex literals (/.../flags).
 */
function stripJsComments(source) {
	let out = '';
	let i = 0;
	const len = source.length;
	let canStartRegex = true;
	const templateBraceDepths = [];

	const readTemplatePart = () => {
		while (i < len) {
			const c = source[i];
			if (c === '\\' && i + 1 < len) {
				out += c + source[i + 1];
				i += 2;
				continue;
			}
			if (c === '`') {
				out += c;
				i++;
				canStartRegex = false;
				return;
			}
			if (c === '$' && source[i + 1] === '{') {
				out += '${';
				i += 2;
				templateBraceDepths.push(0);
				canStartRegex = true;
				return;
			}
			out += c;
			i++;
		}
	};

	while (i < len) {
		const ch = source[i];

		if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') {
			out += ch;
			i++;
			continue;
		}

		if (ch === '/' && source[i + 1] === '/') {
			i += 2;
			while (i < len && source[i] !== '\n' && source[i] !== '\r') {
				i++;
			}
			continue;
		}

		if (ch === '/' && source[i + 1] === '*') {
			const prevChar = out.length > 0 ? out[out.length - 1] : '';
			let hadNewline = false;
			i += 2;
			while (i < len && !(source[i] === '*' && source[i + 1] === '/')) {
				if (source[i] === '\n') {
					out += '\n';
					hadNewline = true;
				}
				i++;
			}
			i += 2;
			const nextChar = i < len ? source[i] : '';
			if (!hadNewline && /[\w$]/.test(prevChar) && /[\w$]/.test(nextChar)) {
				out += ' ';
			}
			continue;
		}

		if (ch === "'" || ch === '"') {
			const quote = ch;
			out += ch;
			i++;
			while (i < len) {
				const c = source[i];
				out += c;
				i++;
				if (c === '\\' && i < len) {
					out += source[i];
					i++;
				} else if (c === quote) {
					break;
				}
			}
			canStartRegex = false;
			continue;
		}

		if (ch === '`') {
			out += ch;
			i++;
			readTemplatePart();
			continue;
		}

		if (ch === '/' && canStartRegex) {
			out += ch;
			i++;
			let inCharClass = false;
			while (i < len) {
				const c = source[i];
				out += c;
				i++;
				if (c === '\\' && i < len) {
					out += source[i];
					i++;
				} else if (c === '[') {
					inCharClass = true;
				} else if (c === ']') {
					inCharClass = false;
				} else if (c === '/' && !inCharClass) {
					break;
				} else if (c === '\n') {
					break;
				}
			}
			while (i < len && /[a-zA-Z]/.test(source[i])) {
				out += source[i];
				i++;
			}
			canStartRegex = false;
			continue;
		}

		if (/[a-zA-Z_$]/.test(ch)) {
			let ident = '';
			while (i < len && /[\w$]/.test(source[i])) {
				ident += source[i];
				i++;
			}
			out += ident;
			canStartRegex = regexBeforeKeywords.has(ident);
			continue;
		}

		if (/\d/.test(ch) || (ch === '.' && /\d/.test(source[i + 1] || ''))) {
			while (i < len && /[\w.]/.test(source[i])) {
				out += source[i];
				i++;
			}
			canStartRegex = false;
			continue;
		}

		if (ch === '{') {
			if (templateBraceDepths.length > 0) {
				templateBraceDepths[templateBraceDepths.length - 1]++;
			}
			out += ch;
			i++;
			canStartRegex = true;
			continue;
		}

		if (ch === '}') {
			out += ch;
			i++;
			if (templateBraceDepths.length > 0) {
				const topIdx = templateBraceDepths.length - 1;
				templateBraceDepths[topIdx]--;
				if (templateBraceDepths[topIdx] < 0) {
					templateBraceDepths.pop();
					readTemplatePart();
					continue;
				}
			}
			canStartRegex = true;
			continue;
		}

		if ((ch === '+' && source[i + 1] === '+') || (ch === '-' && source[i + 1] === '-')) {
			out += source.slice(i, i + 2);
			i += 2;
			canStartRegex = false;
			continue;
		}

		out += ch;
		i++;
		canStartRegex = ch !== ')' && ch !== ']';
	}

	return out;
}

function rxSplit(s, rx) {
	return [...s.matchAll(rx)].concat({ index: s.length }).flatMap((x, i, a) => {
		const prev = a[i - 1] || { 0: '', index: 0 };
		return [
			s.slice(prev.index + prev[0].length, x.index),
			x[0] && x,
		].filter(Boolean);
	});
}

async function processHTML(oldHTML, filePath, top) {
	async function transform(x) {
		if (typeof x === 'string') return x;
		const commentText = x[0].slice(4, -3);
		if (!commentText.startsWith('${{') || !commentText.endsWith('}}')) return '';
		const includePath = pth.join(filePath, '..', commentText.slice(3, -2));
		return processHTML(await fs.readFile(includePath, 'utf8'), includePath, false);
	}
	const body = (await Promise.all(rxSplit(oldHTML, htmlCommRx).map(transform))).join('');
	return (top ? `<!-- ${buildMS} -->\n` : '') + body;
}

const stats = { stripped: 0, copied: 0 };

async function processFile(srcPath, destPath) {
	await fs.mkdir(pth.dirname(destPath), { recursive: true });
	const ext = (['mjs', 'js', 'css', 'html'].some(e => srcPath.endsWith(`.${e}.txt`))
		? srcPath.slice(0, -4)
		: srcPath)
		.split('.').at(-1).toLowerCase();

	if (!srcPath.includes('.min.') && (ext === 'html' || ext === 'css' || ext === 'js' || ext === 'mjs')) {
		const raw = (await fs.readFile(srcPath, 'utf8')).replace(/^\uFEFF/, '');
		let output;
		if (ext === 'html') {
			output = await processHTML(raw, srcPath, true);
		} else if (ext === 'css') {
			output = `/* ${buildMS} */\n${stripCssComments(raw)}`;
		} else {
			output = `/* ${buildMS} */\n${stripJsComments(raw)}`;
		}
		await fs.writeFile(destPath, output, 'utf8');
		stats.stripped++;
		return;
	}

	await fs.copyFile(srcPath, destPath);
	stats.copied++;
}

async function walk(srcDir, destDir) {
	const entries = await fs.readdir(srcDir, { withFileTypes: true });
	for (const entry of entries) {
		const name = entry.name;
		const srcPath = pth.join(srcDir, name);
		const destPath = pth.join(destDir, name);

		if (entry.isDirectory()) {
			if (excludedFolders.has(name) || name.startsWith('.')) continue;
			await walk(srcPath, destPath);
		} else if (entry.isFile()) {
			if (isExcludedFile(name)) continue;
			await processFile(srcPath, destPath);
		}
	}
}

await fs.rm(outDir, { recursive: true, force: true });
await fs.mkdir(outDir, { recursive: true });
await walk(root, outDir);

const elapsedMs = Math.round(performance.now() - startMS);
console.log(
	`Built dist/ (${stats.stripped + stats.copied} files: ${stats.stripped} stripped, ${stats.copied} copied) in ${elapsedMs}ms [build=${buildMS}]`
);
