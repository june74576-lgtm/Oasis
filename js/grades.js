/* ============================================================
   Oasis · Grades (Student View)
   ============================================================ */

   const { createApp } = Vue;
   const { utils, auth, data } = window.Oasis;
   const sb = window.supabaseClient;
   
   const gradesRoot = document.getElementById("gradesApp");
   const loginCtrl = auth.createLoginController(gradesRoot);
   
   // Le indicamos a la IA EXACTAMENTE qué nombres usar.
    const AI_PROMPT = `Analyze this Idukay gradebook screenshot and extract all the grades.

    Use EXACTLY these subject names in the "materia" field:
    - Matemática
    - Física
    - Química
    - Biología
    - Historia
    - Educación para la ciudadanía
    - Filosofía
    - Lengua y Literatura
    - Inglés - Classroom community for Speaking - MM
    - Inglés - Inglés - FM
    - Educación Cultural y Artística BACHI
    - Educación Física
    - Emprendimiento y Gestión
    - Sistemas Operativos y Redes
    - Programación y Bases de Datos
    - Soporte Técnico
    - Diseño y Desarrollo WEB
    - Animación a la lectura
    - Cívica y Acompañamiento Integral en el aula
    - Robótica
    - Religión
    - Programa Participación Estudiantil
    - E.C.A.
    - Tutoría/Misa

    Return ONLY a valid JSON object with this exact shape (no markdown fences, no explanations):

    {
    "grades": [
        {
        "materia": "<one of the exact names above>",
        "trimestre": 1,
        "aporte_1": 9.37,
        "aporte_2": 9.69,
        "aporte_3": 9.38,
        "examen": 9
        }
    ]
    }

    Rules:
    - One entry per subject per trimester.
    - Numeric grades between 0 and 10 with up to 2 decimals, or null if empty.
    - Qualitative grades must be strings like "A+", "B-", etc., or null if empty.
    - YOU MUST INCLUDE ALL SUBJECTS LISTED ABOVE, even if they are completely empty (null).
    - Do NOT include average/promedio columns.
    - Return only the JSON.`;
   
   const LETTER_VALUES = {
       "A+": 10, "A-": 9,
       "B+": 8,  "B-": 7,
       "C+": 6,  "C-": 5,
       "D+": 4,  "D-": 3,
       "E+": 2,  "E-": 1
   };
   const VALUE_LETTERS = [
       { min: 9.5, letter: "A+" }, { min: 8.5, letter: "A-" },
       { min: 7.5, letter: "B+" }, { min: 6.5, letter: "B-" },
       { min: 5.5, letter: "C+" }, { min: 4.5, letter: "C-" },
       { min: 3.5, letter: "D+" }, { min: 2.5, letter: "D-" },
       { min: 1.5, letter: "E+" }, { min: 0,   letter: "E-" }
   ];
   
   function letterToValue(letter) {
       return LETTER_VALUES[letter] || null;
   }
   
   function valueToLetter(value) {
       if (value === null || value === undefined) return "—";
       for (const { min, letter } of VALUE_LETTERS) {
           if (value >= min) return letter;
       }
       return "E-";
   }
   
createApp({
    components: {
        ...window.Oasis.components,
        AppSidebar: window.Oasis.components.Sidebar
    },
       data() {
           return {
               currentUser: null,
               currentUserIsAdmin: false,
   
               courses: [],
               subjects: [],
               currentCourse: null,
   
               gradesBySubject: {}, // { [materia_id]: { [trimestre]: { [tipo]: valor } } }
               loading: true,
               saving: false,
   
               helpOpen: false,
               helpJsonText: "",
               helpError: "",
               helpSuccess: "",
               copiedPrompt: false,
   
               aiPrompt: AI_PROMPT,

                currentStudent: null,
                userMenuOpen: false,
                myStoreOpen: false,
                profileOpen: false,
                profileStudent: null,
                profileEditable: false,
                sidebarCollapsed: localStorage.getItem("oasis_sidebar_collapsed") === "1",
                mobileSidebarOpen: false,
                viewportWidth: window.innerWidth,
                shellReady: false,
           };
       },
   
       computed: {
           supabaseReady() { return !!sb && typeof sb.from === "function"; },
           coursesAvailable() { return this.courses.filter(c => !c.disabled); },
            canAccessAdmin() {
                if (!this.currentUser) return false;
                if (this.currentUser.id === window.Oasis.config.OWNER_ID) return true;
                const me = this.estudiantes.find(e => e.id === this.currentUser.id);
                return !!(me && me.isAdmin);
            },
            hasStore() {
                return !!(this.currentStudent && this.currentStudent.hasStore);
            },
            currentUserPhoto() {
                return (this.currentStudent && this.currentStudent.foto) || "";
            },
            hasStore() {
                if (!this.currentStudent) return false;
                return !!(this.currentStudent.hasStore || this.currentStudent.isAdmin);
            },
            scrollLocked() {
                return this.helpOpen || this.profileOpen || this.myStoreOpen;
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
                        { id: "profile", label: "Profile", icon: "profile", href: "profile.html" },
                        { id: "grades",  label: "Grades",  icon: "grades",  href: "grades.html", active: true }
                    ]
                },
                {
                    id: "social",
                    label: "Social",
                    items: socialItems
                }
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
            scrollLocked(v) { document.body.style.overflow = v ? "hidden" : ""; },
            sidebarCollapsed(v) {
                localStorage.setItem("oasis_sidebar_collapsed", v ? "1" : "0");
            },
            mobileSidebarOpen(v) {
                document.body.style.overflow = v ? "hidden" : "";
            }
        },
       methods: {
            async init() {
                const saved = auth.getSession();
                if (!saved) { loginCtrl.show(); return; }
                this.currentUser = saved;
                loginCtrl.hide();          // ← AHORA sí: antes del await
                await this.loadCore();
            },
            onTopbarMenuClick() {
                if (this.viewportWidth <= 900) {
                    this.mobileSidebarOpen = true;
                } else {
                    this.sidebarCollapsed = !this.sidebarCollapsed;
                }
            },
            onSidebarSelect(item) {
                console.log("[Sidebar select]", item);
            },
           async loadCore() {
               if (!this.supabaseReady) { this.loading = false; return; }
               this.loading = true;
               try {
                    const core = await data.loadCoreData(sb);
                    this.courses = core.cursos;
                    this.subjects = core.materias;

                    const me = core.estudiantes.find(e => e.id === this.currentUser.id);
                    this.currentStudent = me || null;              // ✅
                    this.currentUserIsAdmin = !!(me && me.isAdmin);
                    this.currentCourse = me ? me.curso : (this.coursesAvailable[0] ? this.coursesAvailable[0].id : null);
   
                   await this.loadGrades();
               } catch (err) {
                   console.error("[Grades] Load error:", err);
               } finally {
                   this.loading = false;
                   this.shellReady = true;
               }
           },
   
           async loadGrades() {
               if (!this.currentUser) return;
               try {
                   const rows = await data.loadStudentGradesGrid(sb, this.currentUser.id);
                   const map = {};
                   rows.forEach(g => {
                       if (!map[g.materia_id]) map[g.materia_id] = {};
                       if (!map[g.materia_id][g.trimestre]) map[g.materia_id][g.trimestre] = {};
                       map[g.materia_id][g.trimestre][g.tipo] = g.valor;
                   });
                   this.gradesBySubject = map;
               } catch (err) {
                   console.error("[Grades] Grades error:", err);
                   this.gradesBySubject = {};
               }
           },
   
           getGrade(materiaId, trimestre, tipo) {
               const s = this.gradesBySubject[materiaId];
               if (!s) return "";
               const t = s[trimestre];
               if (!t) return "";
               const v = t[tipo];
               return v === undefined || v === null ? "" : v;
           },
   
           async saveCell(materiaId, trimestre, tipo, value) {
               if (!this.currentUser) return;
               
               let valToSave = null;
               const strVal = String(value).trim().toUpperCase();
   
               if (strVal === "") {
                   valToSave = null;
               } else if (LETTER_VALUES[strVal]) {
                   // Es una letra válida
                   valToSave = strVal;
               } else {
                   // Intentar como número
                   const num = parseFloat(value);
                   if (!isNaN(num) && num >= 0 && num <= 10) {
                       valToSave = Math.round(num * 100) / 100;
                   } else {
                       alert("Grade must be a number between 0 and 10, or a valid letter (A+, A-, B+, etc.)");
                       await this.loadGrades();
                       return;
                   }
               }
   
               try {
                   if (valToSave === null) {
                       await sb.from("notas_grid").delete().match({
                           estudiante_id: this.currentUser.id,
                           materia_id: materiaId,
                           trimestre: trimestre,
                           tipo: tipo
                       });
                       if (this.gradesBySubject[materiaId]?.[trimestre]) {
                           delete this.gradesBySubject[materiaId][trimestre][tipo];
                       }
                   } else {
                       await sb.from("notas_grid").upsert({
                           estudiante_id: this.currentUser.id,
                           materia_id: materiaId,
                           trimestre: trimestre,
                           tipo: tipo,
                           valor: valToSave,
                           updated_at: new Date().toISOString()
                       }, { onConflict: "estudiante_id,materia_id,trimestre,tipo" });
   
                       if (!this.gradesBySubject[materiaId]) this.gradesBySubject[materiaId] = {};
                       if (!this.gradesBySubject[materiaId][trimestre]) this.gradesBySubject[materiaId][trimestre] = {};
                       this.gradesBySubject[materiaId][trimestre][tipo] = valToSave;
                   }
               } catch (err) {
                   console.error(err);
                   alert("Couldn't save grade");
                   await this.loadGrades();
               }
           },
   
           getPromedio(materiaId, trimestre) {
               const s = this.gradesBySubject[materiaId];
               if (!s) return null;
               const t = s[trimestre];
               if (!t) return null;
               
               const vals = [t.aporte_1, t.aporte_2, t.aporte_3, t.examen].filter(v => v !== undefined && v !== null && v !== "");
               if (vals.length === 0) return null;
   
               // Detectar si es cualitativo (tiene letras)
               const hasLetters = vals.some(v => typeof v === "string" && LETTER_VALUES[v]);
               const allLetters = vals.every(v => typeof v === "string" && LETTER_VALUES[v]);
   
               if (hasLetters) {
                   if (!allLetters) {
                       // Mezcla de letras y números, mostrar "—"
                       return "—";
                   }
                   // Calcular promedio cualitativo
                   const sum = vals.reduce((acc, v) => acc + letterToValue(v), 0);
                   const avg = sum / vals.length;
                   return valueToLetter(avg);
               } else {
                   // Numérico
                   const nums = vals.map(v => Number(v)).filter(v => !isNaN(v));
                   if (nums.length === 0) return null;
                   return nums.reduce((a, b) => a + b, 0) / nums.length;
               }
           },
   
           formatGrade(v) {
               if (v === null || v === undefined) return "—";
               if (typeof v === "string") return v; // Letra
               if (isNaN(v)) return "—";
               return v.toFixed(2);
           },
   
           getColorClass(v) {
               if (v === null || v === undefined || v === "—") return "cell-empty";
               if (typeof v === "string") {
                   if (v.startsWith("A")) return "cell-green";
                   if (v.startsWith("B")) return "cell-yellow";
                   return "cell-red";
               }
               if (v >= 9) return "cell-green";
               if (v >= 7) return "cell-yellow";
               return "cell-red";
           },
   
           /* Búsqueda mejorada usando Jaccard index para palabras */
           findSubjectByName(name) {
               if (!name) return null;
   
               const getWords = (str) => {
                   const stopWords = ["de", "la", "el", "los", "las", "y", "o", "para", "con", "por", "en", "un", "una", "del", "al", "aula"];
                   return String(str)
                       .normalize("NFD")
                       .replace(/[\u0300-\u036f]/g, "")
                       .toLowerCase()
                       .split(/[^a-z0-9]+/)
                       .filter(w => w.length > 1 && !stopWords.includes(w));
               };
   
               const targetWords = new Set(getWords(name));
               if (targetWords.size === 0) return null;
   
               let bestMatch = null;
               let bestScore = 0;
   
               this.subjects.forEach(s => {
                   const subjWords = new Set(getWords(s.nombre));
                   if (subjWords.size === 0) return;
   
                   const intersection = new Set([...targetWords].filter(w => subjWords.has(w)));
                   const union = new Set([...targetWords, ...subjWords]);
                   const score = intersection.size / union.size; // Jaccard
   
                   if (score > bestScore) {
                       bestScore = score;
                       bestMatch = s;
                   }
               });
   
               if (bestScore >= 0.4) { // 40% overlap
                   return bestMatch;
               }
   
               return null;
           },
   
           copyPrompt() {
               navigator.clipboard.writeText(this.aiPrompt).then(() => {
                   this.copiedPrompt = true;
                   setTimeout(() => this.copiedPrompt = false, 1600);
               });
           },
   
           closeHelp() {
               this.helpOpen = false;
               this.helpError = "";
               this.helpSuccess = "";
           },
   
           async applyJson() {
               this.helpError = "";
               this.helpSuccess = "";
   
               if (!this.helpJsonText.trim()) {
                   this.helpError = "Paste the JSON first.";
                   return;
               }
   
               let parsed;
               try {
                   parsed = JSON.parse(this.helpJsonText);
               } catch (e) {
                   this.helpError = "Invalid JSON: " + e.message;
                   return;
               }
   
               if (!parsed || !Array.isArray(parsed.grades)) {
                   this.helpError = 'Invalid format: expected { "grades": [ ... ] }';
                   return;
               }
   
               this.saving = true;
               const errors = [];
               let saved = 0;
   
               try {
                   for (let i = 0; i < parsed.grades.length; i++) {
                       const g = parsed.grades[i];
                       const idx = i + 1;
   
                       if (!g.materia || typeof g.materia !== "string") {
                           errors.push(`#${idx}: missing "materia" field`);
                           continue;
                       }
   
                       const subject = this.findSubjectByName(g.materia);
                       if (!subject) {
                           errors.push(`#${idx}: subject "${g.materia}" not found`);
                           continue;
                       }
   
                       if (![1, 2, 3].includes(g.trimestre)) {
                           errors.push(`#${idx}: trimester must be 1, 2 or 3`);
                           continue;
                       }
   
                       const parseVal = (v) => {
                           if (v === null || v === undefined || v === "") return null;
                           if (typeof v === "string" && LETTER_VALUES[v.toUpperCase()]) {
                               return v.toUpperCase();
                           }
                           const n = Number(v);
                           if (isNaN(n) || n < 0 || n > 10) return undefined;
                           return Math.round(n * 100) / 100;
                       };
   
                       const a1 = parseVal(g.aporte_1);
                       const a2 = parseVal(g.aporte_2);
                       const a3 = parseVal(g.aporte_3);
                       const ex = parseVal(g.examen);
   
                       if ([a1, a2, a3, ex].includes(undefined)) {
                           errors.push(`#${idx}: invalid grade value`);
                           continue;
                       }
   
                       const entries = [["aporte_1", a1], ["aporte_2", a2], ["aporte_3", a3], ["examen", ex]];
                       for (const [tipo, val] of entries) {
                           if (val === null) {
                               await sb.from("notas_grid").delete().match({
                                   estudiante_id: this.currentUser.id,
                                   materia_id: subject.id,
                                   trimestre: g.trimestre,
                                   tipo: tipo
                               });
                           } else {
                               await sb.from("notas_grid").upsert({
                                   estudiante_id: this.currentUser.id,
                                   materia_id: subject.id,
                                   trimestre: g.trimestre,
                                   tipo: tipo,
                                   valor: val,
                                   updated_at: new Date().toISOString()
                               }, { onConflict: "estudiante_id,materia_id,trimestre,tipo" });
                           }
                       }
                       saved++;
                   }
   
                   await this.loadGrades();
   
                   if (errors.length > 0) {
                       this.helpError = `Saved ${saved}, but ${errors.length} failed:\n` +
                           errors.slice(0, 6).join("\n");
                   } else {
                       this.helpSuccess = `Saved ${saved} subject(s) successfully`;
                       this.helpJsonText = "";
                       setTimeout(() => this.closeHelp(), 1400);
                   }
               } catch (err) {
                   console.error(err);
                   this.helpError = "Error saving: " + err.message;
               } finally {
                   this.saving = false;
               }
           },
   
           signOut() { auth.signOut(); },

            getOverallAverage(materiaId) {
                const promedios = [1, 2, 3].map(t => this.getPromedio(materiaId, t)).filter(p => p !== null && p !== "—");
                if (promedios.length === 0) return null;

                const hasLetters = promedios.some(v => typeof v === "string");
                if (hasLetters) {
                    const vals = promedios.map(v => typeof v === "string" ? letterToValue(v) : v);
                    const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
                    return valueToLetter(avg);
                } else {
                    return promedios.reduce((a, b) => a + b, 0) / promedios.length;
                }
            },
            openProfile(studentId = null, editable = false) {
                if (!this.currentUser) return;
                const targetId = studentId || this.currentUser.id;
                if (this.currentStudent && this.currentStudent.id === targetId) {
                    this.profileStudent = this.currentStudent;
                } else {
                    return; // grades solo abre perfil propio
                }
                this.profileEditable = editable && this.profileStudent.id === this.currentUser.id;
                this.profileOpen = true;
            },
            closeProfile() {
                this.profileOpen = false;
                this.profileStudent = null;
                this.profileEditable = false;
            },
            onProfileSaved(payload) {
                if (!this.profileStudent) return;
                if (payload.foto) this.profileStudent.foto = payload.foto;
                if (payload.socials) Object.assign(this.profileStudent, payload.socials);
            },

       },
   
       mounted() {
           this.init();
   
           loginCtrl.elements.submitBtn.addEventListener("click", async () => {
               const { data: rows } = await sb.from("estudiantes").select("*");
               const estudiantes = (rows || []).map(r => data.mapEstudiante(sb, r));
   
               const match = auth.findStudentByCredentials(
                   estudiantes,
                   loginCtrl.elements.userInput.value,
                   loginCtrl.elements.passInput.value
               );
               if (!match) {
                   loginCtrl.elements.errorMsg.style.display = "block";
                   return;
               }
   
               this.currentUser = { id: match.id, nombre: utils.shortName(match.nombre) };
               this.currentUserIsAdmin = !!match.isAdmin;
   
               const remember = document.getElementById("loginRemember");
               auth.saveSession(this.currentUser, remember && remember.checked);
   
               loginCtrl.elements.errorMsg.style.display = "none";
               loginCtrl.hide();
               await this.loadCore();
           });
   
           loginCtrl.elements.passInput.addEventListener("keydown", (e) => {
               if (e.key === "Enter") loginCtrl.elements.submitBtn.click();
           });
   
            document.addEventListener("click", (e) => {
                if (this.userMenuOpen && !e.target.closest(".app-user")) {
                    this.userMenuOpen = false;
                }
            });
            window.addEventListener("resize", () => { this.viewportWidth = window.innerWidth; });
   
           document.addEventListener("keydown", (e) => {
               if (e.key === "Escape" && this.helpOpen) this.closeHelp();
           });
       }
   }).mount("#gradesApp");