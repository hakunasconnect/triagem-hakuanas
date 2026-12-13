// Telas que o manual ganhou depois da v1.8.3: TOP do calendário, Minha pista, Iniciar outro TOP, painel do manual e painel /admin.
// Tudo com dados INVENTADOS e rede simulada (nenhum dado real é tocado). Uso, de dentro de docs/manual, depois de `npm run build`:
//   CHROME_PATH=... node shots-novos.mjs   &&   node otimizar.mjs
import { novoContexto, foto, nota, fim, browser, DIR } from './lib.mjs';
import { readFile } from 'node:fs/promises';
import http from 'node:http';

const { page, ctx, erros } = await novoContexto();
page.on('dialog', d => d.dismiss());
const aba = id => page.locator(`button[data-tab="${id}"]`).first().click().then(() => page.waitForTimeout(350));
const fechar = async () => { if (await page.locator('dialog[open]').count()) { const b = page.locator('#close-modal'); if (await b.count()) await b.first().click(); else await page.keyboard.press('Escape'); await page.waitForTimeout(250); } };
const passo = async (nome, fn) => { try { await fn(); } catch (e) { nota('FALHOU ' + nome + ': ' + String(e.message).split('\n')[0]); await fechar().catch(() => {}); } };

// Pistas fictícias para a janela "Minha pista" (a rota abaixo vale antes da genérica de lib.mjs).
const PISTAS = [
  { id: '33333333-3333-4333-8333-333333333333', name: 'Pista 1', place: 'Local de exemplo', top: '1845', active: true },
  { id: '44444444-4444-4444-8444-444444444444', name: 'Pista 2', place: 'Local de exemplo', top: '1845', active: true },
];
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
await ctx.route(u => u.pathname === '/api/intake', async route => {
  const req = route.request(); if (req.method() === 'OPTIONS') return route.fallback();
  const b = JSON.parse(req.postData() || '{}');
  if (b.action === 'pista_list') return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ pistas: PISTAS, mine: [], canManage: false }) });
  if (b.action === 'pista_claim') return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ pista: PISTAS[0], code: 'K7M2QX9TPA', triager: { name: 'Triador Exemplo' }, link: 'https://forms.gle/EXEMPLO?usp=pp_url&entry.0=K7M2QX9TPA' }) });
  return route.fallback();
});

await passo('manual-no-app', async () => {
  await page.evaluate(() => window.scrollTo(0, 0));
  await foto(page, '72-manual-no-app', { secao: '.manual-card', marks: [['[data-manual-open]', 1], ['[data-manual-download]', 2]] });
});

await passo('top-calendario', async () => {
  await page.setViewportSize({ width: 1280, height: 1500 });
  await aba('settings');
  await page.locator('#top-catalog').selectOption({ index: 1 });
  await page.waitForTimeout(1200);
  await foto(page, '07-top-calendario', { secao: 'section:has(#top-number)', marks: [['#top-catalog', 1], ['#top-number', 2]] });
  await page.setViewportSize({ width: 1280, height: 860 });
});

await passo('novo-top', async () => {
  await aba('settings');
  await page.locator('#new-top').click(); await page.waitForTimeout(400);
  await foto(page, '09-novo-top', { marks: [['#backup-before-new-top', 1], ['#confirm-new-top', 2], ['#start-new-top', 3, { fixo: true }]] });
  await fechar();
});

await passo('minha-pista', async () => {
  await aba('settings');
  await page.locator('#account-form input[name="email"]').fill('triador@exemplo.com'); await page.locator('#account-form input[type="password"]').fill('Senha-Exemplo-123'); await page.locator('#account-form input[type="checkbox"]').check();
  await page.locator('#account-form button[type="submit"]').click(); await page.waitForSelector('text=Conectado como', { timeout: 8000 });
  await aba('people'); await page.evaluate(() => window.scrollTo(0, 0));
  await page.locator('#my-pista').click(); await page.waitForSelector('#pista-select', { timeout: 8000 });
  await foto(page, '08-minha-pista-1', { marks: [['#pista-select', 1], ['#pista-go', 2]] });
  await page.locator('#pista-go').click(); await page.waitForSelector('#pista-link', { timeout: 8000 });
  await foto(page, '08-minha-pista-2', { marks: [['#pista-code', 1, { dx: 150 }], ['#pista-link', 2], ['#pista-copy', 3], ['#pista-wa', 4]] });
  await fechar();
});
nota('erros de JavaScript: ' + JSON.stringify(erros));

// ---- Painel /admin (desktop), banco simulado, só nomes e números inventados ----
const html = await readFile(new URL('../../dist/admin.html', import.meta.url));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); r.end(html); });
await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
const origin = 'http://127.0.0.1:' + srv.address().port;
const ago = m => new Date(Date.now() - m * 60000).toISOString();
const pessoa = (id, nome, role, n) => ({ id, email: nome.toLowerCase().replace(/ .*/, '') + '@exemplo.com', full_name: nome, role, legend_number: n, permissions: {}, must_change_password: false, created_at: ago(9000) });
const profiles = [pessoa('u-m', 'Mestre Exemplo', 'admin_master', '100001'), pessoa('u-a', 'Admin Exemplo', 'admin', '100002'), pessoa('u-t1', 'Triador Um', 'triador', '100003'), pessoa('u-t2', 'Triador Dois', 'triador', '100004'), pessoa('u-c', 'Coordenador Exemplo', 'coordenador', '100005')];
const sessoes = [], eventos = [];
profiles.slice(2).forEach((p, i) => { for (let k = 0; k < 3 + i; k++) { const t = 60 * 24 * (k % 6) + 30 * i; sessoes.push({ id: p.id + k, user_id: p.id, started_at: ago(t + 90), last_seen_at: ago(t), ended_at: ago(t) }); eventos.push({ id: eventos.length + 1, user_id: p.id, event_type: 'triage_done', occurred_at: ago(t + 30), meta: { color: ['green', 'green', 'yellow', 'red', 'black'][(k + i) % 5] } }); } });
const db = {
  profiles, usage_sessions: sessoes, usage_events: eventos,
  alert_settings: [{ id: true, evolution_url: 'https://evolution.exemplo.com', instance: 'triagem', api_key: '', notify_use: true, active: true }],
  alert_recipients: [{ id: 'r1', name: 'Coordenação (exemplo)', whatsapp: '5511999990000', active: true, created_at: ago(500) }],
  alerts: [{ id: 1, created_at: ago(35), color: 'red', participant_name: 'Fulano Exemplo', participant_phone: '(11) 90000-0000', participant_email: 'fulano@exemplo.com', reasons: ['Hipertensão', 'Medicação para pressão'], delivery: [{ ok: true }] }, { id: 2, created_at: ago(120), color: 'black', participant_name: 'Beltrano Exemplo', participant_phone: '(11) 91111-1111', participant_email: '', reasons: ['Idade > 60 associada a doença'], delivery: [{ ok: true }] }],
};
const actx = await browser.newContext({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: 1.5 });
await actx.addInitScript(s => sessionStorage.setItem('hakunas-admin-session', JSON.stringify(s)), { access_token: 'a.b.c', refresh_token: 'r', user: { id: 'u-m', email: 'mestre@exemplo.com' } });
const ap = await actx.newPage();
await ap.route('https://wwfkazbjiutihtexqknm.supabase.co/**', route => { const u = new URL(route.request().url()); if (u.pathname.includes('/auth/v1/user')) return route.fulfill({ json: { id: 'u-m' } }); const tab = u.pathname.split('/').pop(); return route.fulfill({ json: db[tab] ?? [] }); });
await ap.route('**/api/alert', route => route.fulfill({ json: { state: 'open' } }));
await ap.route('**/api/intake', route => route.fulfill({ json: { pistas: PISTAS, mine: [], canManage: true } }));
await ap.goto(origin + '/admin'); await ap.waitForTimeout(1600);
const sec = async (nome, seletor, marks = []) => { try { await foto(ap, nome, { secao: seletor, marks }); } catch (e) { nota('FALHOU ' + nome + ': ' + String(e.message).split('\n')[0]); } };
await ap.evaluate(() => window.scrollTo(0, 0));
await foto(ap, '80-admin-painel', { alvo: 'pagina', clip: { x: 0, y: 0, width: 1100, height: 640 }, marks: [['header.top #csv', 1], ['nav.jump', 2], ['.kpis', 3]] }).catch(e => nota('FALHOU 80: ' + e.message));
await ap.setViewportSize({ width: 1100, height: 1900 });
await sec('81-admin-usuarios', '#manage-users', [['#manage-users select[data-role]', 1], ['details.perms summary', 2], ['[data-pass]', 3], ['#mu-form button[type=submit]', 4]]);
await sec('82-admin-pistas', '#pistas-box', [['#pistas-box [data-f=name]', 1], ['#pistas-box [data-f=active]', 2], ['#add-pista', 3]]);
await sec('83-admin-alertas', '#alerts', [['#wa-connect', 1], ['#evo-test2', 2], ['#rec-form button', 3], ['#hist-box', 4]]);
nota('admin ok'); await actx.close();
srv.close(); await fim();
