/* ============================================================
   Oasis · Admin · Gallery
   ============================================================ */

const { createApp } = Vue;
const { utils, auth, data, config, components } = window.Oasis;
const sb = window.supabaseClient;
const adminHelpers = window.Oasis.admin;

createApp({
    components: {
        AppSidebar: components.Sidebar,
        ProfileModal: components.ProfileModal
    },
    data() {
        return {
            ...adminHelpers.baseData(),
            selectedCourse: "",
            modalOpen: false,
            saving: false,
            errorMsg: "",
            form: { ruta: "", orden: 0 },
            imageViewerOpen: false,
            imageViewerSrc: ""
        };
    },
    computed: {
        ...adminHelpers.baseComputed("gallery"),

        cursosDisponibles() {
            return this.cursos.filter(c => !c.disabled);
        },

        selectedCourseObj() {
            if (!this.selectedCourse) return null;
            return this.cursos.find(c => c.id === this.selectedCourse) || null;
        },

        galeriaDelCurso() {
            if (!this.selectedCourse) return [];
            return this.galeriaLocal
                .filter(g => g.curso === this.selectedCourse)
                .slice()
                .sort((a, b) => (a.orden || 0) - (b.orden || 0));
        },

        galeriaFotosDelCurso() {
            if (!this.selectedCourse) return [];
            return this.galeriaFotos
                .filter(g => g.curso === this.selectedCourse)
                .slice()
                .sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
        }
    },
    watch: {
        sidebarCollapsed(v) {
            localStorage.setItem("oasis_sidebar_collapsed", v ? "1" : "0");
        }
    },
    methods: {
        ...adminHelpers.baseMethods(sb, {
            onReady: async function () {
                if (!this.currentUser) return;
                const me = this.estudiantes.find(e => e.id === this.currentUser.id);
                if (this.currentUserIsAdmin) {
                    this.selectedCourse = this.cursosDisponibles[0]?.id || "";
                } else if (me && me.curso) {
                    this.selectedCourse = me.curso;
                }
            }
        }),

        canEditThisCourse(courseId) {
            if (this.currentUserIsAdmin) return true;
            if (!this.currentUser || !courseId) return false;
            const me = this.estudiantes.find(e => e.id === this.currentUser.id);
            if (!me) return false;
            if (!me.cargo || !me.cargo.trim()) return false;
            return me.curso === courseId;
        },

        /* ===== Image viewer ===== */
        openImageViewer(src) {
            if (!src) return;
            this.imageViewerSrc = src;
            this.imageViewerOpen = true;
        },
        closeImageViewer() {
            this.imageViewerOpen = false;
            this.imageViewerSrc = "";
        },

        /* ===== Curated ===== */
        openAddCurated() {
            if (!this.canEditThisCourse(this.selectedCourse)) return;
            this.form = { ruta: "", orden: this.galeriaDelCurso.length };
            this.errorMsg = "";
            this.modalOpen = true;
        },

        closeModal() {
            this.modalOpen = false;
            this.errorMsg = "";
        },

        async addCurated() {
            this.errorMsg = "";
            const ruta = (this.form.ruta || "").trim();
            if (!ruta) { this.errorMsg = "Image URL is required."; return; }
            if (!this.selectedCourse) { this.errorMsg = "Select a course first."; return; }

            this.saving = true;
            try {
                const { data: inserted, error } = await sb.from("galeria_local").insert({
                    curso: this.selectedCourse,
                    ruta,
                    orden: this.form.orden || 0
                }).select().single();
                if (error) throw error;
                this.galeriaLocal.push(data.mapGaleriaLocal(sb, inserted));
                this.showSnackbar("Curated photo added");
                this.closeModal();
            } catch (err) {
                console.error(err);
                this.errorMsg = err.message || "Error adding photo.";
            } finally {
                this.saving = false;
            }
        },

        async saveCurated(g) {
            try {
                const { error } = await sb.from("galeria_local").update({
                    ruta: g.ruta,
                    orden: g.orden || 0
                }).eq("id", g.id);
                if (error) throw error;
                this.showSnackbar("Saved");
            } catch (err) {
                console.error(err);
                this.showSnackbar("Couldn't save changes", "error");
            }
        },

        async deleteCurated(g) {
            if (!confirm("Delete this curated photo?")) return;
            try {
                const { error } = await sb.from("galeria_local").delete().eq("id", g.id);
                if (error) throw error;
                this.galeriaLocal = this.galeriaLocal.filter(x => x.id !== g.id);
                this.showSnackbar("Photo deleted");
            } catch (err) {
                console.error(err);
                this.showSnackbar("Couldn't delete photo", "error");
            }
        },

        /* ===== Uploaded (student photos) ===== */
        async deleteUploaded(g) {
            if (!confirm("Delete this uploaded photo?\n\nThis will remove it from Supabase Storage too.")) return;
            try {
                if (g.storagePath) {
                    const { error: stErr } = await sb.storage.from(config.BUCKETS.GALERIA).remove([g.storagePath]);
                    if (stErr) console.warn("Storage delete error:", stErr);
                }
                const { error } = await sb.from("galeria_fotos").delete().eq("id", g.id);
                if (error) throw error;
                this.galeriaFotos = this.galeriaFotos.filter(x => x.id !== g.id);
                this.showSnackbar("Photo deleted");
            } catch (err) {
                console.error(err);
                this.showSnackbar("Couldn't delete photo", "error");
            }
        },

        onProfileSaved(payload) {
            if (!this.profileStudent) return;
            if (payload.foto) {
                this.profileStudent.foto = payload.foto;
                const idx = this.estudiantes.findIndex(e => e.id === this.profileStudent.id);
                if (idx !== -1) this.estudiantes[idx].foto = payload.foto;
            }
            if (payload.socials) Object.assign(this.profileStudent, payload.socials);
        }
    },
    mounted() {
        document.addEventListener("click", (e) => {
            if (this.userMenuOpen && !e.target.closest(".app-user")) this.userMenuOpen = false;
        });
        window.addEventListener("resize", () => { this.viewportWidth = window.innerWidth; });
        this.init();
    }
}).mount("#adminApp");