/* ============================================================
   Oasis · Admin · Subjects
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
            form: this.emptyForm()
        };
    },
    computed: {
        ...adminHelpers.baseComputed("subjects"),

        materiasFiltradas() {
            const q = this.search.trim().toLowerCase();
            return this.materias
                .filter(m => {
                    if (!q) return true;
                    return `${m.nombre || ""} ${m.id || ""}`.toLowerCase().includes(q);
                })
                .slice()
                .sort((a, b) => (a.orden || 0) - (b.orden || 0));
        }
    },
    watch: {
        sidebarCollapsed(v) {
            localStorage.setItem("oasis_sidebar_collapsed", v ? "1" : "0");
        }
    },
    methods: {
        ...adminHelpers.baseMethods(sb),

        emptyForm() {
            return { id: "", nombre: "", orden: 0 };
        },

        openAdd() {
            this.editingId = null;
            this.form = this.emptyForm();
            this.form.orden = this.materias.length;
            this.errorMsg = "";
            this.modalOpen = true;
        },

        openEdit(m) {
            this.editingId = m.id;
            this.form = { id: m.id, nombre: m.nombre || "", orden: m.orden || 0 };
            this.errorMsg = "";
            this.modalOpen = true;
        },

        closeModal() {
            this.modalOpen = false;
            this.editingId = null;
            this.errorMsg = "";
        },

        async save() {
            this.errorMsg = "";
            const nombre = (this.form.nombre || "").trim();
            if (!nombre) { this.errorMsg = "Name is required."; return; }

            this.saving = true;
            try {
                if (this.editingId) {
                    const { error } = await sb.from("materias").update({
                        nombre,
                        orden: this.form.orden || 0
                    }).eq("id", this.editingId);
                    if (error) throw error;
                    this.showSnackbar("Subject updated");
                } else {
                    const id = utils.normalize(this.form.id || nombre);
                    if (!id) { this.errorMsg = "ID is required."; this.saving = false; return; }
                    if (this.materias.some(m => m.id === id)) {
                        this.errorMsg = "That ID already exists.";
                        this.saving = false;
                        return;
                    }
                    const { error } = await sb.from("materias").insert({
                        id,
                        nombre,
                        orden: this.form.orden || 0
                    });
                    if (error) throw error;
                    this.showSnackbar("Subject added");
                }

                // Refrescar materias desde el servidor
                const { data: refreshed } = await sb.from("materias").select("*").order("orden");
                if (refreshed) {
                    // Preservar niveles si ya estaban cargados
                    const prevNiveles = new Map(this.materias.map(m => [m.id, m.niveles]));
                    this.materias = refreshed.map(row => {
                        const mapped = data.mapMateria(row, []);
                        if (prevNiveles.get(row.id)) {
                            mapped.niveles = prevNiveles.get(row.id);
                        }
                        return mapped;
                    });
                }

                this.closeModal();
            } catch (err) {
                console.error(err);
                this.errorMsg = err.message || "Error saving.";
            } finally {
                this.saving = false;
            }
        },

        async confirmDelete(m) {
            const tieneNiveles = m.niveles && m.niveles.length > 0;
            const extra = tieneNiveles
                ? `\n\nThis subject has ${m.niveles.length} level(s). Those will need to be reassigned.`
                : "";
            if (!confirm(`Delete subject "${m.nombre}" (${m.id})?${extra}`)) return;

            try {
                const { error } = await sb.from("materias").delete().eq("id", m.id);
                if (error) throw error;
                this.materias = this.materias.filter(x => x.id !== m.id);
                this.showSnackbar("Subject deleted");
            } catch (err) {
                console.error(err);
                const msg = err.message?.includes("foreign key")
                    ? "Cannot delete: this subject is used in schedules or files."
                    : "Couldn't delete subject";
                this.showSnackbar(msg, "error");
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