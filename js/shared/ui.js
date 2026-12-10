/* ============================================================
   Oasis · Shared UI bootstrap
   ============================================================ */

window.Oasis = window.Oasis || {};

(function () {

    /* ---------- Password eye toggle ---------- */

    function setupPasswordToggles() {
        document.querySelectorAll(".login-field-eye").forEach(btn => {
            btn.addEventListener("click", () => {
                const input = document.getElementById(btn.dataset.target);
                if (!input) return;
                const show = input.type === "password";
                input.type = show ? "text" : "password";
                btn.classList.toggle("is-visible", show);
                btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
            });
        });
    }

    /* ---------- Reze floating text ---------- */

    // Escribí acá los textos que quieras. Se muestran en orden aleatorio
    // debajo de reze.png en la pantalla de login.
    const REZE_TEXTS = [
        "Para que sembrar tantas horas de estudio si el fruto ya parece condenado antes de nacer...",
        "Fun fact: no c programar",
        "Vendo chupetes ^^",
        "Sylphie >>>>> Roxy"
    ];

    let _rezeInterval = null;

let _lastRezeText = null;

    function rotateRezeText() {
        const el = document.getElementById("loginRezeText");
        if (!el) return;
        
        // Excluir la última frase mostrada para no repetirla seguida
        const candidates = REZE_TEXTS.filter(t => t !== _lastRezeText);
        const pool = candidates.length > 0 ? candidates : REZE_TEXTS;
        const next = pool[Math.floor(Math.random() * pool.length)];
        _lastRezeText = next;
        
        el.style.opacity = "0";
        setTimeout(() => {
            el.textContent = next;
            el.style.opacity = "1";
        }, 200);
    }

    function startRezeTextRotation() {
        rotateRezeText();
        if (_rezeInterval) clearInterval(_rezeInterval);
        _rezeInterval = setInterval(rotateRezeText, 5000);
    }

    /* ---------- Login music ---------- */

    function setupLoginMusic() {
        const audio = document.getElementById("loginMusic");
        const btn = document.getElementById("loginMusicBtn");
        if (!audio || !btn) return;

        // No autoplay aquí — auth.js show() se encarga de reproducir
        // cuando aparece el login screen (nunca durante el skeleton).

        btn.addEventListener("click", (e) => {
            e.stopPropagation();
            if (audio.paused) {
                audio.play().then(() => btn.classList.add("playing")).catch(() => {});
            } else {
                audio.pause();
                btn.classList.remove("playing");
            }
        });

        audio.addEventListener("error", () => {
            btn.style.display = "none";
        });
    }

    /* ---------- Bootstrap ---------- */

    function bootstrapLoginScreen() {
        setupPasswordToggles();
        startRezeTextRotation();
        setupLoginMusic();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", bootstrapLoginScreen);
    } else {
        bootstrapLoginScreen();
    }

    window.Oasis.ui = Object.freeze({
        setupPasswordToggles,
        startRezeTextRotation,
        setupLoginMusic,
        bootstrapLoginScreen
    });

})();