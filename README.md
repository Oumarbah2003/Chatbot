# UniEval — Évaluation des Services Universitaires de l'UGANC

UniEval est une application web moderne de type "Single Page Application" (SPA) conçue pour l'**Université Gamal Abdel Nasser de Conakry (UGANC)**. Elle permet aux étudiants d'évaluer de manière 100% anonyme les services de l'université (scolarité, bibliothèque, digital, etc.) via un chatbot interactif, et offre à l'administration un tableau de bord analytique en temps réel.

---

## 🚀 Guide de Déploiement et d'Utilisation

L'application est entièrement construite en technologies web standards (Vanilla HTML, CSS et JS), sans aucun framework ni compilation requise. Son exécution est immédiate.

### Option A — Lancement Local Simple
1. Téléchargez ou clonez le dossier du projet.
2. Ouvrez simplement le fichier [index.html](file:///c:/Users/Dell/Desktop/Licence%203/Semestre%202/Gestion%20de%20Projet/Gestion%20D%27Entreprise/chatbot/projet/index.html) dans n'importe quel navigateur web moderne.

### Option B — Lancement via Serveur Web Local (Recommandé)
Pour une expérience optimale et pour s'assurer que toutes les requêtes (comme les polices Google Fonts et les scripts CDN) sont chargées correctement :
```bash
# Si vous utilisez Node.js :
npm install -g live-server
live-server

# Ou avec Python :
python -m http.server 8000
```
Puis accédez à `http://localhost:8080` (live-server) ou `http://localhost:8000`.

---

## 🔑 Comptes de Démonstration (Démo)

| Statut | E-mail | Mot de passe | Description |
|---|---|---|---|
| 🎓 **Étudiant** | `etudiant@uganc.edu.gn` | `password123` | Accès au Chatbot d'évaluation. |
| 👤 **Professeur / Admin** | `professeur@uganc.edu.gn` | `password123` | Accès complet au Tableau de Bord de Pilotage. |

---

## 🖥️ Compatibilité Navigateurs

UniEval est testé et compatible avec les versions récentes des navigateurs majeurs suivants :
* **Google Chrome** (v90+) : Compatible à 100% (Stockage & Graphiques).
* **Mozilla Firefox** (v88+) : Compatible à 100%.
* **Microsoft Edge** (v90+) : Compatible à 100%.
* **Safari** (v14+) : Compatible à 100%.
* **Internet Explorer** : Non supporté (un bandeau d'alerte s'affiche et invite à mettre à jour le navigateur).

---

## 🧪 Tests Unitaires Automatisés

Le projet intègre une suite de tests unitaires maison dans le fichier [tests.js](file:///c:/Users/Dell/Desktop/Licence%203/Semestre%202/Gestion%20de%20Projet/Gestion%20D%27Entreprise/chatbot/projet/tests.js).
* Ces tests s'exécutent automatiquement au chargement de l'application.
* Pour voir les résultats, ouvrez la console de développement de votre navigateur (`F12` ou `Clic droit -> Inspecter -> onglet Console`).
* Les tests vérifient l'échappement XSS, le calcul des moyennes de feedbacks, la catégorisation des sentiments et le fonctionnement de LocalStorage.

---

## ⚙️ Fonctionnalités Implémentées (CDC)

1. **Chatbot Guidé** : Flux de questions avec emoji-rating (1-5★).
2. **Dashboard Décisionnel** : KPIs de performance, 3 types de graphiques (avec Chart.js).
3. **Anonymisation** : Zéro lien technique entre l'utilisateur connecté et l'évaluation soumise.
4. **Export de Données** : Boutons d'exports natifs au format CSV et JSON.
5. **Système d'Alerte Export** : Une bannière préventive s'affiche en vue Admin si plus de 5 évaluations non sauvegardées sont stockées, prévenant la perte accidentelle de données.
6. **Manuel Utilisateur Intégré** : Accessible via le bouton d'aide `?` dans le menu supérieur.
