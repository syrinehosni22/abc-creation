# ABC Creation

Boutique de personnalisation et vente en ligne, avec devis et administration.

| Dossier | Rôle | Technologies |
| --- | --- | --- |
| `client/` | Site et administration, dans le navigateur | React 19, Vite, Konva |
| `server/` | API, règles de prix, stock, paiements, exports | Node.js 20+, Express 5, Mongoose 9 |
| base de données | Produits, commandes, devis, clients | MongoDB 6 ou plus |

Les deux projets sont indépendants : chacun a son `package.json`, aucun fichier commun, et ils peuvent être hébergés sur deux serveurs différents. Ils communiquent uniquement par l'API (`/api`).

## Installation

Il faut Node.js 20 ou plus et MongoDB (local ou MongoDB Atlas).

**1. Serveur**

```bash
cd server
npm install
cp .env.example .env      # puis remplir JWT_SECRET, ADMIN_EMAIL et ADMIN_PASSWORD
npm run seed -- --demo    # catalogue, administrateur et commandes fictives
npm run dev               # http://localhost:4000/api
```

**2. Client**, dans un autre terminal

```bash
cd client
npm install
cp .env.example .env
npm run dev               # http://localhost:5173
```

Connectez-vous avec le compte défini dans `.env`, l'administration est sur `/admin`.

`npm run seed` sans `--demo` crée seulement le catalogue. `npm run seed -- --add` ajoute les nouveaux articles à une base existante, sans toucher au reste. `npm run seed -- --reset` **efface toute la base**.

Avec Docker : `docker compose up --build`, après avoir créé `server/.env`.

## Importer le catalogue SBCD

Textes et photos appartiennent à SBCD : utilisez cette commande seulement avec son accord.

```bash
cd server
npm run import:sbcd -- --limit=20   # essai sur 20 articles
npm run import:sbcd                 # tout le catalogue, reprend après une coupure
```

Les articles arrivent **masqués et sans prix**. L'import écrit `server/prix-sbcd.csv` :

1. Ouvrez-le dans Excel et remplissez la colonne **Prix** (TTC, en DT). Une ligne vide est ignorée.
2. Administration, Produits, **Importer des prix (CSV)**.
3. Cliquez sur **Mettre en ligne**.

Pas encore de prix ? **Afficher N articles sans prix** les montre dans la boutique avec la mention « Sur devis ». Un prix importé ensuite les remet en vente normale.

Pour repartir d'un catalogue vide : `npm run import:sbcd -- --delete-all --yes` efface **définitivement** tous les articles, en gardant commandes, devis, clients et réglages.

Administration, Produits, **Supprimer N articles d'exemple** efface seulement les articles dessinés livrés avec le site. `npm run import:sbcd -- --hide-examples` les masque sans les effacer. `--update` relit les textes et les photos sans toucher aux prix, au stock ni à la mise en ligne.

## Tests

```bash
cd server && npm test     # demande un MongoDB local, utilise une base séparée
```

## Mise en ligne

1. `server/.env` : `NODE_ENV=production`, `CLIENT_URL` et `SERVER_URL` en https, `PAYMENT_PROVIDER=konnect` avec `KONNECT_URL`, `KONNECT_API_KEY` et `KONNECT_WALLET_ID`, ou `PAYMENT_PROVIDER=clictopay` avec les identifiants de votre banque, et un serveur SMTP. Le serveur refuse de démarrer en production avec le paiement simulé.
2. `client/.env` : `VITE_API_URL` avec l'adresse du serveur, puis `npm run build`. Publiez le dossier `client/dist`. Nginx : `deploy/abc-creation.conf`. Les pages passent par Node, qui y écrit le titre, la description, le prix et les données structurées pour Google, et sert `/sitemap.xml` et `/robots.txt`. Node lit `client/dist` ; changez ce dossier avec `CLIENT_DIST` s'il est ailleurs.
3. Sauvegardez chaque jour la base (`mongodump`) et le dossier `server/uploads`.

## Où modifier quoi

| Besoin | Endroit |
| --- | --- |
| Taux d'avance, livraison, TVA, tarifs de marquage, coordonnées, conditions générales | Administration, Réglages |
| Produits, prix, photos, zones imprimables | Administration, Produits |
| Endroit du visuel sur la photo dans l'éditeur | Administration, Produits, fiche de l'article, Zone sur la photo |
| Regroupement des modèles dans l'éditeur (stylos, carnets…) | Administration, Produits, fiche de l'article, Type d'article |
| Titre et description Google d'un article | Administration, Produits, fiche de l'article |
| Images, noms, ordre et icônes des catégories | Administration, Catégories |
| Qui sommes-nous, carte avant le pied de page | Administration, Présentation |
| Statuts, transporteur, suivi, encaissement du livreur | Administration, Livraisons |
| E-mail des alertes, code Google Search Console | Administration, Réglages |
| Calcul du prix, de l'avance et des statistiques | `server/src/domain.js`, puis recopier dans `client/src/lib/domain.js` |
| Couleurs et mise en page | `client/src/styles.css` |
| Illustrations des produits | `client/src/lib/art.js` |
| Couleur sans photo | Éditeur : l'article est repeint à partir de sa photo (ou de la « Photo vierge » choisie dans sa fiche). Photo d'ambiance ou vêtement porté : vraie photo, avec une note |
| Coffret : une zone par objet | Zones et cadres relevés dans `server/src/suppliers/kinds.js`, posés une seule fois au démarrage ; tout se règle ensuite dans Produits > Personnalisation |
| Ruban ou nœud | Produits > Personnalisation > Finitions (couleurs, supplément, position) |
| Pixel Meta | Réglages > Alertes, Google et Meta. Actions envoyées par `client/src/lib/pixel.js` ; jamais depuis les pages de commande, de devis ou de compte, ni pour l'équipe connectée |

L'avance d'un article personnalisé est de 50 % au minimum (`MIN_DEPOSIT` dans `domain.js`). Payée en ligne, elle confirme la commande. Versée en espèces, l'équipe la valide dans Administration, Livraisons ou Commandes.

Le navigateur calcule le prix pour l'afficher, mais le serveur le recalcule toujours avant d'enregistrer une commande.

## À faire avant l'ouverture

- Remplacer produits, prix, coûts et stocks d'exemple.
- Compléter les conditions générales, dont le sort de l'avance en cas d'annulation, et les faire relire par un juriste.
- Faire valider par un comptable le format et la numérotation des factures.
- Tester Konnect avec un compte d'essai (dashboard.sandbox.konnect.network). Le code a été vérifié avec une passerelle simulée seulement.
- Tester ClicToPay avec les identifiants de test de la banque. Le code a été vérifié avec une passerelle simulée seulement.

## Pas encore inclus

Interface en arabe et en anglais, import PDF dans l'éditeur, filtres photo, groupement d'objets, connexion Google ou Facebook, points de fidélité, avis clients, blog, catalogue PDF.

## Passer aux données réelles

Depuis `server` : `npm run commandes` liste les commandes sans rien effacer ; `npm run commandes -- --yes` les sauvegarde puis ne supprime qu'elles (`--garder CMD-…` pour en garder), et rend le stock réservé.

Depuis `server` : `npm run nettoyer` compte les données d'essai (articles d'exemple, commandes, devis, clients, statistiques) sans rien effacer. `npm run nettoyer -- --yes` les sauvegarde dans `server/sauvegarde-….json`, puis les efface. Les produits importés, l'équipe et les réglages sont gardés. La commande refuse de s'exécuter si le paiement réel est activé. Lancez ensuite `npm run import:sbcd`, et ne relancez pas `npm run seed` sur un catalogue vide : il recréerait les exemples.
