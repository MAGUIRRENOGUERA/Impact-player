// Impact Player · form handler (Cloudflare Pages Function, POST /submit)
// Accepts the site's FormData forms and the old JSON body { email }.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });

async function readBody(request) {
  const type = request.headers.get('content-type') || '';
  if (type.includes('application/json')) return await request.json();
  const fd = await request.formData();
  const out = {};
  for (const [k, v] of fd.entries()) if (typeof v === 'string') out[k] = v;
  return out;
}

async function send(env, payload) {
  return fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
}

export async function onRequestPost({ request, env }) {
  try {
    const data = await readBody(request);
    const email = (data.email || '').trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'Invalid email' }, 400);

    const labels = { name: 'Name', email: 'Email', organisation: 'Organisation', profile: 'Profile', message: 'Message', page: 'Page' };
    const rows = Object.keys(labels)
      .filter((k) => data[k])
      .map((k) => `<tr><td style="padding:4px 12px 4px 0;color:#666;vertical-align:top;">${labels[k]}</td><td style="padding:4px 0;">${esc(data[k]).replace(/\n/g, '<br>')}</td></tr>`)
      .join('');

    const team = await send(env, {
      from: 'Impact Player <hi@impact-player.com>',
      to: ['Agelabert@envoltaenergia.com', 'maguirre@envoltaenergia.com'],
      reply_to: email,
      subject: `Impact Player — New contact${data.profile ? ' (' + data.profile + ')' : ''}`,
      html: `<div style="font-family:sans-serif;color:#121918;"><p>New contact from impact-player.com:</p><table style="border-collapse:collapse;font-size:14px;">${rows}</table></div>`
    });
    if (!team.ok) console.error('Team email error:', await team.text());

    const conf = await send(env, {
      from: 'Impact Player <hi@impact-player.com>',
      to: email,
      subject: "Thanks for getting in touch — Impact Player",
      html: `<p style="font-family:sans-serif;color:#121918;line-height:1.7;">Hi${data.name ? ' ' + esc(data.name.split(' ')[0]) : ''},<br><br>Thank you for your interest in <strong>Impact Player</strong>.<br>We'll be in touch soon.<br><br>— The Impact Player Team<br><span style="color:#888;font-size:12px;">impact-player.com · Barcelona</span></p>`
    });
    if (!conf.ok) console.error('Confirmation email error:', await conf.text());

    return json({ ok: true });
  } catch (e) {
    console.error(e);
    return json({ error: 'Server error' }, 500);
  }
}
