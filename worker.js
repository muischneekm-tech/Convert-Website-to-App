/**
 * Perchance Generator worker.
 * - Serves the built web app from env.ASSETS.
 * - /api/config  : tells the client which engines are available.
 * - /api/generate: real image generation.
 *     clean mode  -> Pollinations (gen.pollinations.ai, needs POLLINATIONS_API_KEY)
 *     adult mode  -> AI Horde (anonymous key, or HORDE_API_KEY for faster queue)
 * - /api/job     : polls an AI Horde job.
 */

const CLIENT_AGENT = 'perchance-generator-studio:2.0:freebuff';
const HORDE_BASE = 'https://aihorde.net/api/v2';
const HORDE_ANON_KEY = '0000000000';
const POLLINATIONS_HD = 'https://gen.pollinations.ai/image/';

// SDXL-class models that can run 1 megapixel requests.
const HORDE_MODELS = [
  'AlbedoBase XL (SDXL)',
  'AlbedoBase XL 3.1',
  'Krea2-Turbo_fp8',
  'Z-Image-Turbo',
  'Flux.1-Schnell fp8 (Compact)',
  'Anima-Turbo-v1.1',
];

const ALLOWED_SIZES = new Set([
  '512x512',
  '768x768',
  '1024x1024',
  '832x1216',
  '1216x832',
  '1024x576',
  '768x1344',
  '1344x768',
]);

const MAX_PROMPT = 900;
const MAX_NEGATIVE = 500;

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'Content-Type',
};

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });

const clampInt = (value, min, max, fallback) => {
  const n = Number.parseInt(String(value ?? ''), 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

const cleanText = (value, max) =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';

const toBase64 = (buffer) => {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
};

const hordeHeaders = (env, withJson = false) => {
  const headers = {
    apikey: env.HORDE_API_KEY || HORDE_ANON_KEY,
    'Client-Agent': CLIENT_AGENT,
  };
  if (withJson) {
    headers['Content-Type'] = 'application/json';
  }
  return headers;
};

async function generateHd(body, env) {
  const prompt = cleanText(body.prompt, MAX_PROMPT);
  const negative = cleanText(body.negative, MAX_NEGATIVE);
  const width = clampInt(body.width, 256, 2048, 1024);
  const height = clampInt(body.height, 256, 2048, 1024);
  const count = clampInt(body.count, 1, 4, 1);
  const baseSeed = clampInt(body.seed, 1, 2147483646, Math.floor(Math.random() * 2000000000));

  if (!ALLOWED_SIZES.has(`${width}x${height}`)) {
    return json({ error: 'This image size is not supported.' }, 400);
  }
  if (prompt.length < 2) {
    return json({ error: 'Type a prompt first.' }, 400);
  }

  const fullPrompt = negative ? `${prompt}, without ${negative}` : prompt;
  const images = [];

  for (let i = 0; i < count; i += 1) {
    const seed = baseSeed + i;
    const url =
      `${POLLINATIONS_HD}${encodeURIComponent(fullPrompt)}` +
      `?width=${width}&height=${height}&seed=${seed}&model=flux&nologo=true`;

    const upstream = await fetch(url, {
      headers: { Authorization: `Bearer ${env.POLLINATIONS_API_KEY}` },
    });

    if (!upstream.ok) {
      const text = await upstream.text().catch(() => '');
      let detail = '';
      try {
        detail = JSON.parse(text)?.error?.message || JSON.parse(text)?.message || '';
      } catch {
        detail = '';
      }
      const status = upstream.status === 402 || upstream.status === 401 ? 402 : 502;
      return json(
        {
          error:
            status === 402
              ? 'The HD engine has no credit left. Check the Pollinations key or use clean free mode.'
              : `The HD engine failed. ${detail || 'Try again in a moment.'}`,
        },
        status,
      );
    }

    const contentType = upstream.headers.get('content-type') || 'image/jpeg';
    if (!contentType.startsWith('image/')) {
      return json({ error: 'The HD engine did not return an image. Try again.' }, 502);
    }

    const buffer = await upstream.arrayBuffer();
    images.push({
      dataUrl: `data:${contentType.split(';')[0]};base64,${toBase64(buffer)}`,
      seed: String(seed),
      width,
      height,
      engine: 'flux',
    });
  }

  return json({ images });
}

async function startAdultJob(body, env) {
  if (body.confirmAdult !== true) {
    return json({ error: 'Adult mode needs an age confirmation.' }, 400);
  }

  const prompt = cleanText(body.prompt, MAX_PROMPT);
  const negative = cleanText(body.negative, MAX_NEGATIVE);
  const width = clampInt(body.width, 512, 1344, 1024);
  const height = clampInt(body.height, 512, 1344, 1024);
  const count = clampInt(body.count, 1, 2, 1);

  if (!ALLOWED_SIZES.has(`${width}x${height}`)) {
    return json({ error: 'This image size is not supported.' }, 400);
  }
  if (prompt.length < 2) {
    return json({ error: 'Type a prompt first.' }, 400);
  }

  const params = {
    sampler_name: 'k_euler',
    cfg_scale: 6.5,
    width,
    height,
    steps: 28,
    karras: true,
    n: count,
  };
  const seed = Number.parseInt(String(body.seed ?? ''), 10);
  if (Number.isFinite(seed) && seed > 0) {
    params.seed = String(seed);
  }

  const hordeBody = {
    prompt: negative ? `${prompt} ### ${negative}` : prompt,
    params,
    models: HORDE_MODELS,
    nsfw: true,
    censor_nsfw: false,
    trusted_workers: false,
    slow_workers: true,
    r2: false,
    shared: false,
    replacement_filter: true,
  };

  const upstream = await fetch(`${HORDE_BASE}/generate/async`, {
    method: 'POST',
    headers: hordeHeaders(env, true),
    body: JSON.stringify(hordeBody),
  });

  const text = await upstream.text();
  let data = {};
  try {
    data = JSON.parse(text);
  } catch {
    data = {};
  }

  if (!upstream.ok || !data.id) {
    const raw = data?.message || data?.error || '';
    const detail = typeof raw === 'string' ? raw : JSON.stringify(raw);
    const anonymousBusy = /anonymous/i.test(detail) && !env.HORDE_API_KEY;
    return json(
      {
        error: anonymousBusy
          ? 'The free adult queue is full right now. Anonymous requests are paused. Add a free AI Horde key (HORDE_API_KEY) in Sites -> Secrets for your own queue.'
          : `The adult queue refused the request. ${detail || 'Try a smaller size or try again later.'}`,
      },
      upstream.status >= 400 && upstream.status < 500 ? 400 : 502,
    );
  }

  return json({ jobId: data.id, engine: 'horde' });
}

async function pollJob(id, env) {
  if (!/^[0-9a-fA-F-]{8,64}$/.test(id)) {
    return json({ error: 'Bad job id.' }, 400);
  }

  const checkRes = await fetch(`${HORDE_BASE}/generate/check/${id}`, {
    headers: hordeHeaders(env),
  });
  if (!checkRes.ok) {
    return json({ error: 'The adult queue did not answer. Try again.' }, 502);
  }
  const check = await checkRes.json();

  if (check.is_possible === false || check.faulted) {
    return json({ status: 'error', error: 'No adult worker can take this request now. Try again later.' });
  }

  if (!check.finished) {
    return json({
      status: check.processing ? 'running' : 'queued',
      position: check.queue_position ?? null,
      waitTime: check.wait_time ?? null,
      workers: check.eligible_workers ?? null,
    });
  }

  const statusRes = await fetch(`${HORDE_BASE}/generate/status/${id}`, {
    headers: hordeHeaders(env),
  });
  if (!statusRes.ok) {
    return json({ error: 'The adult queue did not return the result.' }, 502);
  }
  const status = await statusRes.json();

  if (status.faulted) {
    return json({ status: 'error', error: 'The worker failed on this request. Try again.' });
  }

  const images = [];
  let censoredCount = 0;
  for (const gen of status.generations || []) {
    if (gen.censored) {
      censoredCount += 1;
      continue;
    }
    const img = String(gen.img || '');
    if (!img) {
      continue;
    }
    const dataUrl = img.startsWith('http')
      ? img
      : img.startsWith('data:')
        ? img
        : `data:image/webp;base64,${img}`;
    images.push({
      dataUrl,
      seed: String(gen.seed ?? ''),
      width: gen.gen_metadata?.[0]?.width ?? null,
      height: null,
      model: gen.model || 'AI Horde',
      engine: 'horde',
      censored: false,
    });
  }

  if (!images.length) {
    return json({
      status: 'error',
      error:
        censoredCount > 0
          ? 'The worker censored this image. Change the prompt and try again.'
          : 'The worker sent no image. Try again.',
    });
  }

  return json({ status: 'done', images, censoredCount });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS' && url.pathname.startsWith('/api/')) {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (url.pathname === '/api/config') {
      if (request.method !== 'GET') {
        return json({ error: 'Method not allowed.' }, 405);
      }
      return json({
        premium: Boolean(env.POLLINATIONS_API_KEY),
        hordeFast: Boolean(env.HORDE_API_KEY),
      });
    }

    if (url.pathname === '/api/generate') {
      if (request.method !== 'POST') {
        return json({ error: 'Method not allowed.' }, 405);
      }
      try {
        const body = await request.json();
        if (body?.adult === true) {
          return await startAdultJob(body, env);
        }
        if (!env.POLLINATIONS_API_KEY) {
          return json({ error: 'HD mode is off. Use free clean mode.' }, 400);
        }
        return await generateHd(body, env);
      } catch (error) {
        return json(
          { error: `Generation failed. ${error instanceof Error ? error.message : 'Try again.'}` },
          502,
        );
      }
    }

    if (url.pathname === '/api/job') {
      if (request.method !== 'GET') {
        return json({ error: 'Method not allowed.' }, 405);
      }
      try {
        return await pollJob(url.searchParams.get('id') || '', env);
      } catch (error) {
        return json(
          { error: `Could not read the job. ${error instanceof Error ? error.message : 'Try again.'}` },
          502,
        );
      }
    }

    const response = await env.ASSETS.fetch(request);
    const acceptsHtml = (request.headers.get('accept') || '').includes('text/html');
    if (response.status === 404 && request.method === 'GET' && acceptsHtml) {
      return env.ASSETS.fetch(new Request(new URL('/', request.url), request));
    }
    return response;
  },
};
