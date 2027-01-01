// Tests de bout en bout de l'appli (navigateur sans interface).
// Usage : node tests/run.mjs http://localhost:8765/index.html
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const url = process.argv[2] || 'http://localhost:8765/index.html';
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
  args: ['--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('dialog', d => d.accept());

const results = [];
async function test(name, fn) {
  try { await fn(); results.push(['OK', name]); }
  catch (e) { results.push(['ECHEC', name, e.message]); }
}

await page.goto(url);
await page.evaluate(() => localStorage.clear());
await page.reload();

await test('la page affiche l\'état vide', async () => {
  await page.waitForSelector('.empty');
});

await test('ajout d\'une amende FPS', async () => {
  await page.click('#btnNew');
  await page.fill('#plate', 'ab-123-cd');
  await page.selectOption('#type', 'FPS');
  await page.fill('#amount', '35');
  await page.fill('#noticeDate', '2026-01-10');
  await page.click('#btnSave');
  await page.waitForSelector('.fine');
  const text = await page.textContent('.fine');
  assert.match(text, /AB-123-CD/);
  assert.match(text, /35\.00 €/);
});

await test('la plaque est normalisée et l\'échéance calculée (3 mois)', async () => {
  const text = await page.textContent('.fine');
  assert.match(text, /10\/04\/2026/); // 10 janvier + 3 mois
});

await test('pièce jointe PDF ajoutée puis visible', async () => {
  await page.click('button[data-act="edit"]');
  await page.setInputFiles('#files', {
    name: 'avis.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 test'),
  });
  await page.click('#btnSave');
  await page.waitForSelector('.file-pill');
  assert.match(await page.textContent('.file-pill'), /avis\.pdf/);
});

await test('marquer payée change le statut', async () => {
  await page.click('button[data-act="paid"]');
  await page.waitForSelector('.badge.status-ok');
});

await test('filtre par plaque', async () => {
  await page.fill('#filterPlate', 'ZZ999ZZ');
  await page.waitForSelector('.empty');
  await page.fill('#filterPlate', 'AB123');
  await page.waitForSelector('.fine');
  await page.fill('#filterPlate', '');
});

await test('l\'export JSON produit un fichier', async () => {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.click('#btnExport'),
  ]);
  assert.equal(download.suggestedFilename(), 'amendes-sauvegarde.json');
});

await test('le courrier de contestation se génère pour un FPS en attente', async () => {
  await page.click('button[data-act="paid"]').catch(() => {});
  await page.click('button[data-act="edit"]');
  await page.selectOption('#status', 'A_PAYER');
  await page.click('#btnSave');
  await page.click('button[data-act="letter"]');
  await page.click('#btnGenerate');
  assert.match(await page.inputValue('#letter'), /Objet : Recours préalable/);
});

await test('suppression de l\'amende et de sa pièce jointe', async () => {
  await page.click('#btnCloseModal');
  await page.click('button[data-act="del"]');
  await page.waitForSelector('.empty');
  assert.equal(await page.locator('.file-pill').count(), 0);
});

const ajouter = async (plaque, date, montant = '35', type = 'FPS') => {
  await page.click('#btnNew');
  await page.fill('#plate', plaque); await page.selectOption('#type', type);
  await page.fill('#amount', montant); await page.fill('#noticeDate', date);
  await page.click('#btnSave'); await page.waitForSelector('.fine');
};
const dans = n => { const d = new Date(); d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const telecharger = async sel => {
  const [d] = await Promise.all([page.waitForEvent('download'), page.click(sel)]);
  return readFileSync(await d.path(), 'utf8');
};
const importer = async (texte) => {
  await page.setInputFiles('#fileImport', { name: 's.json', mimeType: 'application/json', buffer: Buffer.from(texte) });
  await page.waitForTimeout(300);
};

await test('30 novembre + 3 mois tombe fin février', async () => {
  await ajouter('AA-111-AA', '2026-11-30');
  assert.match(await page.textContent('.fine'), /avant le 28\/02\/2027/);
});

let sauvegarde;
await test('le résumé compte ce qui reste à payer, sans les contestées', async () => {
  await ajouter('BB-222-BB', dans(-60), '135', 'CONTRAV');
  const t = await page.textContent('#stats');
  assert.match(t, /170\.00 €/);
  await page.locator('.fine', { hasText: 'BB-222-BB' }).locator('[data-act="edit"]').click();
  await page.selectOption('#status', 'CONTESTEE'); await page.click('#btnSave');
  assert.match(await page.textContent('#stats'), /35\.00 €/);
});

await test('le rappel agenda est un fichier valide avec deux alertes par échéance', async () => {
  await ajouter('CC-333-CC', dans(-2), '50');
  const carte = page.locator('.fine', { hasText: 'CC-333-CC' });
  const [d] = await Promise.all([page.waitForEvent('download'), carte.locator('[data-act="ics"]').click()]);
  const t = readFileSync(await d.path(), 'utf8');
  assert.equal(t.match(/BEGIN:VEVENT/g).length, 2);
  assert.equal(t.match(/BEGIN:VALARM/g).length, 4);
  assert.match(t, /^BEGIN:VCALENDAR\r\n[\s\S]*END:VCALENDAR\r\n$/);
});

await test('sauvegarde puis restauration : amendes et pièces jointes reviennent', async () => {
  await page.locator('.fine', { hasText: 'CC-333-CC' }).locator('[data-act="edit"]').click();
  await page.setInputFiles('#files', { name: 'preuve.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 preuve') });
  await page.click('#btnSave'); await page.waitForSelector('.file-pill');
  sauvegarde = await telecharger('#btnExport');
  for (const _ of [1, 2, 3]) { await page.locator('[data-act="del"]').first().click(); await page.waitForTimeout(150); }
  await page.waitForSelector('.empty');
  await importer(sauvegarde);
  await page.waitForSelector('.file-pill');
  assert.equal(await page.locator('.fine').count(), 3);
  assert.equal(await telecharger('#btnExport').then(t => atob(JSON.parse(t).files[0].data.split(',')[1])), '%PDF-1.4 preuve');
});

await test('un fichier piégé n\'exécute rien et un fichier faux ne change rien', async () => {
  const avant = await page.evaluate(() => localStorage.getItem('amendes.v1'));
  await importer('{"a":1}');
  assert.equal(await page.evaluate(() => localStorage.getItem('amendes.v1')), avant);
  await importer(JSON.stringify([{ id: '"><img src=x onerror=window.pirate=1>', plate: 'DD444DD', amount: 1, noticeDate: '2026-12-01', status: 'x', note: '<img src=x onerror=window.pirate=1>' },
    { id: 'abcdef', plate: 'EE555EE', amount: 1, noticeDate: '2026-02-31' }]));
  assert.equal(await page.locator('.fine').count(), 1);
  assert.equal(await page.evaluate(() => window.pirate), undefined);
});

await test('hors connexion, l\'appli s\'ouvre avec les données', async () => {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); await page.context().setOffline(true);
  await page.reload(); await page.waitForSelector('.fine');
  await page.context().setOffline(false);
});

await test('aucune erreur JavaScript', async () => {
  assert.deepEqual(errors, []);
});

await browser.close();

let failed = 0;
for (const [status, name, msg] of results) {
  console.log(`${status}  ${name}${msg ? ' — ' + msg : ''}`);
  if (status !== 'OK') failed++;
}
console.log(failed ? `\n${failed} test(s) en échec` : `\nTous les tests passent (${results.length})`);
process.exit(failed ? 1 : 0);
