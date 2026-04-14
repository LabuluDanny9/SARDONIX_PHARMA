# Gestion de pharmacie (Excel + FastAPI + Node + React)

Application de gestion **hors ligne** pour produits, stocks, achats, ventes, facturation et statistiques. Le fichier **Excel** est la source de vérité persistante ; l’API Python lit et écrit ce fichier avec **pandas** / **openpyxl** et un **verrou fichier** (`filelock`).

## Architecture

```
┌──────────────────┐   HTTP (CORS)   ┌─────────────────┐
│  React (esbuild) │ ───────────────► │  FastAPI (Python)│
│  port 5173       │   défaut :8002  │  port 8002       │
└──────────────────┘                 └────────┬────────┘
                                              │
                                      pandas / openpyxl
                                              ▼
                                     SARDONYX_PHARMA_SYSTEM_FINAL.xlsx

Optionnel : passerelle Node (port 3000) pour audit JWT — le frontend actuel appelle FastAPI directement.
```

- **Frontend (React)** : interface ; appels API en **`http://127.0.0.1:8002`** par défaut (même port que `python run_api.py`, pour éviter le conflit fréquent avec le port **8000** sous Windows). Surcharge : `window.__SARDONIX_API_ORIGIN__` ou `PUBLIC_API_URL` en dev.
- **Passerelle Node** (optionnelle) : proxy vers Python, journalisation des appels dans `logs/audit.jsonl` ; non utilisée par le bundle React par défaut.
- **API Python** : règles métier, calcul de stock, génération PDF (ReportLab), authentification JWT, verrouillage Excel.

### Fichier Excel (SARDONYX)

Par défaut, si `SARDONYX_PHARMA_SYSTEM_FINAL.xlsx` est présent **à la racine du dépôt** (`SARDONIX_PHARMA/`), l’API l’utilise automatiquement. Sinon, un classeur minimal est créé dans `python-api/data/pharmacie.xlsx`. Vous pouvez forcer un chemin avec la variable d’environnement **`EXCEL_PATH`** (voir `python-api/.env.example`).

Les feuilles **STOCK**, **DASHBOARD** et **PERTES** ne sont pas supprimées : l’écriture remplace uniquement **PRODUITS**, **ACHATS**, **VENTES** et **FACTURIER** (mode append d’`openpyxl`).

### Modèle de données (mapping interne)

Le code travaille avec des colonnes canoniques ; le fichier SARDONYX utilise des libellés proches (voir `python-api/app/excel_mapping.py`) :

| Feuille (fichier) | Colonnes typiques SARDONYX | Côté API (interne) |
|-------------------|----------------------------|--------------------|
| PRODUITS          | Produit, Quantité, Prix Unitaire, Seuil, … | Nom, Prix, Stock initial (priorité à la feuille **STOCK** « Stock Initial » si présente), Seuil |
| ACHATS            | ID Produit, Prix Unitaire, Total, … | ID produit, Prix |
| VENTES            | ID Produit, Prix Vente, Total, … | ID produit, Prix |
| FACTURIER         | N° Facture, Date, Prix Unitaire, … | N° facture, Total, … |

**Stock calculé** : `Stock initial + Σ(achats) − Σ(ventes)` (le stock initial provient de la feuille **STOCK** lorsqu’elle existe, sinon de la colonne **Quantité** des produits).

### Règles métier implémentées

- Vente et facture : refus si quantité &gt; stock disponible.
- Suppression de produit : refusée si des lignes achats ou ventes existent pour ce produit.
- Facture : numéro auto, ligne au facturier, **vente** enregistrée au prix catalogue du produit, PDF dans `data/factures_pdf/`.

## Structure des dossiers

```
SARDONIX_PHARMA/
├── frontend/                 # React + esbuild (esbuild-dev.mjs, esbuild-build.mjs)
│   ├── src/
│   │   ├── api.js
│   │   ├── App.jsx
│   │   └── pages/
│   └── index.html            # optionnel : window.__SARDONIX_API_ORIGIN__
├── node-gateway/             # Express + http-proxy-middleware
│   └── src/
│       ├── index.js
│       └── audit.js
├── python-api/
│   ├── app/
│   │   ├── main.py
│   │   ├── config.py
│   │   ├── excel_repository.py
│   │   ├── excel_mapping.py
│   │   ├── auth_users.py
│   │   ├── deps.py
│   │   ├── schemas.py
│   │   ├── routers/
│   │   ├── services/stock_service.py
│   │   └── utils/pdf_invoice.py
│   ├── scripts/
│   │   ├── init_users.py
│   │   └── seed_excel.py
│   ├── data/                 # users.json, factures_pdf/ (Excel à la racine ou EXCEL_PATH)
│   └── requirements.txt
├── logs/                     # créé par la passerelle (audit.jsonl)
└── README.md
```

## Prérequis

- **Python** 3.10+
- **Node.js** 18+
- (Recommandé) environnement virtuel Python pour éviter les conflits de versions `pydantic` / `pydantic-core`.

## Installation

### 1. API Python

```powershell
cd python-api
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
# Éditer .env : JWT_SECRET identique à la passerelle Node
python scripts\init_users.py VotreMotDePasse
python scripts\seed_excel.py
```

Démarrage :

```powershell
cd python-api
.\.venv\Scripts\Activate.ps1
python run_api.py
```

Équivalent : `python -m hypercorn app.main:app --bind 127.0.0.1:8002 --reload` (à lancer depuis `python-api`).

Pour utiliser le port **8000** à la place : `$env:API_BIND="127.0.0.1:8000"; python run_api.py` et `$env:PUBLIC_API_URL="http://127.0.0.1:8000"; npm run dev`.

Documentation interactive : [http://127.0.0.1:8002/docs](http://127.0.0.1:8002/docs)

### 2. Passerelle Node

```powershell
cd node-gateway
npm install
copy .env.example .env
# JWT_SECRET = même valeur que python-api/.env
npm start
```

### 3. Frontend

```powershell
cd frontend
npm install
npm run dev
```

Ouvrir [http://localhost:5173](http://localhost:5173) — connexion par défaut après `init_users.py` : utilisateur **`admin`**, mot de passe celui passé au script (ex. `VotreMotDePasse`).

### Mode sans Node (développement)

Par défaut, le frontend appelle FastAPI sur **`http://127.0.0.1:8002`** (voir `frontend/src/api.js`, `esbuild-dev.mjs`). Pour un autre port ou hôte, définissez `window.__SARDONIX_API_ORIGIN__` dans `frontend/index.html` ou `PUBLIC_API_URL`. Les journaux d’audit de la passerelle ne sont pas écrits si vous ne lancez pas Node.

## Synchronisation et conflits Excel

- Chaque lecture/écriture passe par un **verrou** (`*.xlsx.lock`) avec délai configurable côté `filelock`.
- Si un autre processus (Excel ouvert en écriture) bloque trop longtemps, l’API renvoie une erreur explicite ; le client peut **réessayer** ou **rafraîchir** la liste.
- Bonne pratique : fermer le fichier dans Excel pendant les opérations batch, ou ouvrir en **lecture seule**.

## Sécurité (bonus)

- Authentification **JWT** (mot de passe hashé bcrypt dans `data/users.json`).
- Aligner **`JWT_SECRET`** entre `python-api/.env` et `node-gateway/.env`.
- En production : HTTPS, durcissement des en-têtes, sauvegardes chiffrées du fichier Excel.

## Équivalent Node.js pour Excel (lecture seule)

Pour de la lecture simple sans Python, des paquets comme **`xlsx`** (SheetJS) ou **`exceljs`** permettent de parser `.xlsx` en Node. L’**écriture concurrente** reste plus sûre centralisée (ici : Python + verrou).

## Exemple d’appel API (curl)

```powershell
$body = @{ username = "admin"; password = "VotreMotDePasse" } | ConvertTo-Json
$r = Invoke-RestMethod -Uri "http://127.0.0.1:8002/api/v1/auth/login" -Method Post -Body $body -ContentType "application/json"
$h = @{ Authorization = "Bearer $($r.access_token)" }
Invoke-RestMethod -Uri "http://127.0.0.1:8002/api/v1/products" -Headers $h
```

## Licence

Projet de démonstration / académique — à adapter à votre contexte légal (données de santé, RGPD, traçabilité).
