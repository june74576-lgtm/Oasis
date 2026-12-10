/* ============================================================
   Oasis · Profile page (view + edit)
   ============================================================ */

const { createApp } = Vue;
const { utils, auth, data, config, components } = window.Oasis;
const sb = window.supabaseClient;

const LETTER_VALUES = {
    "A+": 10, "A-": 9, "B+": 8, "B-": 7,
    "C+": 6,  "C-": 5, "D+": 4, "D-": 3,
    "E+": 2,  "E-": 1
};
const VALUE_LETTERS = [
    { min: 9.5, letter: "A+" }, { min: 8.5, letter: "A-" },
    { min: 7.5, letter: "B+" }, { min: 6.5, letter: "B-" },
    { min: 5.5, letter: "C+" }, { min: 4.5, letter: "C-" },
    { min: 3.5, letter: "D+" }, { min: 2.5, letter: "D-" },
    { min: 1.5, letter: "E+" }, { min: 0,   letter: "E-" }
];

createApp({
    components: { AppSidebar: components.Sidebar },

    data() {
        return {
            currentUser: null,
            currentStudent: null,

            estudiantes: [],
            cursos: [],
            materias: [],
            horarios: {},
            notas: {},

            loading: true,
            shellReady: false,
            sidebarCollapsed: localStorage.getItem("oasis_sidebar_collapsed") === "1",
            mobileSidebarOpen: false,
            viewportWidth: window.innerWidth,
            userMenuOpen: false,

            editing: false,
            socials: { instagram: "", tiktok: "", whatsapp: "", spotify: "" },
            photoFailed: false,
            uploadingPhoto: false,
            saving: false,

            files: [],
            filesLoading: false,
            uploadingFile: false,
            dragOver: false,

            zoomOpen: false,
            zoomSrc: ""
        };
    },

    computed: {
        hasStore() {
            if (!this.currentUser) return false;
            const me = this.estudiantes.find(e => e.id === this.currentUser.id);
            return !!(me && (me.hasStore || me.isAdmin));
        },
        canAccessAdmin() {
            if (!this.currentUser) return false;
            if (this.currentUser.id === window.Oasis.config.OWNER_ID) return true;
            const me = this.estudiantes.find(e => e.id === this.currentUser.id);
            return !!(me && me.isAdmin);
        },
        currentUserPhoto() {
            return (this.currentStudent && this.currentStudent.foto) || "";
        },
        courseName() {
            if (!this.currentStudent || !this.currentStudent.curso) return "";
            const c = this.cursos.find(x => x.id === this.currentStudent.curso);
            return c ? c.nombre : this.currentStudent.curso;
        },
        socialList() {
            return [
                { key: "instagram", placeholder: "Instagram username", svg: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/>' },
                { key: "tiktok", placeholder: "TikTok username", svg: '<path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z"/>' },
                { key: "whatsapp", placeholder: "+593 98 000 0000", svg: '<path d="M17.5 14.4c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.1-.2.3-.8 1-.9 1.2-.2.2-.4.2-.7.1-.3-.1-1.2-.4-2.3-1.4-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6.1-.1.3-.4.5-.6.2-.2.2-.4.3-.6.1-.2 0-.4 0-.6-.1-.2-.7-1.7-.9-2.3-.2-.6-.5-.5-.7-.5-.2 0-.4 0-.6 0-.2 0-.6.1-.9.4-.3.3-1.2 1.2-1.2 2.9 0 1.7 1.2 3.3 1.4 3.5.2.2 2.4 3.7 5.9 5.2.8.4 1.5.6 2 .8.8.3 1.6.2 2.2.1.7-.1 2.2-.9 2.5-1.8.3-.9.3-1.6.2-1.8-.1-.2-.3-.3-.6-.4z"/>' },
                { key: "spotify", placeholder: "Spotify username", svg: '<circle cx="12" cy="12" r="10"/><path d="M7 14.5c2.5-1 5.5-1.2 8.5-.5M7 11c3-1.2 6.5-1.5 10-.6M7 7.5c3.5-1.5 7.5-1.8 11.5-.8"/>' }
            ];
        },
        visibleSocials() {
            return this.socialList.filter(s => {
                const v = this.socials[s.key];
                return v && String(v).trim();
            });
        },

        bestWorst() {
            if (!this.currentStudent) return { best: null, worst: null };
            const avgs = this.getStudentAverages(this.currentStudent.id);
            if (!avgs) return { best: null, worst: null };
            const entries = Object.entries(avgs).filter(([id]) => !!this.findMateria(id));
            if (entries.length === 0) return { best: null, worst: null };
            entries.sort((a, b) => b[1] - a[1]);
            const best = entries[0];
            const worst = entries[entries.length - 1];
            return {
                best: { name: this.materiaNombre(best[0]), value: best[1] },
                worst: { name: this.materiaNombre(worst[0]), value: worst[1] }
            };
        },

        studentOverallAverage() {
            if (!this.currentStudent) return null;
            const averages = this.getStudentAverages(this.currentStudent.id);
            if (!averages) return null;
            const entries = Object.entries(averages).filter(([id]) => !!this.findMateria(id));
            if (entries.length === 0) return null;
            const hasLetters = entries.some(([, v]) => typeof v === "string");
            if (hasLetters) {
                const vals = entries.map(([, v]) => typeof v === "string" ? this.letterToValue(v) : v);
                const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
                return this.valueToLetter(avg);
            } else {
                const vals = entries.map(([, v]) => v);
                return vals.reduce((a, b) => a + b, 0) / vals.length;
            }
        },

        radarSvgHtml() {
            if (!this.currentStudent) return "";
            const id = this.currentStudent.id;
            const averages = this.getStudentAverages(id);
            if (averages) {
                const entries = Object.entries(averages)
                    .filter(([mid]) => !!this.findMateria(mid))
                    .sort((a, b) => this.materiaNombre(a[0]).localeCompare(this.materiaNombre(b[0]), "en"));
                if (entries.length >= 3) {
                    const subjects = entries.map(([mid]) => utils.shortLabel(this.materiaNombre(mid)));
                    const values = entries.map(([, v]) => v);
                    return this.buildRadarSvg(subjects, values, true);
                }
            }
            const subjectIds = this.getStudentSubjects(id).filter(mid => !!this.findMateria(mid));
            if (subjectIds.length < 3) return "";
            const subjects = subjectIds
                .sort((a, b) => this.materiaNombre(a).localeCompare(this.materiaNombre(b), "en"))
                .map(mid => utils.shortLabel(this.materiaNombre(mid)));
            return this.buildRadarSvg(subjects, subjects.map(() => 0), false);
        },

        sidebarSections() {
            const socialItems = [
                { id: "secrets", label: "Secrets", icon: "secrets", href: "secrets.html" },
                { id: "store",   label: "Store",   icon: "store",   href: "store.html" }
            ];
            if (this.hasStore) {
                socialItems.push({ id: "mystore", label: "My Store", icon: "mystore", href: "my-store.html" });
            }

            const sections = [
                {
                    id: "academic",
                    label: "Academic",
                    items: [
                        { id: "home",    label: "Home",    icon: "home",    href: "index.html" },
                        { id: "profile", label: "Profile", icon: "profile", href: "profile.html", active: true },
                        { id: "grades",  label: "Grades",  icon: "grades",  href: "grades.html" }
                    ]
                },
                { id: "social", label: "Social", items: socialItems }
            ];

            if (this.canAccessAdmin) {
                sections.unshift({
                    id: "admin",
                    label: "Admin Panel",
                    items: [
                        { id: "admin-portal", label: "Portal", icon: "portal", href: "admin/portal.html" },
                        { id: "admin-courses",   label: "Courses",   icon: "courses",   href: "admin/index.html" },
                        { id: "admin-students",  label: "Students",  icon: "students",  href: "admin/students.html" },
                        { id: "admin-teachers",  label: "Teachers",  icon: "teachers",  href: "admin/teachers.html" },
                        { id: "admin-subjects",  label: "Subjects",  icon: "subjects",  href: "admin/subjects.html" },
                        { id: "admin-schedules", label: "Schedules", icon: "schedules", href: "admin/schedules.html" },
                        { id: "admin-gallery",   label: "Gallery",   icon: "gallery",   href: "admin/gallery.html" }
                    ]
                });
            }
            return sections;
        }
    },

    watch: {
        sidebarCollapsed(v) {
            localStorage.setItem("oasis_sidebar_collapsed", v ? "1" : "0");
        }
    },

    methods: {
        onTopbarMenuClick() {
            if (this.viewportWidth <= 900) this.mobileSidebarOpen = true;
            else this.sidebarCollapsed = !this.sidebarCollapsed;
        },
        signOut() { auth.signOut(); },

        /* ---------- Helpers (para radar + best/worst) ---------- */
        findMateria(id) {
            return this.materias.find(m => m.id === id);
        },
        materiaNombre(id) {
            const m = this.findMateria(id);
            return m ? m.nombre : id;
        },
        getStudentSubjects(studentId) {
            const student = this.estudiantes.find(e => e.id === studentId);
            if (!student) return [];
            const rows = this.horarios[student.curso] || [];
            const ids = [];
            const days = ["Lunes", "Martes", "Miercoles", "Jueves", "Viernes"];
            rows.forEach(row => {
                if (row.tipo !== "clase") return;
                days.forEach(day => {
                    const cell = row[day];
                    if (cell && cell.materia && !ids.includes(cell.materia)) ids.push(cell.materia);
                });
            });
            return ids;
        },
        getStudentAverages(studentId) {
            const raw = this.notas[studentId];
            if (!raw) return null;
            const out = {};
            for (const [materiaId, arr] of Object.entries(raw)) {
                if (!Array.isArray(arr)) continue;
                const valid = arr.filter(n => typeof n === "number" && !isNaN(n));
                if (valid.length === 0) continue;
                out[materiaId] = valid.reduce((a, b) => a + b, 0) / valid.length;
            }
            return Object.keys(out).length ? out : null;
        },
        letterToValue(letter) { return LETTER_VALUES[letter] || null; },
        valueToLetter(value) {
            if (value === null || value === undefined) return "—";
            for (const { min, letter } of VALUE_LETTERS) {
                if (value >= min) return letter;
            }
            return "E-";
        },
        buildRadarSvg(subjects, values, showData) {
            const size = 280, max = 10, danger = 7;
            const n = subjects.length;
            if (n < 3) return "";
            const cx = size / 2, cy = size / 2;
            const r = size / 2 - 46;
            const dangerRatio = danger / max;
            const angle = i => (Math.PI * 2 * i) / n - Math.PI / 2;
            const point = (i, ratio) => {
                const a = angle(i);
                return [cx + Math.cos(a) * r * ratio, cy + Math.sin(a) * r * ratio];
            };
            let out = `<svg viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg" role="img">`;
            [0.25, 0.5, 0.75, 1].forEach(ratio => {
                const pts = subjects.map((_, i) => point(i, ratio).join(",")).join(" ");
                out += `<polygon points="${pts}" class="radar-grid"/>`;
            });
            const dangerPts = subjects.map((_, i) => point(i, dangerRatio).join(",")).join(" ");
            out += `<polygon points="${dangerPts}" class="radar-danger"/>`;
            subjects.forEach((_, i) => {
                const [x, y] = point(i, 1);
                out += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" class="radar-axis"/>`;
            });
            if (showData) {
                const dataPts = values.map((v, i) =>
                    point(i, Math.max(0, Math.min(v / max, 1))).join(",")
                ).join(" ");
                out += `<polygon points="${dataPts}" class="radar-data"/>`;
                values.forEach((v, i) => {
                    const [x, y] = point(i, Math.max(0, Math.min(v / max, 1)));
                    out += `<circle cx="${x}" cy="${y}" r="3.5" class="radar-dot"/>`;
                });
            }
            subjects.forEach((s, i) => {
                const [x, y] = point(i, 1.20);
                const a = angle(i);
                let anchor = "middle";
                if (Math.cos(a) > 0.3) anchor = "start";
                else if (Math.cos(a) < -0.3) anchor = "end";
                out += `<text x="${x}" y="${y}" text-anchor="${anchor}" dominant-baseline="middle" class="radar-label">${utils.escapeHtml(s)}</text>`;
            });
            out += `</svg>`;
            return out;
        },

        /* ---------- Social helpers ---------- */
        socialHref(key) {
            const v = (this.socials[key] || "").trim().replace(/^@/, "");
            if (!v) return "#";
            switch (key) {
                case "instagram": return `https://instagram.com/${v}`;
                case "tiktok":    return `https://tiktok.com/@${v}`;
                case "whatsapp":  return `https://wa.me/${v.replace(/\D/g, "")}`;
                case "spotify":   return `https://open.spotify.com/user/${v}`;
                default:          return "#";
            }
        },

        /* ---------- View / edit toggles ---------- */
        startEdit() {
            this.socials = {
                instagram: this.currentStudent.instagram || "",
                tiktok:    this.currentStudent.tiktok    || "",
                whatsapp:  this.currentStudent.whatsapp  || "",
                spotify:   this.currentStudent.spotify   || ""
            };
            this.editing = true;
        },
        cancelEdit() {
            this.socials = {
                instagram: this.currentStudent.instagram || "",
                tiktok:    this.currentStudent.tiktok    || "",
                whatsapp:  this.currentStudent.whatsapp  || "",
                spotify:   this.currentStudent.spotify   || ""
            };
            this.editing = false;
        },

        /* ---------- Photo ---------- */
        openPhotoZoom() {
            this.zoomSrc = this.currentStudent.foto;
            this.zoomOpen = true;
        },
        triggerPhotoUpload() {
            if (this.uploadingPhoto) return;
            this.$refs.photoInput.click();
        },
        async uploadPhoto(e) {
            const file = e.target.files && e.target.files[0];
            if (!file) return;
            this.uploadingPhoto = true;
            try {
                const path = `estudiantes/${this.currentStudent.id}_${Date.now()}_${utils.safePath(file.name)}`;
                const { error: upErr } = await sb.storage.from(config.BUCKETS.MEDIA).upload(path, file, { upsert: true });
                if (upErr) throw upErr;
                const { error: updErr } = await sb.from("estudiantes").update({ foto: path }).eq("id", this.currentStudent.id);
                if (updErr) throw updErr;
                this.currentStudent.foto = data.mediaUrl(sb, path);
                this.photoFailed = false;
            } catch (err) {
                console.error(err);
                alert("Couldn't upload photo");
            } finally {
                this.uploadingPhoto = false;
                e.target.value = "";
            }
        },

        /* ---------- Files ---------- */
        async loadFiles() {
            if (!this.currentStudent) { this.files = []; return; }
            this.filesLoading = true;
            try {
                this.files = await data.loadProfileFiles(sb, this.currentStudent.id);
            } catch (err) {
                console.warn("[Profile] Files error:", err);
                this.files = [];
            } finally {
                this.filesLoading = false;
            }
        },
        triggerFileUpload() {
            if (this.uploadingFile) return;
            this.$refs.fileInput.click();
        },
        async uploadFile(e) {
            const files = e.target.files;
            if (!files || !files.length) return;
            await this.uploadFiles(Array.from(files));
            e.target.value = "";
        },
        async uploadFiles(fileArray) {
            if (!this.currentStudent || this.uploadingFile) return;
            const MAX = config.MAX_FILE_SIZE || 50 * 1024 * 1024;
            const valid = fileArray.filter(f => f.size <= MAX);
            if (valid.length < fileArray.length) {
                alert("Some files exceed the maximum size (50 MB) and won't be uploaded.");
            }
            if (!valid.length) return;
            this.uploadingFile = true;
            try {
                for (const file of valid) {
                    const path = `profiles/${this.currentStudent.id}/${Date.now()}_${utils.safePath(file.name)}`;
                    const { error: upErr } = await sb.storage.from(config.BUCKETS.ARCHIVOS).upload(path, file);
                    if (upErr) { console.error(upErr); continue; }
                    const { error: insErr } = await sb.from("profile_archivos").insert({
                        estudiante_id: this.currentStudent.id,
                        nombre: file.name,
                        storage_path: path
                    });
                    if (insErr) {
                        await sb.storage.from(config.BUCKETS.ARCHIVOS).remove([path]);
                        console.error(insErr);
                    }
                }
                await this.loadFiles();
            } finally {
                this.uploadingFile = false;
            }
        },
        onDragOver() {
            if (this.uploadingFile) return;
            this.dragOver = true;
        },
        onDragLeave(e) {
            if (e && e.currentTarget && e.relatedTarget && e.currentTarget.contains(e.relatedTarget)) return;
            this.dragOver = false;
        },
        async onDropFiles(e) {
            this.dragOver = false;
            if (this.uploadingFile) return;
            const files = e.dataTransfer && e.dataTransfer.files;
            if (!files || !files.length) return;
            await this.uploadFiles(Array.from(files));
        },
        async deleteFile(f) {
            if (!confirm(`Delete "${f.nombre}"?`)) return;
            try {
                await sb.storage.from(config.BUCKETS.ARCHIVOS).remove([f.storagePath]);
                const { error } = await sb.from("profile_archivos").delete().eq("id", f.id);
                if (error) throw error;
                await this.loadFiles();
            } catch (err) {
                console.error(err);
                alert("Couldn't delete file");
            }
        },

        /* ---------- Save ---------- */
        async save() {
            if (!this.currentStudent || this.saving) return;
            this.saving = true;
            try {
                const { data: updated, error } = await sb.from("estudiantes").update({
                    instagram: this.socials.instagram,
                    tiktok:    this.socials.tiktok,
                    whatsapp:  this.socials.whatsapp,
                    spotify:   this.socials.spotify
                }).eq("id", this.currentStudent.id).select();

                if (error) throw error;
                if (!updated || updated.length === 0) {
                    throw new Error(
                        "Update blocked: 0 rows affected. Most likely RLS policy missing " +
                        "for 'estudiantes' UPDATE on role 'anon'."
                    );
                }

                Object.assign(this.currentStudent, this.socials);
                this.showToast("Profile saved");
                this.editing = false;
            } catch (err) {
                console.error(err);
                alert("Couldn't save profile: " + (err.message || "Check console"));
            } finally {
                this.saving = false;
            }
        },

        showToast(msg) {
            let el = document.getElementById("oasis-toast");
            if (!el) {
                el = document.createElement("div");
                el.id = "oasis-toast";
                el.className = "oasis-toast";
                document.body.appendChild(el);
            }
            el.textContent = msg;
            el.classList.add("show");
            clearTimeout(this._toastTimer);
            this._toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
        },

        /* ---------- Init ---------- */
        async init() {
            const saved = auth.getSession();
            if (!saved) { window.location.href = "index.html"; return; }
            this.currentUser = saved;

            const appRoot = document.getElementById("profileApp");
            if (appRoot) appRoot.classList.remove("hidden-app");
            const sk = document.getElementById("skeletonOverlay");
            if (sk) sk.classList.add("hidden");

            try {
                const core = await data.loadCoreData(sb);
                this.cursos = core.cursos;
                this.estudiantes = core.estudiantes;
                this.materias = core.materias;
                this.horarios = data.groupHorariosByCurso(core.horarios);
                this.notas = core.notas;

                this.currentStudent = core.estudiantes.find(e => e.id === this.currentUser.id) || null;
                if (this.currentStudent) {
                    this.socials = {
                        instagram: this.currentStudent.instagram || "",
                        tiktok:    this.currentStudent.tiktok    || "",
                        whatsapp:  this.currentStudent.whatsapp  || "",
                        spotify:   this.currentStudent.spotify   || ""
                    };
                }
                await this.loadFiles();
            } catch (err) {
                console.error("[Profile] Init error:", err);
            } finally {
                this.loading = false;
                this.shellReady = true;
            }
        }
    },

    mounted() {
        document.addEventListener("click", (e) => {
            if (this.userMenuOpen && !e.target.closest(".app-user")) this.userMenuOpen = false;
        });
        window.addEventListener("resize", () => { this.viewportWidth = window.innerWidth; });
        this.init();
    }
}).mount("#profileApp");