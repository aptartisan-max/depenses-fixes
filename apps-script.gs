/**
 * Dépenses fixes — synchronisation Google Sheets (version sécurisée)
 *
 * À coller dans : Google Sheets « Dépenses fixes » → Extensions → Apps Script.
 *
 * 1. Code secret : ⚙ Paramètres du projet → Propriétés du script → Ajouter
 *      Propriété : SYNC_KEY     Valeur : un long code aléatoire (30 caractères ou plus)
 *    Sans cette propriété, le script refuse TOUTES les requêtes.
 * 2. Déployer → Gérer les déploiements → archiver l'ancien déploiement,
 *    puis Déployer → Nouveau déploiement → Application Web
 *      Exécuter en tant que : Moi · Qui a accès : Tout le monde
 * 3. Dans l'appli, coller le lien sous la forme :  https://script.google.com/macros/s/…/exec?k=TON_CODE
 *
 * Ne jamais publier ce lien complet (avec ?k=…) dans GitHub ni ailleurs.
 *
 * - L'onglet « Données » contient la sauvegarde complète de l'appli (ne pas modifier à la main).
 * - Les onglets « Liste » et « Suivi mensuel » sont des copies lisibles, mises à jour à chaque changement.
 */

const DATA_SHEET = 'Données';
const CHUNK = 40000; // une cellule Google Sheets accepte au maximum 50 000 caractères

function checkKey_(e) {
  const expected = PropertiesService.getScriptProperties().getProperty('SYNC_KEY');
  const given = e && e.parameter ? e.parameter.k : '';
  if (!expected || expected.length < 20 || given !== expected) throw new Error('accès refusé');
}

function doGet(e) {
  try {
    checkKey_(e);
    return json_({ ok: true, data: readData_() });
  } catch (err) {
    return json_({ ok: false, error: 'accès refusé' });
  }
}

function doPost(e) {
  try {
    checkKey_(e);
  } catch (err) {
    return json_({ ok: false, error: 'accès refusé' });
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const body = e.postData.contents;
    const data = JSON.parse(body); // vérifie que c'est bien du JSON valide
    if (!data || !Array.isArray(data.items)) throw new Error('données invalides');
    writeData_(body);
    writeReadable_(data);
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function sheet_(name) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(name) || ss.insertSheet(name);
}

function readData_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(DATA_SHEET);
  if (!sh || sh.getLastRow() === 0) return null;
  const text = sh.getRange(1, 1, sh.getLastRow(), 1).getValues().map(r => r[0]).join('');
  return text ? JSON.parse(text) : null;
}

function writeData_(text) {
  const sh = sheet_(DATA_SHEET);
  sh.clear();
  const rows = [];
  for (let i = 0; i < text.length; i += CHUNK) rows.push([text.slice(i, i + CHUNK)]);
  // format « texte brut » : Sheets n'interprète pas le contenu comme une formule ou un nombre
  sh.getRange(1, 1, rows.length, 1).setNumberFormat('@').setValues(rows);
}

// Un texte qui commence par = + - @ deviendrait une formule : on le neutralise.
function safeText_(v) {
  const s = String(v == null ? '' : v);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
function safeNum_(v) {
  const n = Number(v);
  return isFinite(n) ? n : '';
}

function writeReadable_(data) {
  const items = data.items.slice().sort((a, b) => a.day - b.day);

  const list = sheet_('Liste');
  list.clear();
  const listRows = [['Jour', 'Nom', 'Catégorie', 'Montant habituel (€)']]
    .concat(items.map(i => [safeNum_(i.day), safeText_(i.name), safeText_(i.cat), safeNum_(i.amount)]));
  list.getRange(1, 1, listRows.length, 4).setValues(listRows);
  list.getRange(1, 1, 1, 4).setFontWeight('bold');

  const suivi = sheet_('Suivi mensuel');
  suivi.clear();
  const rows = [['Mois', 'Jour', 'Nom', 'Catégorie', 'Montant (€)', 'Payé', 'Ignoré']];
  Object.keys(data.months || {}).sort().reverse().forEach(month => {
    const md = data.months[month] || {};
    if (Object.keys(md).length === 0) return;
    items.forEach(i => {
      // dépense pas encore commencée ou déjà résiliée ce mois-là : on ne l'affiche pas
      if ((i.startMonth && month < i.startMonth) || (i.endMonth && month > i.endMonth)) return;
      const ov = md[i.id] || {};
      rows.push([safeText_(month), safeNum_(i.day), safeText_(i.name), safeText_(i.cat),
        safeNum_(typeof ov.amount === 'number' ? ov.amount : i.amount),
        ov.paid ? 'oui' : '', ov.skipped ? 'oui' : '']);
    });
  });
  suivi.getRange(1, 1, rows.length, 7).setValues(rows);
  suivi.getRange(1, 1, 1, 7).setFontWeight('bold');
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
