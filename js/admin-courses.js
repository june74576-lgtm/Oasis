/* ============================================================
   Oasis · Admin · Courses
   ============================================================ */

const { createApp } = Vue;
const { utils, auth, data, components } = window.Oasis;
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
            search: "",
            modalOpen: false,
            editingId: null,
            saving: false,
            errorMsg: "",
            form: { nombre: "", orden: 0, disabled: false }
        };
    },
    computed: {
        ...adminHelpers.baseComputed("courses"),
        cursosFiltrados() {
            const q = this.search.trim().toLowerCase();
            const list = q
                ? this.cursos.filter(c => c.nombre.toLowerCase().includes(q))
                : this.cursos;
            return list.slice().sort((a, b) => (a.orden || 0) - (b.orden || 0));
        }
    },
    watch: {
        sidebarCollapsed(v) {
            localStorage.setItem("oasis_sidebar_collapsed", v ? "1" : "0");
        }
    },
    methods: {
        ...adminHelpers.baseMethods(sb),

        openAdd() {
            this.editingId = null;
            this.form = { nombre: "", orden: this.cursos.length, disabled: false };
            this.errorMsg = "";
            this.modalOpen = true;
        },
        openEdit(c) {
            this.editingId = c.id;
            this.form = { nombre: c.nombre, orden: c.orden || 0, disabled: !!c.disabled };
            this.errorMsg = "";
            this.modalOpen = true;
        },
        closeModal() { this.modalOpen = false; this.editingId = null; this.errorMsg = ""; },

        async save() {
            this.errorMsg = "";
            const nombre = (this.form.nombre || "").trim();
            if (!nombre) { this.errorMsg = "Name is required."; return; }

            this.saving = true;
            try {
                if (this.editingId) {
                    const { error } = await sb.from("cursos").update({
                        nombre,
                        orden: this.form.orden || 0,
                        disabled: !!this.form.disabled
                    }).eq("id", this.editingId);
                    if (error) throw error;
                    const idx = this.cursos.findIndex(c => c.id === this.editingId);
                    if (idx !== -1) {
                        this.cursos[idx] = { ...this.cursos[idx], nombre, orden: this.form.orden || 0, disabled: !!this.form.disabled };
                    }
                    this.showSnackbar("Course updated");
                } else {
                    const id = utils.normalize(nombre);
                    if (this.cursos.some(c => c.id === id)) {
                        this.errorMsg = "That course already exists.";
                        this.saving = false;
                        return;
                    }
                    const { data: inserted, error } = await sb.from("cursos").insert({
                        id, nombre, orden: this.form.orden || 0, disabled: !!this.form.disabled
                    }).select().single();
                    if (error) throw error;
                    this.cursos.push(data.mapCurso(inserted));
                    this.showSnackbar("Course added");
                }
                this.closeModal();
            } catch (err) {
                console.error(err);
                this.errorMsg = err.message || "Error saving.";
            } finally {
                this.saving = false;
            }
        },

        async confirmDelete(c) {
            if (!confirm(`Delete course "${c.nombre}"?`)) return;
            try {
                const { error } = await sb.from("cursos").delete().eq("id", c.id);
                if (error) throw error;
                this.cursos = this.cursos.filter(x => x.id !== c.id);
                this.showSnackbar("Course deleted");
            } catch (err) {
                console.error(err);
                this.showSnackbar("Couldn't delete course", "error");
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