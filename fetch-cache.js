const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFile } = require('child_process');
const base = 'C:/Users/sonow/.gemini/antigravity/scratch/eduflow-saas';
const lock = JSON.parse(fs.readFileSync(base + '/web/composer.lock', 'utf8'));
const pkgs = lock.packages;
const cache = base + '/composer-cache/files';
let i = 0, done = 0, fail = 0;
function directUrl(u) {
  const m = u.match(/^https:\/\/api\.github\.com\/repos\/([^/]+\/[^/]+)\/zipball\/(.+)$/);
  return m ? 'https://codeload.github.com/' + m[1] + '/legacy.zip/' + m[2] : u;
}
function next() {
  if (i >= pkgs.length) return Promise.resolve();
  const p = pkgs[i++];
  const hash = crypto.createHash('sha1').update(p.dist.url).digest('hex');
  const dir = path.join(cache, p.name);
  const out = path.join(dir, hash + '.zip');
  if (fs.existsSync(out) && fs.statSync(out).size > 200) { done++; return next(); }
  fs.mkdirSync(dir, { recursive: true });
  return new Promise(res => {
    execFile('curl.exe', ['-L', '-s', '--fail', '--connect-timeout', '15', '--max-time', '60', '--retry', '1', '-o', out, directUrl(p.dist.url)], { timeout: 70000 }, err => {
      if (err || !fs.existsSync(out) || fs.statSync(out).size < 200) {
        try { fs.unlinkSync(out); } catch {}
        fail++;
        console.log('FAIL:', p.name);
      } else {
        done++;
      }
      if ((done + fail) % 15 === 0 || done + fail === pkgs.length) console.log('Progress:', done, 'ok,', fail, 'fail /', pkgs.length);
      res();
    });
  }).then(next);
}
Promise.all(Array.from({ length: 6 }, next)).then(() => { console.log('FINISHED:', done, 'ok,', fail, 'fail'); process.exit(fail ? 1 : 0); });
