# NEXORA SYSTEMS

### IT INFRASTRUCTURE & CLOUD SECURITY

**Plateforme centralisée de gestion des infrastructures informatiques, de sécurité Cloud et de supervision des systèmes.**

---

## 1. Présentation du projet

**NEXORA SYSTEMS** est un projet académique consacré à la gestion des infrastructures informatiques et à la sécurité Cloud.

Il consiste à développer une plateforme Web centralisée permettant de présenter et de superviser différents aspects d'un environnement informatique : gestion des clients, infrastructures, déploiements, sécurité et monitoring.

Le projet repose sur une architecture composée de React pour l'interface utilisateur, Flask pour le backend, MySQL pour le stockage des données et Docker pour la conteneurisation des services.

Il intègre également un pipeline CI/CD avec GitHub Actions ainsi que plusieurs outils d'analyse de sécurité.

La plateforme s'inspire du modèle d'un **Managed Service Provider (MSP)**, dans lequel les informations opérationnelles de plusieurs clients sont organisées au sein d'une interface centralisée.

**Périmètre du projet :** l'environnement applicatif local est réellement exécuté avec Docker. Les vues présentant les infrastructures des clients constituent une démonstration fonctionnelle de la plateforme et ne représentent pas des déploiements Cloud indépendants pour chaque client.

## 2. Objectifs du projet

Les principaux objectifs sont :

- Développer un tableau de bord centralisé de gestion informatique.
- Organiser les informations relatives aux clients et à leurs infrastructures.
- Conteneuriser les services applicatifs avec Docker.
- Intégrer une base de données relationnelle MySQL.
- Automatiser les vérifications du code avec GitHub Actions.
- Intégrer des outils d'analyse et de détection des risques de sécurité.
- Superviser les ressources système et les conteneurs Docker.
- Contrôler la disponibilité du backend et de la base de données.
- Mesurer le temps de réponse de l'API.
- Détecter et historiser les alertes.
- Mettre en pratique des concepts DevOps et Cloud Security.

## 3. Fonctionnalités principales

### 3.1 Dashboard et gestion des clients

Le tableau de bord constitue le point d'entrée de la plateforme.

Il permet d'accéder aux différentes sections opérationnelles :

- Vue générale de la plateforme.
- Gestion et présentation des clients.
- Informations sur les infrastructures.
- Déploiements et CI/CD.
- Centre de sécurité.
- Supervision et monitoring.

### 3.2 Gestion des infrastructures

La section Infrastructure présente les composants et les informations relatives à l'environnement informatique.

Elle permet de visualiser l'organisation des services et leur état opérationnel au sein de la plateforme.

### 3.3 Déploiements et CI/CD

Le projet intègre un pipeline d'intégration continue avec **GitHub Actions**.

Le workflow automatise plusieurs étapes :

1. Installation des dépendances du frontend.
2. Vérification du code avec ESLint.
3. Compilation du frontend pour la production.
4. Installation des dépendances du backend.
5. Vérification de la syntaxe et compilation des fichiers Python.
6. Construction de l'image Docker.
7. Exécution des analyses de sécurité.
8. Génération d'un résumé des résultats de sécurité.

Le pipeline valide le code et la construction de l'image Docker. La publication de cette image vers un registre externe n'est pas actuellement configurée.

### 3.4 Centre de sécurité — Security Center

Le Security Center centralise les informations relatives aux analyses de sécurité du projet.

Trois outils principaux sont intégrés au workflow :

| Outil | Fonction |
|---|---|
| **Bandit** | Analyse statique de sécurité du code Python |
| **Trivy** | Détection des vulnérabilités et des mauvaises configurations |
| **Gitleaks** | Détection des secrets exposés dans le dépôt |

Les résultats sont regroupés dans un fichier JSON :

`security-summary/latest.json`

Ce résumé est utilisé par l'interface pour présenter les derniers résultats disponibles.

### 3.5 Monitoring et observabilité

La section Monitoring permet de suivre l'état de l'environnement applicatif local.

La supervision repose sur PowerShell, Docker CLI et l'API Flask.

**Supervision des ressources système :**

- Utilisation du processeur (CPU).
- Utilisation de la mémoire vive (RAM).
- Utilisation de l'espace disque.

**Supervision des services :**

- État des conteneurs Docker.
- Nombre de conteneurs actifs, sains et arrêtés.
- Disponibilité du backend Flask.
- Connectivité de la base de données MySQL.
- Temps de réponse de l'API.

**Gestion des alertes :**

- Affichage des alertes actives.
- Niveaux de sévérité.
- Description et seuils des alertes.
- Date de première détection.
- Date de dernière détection.
- Historique des alertes actives et résolues.

Le script PowerShell `update-docker-metrics.ps1` collecte les métriques et met à jour :

`docker-metrics/containers.json`

L'historique des alertes est conservé localement par le script de supervision. Le fichier correspondant est exclu du suivi Git.

**Périmètre de supervision :** les ressources CPU, RAM et disque concernent la machine Windows qui exécute le script. Les métriques Docker concernent l'environnement Docker local et non des serveurs clients distants.

### 3.6 Sauvegarde et persistance des données

Le projet comprend le script `backup.ps1` pour les opérations de sauvegarde de la base de données.

Les données MySQL sont stockées dans un volume Docker persistant afin de conserver les données lors des redémarrages normaux des conteneurs, tant que ce volume est préservé.

Une procédure de sauvegarde et de restauration doit être vérifiée avant toute utilisation en production.

## 4. Architecture technique

| Couche | Technologie | Rôle |
|---|---|---|
| Frontend | React, Vite | Interface utilisateur |
| Backend | Python, Flask | API et logique applicative |
| Base de données | MySQL 8.4 | Stockage relationnel |
| Conteneurisation | Docker | Exécution des services |
| Orchestration locale | Docker Compose | Gestion des conteneurs |
| CI/CD | GitHub Actions | Automatisation des vérifications |
| Analyse du code | Bandit | Analyse de sécurité Python |
| Analyse des vulnérabilités | Trivy | Détection des vulnérabilités et mauvaises configurations |
| Détection des secrets | Gitleaks | Recherche de secrets exposés |
| Monitoring | PowerShell, Docker CLI | Supervision système et Docker |
| Versionnement | Git, GitHub | Gestion du code source |

### Schéma logique

```text
                   UTILISATEUR
                        |
                        v
                FRONTEND REACT / VITE
                    Port 5173
                        |
                        v
                  BACKEND FLASK
                    Port 5000
                        |
                        v
                    MYSQL 8.4
                Volume persistant


                  ENVIRONNEMENT DOCKER
                     /          \
                    v            v
             Conteneur Flask  Conteneur MySQL


                  DEPOT GITHUB
                        |
                        v
                 GITHUB ACTIONS
                        |
             +----------+----------+
             |          |          |
          Frontend   Backend   Docker Build
             |          |          |
             +----------+----------+
                        |
                ANALYSES DE SECURITE
                        |
             +----------+----------+
             |          |          |
           Bandit     Trivy     Gitleaks
                        |
                        v
              Résumé de sécurité JSON


                MONITORING POWERSHELL
                        |
             +----------+----------+
             |          |          |
            CPU        RAM       Disque
                        |
                    Docker CLI
                        |
                        v
                Fichier JSON métriques
                        |
                        v
               Interface Monitoring
```

## 5. Structure du dépôt GitHub

```text
nexora-infrastructure-cloud-security/
│
├── .github/
│   └── workflows/
│       └── ci-cd.yml
│
├── app/
│   ├── app.py
│   ├── requirements.txt
│   ├── Dockerfile
│   └── Dockerfile.secure
│
├── db/
│
├── docker-metrics/
│   └── containers.json
│
├── frontend/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── package-lock.json
│
├── screenshots/
│   ├── 01-dashboard-overview.PNG
│   ├── 02-infrastructure-overview.PNG
│   ├── 03-deployments-cicd.PNG
│   ├── 04-security-center.PNG
│   ├── 05-security-scan-results.PNG
│   ├── 06-system-resources.PNG
│   ├── 07-docker-monitoring.PNG
│   ├── 08-alerts-history.PNG
│   ├── 09-application-health.PNG
│   ├── 10-docker-containers.PNG
│   ├── 11-backend-health.PNG
│   ├── 12-docker-compose.PNG
│   ├── 13-github-repository.PNG
│   ├── 14-github-actions-success.PNG
│   ├── 15-security-workflow.PNG
│   └── 16-github-commit.PNG
│
├── security-summary/
│   └── latest.json
│
├── .gitignore
├── backup.ps1
├── docker-compose.yml
├── update-docker-metrics.ps1
└── README.md
```

## 6. Prérequis techniques

Les outils utilisés dans le projet sont :

- Windows 10 ou Windows 11.
- Docker Desktop avec les conteneurs Linux.
- Docker Compose.
- Node.js et npm.
- Python 3.12.
- Git.
- PowerShell.

## 7. Pipeline CI/CD et sécurité

Le workflow GitHub Actions est défini dans :

`.github/workflows/ci-cd.yml`

Il automatise la validation du frontend et du backend, la construction de l'image Docker et les analyses de sécurité.

Les résultats consolidés sont disponibles dans :

`security-summary/latest.json`

Le workflow permet également de récupérer le résumé de sécurité sous forme d'artefact GitHub Actions.

## 8. Supervision et gestion des alertes

Le monitoring est réalisé à l'aide du script PowerShell :

`update-docker-metrics.ps1`

Il collecte périodiquement les métriques de la machine et de l'environnement Docker, puis actualise les données utilisées par le tableau de bord.

La plateforme présente notamment :

- Les ressources système.
- L'état des services applicatifs.
- La disponibilité de la base de données.
- Les conteneurs Docker.
- Les alertes et leur historique.

Les seuils configurés permettent de signaler les situations nécessitant une attention particulière, notamment une utilisation élevée du CPU, de la RAM ou du disque.

## 9. Mesures de sécurité appliquées

Plusieurs pratiques de sécurité ont été intégrées au projet :

- Exécution du conteneur applicatif avec un utilisateur non privilégié.
- Configuration de contrôles de santé Docker.
- Utilisation de variables d'environnement pour la configuration sensible.
- Protections de sécurité au niveau de l'application Flask.
- Analyse statique du code Python avec Bandit.
- Analyse des vulnérabilités et des configurations avec Trivy.
- Détection des secrets avec Gitleaks.
- Vérifications automatisées dans GitHub Actions.
- Persistance des données MySQL et prise en charge des sauvegardes.

Ces mesures constituent une base de sécurisation pour un environnement de développement. Des tests et contrôles supplémentaires restent nécessaires avant un déploiement en production.

## 10. Conclusion

**NEXORA SYSTEMS** est un projet pratique qui met en œuvre plusieurs concepts liés à l'administration des infrastructures informatiques, au Cloud Security et au DevOps.

L'intégration de React, Flask, MySQL, Docker, GitHub Actions et des outils d'analyse de sécurité permet de disposer d'une plateforme centralisée associant gestion applicative, automatisation, sécurité et supervision.

Ce projet constitue une base de travail pour approfondir les pratiques de sécurisation, de déploiement et de gestion des infrastructures modernes.

---

**Projet :** NEXORA SYSTEMS  
**Domaine :** IT Infrastructure & Cloud Security  
**Contexte :** Projet académique