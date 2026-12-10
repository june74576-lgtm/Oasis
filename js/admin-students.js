/* ============================================================
   Oasis · Admin · Students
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
            search: "",
            filterCurso: "",
            modalOpen: false,
            editingId: null,
            saving: false,
            uploadingPhoto: false,
            errorMsg: "",
            form: this.emptyForm(),
            originalFotoPath: null,
            newPhotoFile: null,
            photoPreview: null,
            removeExistingPhoto: false
        };
    },
    computed: {
        ...adminHelpers.baseComputed("students"),

        canEdit() {
            return this.canAccessAdmin;
        },

        cursosDisponibles() {
            return this.cursos.filter(c => !c.disabled);
        },

        estudiantesFiltrados() {
            const q = this.search.trim().toLowerCase();
            return this.estudiantes
                .filter(s => {
                    if (this.filterCurso && s.curso !== this.filterCurso) return false;
                    if (!q) return true;
                    const hay = `${s.nombre || ""} ${s.cargo || ""} ${s.nivelIngles || ""}`.toLowerCase();
                    return hay.includes(q);
                })
                .slice()
                .sort((a, b) => (a.nombre || "").localeCompare(b.nombre || "", "es", { sensitivity: "base" }));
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
            return {
                nombre: "",
                curso: "",
                cargo: "",
                nivelIngles: "",
                fechaNacimiento: "",
                isAdmin: false,
                hasStore: false,
                foto: ""
            };
        },

        cursoNombre(id) {
            if (!id) return "";
            const c = this.cursos.find(x => x.id === id);
            return c ? c.nombre : id;
        },

        canEditStudent(s) {
            if (this.currentUserIsAdmin) return true;
            const me = this.estudiantes.find(e => e.id === this.currentUser.id);
            if (!me || !me.cargo) return false;
            return me.curso === s.curso;
        },

        openAdd() {
            this.editingId = null;
            this.form = this.emptyForm();
            this.form.curso = this.filterCurso || "";
            this.originalFotoPath = null;
            this.newPhotoFile = null;
            this.photoPreview = null;
            this.removeExistingPhoto = false;
            this.errorMsg = "";
            this.modalOpen = true;
        },

        async openEdit(s) {
            this.editingId = s.id;
            this.errorMsg = "";
            this.newPhotoFile = null;
            this.photoPreview = null;
            this.removeExistingPhoto = false;

            // Cargar la fila cruda para tener foto (path), no solo la URL mapeada
            let rawFoto = "";
            try {
                const { data: raw } = await sb.from("estudiantes").select("foto").eq("id", s.id).single();
                rawFoto = raw?.foto || "";
            } catch (e) {
                console.warn("Could not fetch raw row:", e);
            }

            this.originalFotoPath = rawFoto;
            this.form = {
                nombre: s.nombre || "",
                curso: s.curso || "",
                cargo: s.cargo || "",
                nivelIngles: s.nivelIngles || "",
                fechaNacimiento: s.fechaNacimiento || "",
                isAdmin: !!s.isAdmin,
                hasStore: !!s.hasStore,
                foto: s.foto || ""
            };
            this.modalOpen = true;
        },

        closeModal() {
            this.modalOpen = false;
            this.editingId = null;
            this.errorMsg = "";
            this.newPhotoFile = null;
            this.photoPreview = null;
            this.removeExistingPhoto = false;
        },

        onFileChange(e) {
            const file = e.target.files && e.target.files[0];
            if (!file) return;
            if (file.size > config.MAX_GALERIA_SIZE) {
                this.errorMsg = "Photo is too large (max 10 MB).";
                return;
            }
            this.newPhotoFile = file;
            this.removeExistingPhoto = false;
            const reader = new FileReader();
            reader.onload = ev => { this.photoPreview = ev.target.result; };
            reader.readAsDataURL(file);
        },

        removePhoto() {
            this.newPhotoFile = null;
            this.photoPreview = null;
            this.removeExistingPhoto = true;
            this.form.foto = "";
        },

        async uploadPhoto(studentId) {
            if (!this.newPhotoFile) return null;
            this.uploadingPhoto = true;
            try {
                const path = `estudiantes/${studentId}_${Date.now()}_${utils.safePath(this.newPhotoFile.name)}`;
                const { error: upErr } = await sb.storage.from(config.BUCKETS.MEDIA).upload(path, this.newPhotoFile, { upsert: true });
                if (upErr) throw upErr;
                return path;
            } finally {
                this.uploadingPhoto = false;
            }
        },

        async removeOldPhoto(path) {
            if (!path) return;
            try {
                await sb.storage.from(config.BUCKETS.MEDIA).remove([path]);
            } catch (e) {
                console.warn("Could not remove old photo:", e);
            }
        },

        async save() {
            this.errorMsg = "";
            const nombre = (this.form.nombre || "").trim();
            if (!nombre) { this.errorMsg = "Full name is required."; return; }

            this.saving = true;
            try {
                let fotoPath = this.originalFotoPath;
                if (this.newPhotoFile) {
                    const newPath = await this.uploadPhoto(this.editingId || Date.now());
                    if (newPath) {
                        if (this.originalFotoPath && this.originalFotoPath !== newPath) {
                            await this.removeOldPhoto(this.originalFotoPath);
                        }
                        fotoPath = newPath;
                    }
                } else if (this.removeExistingPhoto && this.originalFotoPath) {
                    await this.removeOldPhoto(this.originalFotoPath);
                    fotoPath = "";
                }

                const payload = {
                    nombre,
                    curso: this.form.curso || null,
                    cargo: this.form.cargo || "",
                    nivel_ingles: this.form.nivelIngles || "",
                    fecha_nacimiento: this.form.fechaNacimiento || null,
                    is_admin: !!this.form.isAdmin,
                    has_store: !!this.form.hasStore,
                    foto: fotoPath || null
                };

                if (this.editingId) {
                    const { error } = await sb.from("estudiantes").update(payload).eq("id", this.editingId);
                    if (error) throw error;
                    this.showSnackbar("Student updated");
                } else {
                    const { data: inserted, error } = await sb.from("estudiantes").insert(payload).select().single();
                    if (error) throw error;
                    this.estudiantes.push(data.mapEstudiante(sb, inserted));
                    this.showSnackbar("Student added");
                }

                // Refrescar el registro local
                if (this.editingId) {
                    const idx = this.estudiantes.findIndex(e => e.id === this.editingId);
                    if (idx !== -1) {
                        const { data: refreshed } = await sb.from("estudiantes").select("*").eq("id", this.editingId).single();
                        if (refreshed) this.estudiantes[idx] = data.mapEstudiante(sb, refreshed);
                    }
                }

                this.closeModal();
            } catch (err) {
                console.error(err);
                this.errorMsg = err.message || "Error saving.";
            } finally {
                this.saving = false;
            }
        },

        async confirmDelete(s) {
            if (!confirm(`Delete "${s.nombre}"? This cannot be undone.`)) return;
            try {
                if (s.foto) {
                    const raw = await sb.from("estudiantes").select("foto").eq("id", s.id).single();
                    const path = raw?.data?.foto;
                    if (path) await this.removeOldPhoto(path);
                }
                const { error } = await sb.from("estudiantes").delete().eq("id", s.id);
                if (error) throw error;
                this.estudiantes = this.estudiantes.filter(x => x.id !== s.id);
                this.showSnackbar("Student deleted");
            } catch (err) {
                console.error(err);
                this.showSnackbar("Couldn't delete student", "error");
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