const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ico': 'image/x-icon',
};

function sendJSON(res, data, code = 200) {
  const body = Buffer.from(JSON.stringify(data));
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function inside(root, target) {
  const rel = path.relative(root, target);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

// 本地静态文件服务，支持 Range 请求（音频拖动进度必需）
function serveFile(req, res, filePath, root) {
  const resolved = path.resolve(filePath);
  if (!inside(root, resolved)) {
    res.writeHead(403);
    res.end('forbidden');
    return;
  }
  let stat;
  try {
    stat = fs.statSync(resolved);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('not found');
    return;
  }
  if (stat.isDirectory()) {
    res.writeHead(404);
    res.end('not found');
    return;
  }

  const type = MIME[path.extname(resolved).toLowerCase()] || 'application/octet-stream';
  const range = req.headers.range;
  const match = range && /^bytes=(\d*)-(\d*)$/.exec(range.trim());

  if (match) {
    let start = match[1] === '' ? null : Number(match[1]);
    let end = match[2] === '' ? null : Number(match[2]);
    if (start === null && end !== null) {
      start = Math.max(0, stat.size - end);
      end = stat.size - 1;
    } else {
      if (start === null) start = 0;
      if (end === null) end = stat.size - 1;
    }
    end = Math.min(end, stat.size - 1);
    if (start > end || start >= stat.size) {
      res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` });
      res.end();
      return;
    }
    res.writeHead(206, {
      'Content-Type': type,
      'Content-Length': end - start + 1,
      'Content-Range': `bytes ${start}-${end}/${stat.size}`,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'no-cache',
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(resolved, { start, end }).pipe(res);
    return;
  }

  res.writeHead(200, {
    'Content-Type': type,
    'Content-Length': stat.size,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-cache',
  });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(resolved).pipe(res);
}

function scanCharacters(root) {
  const chars = [];
  let dirs = [];
  try {
    dirs = fs.readdirSync(root, { withFileTypes: true });
  } catch {
    return chars;
  }
  for (const d of dirs) {
    if (!d.isDirectory()) continue;
    const metaPath = path.join(root, d.name, 'meta.json');
    try {
      const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      const daily = (meta.lines || []).filter((l) => l.category === '日常语音').length;
      const battle = (meta.lines || []).filter((l) => l.category === '战斗语音').length;
      chars.push({
        id: meta.id || d.name,
        name: meta.name || d.name,
        quality: meta.quality ?? null,
        avatar: meta.avatar || '头像.png',
        daily,
        battle,
      });
    } catch {
      // 忽略不完整的角色目录
    }
  }
  return chars;
}

function createServer({ appDir, getVoicesRoot }) {
  return http.createServer((req, res) => {
    try {
      const url = new URL(req.url, 'http://127.0.0.1');
      let pathname;
      try {
        pathname = decodeURIComponent(url.pathname);
      } catch {
        res.writeHead(400);
        res.end('bad request');
        return;
      }
      const root = getVoicesRoot();

      if (pathname === '/api/manifest') {
        const manifestPath = path.join(root, 'manifest.json');
        try {
          const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
          sendJSON(res, { root, characters: manifest.characters || [] });
        } catch {
          sendJSON(res, { root, characters: scanCharacters(root) });
        }
        return;
      }

      if (pathname === '/api/meta') {
        const folder = url.searchParams.get('folder') || '';
        if (!folder || folder.includes('..') || /[\\/]/.test(folder)) {
          sendJSON(res, { error: 'bad folder' }, 400);
          return;
        }
        try {
          const meta = JSON.parse(fs.readFileSync(path.join(root, folder, 'meta.json'), 'utf8'));
          sendJSON(res, meta);
        } catch {
          sendJSON(res, { error: 'not found' }, 404);
        }
        return;
      }

      if (pathname.startsWith('/voices/')) {
        const rel = pathname.slice('/voices/'.length);
        serveFile(req, res, path.join(root, rel), root);
        return;
      }

      const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      serveFile(req, res, path.join(appDir, rel), appDir);
    } catch (e) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('server error');
    }
  });
}

module.exports = { createServer };
