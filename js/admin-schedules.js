/* ============================================================
   Oasis · Admin · Schedules
   ============================================================ */

const { createApp } = Vue;
const { utils, auth, data, config, components } = window.Oasis;
const sb = window.supabaseClient;
const adminHelpers = window.Oasis.admin;

const days = config.DAYS;
const dayLabels = config.DAY_LABELS;

createApp({
    components: {
        AppSidebar: components.Sidebar,
        ProfileModal: components.ProfileModal
    },
    data() {
        return {
            ...adminHelpers.baseData(),
            days,
            dayLabels,
            selectedCourse: "",
            cellEditor: { open: false, franja: null, day: null, materia: "", profesor: "" },
            savingCell: false
        };
    },
    computed: {
        ...adminHelpers.baseComputed("schedules"),

        cursosDisponibles() {
            return this.cursos.filter(c => !c.disabled);
        },

        selectedCourseObj() {
            if (!this.selectedCourse) return null;
            return this.cursos.find(c => c.id === this.selectedCourse) || null;
        },

        franjasDelCurso() {
            if (!this.selectedCourse) return [];
            const filas = this.horarios.filter(h => h.curso === this.selectedCourse);
            const map = {};
            filas.forEach(h => {
                const key = h.hora;
                if (!map[key]) {
                    map[key] = {
                        horaKey: key,
                        hora: h.hora,
                        tipo: h.tipo,
                        label: h.label || "",
                        ids: [],
                        _min: utils.horaAMinutos(h.hora)
                    };
                }
                map[key].ids.push(h.id);
                if (h.tipo === "clase" && h.dia) {
                    map[key][h.dia] = {
                        id: h.id,
                        materia: h.materiaId || "",
                        profesor: h.profesorId || ""
                    };
                }
            });
            return Object.values(map).sort((a, b) => a._min - b._min);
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

        materiaNombre(id) {
            if (!id) return "";
            const m = this.materias.find(x => x.id === id);
            return m ? m.nombre : id;
        },

        findProfesor(id) {
            if (!id) return null;
            return this.profesores.find(p => p.id === id) || null;
        },

        canEditThisCourse(courseId) {
            if (this.currentUserIsAdmin) return true;
            if (!this.currentUser || !courseId) return false;
            const me = this.estudiantes.find(e => e.id === this.currentUser.id);
            if (!me) return false;
            if (!me.cargo || !me.cargo.trim()) return false;
            return me.curso === courseId;
        },

        onCellClick(franja, day) {
            if (!this.canEditThisCourse(this.selectedCourse)) return;
            if (franja.tipo === "recreo") return;
            const cell = franja[day];
            this.cellEditor = {
                open: true,
                franja,
                day,
                materia: cell ? cell.materia : "",
                profesor: cell ? cell.profesor : ""
            };
        },

        closeCellEditor() {
            this.cellEditor = { open: false, franja: null, day: null, materia: "", profesor: "" };
        },

        async saveCellEditor() {
            const f = this.cellEditor.franja;
            const day = this.cellEditor.day;
            const materia = this.cellEditor.materia;
            const profesor = this.cellEditor.profesor;
            if (!f || !day) return;

            const existing = f[day];
            this.savingCell = true;
            try {
                if (!materia) {
                    // Delete existing cell
                    if (existing && existing.id) {
                        const { error } = await sb.from("horarios").delete().eq("id", existing.id);
                        if (error) throw error;
                        this.horarios = this.horarios.filter(h => h.id !== existing.id);
                    }
                    this.showSnackbar("Cell cleared");
                } else if (existing && existing.id) {
                    // Update
                    const { error } = await sb.from("horarios").update({
                        materia_id: materia,
                        profesor_id: profesor || null
                    }).eq("id", existing.id);
                    if (error) throw error;
                    this.horarios.forEach(h => {
                        if (h.id === existing.id) {
                            h.materiaId = materia;
                            h.profesorId = profesor || "";
                        }
                    });
                    this.showSnackbar("Cell saved");
                } else {
                    // Insert
                    const { data: row, error } = await sb.from("horarios").insert({
                        curso: this.selectedCourse,
                        hora: f.hora,
                        tipo: "clase",
                        dia: day,
                        materia_id: materia,
                        profesor_id: profesor || null,
                        orden: 0
                    }).select().single();
                    if (error) throw error;
                    this.horarios.push(data.mapHorario(row));
                    this.showSnackbar("Cell saved");
                }
                this.closeCellEditor();
            } catch (err) {
                console.error(err);
                this.showSnackbar("Error saving cell", "error");
            } finally {
                this.savingCell = false;
            }
        },

        async updateFranjaHora(franja, event) {
            const newHora = (event.target.value || "").trim();
            if (!newHora) {
                event.target.value = franja.hora;
                return;
            }
            if (newHora === franja.hora) return;

            // Check collision
            const collision = this.franjasDelCurso.find(
                f => f.horaKey !== franja.horaKey && f.horaKey === newHora
            );
            if (collision) {
                this.showSnackbar("Another slot already uses this time", "error");
                event.target.value = franja.hora;
                return;
            }

            try {
                for (const id of franja.ids) {
                    const { error } = await sb.from("horarios").update({ hora: newHora }).eq("id", id);
                    if (error) throw error;
                }
                this.horarios.forEach(h => {
                    if (franja.ids.includes(h.id)) h.hora = newHora;
                });
                this.showSnackbar("Time updated");
            } catch (err) {
                console.error(err);
                this.showSnackbar("Error updating time", "error");
                event.target.value = franja.hora;
            }
        },

        async moveFranja(idx, delta) {
            const list = this.franjasDelCurso;
            const target = idx + delta;
            if (target < 0 || target >= list.length) return;

            const a = list[idx], b = list[target];
            const tmpHora = a.hora;
            const tmpKey = a.horaKey;

            try {
                for (const id of a.ids) {
                    const { error } = await sb.from("horarios").update({ hora: b.hora }).eq("id", id);
                    if (error) throw error;
                }
                for (const id of b.ids) {
                    const { error } = await sb.from("horarios").update({ hora: tmpHora }).eq("id", id);
                    if (error) throw error;
                }

                // Sync source
                this.horarios.forEach(h => {
                    if (a.ids.includes(h.id)) h.hora = b.hora;
                    if (b.ids.includes(h.id)) h.hora = tmpHora;
                });
                this.showSnackbar("Reordered");
            } catch (err) {
                console.error(err);
                this.showSnackbar("Error reordering", "error");
            }
        },

        async addFranja() {
            if (!this.canEditThisCourse(this.selectedCourse)) return;
            const nueva = prompt("New time slot (e.g. 14:00 - 14:40):");
            if (!nueva || !nueva.trim()) return;

            try {
                const { data: row, error } = await sb.from("horarios").insert({
                    curso: this.selectedCourse,
                    hora: nueva.trim(),
                    tipo: "clase",
                    dia: "",
                    materia_id: "",
                    profesor_id: "",
                    orden: 0
                }).select().single();
                if (error) throw error;
                this.horarios.push(data.mapHorario(row));
                this.showSnackbar("Time slot added");
            } catch (err) {
                console.error(err);
                this.showSnackbar("Error adding slot", "error");
            }
        },

        async deleteFranja(franja) {
            if (!this.canEditThisCourse(this.selectedCourse)) return;
            if (!confirm(`Delete time slot "${franja.hora}"?\n\nThis will remove all subjects and teachers in this row.`)) return;

            try {
                const { error } = await sb.from("horarios").delete().in("id", franja.ids);
                if (error) throw error;
                this.horarios = this.horarios.filter(h => !franja.ids.includes(h.id));
                this.showSnackbar("Time slot deleted");
            } catch (err) {
                console.error(err);
                this.showSnackbar("Error deleting slot", "error");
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