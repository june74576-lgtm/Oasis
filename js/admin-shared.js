/* ============================================================
   Oasis · Admin shared helpers
   ============================================================ */

window.Oasis = window.Oasis || {};
window.Oasis.admin = window.Oasis.admin || {};

(function () {
    // Secciones del sidebar admin
    function buildSidebarSections(currentPage, opts) {
        const hasStore = !!(opts && opts.hasStore);

        const socialItems = [
            { id: "secrets", label: "Secrets", icon: "secrets", href: "../secrets.html" },
            { id: "store",   label: "Store",   icon: "store",   href: "../store.html" }
        ];
        if (hasStore) {
            socialItems.push({ id: "mystore", label: "My Store", icon: "mystore", href: "../my-store.html" });
        }

        return [
            {
                id: "admin",
                label: "Admin Panel",
                items: [
                    { id: "portal",    label: "Portal",    icon: "portal",    href: "portal.html",    active: currentPage === "portal" },
                    { id: "courses",   label: "Courses",   icon: "courses",   href: "index.html",     active: currentPage === "courses" },
                    { id: "students",  label: "Students",  icon: "students",  href: "students.html",  active: currentPage === "students" },
                    { id: "teachers",  label: "Teachers",  icon: "teachers",  href: "teachers.html",  active: currentPage === "teachers" },
                    { id: "subjects",  label: "Subjects",  icon: "subjects",  href: "subjects.html",  active: currentPage === "subjects" },
                    { id: "schedules", label: "Schedules", icon: "schedules", href: "schedules.html", active: currentPage === "schedules" },
                    { id: "gallery",   label: "Gallery",   icon: "gallery",   href: "gallery.html",   active: currentPage === "gallery" }
                ]
            },
            {
                id: "academic",
                label: "Academic",
                items: [
                    { id: "home",    label: "Home",    icon: "home",    href: "../index.html" },
                    { id: "profile", label: "Profile", icon: "profile", href: "../profile.html" },
                    { id: "grades",  label: "Grades",  icon: "grades",  href: "../grades.html" }
                ]
            },
            {
                id: "social",
                label: "Social",
                items: socialItems
            }
        ];
    }

    // Base común para cualquier app del admin
    function baseData() {
        return {
            currentUser: null,
            currentUserIsAdmin: false,
            estudiantes: [],
            profesores: [],
            cursos: [],
            materias: [],
            horarios: [],
            galeriaLocal: [],
            galeriaFotos: [],
            sidebarCollapsed: localStorage.getItem("oasis_sidebar_collapsed") === "1",
            mobileSidebarOpen: false,
            viewportWidth: window.innerWidth,
            userMenuOpen: false,
            shellReady: false,
            loading: true,
            profileOpen: false,
            profileStudent: null,
            profileEditable: false,
            snackbar: { visible: false, message: "", type: "success" }
        };
    }

    function baseComputed(currentPage) {
        return {
            canAccessAdmin() {
                if (!this.currentUser) return false;
                const me = this.estudiantes.find(e => e.id === this.currentUser.id);
                if (!me) return false;
                return !!(me.isAdmin || (me.cargo && me.cargo.trim()));
            },
            currentUserPhoto() {
                if (!this.currentUser) return "";
                const me = this.estudiantes.find(e => e.id === this.currentUser.id);
                return (me && me.foto) || "";
            },
            hasStore() {
                if (!this.currentUser) return false;
                const me = this.estudiantes.find(e => e.id === this.currentUser.id);
                return !!(me && (me.hasStore || me.isAdmin));
            },
            sidebarSections() {
                return buildSidebarSections(currentPage, { hasStore: this.hasStore });
            }
        };
    }

    function baseMethods(sb, opts) {
        const { auth, data, utils } = window.Oasis;
        const onReady = (opts && opts.onReady) || null;

        return {
            onTopbarMenuClick() {
                if (this.viewportWidth <= 900) {
                    this.mobileSidebarOpen = true;
                } else {
                    this.sidebarCollapsed = !this.sidebarCollapsed;
                }
            },
            openProfile(studentId = null, editable = false) {
                if (!this.currentUser) return;
                const targetId = studentId || this.currentUser.id;
                const target = this.estudiantes.find(e => e.id === targetId);
                if (!target) return;
                this.profileStudent = target;
                this.profileEditable = editable && target.id === this.currentUser.id;
                this.profileOpen = true;
            },
            closeProfile() { this.profileOpen = false; this.profileStudent = null; },
            showSnackbar(msg, type = "success") {
                this.snackbar = { visible: true, message: msg, type };
                clearTimeout(this._snackT);
                this._snackT = setTimeout(() => { this.snackbar.visible = false; }, 2600);
            },
            signOut() { auth.signOut(); },
            studentFoto(id) {
                const s = this.estudiantes.find(e => e.id === id);
                return s ? (s.foto || "") : "";
            },
            studentName(id) {
                const s = this.estudiantes.find(e => e.id === id);
                return s ? utils.shortName(s.nombre) : "Unknown";
            },
            async init() {
                const saved = auth.getSession();
                if (!saved) { window.location.href = "../index.html"; return; }
                this.currentUser = saved;

                // Mostrar el app + ocultar el skeleton full-screen ANTES del await
                const appRoot = document.getElementById("adminApp");
                if (appRoot) appRoot.classList.remove("hidden-app");
                const sk = document.getElementById("skeletonOverlay");
                if (sk) sk.classList.add("hidden");

                try {
                    const core = await data.loadCoreData(sb);
                    this.estudiantes = core.estudiantes;
                    this.profesores = core.profesores;
                    this.cursos = core.cursos;
                    this.materias = core.materias;
                    this.horarios = core.horarios;
                    this.galeriaLocal = core.galeria;

                    const me = this.estudiantes.find(e => e.id === this.currentUser.id);
                    const ownerId = window.Oasis.config.OWNER_ID;
                    const isOwner = this.currentUser.id === ownerId;
                    if (!me || (!me.isAdmin && !isOwner)) {
                        alert("You don't have permission to access the admin panel.");
                        window.location.href = "../index.html";
                        return;
                    }
                    this.currentUserIsAdmin = !!me.isAdmin;

                    try {
                        const { data: gf } = await sb.from("galeria_fotos")
                            .select("*").order("fecha", { ascending: false });
                        this.galeriaFotos = (gf || []).map(row => ({
                            id: row.id,
                            curso: row.curso,
                            url: data.galeriaUrl(sb, row.storage_path),
                            storagePath: row.storage_path,
                            subidoPorNombre: row.subido_por_nombre,
                            fecha: row.fecha
                        }));
                    } catch (e) { this.galeriaFotos = []; }

                    if (onReady) await onReady.call(this);
                } catch (err) {
                    console.error("[Admin] Init error:", err);
                    this.showSnackbar("Error loading data", "error");
                } finally {
                    this.loading = false;
                    this.shellReady = true;
                }
            }
        };
    }

    window.Oasis.admin.buildSidebarSections = buildSidebarSections;
    window.Oasis.admin.baseData = baseData;
    window.Oasis.admin.baseComputed = baseComputed;
    window.Oasis.admin.baseMethods = baseMethods;
})();