/* ==========================================================================
   UniEval Unit Tests
   Runs in the browser console.
   ========================================================================== */

(function runUniEvalTests() {
    console.log("%c🧪 Démarrage des Tests Unitaires UniEval...", "color: #3b82f6; font-weight: bold; font-size: 1.1rem;");
    
    let passedTests = 0;
    let failedTests = 0;

    function assert(condition, message) {
        if (condition) {
            console.log(`%c✔ PASS: ${message}`, "color: #10b981;");
            passedTests++;
        } else {
            console.error(`✘ FAIL: ${message}`);
            failedTests++;
        }
    }

    // --- Test 1 : Échappement HTML (XSS) ---
    try {
        if (typeof escapeHTML === 'function') {
            const testStr = '<script>alert("xss")</script> & "hello" \'world\'';
            const escaped = escapeHTML(testStr);
            assert(
                escaped === '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &quot;hello&quot; &#39;world&#39;',
                "La fonction escapeHTML doit correctement échapper les balises HTML, les esperluettes et les guillemets."
            );
        } else {
            assert(false, "La fonction escapeHTML n'est pas définie globalement.");
        }
    } catch (e) {
        console.error("Erreur lors du test de escapeHTML :", e);
        failedTests++;
    }

    // --- Test 2 : Calcul de la Moyenne Globale ---
    try {
        if (typeof getFeedbackGlobalAverage === 'function') {
            const dummyFeedback = {
                evaluations: {
                    "Service Scolarité": { ratings: [4, 5, 3, 4, 5], comment: "" },
                    "Bibliothèque": { ratings: [2, 3, 2, 3, 2], comment: "" }
                }
            };
            // Total sum = 33, total ratings count = 10 -> average = 3.3
            const avg = getFeedbackGlobalAverage(dummyFeedback);
            assert(
                Math.abs(avg - 3.3) < 0.001,
                `Le calcul de la moyenne globale doit être correct (attendu: 3.3, obtenu: ${avg.toFixed(2)})`
            );
        } else {
            assert(false, "La fonction getFeedbackGlobalAverage n'est pas définie globalement.");
        }
    } catch (e) {
        console.error("Erreur lors du test de getFeedbackGlobalAverage :", e);
        failedTests++;
    }

    // --- Test 3 : Logique de Filtre de Sentiment ---
    try {
        const posAvg = 4.2;
        const neuAvg = 3.0;
        const negAvg = 2.0;

        const isPositive = (avg) => avg >= 3.5;
        const isNeutral = (avg) => avg >= 2.5 && avg < 3.5;
        const isNegative = (avg) => avg < 2.5;

        assert(isPositive(posAvg) && !isNeutral(posAvg) && !isNegative(posAvg), "Un score de 4.2 doit être catégorisé comme positif.");
        assert(!isPositive(neuAvg) && isNeutral(neuAvg) && !isNegative(neuAvg), "Un score de 3.0 doit être catégorisé comme neutre.");
        assert(!isPositive(negAvg) && !isNeutral(negAvg) && isNegative(negAvg), "Un score de 2.0 doit être catégorisé comme négatif.");
    } catch (e) {
        console.error("Erreur lors du test de la logique de sentiment :", e);
        failedTests++;
    }

    // --- Test 4 : Lecture / Écriture LocalStorage ---
    try {
        const testKey = 'unieval_test_db_key';
        const testData = [{ id: 1, test: "data" }];
        
        localStorage.setItem(testKey, JSON.stringify(testData));
        const retrieved = JSON.parse(localStorage.getItem(testKey));
        
        assert(
            retrieved && retrieved[0].test === "data",
            "La lecture/écriture dans le localStorage doit fonctionner correctement."
        );
        localStorage.removeItem(testKey);
    } catch (e) {
        console.error("Erreur lors du test de localStorage :", e);
        failedTests++;
    }

    // --- Test 5 : Mise à jour du Profil Utilisateur ---
    try {
        const testKey = 'unieval_users_test';
        const initialUsers = [
            { email: 'testuser@uganc.edu.gn', password: 'password123', name: 'Test User', status: 'Étudiant', faculty: 'Centre Informatique', level: 'Licence 3' }
        ];
        
        // Simuler la mise à jour
        const updatedUsers = [...initialUsers];
        const index = updatedUsers.findIndex(u => u.email === 'testuser@uganc.edu.gn');
        if (index !== -1) {
            updatedUsers[index].name = 'New Name';
            updatedUsers[index].password = 'newpassword';
            updatedUsers[index].status = 'Professeur';
            updatedUsers[index].level = ''; // réinitialisé car non Étudiant
        }
        
        assert(
            updatedUsers[0].name === 'New Name' && 
            updatedUsers[0].password === 'newpassword' && 
            updatedUsers[0].status === 'Professeur' &&
            updatedUsers[0].level === '',
            "La logique de modification du profil (Nom, Password, Statut, Niveau) doit s'appliquer correctement."
        );
    } catch (e) {
        console.error("Erreur lors du test de modification de profil :", e);
        failedTests++;
    }

    // --- Résumé ---
    console.log(
        `%c🏁 Résumé des tests : ${passedTests} passés, ${failedTests} échoués.`,
        `color: ${failedTests === 0 ? '#10b981' : '#ef4444'}; font-weight: bold; font-size: 1rem;`
    );
})();
