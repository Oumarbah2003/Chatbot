"""
==========================================================================
UniEval — Serveur Flask Python
Chatbot d'évaluation des services universitaires de l'UGANC
==========================================================================
"""

import os
import json
import sqlite3
from datetime import datetime
from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, 'unieval.db')
STATIC_DIR = BASE_DIR  # index.html, app.js, styles.css sont dans ce dossier

app = Flask(__name__, static_folder=STATIC_DIR, static_url_path='')
CORS(app)

# ---------------------------------------------------------------------------
# Données par défaut
# ---------------------------------------------------------------------------
DEFAULT_USERS = [
    {
        'email': 'etudiant@uganc.edu.gn',
        'password': 'password123',
        'name': 'Amadou Diallo',
        'status': 'Étudiant',
        'faculty': 'Centre Informatique',
        'level': 'Licence 3'
    },
    {
        'email': 'professeur@uganc.edu.gn',
        'password': 'password123',
        'name': 'Dr. Mory Camara',
        'status': 'Professeur',
        'faculty': 'Faculté des Sciences',
        'level': ''
    }
]

MOCK_FEEDBACKS = [
    {
        "date": "2026-06-01T10:15:30Z",
        "faculty": "Centre Informatique",
        "level": "Licence 3",
        "evaluations": {
            "Le Service de la Scolarité": {"ratings": [4, 5, 3, 4, 4], "comment": "L'accueil est sympa mais l'attente est longue."},
            "La Bibliothèque Universitaire": {"ratings": [5, 4, 5, 5, 5], "comment": "Excellent calme pour réviser."}
        },
        "generalComment": "Bonne initiative d'évaluation."
    },
    {
        "date": "2026-06-01T14:22:10Z",
        "faculty": "Faculté des Sciences et Technique de la Santé",
        "level": "Master 1",
        "evaluations": {
            "Centre Médical Universitaire": {"ratings": [4, 4, 5, 4, 3], "comment": "Médecins compétents."},
            "Le Service Digital (Inscription & Réinscription et Authentification des diplômes)": {"ratings": [2, 3, 2, 4, 3], "comment": "Le portail d'authentification des diplômes beugue souvent."}
        },
        "generalComment": "Améliorer la vitesse des serveurs."
    },
    {
        "date": "2026-06-02T09:45:00Z",
        "faculty": "Institut Polytechnique",
        "level": "Licence 1",
        "evaluations": {
            "Le Service de la Scolarité": {"ratings": [2, 2, 3, 1, 2], "comment": "Les informations d'inscription L1 ne sont pas claires."},
            "La Bibliothèque Universitaire": {"ratings": [4, 3, 4, 3, 3], "comment": "Manque d'ordinateurs connectés."}
        },
        "generalComment": "Besoin de moderniser les secrétariats."
    },
    {
        "date": "2026-06-02T16:05:00Z",
        "faculty": "Services des Etudes Avancées",
        "level": "Doctorat",
        "evaluations": {
            "Services des Etudes Avancées": {"ratings": [5, 5, 4, 5, 4], "comment": "Excellent suivi pour la thèse."},
            "Les Ecoles Doctorales": {"ratings": [4, 5, 4, 4, 5], "comment": "Séminaires doctoraux très enrichissants."}
        },
        "generalComment": "Rien à redire."
    },
    {
        "date": "2026-06-03T11:12:45Z",
        "faculty": "Faculté des Sciences",
        "level": "Licence 2",
        "evaluations": {
            "Le Service Digital (Inscription & Réinscription et Authentification des diplômes)": {"ratings": [4, 4, 4, 5, 4], "comment": "L'inscription en ligne s'est faite très rapidement."},
            "Le Service de Sport (Jeux Art et Culture)": {"ratings": [3, 4, 3, 3, 2], "comment": "Manque d'équipements pour le basket."}
        },
        "generalComment": "Bonne expérience générale."
    },
    {
        "date": "2026-06-03T15:30:12Z",
        "faculty": "Centre de Recherche et de Formation en Infectiologie de Guinée",
        "level": "Master 2",
        "evaluations": {
            "Centre de Recherche et de Formation en Infectiologie de Guinée": {"ratings": [5, 5, 5, 4, 5], "comment": "Laboratoires de pointe au CERFIG."}
        },
        "generalComment": "Fier d'étudier ici."
    },
    {
        "date": "2026-06-04T08:20:00Z",
        "faculty": "Institut Chémin de Fer",
        "level": "Licence 2",
        "evaluations": {
            "Le Service de la Scolarité": {"ratings": [1, 2, 2, 2, 2], "comment": "Difficile d'avoir les relevés à temps."},
            "La Bibliothèque Universitaire": {"ratings": [4, 4, 3, 3, 3], "comment": "La connexion internet est lente."}
        },
        "generalComment": "Le secrétariat doit être plus réactif."
    },
    {
        "date": "2026-06-04T10:05:11Z",
        "faculty": "Le Service de la Scolarité",
        "level": "Personnel Administratif",
        "evaluations": {
            "Le Service de la Scolarité": {"ratings": [4, 4, 4, 3, 3], "comment": "Nous manquons de papier pour imprimer les relevés."}
        },
        "generalComment": "Besoin de plus de matériel de bureau."
    },
    {
        "date": "2026-06-04T12:40:00Z",
        "faculty": "La Bibliothèque Universitaire",
        "level": "Enseignant / Chercheur",
        "evaluations": {
            "La Bibliothèque Universitaire": {"ratings": [3, 4, 5, 4, 4], "comment": "Très bonne bibliothèque mais manque d'ouvrages récents."}
        },
        "generalComment": "Mettre à jour les abonnements aux revues scientifiques."
    },
    {
        "date": "2026-06-04T13:10:00Z",
        "faculty": "Centre Informatique",
        "level": "Licence 1",
        "evaluations": {
            "Le Service Digital (Inscription & Réinscription et Authentification des diplômes)": {"ratings": [2, 3, 2, 2, 2], "comment": "Le paiement des frais de scolarité en ligne a buggé."},
            "Le Service de Sport (Jeux Art et Culture)": {"ratings": [4, 4, 4, 5, 4], "comment": "Les tournois de football sont super !"}
        },
        "generalComment": "Améliorer les serveurs de paiement."
    }
]

# ---------------------------------------------------------------------------
# Base de données SQLite — Initialisation
# ---------------------------------------------------------------------------
def get_db():
    """Retourne une connexion SQLite avec Row Factory pour accès par nom de colonne."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    """Crée les tables et insère les utilisateurs par défaut si nécessaire."""
    conn = get_db()
    cursor = conn.cursor()

    # Table utilisateurs
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            name TEXT NOT NULL,
            status TEXT NOT NULL,
            faculty TEXT,
            level TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        )
    ''')

    # Table évaluations (les données JSON sont stockées en texte car la structure est flexible)
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS feedbacks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            date TEXT NOT NULL,
            faculty TEXT,
            level TEXT,
            evaluations TEXT NOT NULL,
            general_comment TEXT,
            submitted_at TEXT DEFAULT CURRENT_TIMESTAMP
        )
    ''')

    conn.commit()

    # Insérer les utilisateurs par défaut si la table est vide
    count = cursor.execute('SELECT COUNT(*) FROM users').fetchone()[0]
    if count == 0:
        for user in DEFAULT_USERS:
            cursor.execute(
                'INSERT INTO users (email, password, name, status, faculty, level) VALUES (?, ?, ?, ?, ?, ?)',
                (user['email'], user['password'], user['name'], user['status'], user['faculty'], user['level'])
            )
        conn.commit()
        print(f"[OK] {len(DEFAULT_USERS)} utilisateurs par defaut inseres dans la base de donnees.")

    conn.close()
    print(f"[OK] Base de donnees SQLite initialisee : {DB_PATH}")


# ---------------------------------------------------------------------------
# Routes — Frontend
# ---------------------------------------------------------------------------
@app.route('/')
def index():
    """Servir la page principale du chatbot UniEval."""
    return send_from_directory(STATIC_DIR, 'index.html')


# ---------------------------------------------------------------------------
# API — Authentification & Utilisateurs
# ---------------------------------------------------------------------------
@app.route('/api/auth/login', methods=['POST'])
def login():
    """Vérifier les identifiants de connexion d'un utilisateur."""
    data = request.get_json()
    email = data.get('email', '').strip().lower()
    password = data.get('password', '')

    if not email or not password:
        return jsonify({'success': False, 'message': 'Email et mot de passe requis.'}), 400

    conn = get_db()
    user = conn.execute(
        'SELECT * FROM users WHERE email = ? AND password = ?', (email, password)
    ).fetchone()
    conn.close()

    if user:
        return jsonify({'success': True, 'user': dict(user)})
    else:
        return jsonify({'success': False, 'message': 'Adresse e-mail ou mot de passe incorrect.'}), 401


@app.route('/api/auth/register', methods=['POST'])
def register():
    """Créer un nouveau compte utilisateur."""
    data = request.get_json()
    email = data.get('email', '').strip().lower()
    password = data.get('password', '')
    name = data.get('name', '').strip()
    status = data.get('status', '')
    faculty = data.get('faculty', '')
    level = data.get('level', '')

    if not email or not password or not name or not status:
        return jsonify({'success': False, 'message': 'Tous les champs obligatoires doivent être remplis.'}), 400

    conn = get_db()
    try:
        conn.execute(
            'INSERT INTO users (email, password, name, status, faculty, level) VALUES (?, ?, ?, ?, ?, ?)',
            (email, password, name, status, faculty, level)
        )
        conn.commit()
        user = conn.execute('SELECT * FROM users WHERE email = ?', (email,)).fetchone()
        conn.close()
        return jsonify({'success': True, 'user': dict(user)}), 201
    except sqlite3.IntegrityError:
        conn.close()
        return jsonify({'success': False, 'message': 'Cette adresse e-mail est déjà enregistrée.'}), 409


@app.route('/api/users/<email>', methods=['PUT'])
def update_user(email):
    """Mettre à jour le profil d'un utilisateur existant."""
    data = request.get_json()
    name = data.get('name', '').strip()
    password = data.get('password', '')
    status = data.get('status', '')
    faculty = data.get('faculty', '')
    level = data.get('level', '')

    if not name or not password:
        return jsonify({'success': False, 'message': 'Nom et mot de passe requis.'}), 400

    conn = get_db()
    result = conn.execute(
        'UPDATE users SET name=?, password=?, status=?, faculty=?, level=? WHERE email=?',
        (name, password, status, faculty, level, email.lower())
    )
    conn.commit()

    if result.rowcount == 0:
        conn.close()
        return jsonify({'success': False, 'message': 'Utilisateur introuvable.'}), 404

    user = conn.execute('SELECT * FROM users WHERE email = ?', (email.lower(),)).fetchone()
    conn.close()
    return jsonify({'success': True, 'user': dict(user)})


@app.route('/api/users', methods=['GET'])
def get_users():
    """Récupérer la liste de tous les utilisateurs (pour les admins)."""
    conn = get_db()
    users = conn.execute('SELECT * FROM users').fetchall()
    conn.close()
    return jsonify([dict(u) for u in users])


# ---------------------------------------------------------------------------
# API — Évaluations
# ---------------------------------------------------------------------------
@app.route('/api/feedbacks', methods=['GET'])
def get_feedbacks():
    """Récupérer toutes les évaluations enregistrées."""
    conn = get_db()
    rows = conn.execute('SELECT * FROM feedbacks ORDER BY submitted_at DESC').fetchall()
    conn.close()

    feedbacks = []
    for row in rows:
        fb = {
            'id': row['id'],
            'date': row['date'],
            'faculty': row['faculty'],
            'level': row['level'],
            'evaluations': json.loads(row['evaluations']),
            'generalComment': row['general_comment'],
        }
        feedbacks.append(fb)

    return jsonify(feedbacks)


@app.route('/api/feedbacks', methods=['POST'])
def save_feedback():
    """Enregistrer une nouvelle évaluation soumise par le chatbot."""
    data = request.get_json()

    date = data.get('date', datetime.utcnow().isoformat() + 'Z')
    faculty = data.get('faculty', '')
    level = data.get('level', '')
    evaluations = data.get('evaluations', {})
    general_comment = data.get('generalComment', '')

    if not evaluations:
        return jsonify({'success': False, 'message': 'Évaluation vide.'}), 400

    conn = get_db()
    conn.execute(
        'INSERT INTO feedbacks (date, faculty, level, evaluations, general_comment) VALUES (?, ?, ?, ?, ?)',
        (date, faculty, level, json.dumps(evaluations, ensure_ascii=False), general_comment)
    )
    conn.commit()
    conn.close()

    return jsonify({'success': True, 'message': 'Évaluation enregistrée avec succès !'}), 201


@app.route('/api/feedbacks/seed', methods=['POST'])
def seed_feedbacks():
    """Injecter les 10 évaluations de démonstration dans la base de données."""
    conn = get_db()
    for fb in MOCK_FEEDBACKS:
        conn.execute(
            'INSERT INTO feedbacks (date, faculty, level, evaluations, general_comment) VALUES (?, ?, ?, ?, ?)',
            (fb['date'], fb['faculty'], fb['level'],
             json.dumps(fb['evaluations'], ensure_ascii=False),
             fb.get('generalComment', ''))
        )
    conn.commit()
    conn.close()
    return jsonify({'success': True, 'message': f'{len(MOCK_FEEDBACKS)} évaluations de démonstration injectées.'}), 201


@app.route('/api/feedbacks/clear', methods=['POST'])
def clear_feedbacks():
    """Vider toutes les évaluations de la base de données."""
    conn = get_db()
    conn.execute('DELETE FROM feedbacks')
    conn.commit()
    conn.close()
    return jsonify({'success': True, 'message': 'Toutes les évaluations ont été supprimées.'})


# ---------------------------------------------------------------------------
# Lancement du serveur
# ---------------------------------------------------------------------------
if __name__ == '__main__':
    init_db()
    print("=" * 55)
    print("  UniEval -- Chatbot d'Evaluation UGANC")
    print("=" * 55)
    print("  Ouvrez votre navigateur sur : http://localhost:5000")
    print("  Appuyez sur CTRL+C pour arreter le serveur.")
    print("=" * 55)
    app.run(debug=False, port=5000)
