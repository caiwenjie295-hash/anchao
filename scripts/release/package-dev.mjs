// Node 24. ZIP32, UTF-8 names, Unix mode bits. Read tracked working copies plus offline output.
import { execFileSync } from 'node:child_process';
import { crc32, deflateRawSync } from 'node:zlib';
import { lstatSync, readFileSync, readdirSync, realpathSync, openSync, closeSync, writeSync, unlinkSync } from 'node:fs';
import { isAbsolute, relative, sep, dirname, join, basename, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = realpathSync(fileURLToPath(new URL('../../', import.meta.url)));
const [, , output, report] = process.argv;
assert(output && isAbsolute(output) && /\.zip$/i.test(output), '请指定项目外的新 ZIP 绝对路径');
const outside = path => {
  const rel = relative(root, path);
  return isAbsolute(rel) || rel.startsWith('..' + sep) || rel === '..';
};
assert(outside(realpathSync(dirname(output))), '输出目录必须在项目外');
const files = new Map();
function add(name, path) {
  assert(!name.split('/').some(s => !s || s === '..' || s.includes('\\')), name);
  if (/(^|\/)(\.git|node_modules|dist|coverage|\.cache|\.env[^/]*|\.npmrc|\.vscode|\.idea|\.DS_Store|\.vite|__pycache__|Thumbs\.db|[^/]*\.(log|pem|key|local|tsbuildinfo))(\/|$)/i.test(name)) return;
  assert(lstatSync(path).isFile() && !files.has(name), name);
  files.set(name, path);
}
const tracked = execFileSync('git', ['ls-files','-z','--cached'], { cwd: root, encoding: 'utf8', maxBuffer: 32e6 });
for (const name of tracked.split('\0').filter(Boolean)) {
  if (!name.startsWith('暗潮离线/')) add(name, join(root, name));
}
function offline(dir) {
  assert(lstatSync(join(root,dir)).isDirectory());
  for (const entry of readdirSync(join(root,dir), {withFileTypes:true})) {
    const name = dir + '/' + entry.name;
    if (entry.isDirectory()) offline(name);
    else add(name, join(root,name));
  }
}
offline('暗潮离线');
for (const name of ['暗潮离线/index.html','暗潮离线/manifest.json','package-lock.json','解压后开始.md','AGENTS.md','CLOUD_HANDOFF.md']) assert(files.has(name), name);
if (report) {
  assert(isAbsolute(report) && outside(realpathSync(report)) && /\.(md|txt|pdf)$/i.test(report));
  add('QA/' + basename(report), report);
}
assert(files.size < 65535);
const fd = openSync(output, 'wx');
let pos = 0;
const directory = [];
function write(data) {
  assert(pos + data.length < 0xffffffff, '超出 ZIP32 容量');
  for (let i = 0; i < data.length;) i += writeSync(fd, data, i, data.length - i);
  pos += data.length;
}
try {
  for (const [name, path] of files) {
    const filename = Buffer.from('暗潮-完整开发包/' + name);
    assert(filename.length < 65535);
    const data = readFileSync(path);
    const body = /\.(html|js|mjs|json|tsx?|css|md|svg|txt)$/i.test(name) ? deflateRawSync(data) : data;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50);
    local.writeUInt16LE(20,4);
    local.writeUInt16LE(0x800,6);
    local.writeUInt16LE(body === data ? 0 : 8,8);
    const date = lstatSync(path).mtime;
    local.writeUInt16LE(date.getHours()*2048 + date.getMinutes()*32 + (date.getSeconds() >> 1),10);
    local.writeUInt16LE((date.getFullYear()-1980)*512 + (date.getMonth()+1)*32 + date.getDate(),12);
    local.writeUInt32LE(crc32(data),14);
    local.writeUInt32LE(body.length,18);
    local.writeUInt32LE(data.length,22);
    local.writeUInt16LE(filename.length,26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50);
    central.writeUInt16LE(0x0314,4);
    local.copy(central,6,4);
    central.writeUInt32LE((/\.(command|sh)$/.test(name) ? 0o100755 : 0o100644)*65536,38);
    central.writeUInt32LE(pos,42);
    directory.push(central,filename);
    write(local);
    write(filename);
    write(body);
  }
  const start = pos;
  for (const chunk of directory) write(chunk);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(files.size,8);
  end.writeUInt16LE(files.size,10);
  end.writeUInt32LE(pos-start,12);
  end.writeUInt32LE(start,16);
  write(end);
} catch (error) {
  closeSync(fd);
  unlinkSync(output);
  throw error;
}
closeSync(fd);
console.log(output, files.size, 'files', pos, 'bytes');
