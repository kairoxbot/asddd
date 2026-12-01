// lang: JavaScript (Node.js), file: api/github.js, target: Vercel serverless
// env vars requeridas: GH_TOKEN · GH_OWNER · GH_REPO · ADMIN_HASH
// env var opcional:    GH_TAG (default: 'builds')
//
// El token nunca sale del servidor. El cliente manda X-Admin-Key (sha256 de la
// contraseña) para autenticarse en las rutas de escritura.

export const config = {
  api: {
    bodyParser:    false,  // necesario para recibir binarios (upload)
    responseLimit: false,
  },
};

// Lee el stream de la request como Buffer
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', c => chunks.push(c));
    req.on('end',  ()  => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin',  '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,X-Admin-Key,X-Filename,X-Content-Type');
  if (req.method === 'OPTIONS') return res.status(204).end();

  const GH_TOKEN   = process.env.GH_TOKEN;
  const GH_OWNER   = process.env.GH_OWNER;
  const GH_REPO    = process.env.GH_REPO;
  const GH_TAG     = process.env.GH_TAG     || 'builds';
  const ADMIN_HASH = process.env.ADMIN_HASH; // sha256 de la contraseña admin

  if (!GH_TOKEN || !GH_OWNER || !GH_REPO) {
    return res.status(500).json({ error: 'Server config missing (GH_TOKEN, GH_OWNER, GH_REPO)' });
  }

  const action = req.query.action;

  // Rutas de solo lectura — no requieren auth
  const READ_ONLY = new Set(['getRelease', 'readIndex']);

  // Verificar X-Admin-Key en rutas de escritura
  if (!READ_ONLY.has(action) && ADMIN_HASH) {
    const clientKey = (req.headers['x-admin-key'] || '').toLowerCase();
    if (clientKey !== ADMIN_HASH.toLowerCase()) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
  }

  const GH_API = 'https://api.github.com';
  const GH_UPL = 'https://uploads.github.com';

  const ghHeaders = {
    'Authorization': `token ${GH_TOKEN}`,
    'Accept':        'application/vnd.github+json',
    'User-Agent':    'exagonal-space-api',
  };

  async function ghFetch(path, method = 'GET', body = null) {
    const opts = { method, headers: { ...ghHeaders } };
    if (body) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    const r    = await fetch(`${GH_API}/repos/${GH_OWNER}/${GH_REPO}${path}`, opts);
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.message || `GitHub ${r.status}`);
    return data;
  }

  try {

    // ── GET RELEASE ─────────────────────────────────────────────────────
    if (action === 'getRelease') {
      let release;
      try {
        release = await ghFetch(`/releases/tags/${GH_TAG}`);
      } catch {
        release = await ghFetch('/releases', 'POST', {
          tag_name:   GH_TAG,
          name:       'Builds',
          body:       'Archivos de descarga — exagonal.space',
          draft:      false,
          prerelease: false,
        });
      }
      return res.status(200).json(release);
    }

    // ── UPLOAD ASSET ─────────────────────────────────────────────────────
    // El archivo llega como cuerpo binario crudo.
    // Headers: X-Filename (encoded), X-Content-Type
    if (action === 'upload') {
      const { releaseId } = req.query;
      if (!releaseId) return res.status(400).json({ error: 'Missing releaseId' });

      const rawFilename   = req.headers['x-filename']     || 'upload';
      const contentType   = req.headers['x-content-type'] || 'application/octet-stream';
      const filename      = decodeURIComponent(rawFilename).replace(/[^a-zA-Z0-9._-]/g, '_');

      const rawBody   = await readBody(req);
      const uploadUrl = `${GH_UPL}/repos/${GH_OWNER}/${GH_REPO}/releases/${releaseId}/assets?name=${encodeURIComponent(filename)}`;

      const r = await fetch(uploadUrl, {
        method:  'POST',
        headers: {
          ...ghHeaders,
          'Content-Type':   contentType,
          'Content-Length': String(rawBody.length),
        },
        body: rawBody,
      });

      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.message || `Upload ${r.status}`);
      return res.status(200).json(data);
    }

    // ── READ INDEX ───────────────────────────────────────────────────────
    if (action === 'readIndex') {
      const data = await ghFetch('/contents/index.html');
      return res.status(200).json(data);
    }

    // ── UPDATE INDEX ─────────────────────────────────────────────────────
    // Body JSON: { message, content (base64), sha }
    if (action === 'updateIndex') {
      const rawBody = await readBody(req);
      const body    = JSON.parse(rawBody.toString('utf8'));
      const data    = await ghFetch('/contents/index.html', 'PUT', body);
      return res.status(200).json(data);
    }

    // ── DELETE ASSET ─────────────────────────────────────────────────────
    if (action === 'deleteAsset') {
      const { assetId } = req.query;
      if (!assetId) return res.status(400).json({ error: 'Missing assetId' });

      const r = await fetch(`${GH_API}/repos/${GH_OWNER}/${GH_REPO}/releases/assets/${assetId}`, {
        method:  'DELETE',
        headers: ghHeaders,
      });
      if (!r.ok && r.status !== 404) throw new Error(`Delete ${r.status}`);
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ error: `Unknown action: ${action}` });

  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
