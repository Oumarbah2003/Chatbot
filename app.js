/* ==========================================================================
   UniEval Application Logic
   Author: Antigravity
   University: Gamal Abdel Nasser de Conakry (UGANC)
   ========================================================================== */

// --- Configuration Session ---
const SESSION_KEY = 'unieval_session';

// --- Correction sécurité : échappement HTML pour éviter les injections XSS ---
function escapeHTML(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

let currentUser = null;

// --- API Helpers (Backend Python/SQLite) ---
async function fetchFeedbacks() {
    if (!currentUser || !currentUser.email) return [];
    const response = await fetch(`/api/feedbacks?user_email=${encodeURIComponent(currentUser.email)}`);
    if (!response.ok) throw new Error("Erreur de recuperation des evaluations");
    return await response.json();
}

async function fetchUsers() {
    const response = await fetch('/api/users');
    if (!response.ok) throw new Error("Erreur de recuperation des utilisateurs");
    return await response.json();
}

async function saveFeedback(feedback) {
    try {
        const response = await fetch('/api/feedbacks', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(feedback)
        });
        const result = await response.json();
        if (response.ok && result.success) {
            showToast("Evaluation sauvegardee sur le serveur !", "cloud-upload");
        } else {
            showToast(result.message || "Erreur de sauvegarde de l'evaluation.", "alert-triangle");
        }
    } catch (err) {
        console.error(err);
        showToast("Erreur de connexion au serveur.", "alert-triangle");
    }
}

async function clearFeedbacks() {
    try {
        const response = await fetch('/api/feedbacks/clear', { method: 'POST' });
        const result = await response.json();
        if (response.ok && result.success) {
            showToast('Base de donnees reinitialisee !', 'trash-2');
        } else {
            showToast(result.message || "Erreur de reinitialisation.", "alert-triangle");
        }
    } catch (err) {
        console.error(err);
        showToast("Erreur de connexion au serveur.", "alert-triangle");
    }
}

// --- Listes Officielles de l'UGANC ---
const FACULTIES = [
    'Centre Informatique',
    'Faculté des Sciences',
    'Institut Polytechnique',
    'Institut Chémin de Fer',
    'Faculté des Sciences et Technique de la Santé',
    'Le Service de la Scolarité',
    'Le Service Digital (Inscription & Réinscription et Authentification des diplômes)',
    'La Bibliothèque Universitaire',
    'Centre Médical Universitaire',
    'Services des Etudes Avancées',
    'Les Ecoles Doctorales',
    'Centre de Recherche et de Formation en Infectiologie de Guinée',
    'Le Service de Sport (Jeux Art et Culture)'
];

const SERVICES = {
    scolarite: 'Le Service de la Scolarité',
    digital: 'Le Service Digital (Inscription & Réinscription et Authentification des diplômes)',
    bibliotheque: 'La Bibliothèque Universitaire',
    medical: 'Centre Médical Universitaire',
    etudes: 'Services des Etudes Avancées',
    ecoles: 'Les Ecoles Doctorales',
    infectio: 'Centre de Recherche et de Formation en Infectiologie de Guinée',
    sport: 'Le Service de Sport (Jeux Art et Culture)'
};

// Questions standardisées d'évaluation (modèle SERVQUAL)
const SERVICE_QUESTIONS = [
    "Accueil et rapidité de traitement de vos demandes.",
    "Qualité de service et compétence du personnel.",
    "Disponibilité et attention du personnel à vos besoins.",
    "Clarté et accessibilité des informations.",
    "Confort des locaux et qualité du matériel/équipements."
];

// Raccourcisseur de noms de services pour l'affichage compact
function shortenServiceName(name) {
    if (name.includes('Scolarité')) return 'Scolarité';
    if (name.includes('Digital')) return 'Service Digital';
    if (name.includes('Bibliothèque')) return 'Bibliothèque';
    if (name.includes('Médical')) return 'Centre Médical';
    if (name.includes('Etudes')) return 'Études Avancées';
    if (name.includes('Ecoles')) return 'Écoles Doctorales';
    if (name.includes('Infectiologie')) return 'Infectiologie (CERFIG)';
    if (name.includes('Sport')) return 'Sport & Culture';
    return name;
}

// --- Variables d'état ---
let currentTheme = localStorage.getItem('theme') || 'dark';
let currentView = 'welcome';
let chatState = {
    step: 'intro', // 'intro', 'level', 'service_menu', 'questions', 'comment', 'confirm_loop', 'general_comment', 'finish'
    answers: {
        faculty: '',
        level: '',
        evaluations: {}, // Key: Full service name, Value: { ratings: [5 ratings], comment: "" }
        generalComment: '',
        date: null
    },
    currentService: '', // key (ex: 'scolarite')
    currentQuestionIdx: 0 // 0 to 4
};

// Instance de graphiques globaux
let chartServicesInst = null;
let chartSentimentInst = null;
let chartFacultiesInst = null;

// --- Jeu de données fictives adapté à la nouvelle structure ---
const MOCK_FEEDBACKS = [
    {
        date: "2026-06-01T10:15:30Z",
        faculty: "Centre Informatique",
        level: "Licence 3",
        evaluations: {
            "Le Service de la Scolarité": {
                ratings: [4, 5, 3, 4, 4],
                comment: "L'accueil est sympa mais l'attente est longue."
            },
            "La Bibliothèque Universitaire": {
                ratings: [5, 4, 5, 5, 5],
                comment: "Excellent calme pour réviser."
            }
        },
        generalComment: "Bonne initiative d'évaluation."
    },
    {
        date: "2026-06-01T14:22:10Z",
        faculty: "Faculté des Sciences et Technique de la Santé",
        level: "Master 1",
        evaluations: {
            "Centre Médical Universitaire": {
                ratings: [4, 4, 5, 4, 3],
                comment: "Médecins compétents."
            },
            "Le Service Digital (Inscription & Réinscription et Authentification des diplômes)": {
                ratings: [2, 3, 2, 4, 3],
                comment: "Le portail d'authentification des diplômes beugue souvent."
            }
        },
        generalComment: "Améliorer la vitesse des serveurs."
    },
    {
        date: "2026-06-02T09:45:00Z",
        faculty: "Institut Polytechnique",
        level: "Licence 1",
        evaluations: {
            "Le Service de la Scolarité": {
                ratings: [2, 2, 3, 1, 2],
                comment: "Les informations d'inscription L1 ne sont pas claires."
            },
            "La Bibliothèque Universitaire": {
                ratings: [4, 3, 4, 3, 3],
                comment: "Manque d'ordinateurs connectés."
            }
        },
        generalComment: "Besoin de moderniser les secrétariats."
    },
    {
        date: "2026-06-02T16:05:00Z",
        faculty: "Services des Etudes Avancées",
        level: "Doctorat",
        evaluations: {
            "Services des Etudes Avancées": {
                ratings: [5, 5, 4, 5, 4],
                comment: "Excellent suivi pour la thèse."
            },
            "Les Ecoles Doctorales": {
                ratings: [4, 5, 4, 4, 5],
                comment: "Séminaires doctoraux très enrichissants."
            }
        },
        generalComment: "Rien à redire."
    },
    {
        date: "2026-06-03T11:12:45Z",
        faculty: "Faculté des Sciences",
        level: "Licence 2",
        evaluations: {
            "Le Service Digital (Inscription & Réinscription et Authentification des diplômes)": {
                ratings: [4, 4, 4, 5, 4],
                comment: "L'inscription en ligne s'est faite très rapidement."
            },
            "Le Service de Sport (Jeux Art et Culture)": {
                ratings: [3, 4, 3, 3, 2],
                comment: "Manque d'équipements pour le basket."
            }
        },
        generalComment: "Bonne expérience générale."
    },
    {
        date: "2026-06-03T15:30:12Z",
        faculty: "Centre de Recherche et de Formation en Infectiologie de Guinée",
        level: "Master 2",
        evaluations: {
            "Centre de Recherche et de Formation en Infectiologie de Guinée": {
                ratings: [5, 5, 5, 4, 5],
                comment: "Laboratoires de pointe au CERFIG."
            }
        },
        generalComment: "Fier d'étudier ici."
    },
    {
        date: "2026-06-04T08:20:00Z",
        faculty: "Institut Chémin de Fer",
        level: "Licence 2",
        evaluations: {
            "Le Service de la Scolarité": {
                ratings: [1, 2, 2, 2, 2],
                comment: "Difficile d'avoir les relevés à temps."
            },
            "La Bibliothèque Universitaire": {
                ratings: [4, 4, 3, 3, 3],
                comment: "La connexion internet est lente."
            }
        },
        generalComment: "Le secrétariat doit être plus réactif."
    },
    {
        date: "2026-06-04T10:05:11Z",
        faculty: "Le Service de la Scolarité",
        level: "Personnel Administratif",
        evaluations: {
            "Le Service de la Scolarité": {
                ratings: [4, 4, 4, 3, 3],
                comment: "Nous manquons de papier pour imprimer les relevés."
            }
        },
        generalComment: "Besoin de plus de matériel de bureau."
    },
    {
        date: "2026-06-04T12:40:00Z",
        faculty: "La Bibliothèque Universitaire",
        level: "Enseignant / Chercheur",
        evaluations: {
            "La Bibliothèque Universitaire": {
                ratings: [3, 4, 5, 4, 4],
                comment: "Très bonne bibliothèque mais manque d'ouvrages récents."
            }
        },
        generalComment: "Mettre à jour les abonnements aux revues scientifiques."
    },
    {
        date: "2026-06-04T13:10:00Z",
        faculty: "Centre Informatique",
        level: "Licence 1",
        evaluations: {
            "Le Service Digital (Inscription & Réinscription et Authentification des diplômes)": {
                ratings: [2, 3, 2, 2, 2],
                comment: "Le paiement des frais de scolarité en ligne a buggé."
            },
            "Le Service de Sport (Jeux Art et Culture)": {
                ratings: [4, 4, 4, 5, 4],
                comment: "Les tournois de football sont super !"
            }
        },
        generalComment: "Améliorer les serveurs de paiement."
    }
];

async function seedMockData() {
    try {
        const response = await fetch('/api/feedbacks/seed', { method: 'POST' });
        const result = await response.json();
        if (response.ok && result.success) {
            showToast("Retours de demonstration ont ete ajoutes !", "database");
            await updateAdminDashboard();
        } else {
            showToast(result.message || "Erreur lors de l'injection.", "alert-triangle");
        }
    } catch (err) {
        console.error(err);
        showToast("Erreur de connexion au serveur.", "alert-triangle");
    }
}

// Helper pour calculer la moyenne globale d'un feedback
function getFeedbackGlobalAverage(fb) {
    let sum = 0;
    let count = 0;
    Object.values(fb.evaluations).forEach(ev => {
        ev.ratings.forEach(r => {
            sum += r;
            count++;
        });
    });
    return count > 0 ? sum / count : 0;
}

// --- Initialisation au Chargement ---
document.addEventListener("DOMContentLoaded", () => {
    // Détection de compatibilité des navigateurs anciens
    try {
        if (!window.localStorage || typeof Promise === "undefined" || !window.fetch || !window.requestAnimationFrame) {
            const warningEl = document.getElementById('browser-warning');
            if (warningEl) warningEl.style.display = 'block';
        }
    } catch (e) {
        const warningEl = document.getElementById('browser-warning');
        if (warningEl) warningEl.style.display = 'block';
    }

    lucide.createIcons();
    
    document.documentElement.setAttribute('data-theme', currentTheme);

    // Les utilisateurs sont initialises sur le serveur backend

    document.getElementById('btn-logo').addEventListener('click', () => {
        if (currentUser && currentUser.status !== 'Étudiant') {
            switchView('admin');
        } else if (currentUser) {
            switchView('welcome');
        } else {
            switchView('auth');
        }
    });
    document.getElementById('nav-btn-chat').addEventListener('click', () => switchView('chatbot'));
    document.getElementById('nav-btn-admin').addEventListener('click', () => {
        if (currentUser && currentUser.status !== 'Étudiant') {
            switchView('admin');
        }
    });
    document.getElementById('btn-start-eval').addEventListener('click', () => {
        switchView('chatbot');
        startChatbot();
    });

    document.getElementById('btn-seed-data').addEventListener('click', seedMockData);
    document.getElementById('btn-clear-db').addEventListener('click', async () => {
        if(confirm("Êtes-vous sûr de vouloir vider toutes les données d'évaluation ?")) {
            await clearFeedbacks();
            await updateAdminDashboard();
        }
    });
    document.getElementById('btn-export-csv').addEventListener('click', exportToCSV);
    document.getElementById('btn-export-json').addEventListener('click', exportToJSON);

    // --- Administration : Gestion des Onglets ---
    const adminTabs = document.querySelectorAll('.admin-tab');
    adminTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const target = tab.getAttribute('data-admin-tab');
            
            // UI Update
            adminTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            
            document.querySelectorAll('.admin-tab-content').forEach(content => {
                content.classList.remove('active');
                content.style.display = 'none';
            });
            
            const activeContent = document.getElementById(`admin-tab-${target}`);
            if (activeContent) {
                activeContent.classList.add('active');
                activeContent.style.display = 'block';
                
                if (target === 'users') {
                    renderUserManagement();
                }
            }
        });
    });

    // Recherche utilisateurs
    const userSearchInput = document.getElementById('user-filter-search');
    if (userSearchInput) {
        userSearchInput.addEventListener('input', () => renderUserManagement());
    }

    // --- CDC : Onglets et Modal d'aide ---
    const btnHelp = document.getElementById('btn-help');
    const helpModalOverlay = document.getElementById('help-modal-overlay');
    const btnCloseHelp = document.getElementById('btn-close-help');
    const helpTabs = document.querySelectorAll('.help-tab');
    const helpTabContents = document.querySelectorAll('.help-tab-content');

    if (btnHelp && helpModalOverlay && btnCloseHelp) {
        btnHelp.addEventListener('click', () => {
            helpModalOverlay.style.display = 'flex';
        });

        btnCloseHelp.addEventListener('click', () => {
            helpModalOverlay.style.display = 'none';
        });

        helpModalOverlay.addEventListener('click', (e) => {
            if (e.target === helpModalOverlay) {
                helpModalOverlay.style.display = 'none';
            }
        });

        helpTabs.forEach(tab => {
            tab.addEventListener('click', () => {
                const targetTab = tab.getAttribute('data-tab');
                helpTabs.forEach(t => t.classList.remove('active'));
                helpTabContents.forEach(c => c.classList.remove('active'));
                tab.classList.add('active');
                const targetContent = document.getElementById(`help-tab-${targetTab}`);
                if (targetContent) {
                    targetContent.classList.add('active');
                }
            });
        });
    }

    // --- CDC : Bannière d'Alerte Export ---
    const btnAlertExport = document.getElementById('btn-alert-export-csv');
    const btnAlertDismiss = document.getElementById('btn-alert-dismiss');
    
    if (btnAlertExport) {
        btnAlertExport.addEventListener('click', exportToCSV);
    }
    if (btnAlertDismiss) {
        btnAlertDismiss.addEventListener('click', () => {
            sessionStorage.setItem('unieval_exported_session', 'true');
            const banner = document.getElementById('export-alert-banner');
            if (banner) banner.style.display = 'none';
        });
    }

    // --- CDC : Modification de Profil ---
    const userProfileClick = document.getElementById('user-profile-click');
    const profileModalOverlay = document.getElementById('profile-modal-overlay');
    const btnCloseProfile = document.getElementById('btn-close-profile');
    const btnCancelProfile = document.getElementById('btn-cancel-profile');
    const profileEditForm = document.getElementById('profile-edit-form');
    const profileStatus = document.getElementById('profile-status');
    const groupProfileLevel = document.getElementById('group-profile-level');

    if (userProfileClick && profileModalOverlay && btnCloseProfile && btnCancelProfile && profileEditForm) {
        const toggleProfileLevel = () => {
            if (profileStatus.value === 'Étudiant') {
                groupProfileLevel.style.display = 'block';
            } else {
                groupProfileLevel.style.display = 'none';
            }
        };

        profileStatus.addEventListener('change', toggleProfileLevel);

        userProfileClick.addEventListener('click', () => {
            if (currentUser) {
                document.getElementById('profile-email').value = currentUser.email;
                document.getElementById('profile-name').value = currentUser.name;
                document.getElementById('profile-password').value = currentUser.password;
                document.getElementById('profile-status').value = currentUser.status;
                document.getElementById('profile-faculty').value = currentUser.faculty || 'Centre Informatique';
                document.getElementById('profile-level').value = currentUser.level || 'Licence 3';
                document.getElementById('profile-id').value = currentUser.university_id || 'N/A';
                toggleProfileLevel();
                document.getElementById('profile-error-msg').style.display = 'none';
                profileModalOverlay.style.display = 'flex';
            }
        });

        const closeProfileModal = () => {
            profileModalOverlay.style.display = 'none';
        };

        btnCloseProfile.addEventListener('click', closeProfileModal);
        btnCancelProfile.addEventListener('click', closeProfileModal);
        
        profileModalOverlay.addEventListener('click', (e) => {
            if (e.target === profileModalOverlay) {
                closeProfileModal();
            }
        });

        profileEditForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('profile-email').value;
            const name = document.getElementById('profile-name').value.trim();
            const password = document.getElementById('profile-password').value;
            const status = profileStatus.value;
            const faculty = document.getElementById('profile-faculty').value;
            const level = status === 'Étudiant' ? document.getElementById('profile-level').value : '';

            const errorMsg = document.getElementById('profile-error-msg');
            errorMsg.style.display = 'none';

            if (!name || !password) {
                errorMsg.textContent = "Le nom et le mot de passe ne peuvent pas être vides.";
                errorMsg.style.display = 'block';
                return;
            }

            try {
                const response = await fetch(`/api/users/${encodeURIComponent(email)}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name, password, status, faculty, level, university_id: document.getElementById('profile-id').value })
                });
                const result = await response.json();
                if (response.ok && result.success) {
                    currentUser = result.user;
                    localStorage.setItem(SESSION_KEY, JSON.stringify(currentUser));

                    checkAuth();
                    closeProfileModal();
                    showToast("Profil mis à jour avec succès !", "user-check");
                } else {
                    errorMsg.textContent = result.message || "Erreur lors de la mise à jour du profil.";
                    errorMsg.style.display = 'block';
                }
            } catch (err) {
                console.error(err);
                errorMsg.textContent = "Erreur de connexion au serveur.";
                errorMsg.style.display = 'block';
            }
        });
    }

    document.getElementById('filter-search').addEventListener('input', updateAdminDashboard);
    document.getElementById('filter-service').addEventListener('change', updateAdminDashboard);
    document.getElementById('filter-faculty').addEventListener('change', updateAdminDashboard);
    document.getElementById('filter-sentiment').addEventListener('change', updateAdminDashboard);

    document.getElementById('theme-toggle').addEventListener('click', toggleTheme);

    // Formulaires de connexion et d'inscription
    document.getElementById('login-form').addEventListener('submit', handleLogin);
    document.getElementById('register-form').addEventListener('submit', handleRegister);
    document.getElementById('register-status').addEventListener('change', handleStatusChange);
    
    // Basculer entre connexion et inscription
    document.getElementById('link-goto-register').addEventListener('click', (e) => {
        e.preventDefault();
        document.getElementById('login-card').classList.remove('active');
        document.getElementById('register-card').classList.add('active');
    });
    document.getElementById('link-goto-login').addEventListener('click', (e) => {
        e.preventDefault();
        document.getElementById('register-card').classList.remove('active');
        document.getElementById('login-card').classList.add('active');
    });

    // Boutons de déconnexion et de succès
    const logoutBtns = ['btn-logout', 'btn-success-logout'];
    logoutBtns.forEach(id => {
        const btn = document.getElementById(id);
        if (btn) btn.addEventListener('click', logoutUser);
    });

    const successRestartBtn = document.getElementById('btn-success-restart');
    if (successRestartBtn) {
        successRestartBtn.addEventListener('click', () => {
            switchView('chatbot');
            startChatbot();
        });
    }
    
    // Note : les données de démo sont injectées uniquement via le bouton "Injecter Données Démo"

    // Vérifier l'authentification active
    checkAuth();
});

// --- Theme Toggle ---
function toggleTheme() {
    currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', currentTheme);
    localStorage.setItem('theme', currentTheme);
    if (currentView === 'admin') {
        updateAdminDashboard();
    }
}

// --- Routage ---
function switchView(viewName) {
    if (viewName === 'admin' && currentUser && currentUser.status === 'Étudiant') {
        showToast("Accès refusé réservé à l'administration.", 'shield-alert');
        return;
    }

    console.log(`App: Switching view to ${viewName}`);
    currentView = viewName;
    
    // Navigation visual update
    document.getElementById('nav-btn-chat').classList.remove('active', 'btn-secondary');
    document.getElementById('nav-btn-admin').classList.remove('active', 'btn-secondary');
    
    if (viewName === 'chatbot') {
        document.getElementById('nav-btn-chat').classList.add('active', 'btn-secondary');
    } else if (viewName === 'admin') {
        document.getElementById('nav-btn-admin').classList.add('active', 'btn-secondary');
    }

    document.querySelectorAll('.view-section').forEach(section => {
        section.classList.remove('active');
        section.style.display = 'none';
    });

    const activeView = document.getElementById(`${viewName}-view`);
    if (activeView) {
        activeView.classList.add('active');
        activeView.style.display = 'block';
    }

    // Gestion de la visibilité des onglets Admin (Uniquement pour le role d'administration globale)
    const adminTabsNav = document.getElementById('admin-tabs-nav');
    if (adminTabsNav) {
        const isAdmin = currentUser && (
            currentUser.status.includes('Administration') || 
            currentUser.status === 'Autre' ||
            currentUser.status === 'Admin'
        );
        
        if (viewName === 'admin' && isAdmin) {
            adminTabsNav.style.display = 'flex';
        } else {
            adminTabsNav.style.display = 'none';
        }
    }

    if (viewName === 'admin') {
        // Retour par défaut sur l'onglet Stats lors de l'accès au Dashboard
        const statsTab = document.querySelector('[data-admin-tab="stats"]');
        if (statsTab) statsTab.click();
        updateAdminDashboard();
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// --- Authentification et Session ---
function checkAuth() {
    const sessionData = localStorage.getItem(SESSION_KEY);
    if (!sessionData) {
        logoutUser();
        return;
    }
    
    currentUser = JSON.parse(sessionData);
    
    // Mettre à jour l'affichage de l'utilisateur
    const userNameEl = document.getElementById('user-name-display');
    const userStatusEl = document.getElementById('user-status-display');
    if (userNameEl) userNameEl.textContent = currentUser.name;
    if (userStatusEl) userStatusEl.textContent = currentUser.status;
    
    const profileHeader = document.getElementById('user-profile-header');
    const navRoutes = document.getElementById('nav-routes');
    if (profileHeader) profileHeader.style.display = 'flex';
    if (navRoutes) navRoutes.style.display = 'flex';
    
    // Gérer les routes affichées selon le rôle
    if (currentUser.status === 'Étudiant') {
        console.log("App: Student detected, switching to welcome view");
        document.getElementById('nav-btn-chat').style.display = 'inline-flex';
        document.getElementById('nav-btn-admin').style.display = 'none';
        
        if (currentView === 'auth' || currentView === 'admin') {
            switchView('welcome');
        } else {
            switchView(currentView);
        }
    } else {
        console.log("App: Admin/Staff detected, switching to admin view");
        // Administration / Personnels
        document.getElementById('nav-btn-chat').style.display = 'none';
        document.getElementById('nav-btn-admin').style.display = 'inline-flex';
        
        switchView('admin');
    }
}

function loginUser(user) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    checkAuth();
}

function logoutUser() {
    localStorage.removeItem(SESSION_KEY);
    currentUser = null;
    
    document.getElementById('user-profile-header').style.display = 'none';
    document.getElementById('nav-routes').style.display = 'none';
    
    switchView('auth');
}

async function handleLogin(e) {
    e.preventDefault();
    const email = document.getElementById('login-email').value.trim().toLowerCase();
    const password = document.getElementById('login-password').value;
    const errorMsg = document.getElementById('login-error-msg');
    
    errorMsg.style.display = 'none';
    
    try {
        const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        const result = await response.json();
        if (response.ok && result.success) {
            loginUser(result.user);
            showToast(`Ravi de vous revoir, ${result.user.name} !`, 'unlock');
            document.getElementById('login-form').reset();
        } else {
            errorMsg.textContent = result.message || "Adresse e-mail ou mot de passe incorrect.";
            errorMsg.style.display = 'block';
        }
    } catch (err) {
        console.error(err);
        errorMsg.textContent = "Erreur de connexion au serveur.";
        errorMsg.style.display = 'block';
    }
}

async function handleRegister(e) {
    e.preventDefault();
    const name = document.getElementById('register-name').value.trim();
    const email = document.getElementById('register-email').value.trim().toLowerCase();
    const password = document.getElementById('register-password').value;
    const status = document.getElementById('register-status').value;
    const faculty = document.getElementById('register-faculty').value;
    const level = status === 'Étudiant' ? document.getElementById('register-level').value : '';
    
    const errorMsg = document.getElementById('register-error-msg');
    errorMsg.style.display = 'none';
    
    try {
        const response = await fetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, email, password, university_id: document.getElementById('reg-id').value, status, faculty, level })
        });
        const result = await response.json();
        if (response.ok && result.success) {
            loginUser(result.user);
            showToast("Compte créé avec succès !", 'user-check');
            document.getElementById('register-form').reset();
        } else {
            errorMsg.textContent = result.message || "Erreur lors de la création du compte.";
            errorMsg.style.display = 'block';
        }
    } catch (err) {
        console.error(err);
        errorMsg.textContent = "Erreur de connexion au serveur.";
        errorMsg.style.display = 'block';
    }
}

function handleStatusChange() {
    const status = document.getElementById('register-status').value;
    const levelGroup = document.getElementById('group-register-level');
    const levelSelect = document.getElementById('register-level');
    
    if (status === 'Étudiant') {
        levelGroup.style.display = 'flex';
        levelSelect.required = true;
    } else {
        levelGroup.style.display = 'none';
        levelSelect.required = false;
        levelSelect.value = '';
    }
}

// --- Toast ---
function showToast(message, iconName = 'info') {
    const toast = document.getElementById('toast');
    const toastMsg = document.getElementById('toast-message');
    const toastIcon = document.getElementById('toast-icon');

    toastIcon.setAttribute('data-lucide', iconName);
    toastMsg.textContent = message;
    
    lucide.createIcons();

    toast.classList.add('active');
    setTimeout(() => {
        toast.classList.remove('active');
    }, 3000);
}


// ==========================================================================
// CHATBOT FLOW ENGINE
// ==========================================================================

function startChatbot() {
    console.log("App: Starting chatbot flow");
    chatState = {
        step: 'service_menu',
        answers: {
            faculty: currentUser ? currentUser.faculty : '',
            level: currentUser ? currentUser.level : '',
            evaluations: {},
            generalComment: '',
            date: null
        },
        currentService: '',
        currentQuestionIdx: 0
    };
    
    // Réinitialiser la sidebar de progression
    document.querySelectorAll('.step-item').forEach(el => {
        el.className = 'step-item';
        const icon = el.querySelector('svg');
        if (icon) icon.setAttribute('data-lucide', 'circle');
    });
    
    document.getElementById('step-id').className = 'step-item completed';
    const firstItem = document.getElementById('step-id');
    if (firstItem) {
        firstItem.className = 'step-item completed';
        const firstIcon = firstItem.querySelector('i, svg');
        if (firstIcon) firstIcon.setAttribute('data-lucide', 'check-circle-2');
    }
    
    const serviceItem = document.getElementById('step-service-select');
    if (serviceItem) {
        serviceItem.className = 'step-item current';
        const secondIcon = serviceItem.querySelector('i, svg');
        if (secondIcon) secondIcon.setAttribute('data-lucide', 'circle-dot');
    }
    
    const chatBox = document.getElementById('chat-messages');
    if (chatBox) chatBox.innerHTML = '';
    
    updateProgress();
    runChatStep();
}

function updateProgress() {
    // Calcul de progression approximatif basé sur l'étape
    let pct = 0;
    if (chatState.step === 'intro') pct = 5;
    else if (chatState.step === 'level') pct = 15;
    else if (chatState.step === 'service_menu') pct = 30;
    else if (chatState.step === 'questions') {
        pct = 35 + (chatState.currentQuestionIdx * 8);
    }
    else if (chatState.step === 'comment') pct = 80;
    else if (chatState.step === 'confirm_loop') pct = 85;
    else if (chatState.step === 'general_comment') pct = 95;
    else if (chatState.step === 'finish') pct = 100;

    document.getElementById('progress-percentage').textContent = `${pct}%`;
    document.getElementById('progress-fill').style.width = `${pct}%`;
}

function updateSidebarStepsUI() {
    let activeId = 'step-id';
    
    if (chatState.step === 'intro' || chatState.step === 'level') {
        activeId = 'step-id';
    } else if (chatState.step === 'service_menu') {
        activeId = 'step-service-select';
    } else if (chatState.step === 'questions') {
        activeId = 'step-questions';
    } else if (chatState.step === 'comment') {
        activeId = 'step-comment';
    } else {
        activeId = 'step-finish';
    }

    const listItems = document.querySelectorAll('.step-item');
    let currentFound = false;

    listItems.forEach(item => {
        if (item.id === activeId) {
            item.className = 'step-item current';
            item.querySelector('svg').setAttribute('data-lucide', 'circle-dot');
            currentFound = true;
        } else if (!currentFound) {
            item.className = 'step-item completed';
            item.querySelector('svg').setAttribute('data-lucide', 'check-circle-2');
        } else {
            item.className = 'step-item';
            item.querySelector('svg').setAttribute('data-lucide', 'circle');
        }
    });

    lucide.createIcons();
}

function runChatStep() {
    updateSidebarStepsUI();
    updateProgress();

    const inputArea = document.getElementById('chat-input-area');
    inputArea.innerHTML = '';

    let messagesToShow = [];

    switch (chatState.step) {
        case 'intro':
            messagesToShow = [
                "Bonjour ! Je suis **UniEval**, l'assistant d'évaluation des services de l'UGANC. 🇬🇳😊",
                "Votre avis est essentiel pour cibler les améliorations prioritaires sur le campus.",
                "Pour commencer, merci de sélectionner votre **Faculté, Institut ou Service d'appartenance** :"
            ];
            break;
        case 'level':
            messagesToShow = [
                "Merci. Et quel est votre **niveau d'études** actuel (ou votre statut) ?"
            ];
            break;
        case 'service_menu':
            const evaluatedCount = Object.keys(chatState.answers.evaluations).length;
            if (evaluatedCount === 0) {
                messagesToShow = [
                    "Parfait, votre profil est configuré !",
                    "Voici la liste des services de l'université. **Quel service souhaitez-vous évaluer en premier ?**"
                ];
            } else {
                messagesToShow = [
                    "Retour au menu. **Quel autre service universitaire souhaitez-vous évaluer ?**"
                ];
            }
            break;
        case 'questions':
            if (chatState.currentQuestionIdx === 0) {
                messagesToShow = [
                    `Début de l'évaluation pour : **${SERVICES[chatState.currentService]}**.`,
                    `**Question 1** : Comment évaluez-vous l'**${SERVICE_QUESTIONS[0]}** ?`
                ];
            } else {
                messagesToShow = [
                    `**Question ${chatState.currentQuestionIdx + 1}** : Concernant ce service, comment évaluez-vous l'**${SERVICE_QUESTIONS[chatState.currentQuestionIdx]}** ?`
                ];
            }
            break;
        case 'comment':
            messagesToShow = [
                `Avez-vous des **remarques, difficultés rencontrées ou suggestions** spécifiques pour **${SERVICES[chatState.currentService]}** ? (Facultatif)`
            ];
            break;
        case 'confirm_loop':
            messagesToShow = [
                `L'évaluation pour le service **${shortenServiceName(SERVICES[chatState.currentService])}** a été enregistrée avec succès. ✔️`,
                "Souhaitez-vous évaluer un autre service universitaire ?"
            ];
            break;
        case 'general_comment':
            messagesToShow = [
                "Excellent ! Vos avis détaillés sont enregistrés.",
                "Avant d'envoyer votre formulaire, si vous avez une **remarque ou suggestion générale** pour l'administration de l'UGANC, écrivez-la ici :"
            ];
            break;
        case 'finish':
            messagesToShow = [
                "C'est envoyé ! Votre évaluation globale a été soumise avec succès dans notre base de données. 🎓✨",
                "Merci infiniment d'avoir pris le temps de nous répondre. Vos remarques seront transmises aux responsables de service."
            ];
            break;
    }

    showBotMessages(messagesToShow, 0, () => {
        renderInputWidget();
    });
}

function showBotMessages(messages, idx, onComplete) {
    if (idx >= messages.length) {
        onComplete();
        return;
    }

    const chatBox = document.getElementById('chat-messages');

    const typingMsg = document.createElement('div');
    typingMsg.className = 'message bot';
    typingMsg.innerHTML = `
        <div class="message-avatar"><i data-lucide="bot"></i></div>
        <div class="message-content">
            <div class="typing-indicator">
                <span class="typing-dot"></span>
                <span class="typing-dot"></span>
                <span class="typing-dot"></span>
            </div>
        </div>
    `;
    chatBox.appendChild(typingMsg);
    lucide.createIcons();
    chatBox.scrollTop = chatBox.scrollHeight;

    const delay = Math.max(700, messages[idx].length * 12);
    setTimeout(() => {
        if (chatBox.contains(typingMsg)) {
            chatBox.removeChild(typingMsg);
        }

        addMessageBubble('bot', formatMarkdown(messages[idx]));
        chatBox.scrollTop = chatBox.scrollHeight;

        showBotMessages(messages, idx + 1, onComplete);
    }, delay);
}

function formatMarkdown(text) {
    return text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
}

function addMessageBubble(sender, contentHTML) {
    const chatBox = document.getElementById('chat-messages');
    const msg = document.createElement('div');
    msg.className = `message ${sender}`;
    
    const avatarIcon = sender === 'bot' ? 'bot' : 'user';
    msg.innerHTML = `
        <div class="message-avatar"><i data-lucide="${avatarIcon}"></i></div>
        <div class="message-content">${contentHTML}</div>
    `;
    
    chatBox.appendChild(msg);
    lucide.createIcons();
}

function renderInputWidget() {
    const inputArea = document.getElementById('chat-input-area');
    
    switch (chatState.step) {
        case 'intro':
            const facultyWidget = document.createElement('div');
            facultyWidget.className = 'chat-widget options-widget';
            // Permettre le défilement si trop d'éléments
            facultyWidget.style.maxHeight = '240px';
            facultyWidget.style.overflowY = 'auto';
            facultyWidget.style.paddingRight = '6px';
            
            FACULTIES.forEach(fac => {
                const btn = document.createElement('button');
                btn.className = 'option-card-btn';
                btn.innerHTML = `<span>${fac}</span> <i data-lucide="chevron-right"></i>`;
                btn.addEventListener('click', () => {
                    handleUserAnswer(fac, fac);
                });
                facultyWidget.appendChild(btn);
            });
            inputArea.appendChild(facultyWidget);
            break;

        case 'level':
            const levels = ['Licence 1', 'Licence 2', 'Licence 3', 'Master 1', 'Master 2', 'Doctorat', 'Enseignant / Chercheur', 'Personnel Administratif', 'Autre'];
            const levelWidget = document.createElement('div');
            levelWidget.className = 'chat-widget options-widget';
            levelWidget.style.maxHeight = '240px';
            levelWidget.style.overflowY = 'auto';
            
            levels.forEach(lvl => {
                const btn = document.createElement('button');
                btn.className = 'option-card-btn';
                btn.innerHTML = `<span>${lvl}</span> <i data-lucide="chevron-right"></i>`;
                btn.addEventListener('click', () => {
                    handleUserAnswer(lvl, lvl);
                });
                levelWidget.appendChild(btn);
            });
            inputArea.appendChild(levelWidget);
            break;

        case 'service_menu':
            const menuWidget = document.createElement('div');
            menuWidget.className = 'chat-widget options-widget';
            menuWidget.style.maxHeight = '240px';
            menuWidget.style.overflowY = 'auto';
            
            const evaluatedServiceNames = Object.keys(chatState.answers.evaluations);
            const remainingServices = Object.entries(SERVICES).filter(([key, name]) => !evaluatedServiceNames.includes(name));

            remainingServices.forEach(([key, name]) => {
                const btn = document.createElement('button');
                btn.className = 'option-card-btn';
                btn.innerHTML = `<span>${shortenServiceName(name)}</span> <i data-lucide="star"></i>`;
                btn.addEventListener('click', () => {
                    handleUserAnswer(key, `Évaluer : ${shortenServiceName(name)}`);
                });
                menuWidget.appendChild(btn);
            });
            inputArea.appendChild(menuWidget);
            break;

        case 'questions':
            const starsWidget = document.createElement('div');
            starsWidget.className = 'chat-widget';
            
            const emojis = [
                { val: 1, char: '😠', label: '1/5' },
                { val: 2, char: '🙁', label: '2/5' },
                { val: 3, char: '😐', label: '3/5' },
                { val: 4, char: '🙂', label: '4/5' },
                { val: 5, char: '😁', label: '5/5' }
            ];

            const emGrid = document.createElement('div');
            emGrid.className = 'emojis-rating';

            emojis.forEach(emo => {
                const btn = document.createElement('button');
                btn.className = 'emoji-btn';
                btn.innerHTML = `
                    <span class="emoji-face">${emo.char}</span>
                    <span class="emoji-lbl">${emo.label}</span>
                `;
                btn.addEventListener('click', () => {
                    handleUserAnswer(emo.val, `${emo.char} (${emo.val}/5)`);
                });
                emGrid.appendChild(btn);
            });
            starsWidget.appendChild(emGrid);
            inputArea.appendChild(starsWidget);
            break;

        case 'comment':
        case 'general_comment':
            const textWrapper = document.createElement('div');
            textWrapper.className = 'chat-widget text-input-wrapper';
            
            const txtInput = document.createElement('input');
            txtInput.type = 'text';
            txtInput.placeholder = 'Écrivez votre commentaire ici...';
            txtInput.id = 'chat-txt-input';
            txtInput.autocomplete = 'off';

            const sendBtn = document.createElement('button');
            sendBtn.className = 'btn btn-primary';
            sendBtn.innerHTML = `<span>Envoyer</span> <i data-lucide="send"></i>`;
            
            const skipBtn = document.createElement('button');
            skipBtn.className = 'btn btn-secondary-outline';
            skipBtn.textContent = 'Passer';

            const submitText = () => {
                const val = txtInput.value.trim();
                if (val) {
                    handleUserAnswer(val, val);
                } else {
                    handleUserAnswer('', 'Passé ⏭️');
                }
            };

            sendBtn.addEventListener('click', submitText);
            txtInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') submitText();
            });
            skipBtn.addEventListener('click', () => {
                handleUserAnswer('', 'Passé ⏭️');
            });

            textWrapper.appendChild(txtInput);
            textWrapper.appendChild(sendBtn);
            textWrapper.appendChild(skipBtn);
            
            inputArea.appendChild(textWrapper);
            txtInput.focus();
            break;

        case 'confirm_loop':
            const loopWidget = document.createElement('div');
            loopWidget.className = 'chat-widget options-widget';

            const evaluatedCountNow = Object.keys(chatState.answers.evaluations).length;
            const remainingCountNow = Object.keys(SERVICES).length - evaluatedCountNow;

            if (remainingCountNow > 0) {
                const btnYes = document.createElement('button');
                btnYes.className = 'option-card-btn';
                btnYes.innerHTML = `<span>Oui, évaluer un autre service (${remainingCountNow} restants)</span> <i data-lucide="plus-circle"></i>`;
                btnYes.addEventListener('click', () => {
                    handleUserAnswer('yes', 'Oui, évaluer un autre service');
                });
                loopWidget.appendChild(btnYes);
            }

            const btnNo = document.createElement('button');
            btnNo.className = 'option-card-btn';
            btnNo.style.border = '1px solid var(--accent-secondary)';
            btnNo.innerHTML = `<span>Non, terminer et envoyer</span> <i data-lucide="check-square"></i>`;
            btnNo.addEventListener('click', () => {
                handleUserAnswer('no', 'Non, terminer et envoyer');
            });
            loopWidget.appendChild(btnNo);

            inputArea.appendChild(loopWidget);
            break;

        case 'finish':
            const endWidget = document.createElement('div');
            endWidget.className = 'chat-widget options-widget';
            
            const btnRestart = document.createElement('button');
            btnRestart.className = 'btn btn-primary';
            btnRestart.innerHTML = `<i data-lucide="refresh-cw"></i> <span>Nouvelle évaluation</span>`;
            btnRestart.addEventListener('click', startChatbot);

            const btnAdmin = document.createElement('button');
            btnAdmin.className = 'btn btn-secondary-outline';
            btnAdmin.innerHTML = `<i data-lucide="shield-check"></i> <span>Espace Administration</span>`;
            btnAdmin.addEventListener('click', () => {
                if (currentUser && currentUser.status !== 'Étudiant') {
                    switchView('admin');
                } else {
                    showToast("Accès réservé à l'administration.", 'shield-alert');
                }
            });

            endWidget.appendChild(btnRestart);
            endWidget.appendChild(btnAdmin);
            inputArea.appendChild(endWidget);
            break;
    }
    
    lucide.createIcons();
    const chatBox = document.getElementById('chat-messages');
    chatBox.scrollTop = chatBox.scrollHeight;
}

function handleUserAnswer(value, displayText) {
    addMessageBubble('user', displayText);
    
    setTimeout(async () => {
        // Logique de transition de la machine à états
        if (chatState.step === 'intro') {
            chatState.answers.faculty = value;
            chatState.step = 'level';
            runChatStep();
        } 
        else if (chatState.step === 'level') {
            chatState.answers.level = value;
            chatState.step = 'service_menu';
            runChatStep();
        } 
        else if (chatState.step === 'service_menu') {
            chatState.currentService = value; // key (ex: 'scolarite')
            chatState.currentQuestionIdx = 0;
            chatState.answers.evaluations[SERVICES[value]] = {
                ratings: [],
                comment: ""
            };
            chatState.step = 'questions';
            runChatStep();
        } 
        else if (chatState.step === 'questions') {
            const serviceName = SERVICES[chatState.currentService];
            chatState.answers.evaluations[serviceName].ratings.push(value);
            
            if (chatState.currentQuestionIdx < 4) {
                chatState.currentQuestionIdx++;
                runChatStep();
            } else {
                chatState.step = 'comment';
                runChatStep();
            }
        } 
        else if (chatState.step === 'comment') {
            const serviceName = SERVICES[chatState.currentService];
            chatState.answers.evaluations[serviceName].comment = value;
            chatState.step = 'confirm_loop';
            runChatStep();
        } 
        else if (chatState.step === 'confirm_loop') {
            if (value === 'yes') {
                chatState.step = 'service_menu';
                runChatStep();
            } else {
                chatState.step = 'general_comment';
                runChatStep();
            }
        } 
        else if (chatState.step === 'general_comment') {
            chatState.answers.generalComment = value;
            chatState.answers.date = new Date().toISOString();
            await saveFeedback(chatState.answers);
            
            // Afficher les messages de remerciement (étape finish) avant de rediriger
            chatState.step = 'finish';
            runChatStep();
            setTimeout(() => switchView('success'), 3200);
        }
    }, 450);
}


// ==========================================================================
// ADMINISTRATION & VISUALISATIONS CHART.JS
// ==========================================================================

async function updateAdminDashboard() {
    let rawFeedbacks = [];
    try {
        rawFeedbacks = await fetchFeedbacks();
    } catch (err) {
        console.error(err);
        showToast("Erreur lors de la recuperation des evaluations.", "alert-triangle");
    }

    // --- CDC : Alerte préventive export si > 5 évaluations ---
    const exportAlertBanner = document.getElementById('export-alert-banner');
    if (exportAlertBanner) {
        if (rawFeedbacks.length > 5 && !sessionStorage.getItem('unieval_exported_session')) {
            exportAlertBanner.style.display = 'flex';
        } else {
            exportAlertBanner.style.display = 'none';
        }
    }
    
    const searchQuery = document.getElementById('filter-search').value.toLowerCase();
    const serviceFilter = document.getElementById('filter-service').value;
    const facultyFilter = document.getElementById('filter-faculty').value;
    const sentimentFilter = document.getElementById('filter-sentiment').value;

    const filteredFeedbacks = rawFeedbacks.filter(fb => {
        // Filtre Affiliation
        if (facultyFilter !== 'all' && fb.faculty !== facultyFilter) return false;
        
        // Filtre Service (exclut si le service spécifié n'a pas été évalué dans cette soumission)
        if (serviceFilter !== 'all') {
            const fullSrvName = SERVICES[serviceFilter];
            if (!fb.evaluations[fullSrvName]) return false;
        }

        // Filtre Sentiment — utilise la moyenne du service ciblé si un filtre service est actif,
        // sinon la moyenne globale de la soumission (correction bug filtre croisé)
        let avg;
        if (sentimentFilter !== 'all' && serviceFilter !== 'all') {
            const targetName = SERVICES[serviceFilter];
            const targetEval = fb.evaluations[targetName];
            if (targetEval && targetEval.ratings.length > 0) {
                avg = targetEval.ratings.reduce((a, b) => a + b, 0) / targetEval.ratings.length;
            } else {
                avg = 0;
            }
        } else {
            avg = getFeedbackGlobalAverage(fb);
        }
        if (sentimentFilter === 'positive' && avg < 3.5) return false;
        if (sentimentFilter === 'neutral' && (avg < 2.5 || avg >= 3.5)) return false;
        if (sentimentFilter === 'negative' && avg >= 2.5) return false;

        // Recherche textuelle dans les commentaires
        if (searchQuery) {
            const allComments = Object.values(fb.evaluations).map(e => e.comment).join(' ') + ' ' + (fb.generalComment || '');
            if (!allComments.toLowerCase().includes(searchQuery)) return false;
        }

        return true;
    });

    // Mettre à jour l'en-tête de colonne selon le filtre service
    const thServices = document.getElementById('th-services');
    if (thServices) {
        if (serviceFilter !== 'all' && SERVICES[serviceFilter]) {
            thServices.textContent = `Note — ${shortenServiceName(SERVICES[serviceFilter])}`;
        } else {
            thServices.textContent = 'Moyennes par Service Évalué';
        }
    }

    calculateKPIs(filteredFeedbacks);
    renderCharts(filteredFeedbacks);
    renderTable(filteredFeedbacks, serviceFilter);
}

function calculateKPIs(filteredData) {
    // Nombre total d'évaluations individuelles de services complétées
    let totalServiceEvals = 0;
    filteredData.forEach(fb => {
        totalServiceEvals += Object.keys(fb.evaluations).length;
    });

    document.getElementById('kpi-total').textContent = totalServiceEvals;

    if (filteredData.length === 0 || totalServiceEvals === 0) {
        document.getElementById('kpi-rating').textContent = '0.0 / 5';
        document.getElementById('kpi-satisfaction').textContent = '0%';
        document.getElementById('kpi-top-service').textContent = '-';
        return;
    }

    // Note Globale (moyenne générale de toutes les notes)
    let ratingSum = 0;
    let ratingCount = 0;
    filteredData.forEach(fb => {
        Object.values(fb.evaluations).forEach(ev => {
            ev.ratings.forEach(r => {
                ratingSum += r;
                ratingCount++;
            });
        });
    });
    const avgRating = ratingCount > 0 ? ratingSum / ratingCount : 0;
    document.getElementById('kpi-rating').textContent = `${avgRating.toFixed(1)} / 5`;

    // Taux de satisfaction (% de notes individuelles de services >= 3.5)
    let satisfiedCount = 0;
    let totalEvaluatedServices = 0;
    filteredData.forEach(fb => {
        Object.values(fb.evaluations).forEach(ev => {
            const srvAvg = ev.ratings.reduce((a, b) => a + b, 0) / ev.ratings.length;
            if (srvAvg >= 3.5) satisfiedCount++;
            totalEvaluatedServices++;
        });
    });
    const satRate = totalEvaluatedServices > 0 ? Math.round((satisfiedCount / totalEvaluatedServices) * 100) : 0;
    document.getElementById('kpi-satisfaction').textContent = `${satRate}%`;

    // Calcul du Service le mieux noté
    const serviceSums = {};
    const serviceCounts = {};
    Object.values(SERVICES).forEach(name => {
        serviceSums[name] = 0;
        serviceCounts[name] = 0;
    });

    filteredData.forEach(fb => {
        Object.entries(fb.evaluations).forEach(([name, ev]) => {
            const evAvg = ev.ratings.reduce((a, b) => a + b, 0) / ev.ratings.length;
            serviceSums[name] += evAvg;
            serviceCounts[name]++;
        });
    });

    let topService = '-';
    let topScore = -1;
    Object.values(SERVICES).forEach(name => {
        const avg = serviceCounts[name] > 0 ? serviceSums[name] / serviceCounts[name] : 0;
        if (avg > topScore && serviceCounts[name] > 0) {
            topScore = avg;
            topService = `${shortenServiceName(name)} (${avg.toFixed(1)}★)`;
        }
    });
    document.getElementById('kpi-top-service').textContent = topService;
}

function renderCharts(data) {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const textColor = isDark ? '#94a3b8' : '#3b4e68'; // Correction : bleu-ardoise conforme au thème clair
    const gridColor = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(15, 41, 74, 0.05)';

    // 1. Chart 1 : Performance Moyenne par Service
    const servicesAvg = Object.values(SERVICES).map(name => {
        let sum = 0;
        let count = 0;
        data.forEach(fb => {
            const ev = fb.evaluations[name];
            if (ev) {
                const evAvg = ev.ratings.reduce((a, b) => a + b, 0) / ev.ratings.length;
                sum += evAvg;
                count++;
            }
        });
        return count > 0 ? sum / count : 0;
    });

    if (chartServicesInst) chartServicesInst.destroy();
    const ctxSrv = document.getElementById('chart-services').getContext('2d');
    chartServicesInst = new Chart(ctxSrv, {
        type: 'bar',
        data: {
            labels: Object.values(SERVICES).map(n => shortenServiceName(n)),
            datasets: [{
                data: servicesAvg.map(val => val.toFixed(2)),
                backgroundColor: [
                    'rgba(0, 168, 107, 0.75)',  // Vert Émeraude
                    'rgba(245, 166, 35, 0.75)',  // Or/Jaune
                    'rgba(59, 130, 246, 0.75)',  // Bleu
                    'rgba(236, 72, 153, 0.75)',  // Rose
                    'rgba(168, 85, 247, 0.75)',  // Violet
                    'rgba(244, 63, 94, 0.75)',   // Rouge clair
                    'rgba(14, 165, 233, 0.75)',  // Ciel
                    'rgba(234, 179, 8, 0.75)'    // Jaune citron
                ],
                borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.05)',
                borderWidth: 1,
                borderRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: { backgroundColor: isDark ? '#0b1523' : '#ffffff', titleColor: isDark ? '#ffffff' : '#0b2219', bodyColor: textColor }
            },
            scales: {
                y: {
                    min: 0,
                    max: 5,
                    grid: { color: gridColor },
                    ticks: { color: textColor }
                },
                x: {
                    grid: { display: false },
                    ticks: { color: textColor, font: { size: 9 } }
                }
            }
        }
    });

    // 2. Chart 2 : Distribution Satisfaction
    let pos = 0, neu = 0, neg = 0;
    data.forEach(fb => {
        const avg = getFeedbackGlobalAverage(fb);
        if (avg === 0) return; // ignore vide
        if (avg >= 3.5) pos++;
        else if (avg >= 2.5) neu++;
        else neg++;
    });

    if (chartSentimentInst) chartSentimentInst.destroy();
    const ctxSent = document.getElementById('chart-sentiment').getContext('2d');
    chartSentimentInst = new Chart(ctxSent, {
        type: 'doughnut',
        data: {
            labels: ['Satisfait (★ 4-5)', 'Neutre (★ 3)', 'Insatisfait (★ 1-2)'],
            datasets: [{
                data: [pos, neu, neg],
                backgroundColor: ['#00a86b', '#f5a623', '#ff4d4d'],
                borderWidth: isDark ? 2 : 1,
                borderColor: isDark ? '#0b1523' : '#ffffff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { color: textColor, boxWidth: 10, font: { size: 10 } }
                }
            },
            cutout: '65%'
        }
    });

    // 3. Chart 3 : Participation par Affiliation (FACULTIES)
    const facParticipation = {};
    const facTotalScore = {};
    FACULTIES.forEach(f => {
        facParticipation[f] = 0;
        facTotalScore[f] = 0;
    });

    data.forEach(fb => {
        if (facParticipation[fb.faculty] !== undefined) {
            facParticipation[fb.faculty]++;
            facTotalScore[fb.faculty] += getFeedbackGlobalAverage(fb);
        }
    });

    const facAvgRating = FACULTIES.map(f => {
        const part = facParticipation[f];
        return part > 0 ? (facTotalScore[f] / part).toFixed(2) : 0;
    });

    if (chartFacultiesInst) chartFacultiesInst.destroy();
    const ctxFac = document.getElementById('chart-faculties').getContext('2d');
    chartFacultiesInst = new Chart(ctxFac, {
        type: 'bar',
        data: {
            labels: FACULTIES.map(f => f.length > 25 ? f.substring(0, 22) + '...' : f),
            datasets: [
                {
                    label: 'Nombre d\'avis',
                    data: FACULTIES.map(f => facParticipation[f]),
                    backgroundColor: 'rgba(0, 168, 107, 0.4)',
                    borderColor: 'rgba(0, 168, 107, 0.8)',
                    borderWidth: 1,
                    yAxisID: 'y1',
                    borderRadius: 4
                },
                {
                    label: 'Note moyenne globale',
                    data: facAvgRating,
                    backgroundColor: 'rgba(245, 166, 35, 0.7)',
                    borderColor: 'rgba(245, 166, 35, 1)',
                    borderWidth: 1,
                    yAxisID: 'y2',
                    borderRadius: 4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'top', labels: { color: textColor } }
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: { color: textColor, font: { size: 8 } }
                },
                y1: {
                    type: 'linear',
                    display: true,
                    position: 'left',
                    grid: { color: gridColor },
                    ticks: { color: textColor, stepSize: 1 },
                    title: { display: true, text: 'Volume de retours', color: textColor }
                },
                y2: {
                    type: 'linear',
                    display: true,
                    position: 'right',
                    min: 0,
                    max: 5,
                    grid: { display: false },
                    ticks: { color: textColor },
                    title: { display: true, text: 'Note moyenne / 5', color: textColor }
                }
            }
        }
    });
}

function renderTable(data, serviceFilter) {
    const tbody = document.getElementById('feedback-table-body');
    const noDataAlert = document.getElementById('no-data-msg');
    
    tbody.innerHTML = '';
    
    if (data.length === 0) {
        noDataAlert.style.display = 'flex';
        return;
    } else {
        noDataAlert.style.display = 'none';
    }

    const sortedData = [...data].sort((a, b) => new Date(b.date) - new Date(a.date));

    sortedData.forEach(fb => {
        const row = document.createElement('tr');
        
        const dateObj = new Date(fb.date);
        const formattedDate = dateObj.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }) + 
                              ' ' + dateObj.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
        
        // Classe CSS du badge d'affiliation
        let facClass = 'tag-biblio';
        if (fb.faculty === 'Centre Informatique') facClass = 'tag-ci';
        else if (fb.faculty === 'Faculté des Sciences') facClass = 'tag-sciences';
        else if (fb.faculty === 'Institut Polytechnique') facClass = 'tag-poly';
        else if (fb.faculty === 'Institut Chémin de Fer') facClass = 'tag-icf';
        else if (fb.faculty === 'Faculté des Sciences et Technique de la Santé') facClass = 'tag-sante';
        else if (fb.faculty === 'Le Service de la Scolarité') facClass = 'tag-scolarite';
        else if (fb.faculty === 'Le Service Digital (Inscription & Réinscription et Authentification des diplômes)') facClass = 'tag-digital';
        else if (fb.faculty === 'La Bibliothèque Universitaire') facClass = 'tag-biblio';
        else if (fb.faculty === 'Centre Médical Universitaire') facClass = 'tag-medical';
        else if (fb.faculty === 'Services des Etudes Avancées') facClass = 'tag-etudes';
        else if (fb.faculty === 'Les Ecoles Doctorales') facClass = 'tag-ecoles';
        else if (fb.faculty === 'Centre de Recherche et de Formation en Infectiologie de Guinée') facClass = 'tag-infectio';
        else if (fb.faculty === 'Le Service de Sport (Jeux Art et Culture)') facClass = 'tag-sport';

        const rowAvg = getFeedbackGlobalAverage(fb);
        let avgRatingBadgeClass = 'average';
        if (rowAvg >= 3.8) avgRatingBadgeClass = 'good';
        else if (rowAvg < 2.5) avgRatingBadgeClass = 'poor';

        // Déterminer quels services afficher selon le filtre
        const targetServiceName = serviceFilter !== 'all' ? SERVICES[serviceFilter] : null;
        const evalEntries = targetServiceName
            ? Object.entries(fb.evaluations).filter(([name]) => name === targetServiceName)
            : Object.entries(fb.evaluations);

        // Grille des évaluations (filtrée si un service est sélectionné)
        const cols = targetServiceName ? 1 : 2;
        let ratingsGridHTML = `<div class="table-ratings-grid" style="grid-template-columns: repeat(${cols}, 1fr); gap: 4px; min-width: 220px;">`;
        evalEntries.forEach(([name, ev]) => {
            const srvAvg = ev.ratings.reduce((a, b) => a + b, 0) / ev.ratings.length;
            let colorCls = 'med';
            if (srvAvg >= 4) colorCls = 'high';
            else if (srvAvg <= 2.5) colorCls = 'low';
            const boldStyle = targetServiceName ? 'style="border: 2px solid var(--accent-primary);"' : '';
            ratingsGridHTML += `<div class="rating-pill ${colorCls}" ${boldStyle} title="${name}">${shortenServiceName(name)}: ${srvAvg.toFixed(1)}</div>`;
        });
        ratingsGridHTML += `</div>`;

        // Commentaires filtrés selon le service sélectionné
        let commentsHTML = `<div class="feedback-comment-cell" style="max-height: 120px; overflow-y:auto;">`;
        let hasAnyComment = false;
        evalEntries.forEach(([name, ev]) => {
            if (ev.comment) {
                // escapeHTML appliqué pour éviter les injections XSS dans les commentaires
                commentsHTML += `<div class="feedback-comment-item"><span>${shortenServiceName(name)} :</span> "${escapeHTML(ev.comment)}"</div>`;
                hasAnyComment = true;
            }
        });
        // Commentaire général uniquement si pas de filtre service actif
        if (!targetServiceName && fb.generalComment) {
            commentsHTML += `<div class="feedback-comment-item" style="border-top: 1px dashed var(--border-glass); padding-top: 4px; margin-top: 4px;"><span>Général :</span> "${escapeHTML(fb.generalComment)}"</div>`;
            hasAnyComment = true;
        }
        if (!hasAnyComment) {
            commentsHTML += `<span style="color: var(--text-muted); font-style: italic;">Aucun commentaire</span>`;
        }
        commentsHTML += `</div>`;

        row.innerHTML = `
            <td><div class="table-date">${formattedDate}</div></td>
            <td><span class="table-tag ${facClass}">${fb.faculty}</span></td>
            <td><span style="font-weight: 500;">${fb.level}</span></td>
            <td>${ratingsGridHTML}</td>
            <td>
                <div class="global-rating-badge ${avgRatingBadgeClass}">
                    <i data-lucide="star" style="width: 14px; height: 14px; fill: currentColor;"></i>
                    <span>${rowAvg.toFixed(1)}</span>
                </div>
            </td>
            <td>${commentsHTML}</td>
        `;

        tbody.appendChild(row);
    });

    lucide.createIcons();
}


// ==========================================================================
// EXPORTS CSV ET JSON
// ==========================================================================

async function exportToCSV() {
    let data = [];
    try {
        data = await fetchFeedbacks();
    } catch (err) {
        console.error(err);
        showToast("Erreur de recuperation des donnees.", "alert-triangle");
        return;
    }
    if (data.length === 0) {
        showToast('Aucune donnee a exporter.', 'info');
        return;
    }

    // CDC : Masquer l'alerte d'export et mémoriser l'action dans la session
    sessionStorage.setItem('unieval_exported_session', 'true');
    const banner = document.getElementById('export-alert-banner');
    if (banner) banner.style.display = 'none';

    let csvContent = "data:text/csv;charset=utf-8,";
    const headers = [
        "Date", "Affiliation", "Niveau",
        "Scolarite_Moyenne", "Digital_Moyenne", "Bibliotheque_Moyenne", "Medical_Moyenne", 
        "Etudes_Avancees_Moyenne", "Ecoles_Doctorales_Moyenne", "Infectiologie_Moyenne", "Sport_Moyenne",
        "Moyenne_Globale", "Commentaires_Details", "Commentaire_General"
    ];
    csvContent += headers.join(",") + "\r\n";

    data.forEach(fb => {
        const ratingsMap = {};
        Object.entries(SERVICES).forEach(([key, name]) => {
            const ev = fb.evaluations[name];
            if (ev) {
                const avg = ev.ratings.reduce((a, b) => a + b, 0) / ev.ratings.length;
                ratingsMap[key] = avg.toFixed(2);
            } else {
                ratingsMap[key] = "";
            }
        });

        const globalAvg = getFeedbackGlobalAverage(fb).toFixed(2);

        const detailedComments = [];
        Object.entries(fb.evaluations).forEach(([name, ev]) => {
            if (ev.comment) {
                detailedComments.push(`[${shortenServiceName(name)}]: ${ev.comment}`);
            }
        });
        const commentsString = `"${detailedComments.join(' | ').replace(/"/g, '""')}"`;
        const genComment = `"${(fb.generalComment || '').replace(/"/g, '""')}"`;

        const row = [
            `"${fb.date}"`,
            `"${(fb.faculty || '').replace(/"/g, '""')}"`,
            `"${(fb.level || '').replace(/"/g, '""')}"`,
            ratingsMap.scolarite,
            ratingsMap.digital,
            ratingsMap.bibliotheque,
            ratingsMap.medical,
            ratingsMap.etudes,
            ratingsMap.ecoles,
            ratingsMap.infectio,
            ratingsMap.sport,
            globalAvg,
            commentsString,
            genComment
        ].join(",");
        csvContent += row + "\r\n";
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `unieval_evaluations_${new Date().toISOString().substring(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    showToast('Export CSV telecharge !', 'download');
}

async function exportToJSON() {
    let data = [];
    try {
        data = await fetchFeedbacks();
    } catch (err) {
        console.error(err);
        showToast("Erreur de recuperation des donnees.", "alert-triangle");
        return;
    }
    if (data.length === 0) {
        showToast('Aucune donnee a exporter.', 'info');
        return;
    }

    // CDC : Masquer l'alerte d'export et mémoriser l'action dans la session
    sessionStorage.setItem('unieval_exported_session', 'true');
    const banner = document.getElementById('export-alert-banner');
    if (banner) banner.style.display = 'none';

    const jsonString = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(data, null, 2));
    const link = document.createElement("a");
    link.setAttribute("href", jsonString);
    link.setAttribute("download", `unieval_evaluations_${new Date().toISOString().substring(0,10)}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    showToast('Export JSON telecharge !', 'file-json');
}

async function renderUserManagement() {
    const tableBody = document.getElementById('user-table-body');
    if (!tableBody) return;

    tableBody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding: 2rem;">Chargement des utilisateurs en cours...</td></tr>';

    try {
        const users = await fetchUsers();
        const userSearchInput = document.getElementById('user-filter-search');
        
        // Filtrage
        const filteredUsers = users.filter(user => {
            const search = userSearchInput ? userSearchInput.value.toLowerCase() : '';
            return user.name.toLowerCase().includes(search) || 
                   user.email.toLowerCase().includes(search) ||
                   (user.university_id && user.university_id.toLowerCase().includes(search));
        });

        if (filteredUsers.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding: 30px; color: var(--text-muted);">Aucun utilisateur trouvé.</td></tr>';
            return;
        }

        tableBody.innerHTML = filteredUsers.map(user => {
            let roleClass = 'role-default';
            if (user.status.includes('Admin') || user.status === 'Autre') roleClass = 'role-admin';
            else if (['Professeur', 'Chef de Département', 'Directeur'].some(r => user.status.includes(r))) roleClass = 'role-prof';
            else if (user.status === 'Étudiant') roleClass = 'role-student';

            return `
                <tr class="user-row">
                    <td>
                        <div class="user-info-cell">
                            <span class="user-full-name">${escapeHTML(user.name)}</span>
                            <span class="user-email-sub" style="display:block; font-size: 0.8em; opacity: 0.7;">${escapeHTML(user.email)}</span>
                        </div>
                    </td>
                    <td><code style="font-size: 0.9em;">${escapeHTML(user.email)}</code></td>
                    <td><span class="badge-id">${escapeHTML(user.university_id || 'N/A')}</span></td>
                    <td><span class="role-badge ${roleClass}">${escapeHTML(user.status)}</span></td>
                    <td><span style="font-size: 0.85em;">${escapeHTML(user.faculty || 'N/A')}</span></td>
                    <td><span style="font-size: 0.8em; opacity: 0.8;">${new Date(user.created_at).toLocaleDateString()}</span></td>
                    <td>
                        <button class="btn-delete" onclick="window.confirmDeleteUser('${user.email}')">
                            <i data-lucide="trash-2" style="width:14px; height:14px;"></i> Supprimer
                        </button>
                    </td>
                </tr>
            `;
        }).join('');
        
        lucide.createIcons();

    } catch (err) {
        console.error(err);
        tableBody.innerHTML = `<tr><td colspan="7" style="text-align:center; color: var(--danger); padding: 2rem;">Erreur de chargement des utilisateurs: ${err.message}</td></tr>`;
    }
}

// Global function for onclick
window.confirmDeleteUser = async function(email) {
    if (currentUser && currentUser.email === email) {
        showToast("Vous ne pouvez pas supprimer votre propre compte.", "shield-alert");
        return;
    }

    if (confirm(`Voulez-vous vraiment supprimer l'utilisateur ${email} ?`)) {
        try {
            const response = await fetch(`/api/users/${email}?admin_email=${encodeURIComponent(currentUser.email)}`, {
                method: 'DELETE'
            });
            const result = await response.json();
            if (result.success) {
                showToast("Utilisateur supprimé.", "check");
                renderUserManagement();
            } else {
                showToast(result.message || "Erreur lors de la suppression.", "alert-triangle");
            }
        } catch (err) {
            console.error(err);
            showToast("Erreur de connexion.", "wifi-off");
        }
    }
};

function getStatusClass(status) {
    if (status === 'Étudiant') return 'student';
    if (status === 'Professeur') return 'prof';
    if (status === 'Chef de Département') return 'chef';
    if (status === 'Bibliothèque' || status === 'Service Digital' || status === 'Scolarité') return 'staff';
    return 'admin';
}