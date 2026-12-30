export default async function handler(req, res) {
  const apiKey = process.env.TWELVEDATA_API_KEY;
  if (!apiKey) {
    return res.status(503).json({ error: 'TWELVEDATA_API_KEY not configured' });
  }

  const { mode = 'price', interval = '5min', outputsize = '120' } = req.query;
  res.setHeader('Cache-Control', 'no-store');

  try {
    let url = '';
    if (mode === 'series') {
      const allowed = new Set(['5min', '15min', '1h']);
      const safeInterval = allowed.has(interval) ? interval : '5min';
      const safeSize = Math.min(Math.max(parseInt(outputsize, 10) || 120, 40), 200);
      url = `https://api.twelvedata.com/time_series?symbol=XAU/USD&interval=${safeInterval}&outputsize=${safeSize}&apikey=${encodeURIComponent(apiKey)}`;
    } else {
      url = `https://api.twelvedata.com/price?symbol=XAU/USD&apikey=${encodeURIComponent(apiKey)}`;
    }

    const upstream = await fetch(url);
    const data = await upstream.json();
    return res.status(upstream.ok ? 200 : upstream.status).json(data);
  } catch (err) {
    return res.status(502).json({ error: 'Upstream Twelve Data error', detail: String(err) });
  }
}
