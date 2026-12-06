# Dépenses fixes

Suivi mensuel des prélèvements automatiques (page unique `index.html`).

En ligne : https://aptartisan-max.github.io/depenses-fixes/

## Synchronisation Google Sheets
1. Créer un Google Sheets « Dépenses fixes ».
2. Extensions → Apps Script : coller le contenu de `apps-script.gs`, enregistrer.
3. Paramètres du projet → Propriétés du script : ajouter `SYNC_KEY` = un long code aléatoire (30 caractères ou plus).
4. Déployer → Nouveau déploiement → Application Web — Exécuter en tant que : Moi · Qui a accès : Tout le monde.
5. Dans l'appli : bouton « ☁︎ Google Sheets » → coller `https://script.google.com/macros/s/…/exec?k=TON_CODE` → Connecter (une fois par appareil).

Sans le bon code `?k=`, le script refuse de lire ou d'écrire. Le lien complet n'est jamais publié dans ce dépôt : il reste enregistré dans chaque navigateur.
