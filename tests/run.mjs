// Tests de bout en bout de l'appli (navigateur sans interface).
// Usage : node tests/run.mjs http://localhost:8765/index.html
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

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
