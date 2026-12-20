/* ============================================================
   Oasis · My Store page (full-screen)
   ============================================================ */

const { createApp } = Vue;
const { utils, auth, data, config, components } = window.Oasis;
const sb = window.supabaseClient;

createApp({
    components: { AppSidebar: components.Sidebar },

    data() {
        return {
            currentUser: null,
            estudiantes: [],
            loading: true,
            shellReady: false,
            sidebarCollapsed: localStorage.getItem("oasis_sidebar_collapsed") === "1",
            mobileSidebarOpen: false,
            viewportWidth: window.innerWidth,
            userMenuOpen: false,

            storeId: null,
            nombre: "",
            descripcion: "",
            cardImagePath: "",
            enabled: true,
            photos: [],
            phone: "",
            userWhatsApp: "",
            useProfilePhone: false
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
            if (!this.currentUser) return "";
            const me = this.estudiantes.find(e => e.id === this.currentUser.id);
            return (me && me.foto) || "";
        },
        cardImageUrl() {
            if (!this.cardImagePath) return "";
            return data.storePhotoUrl(sb, this.cardImagePath);
        },
        sidebarSections() {
            const socialItems = [
                { id: "secrets", label: "Secrets", icon: "secrets", href: "secrets.html" },
                { id: "store",   label: "Store",   icon: "store",   href: "store.html" }
            ];
            if (this.hasStore) {
                socialItems.push({ id: "mystore", label: "My Store", icon: "mystore", href: "my-store.html", active: true });
            }

            const sections = [
                {
                    id: "academic",
                    label: "Academic",
                    items: [
                        { id: "home",    label: "Home",    icon: "home",    href: "index.html" },
                        { id: "profile", label: "Profile", icon: "profile", href: "profile.html" },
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
        },
        mobileSidebarOpen(v) {
            document.body.style.overflow = v ? "hidden" : "";
        }
    },

    methods: {
        onTopbarMenuClick() {
            if (this.viewportWidth <= 900) this.mobileSidebarOpen = true;
            else this.sidebarCollapsed = !this.sidebarCollapsed;
        },

        signOut() { auth.signOut(); },

        triggerCardImage() { this.$refs.cardImageInput.click(); },
        triggerPhotoUpload() { this.$refs.photoInput.click(); },

        async loadOrCreateStore() {
            try {
                let store = await data.loadUserStore(sb, this.currentUser.id);
                if (!store) {
                    const { data: created, error } = await sb.from("stores").insert({
                        owner_id:    this.currentUser.id,
                        nombre:      `${this.currentUser.nombre}'s store`,
                        descripcion: "",
                        card_image:  "",
                        enabled:     true
                    }).select().single();
                    if (error) throw error;
                    store = data.mapStore(sb, created);
                }
                this.storeId       = store.id;
                this.nombre        = store.nombre || "";
                this.descripcion   = store.descripcion || "";
                this.cardImagePath = store.cardImagePath || "";
                this.enabled       = !!store.enabled;
                this.phone         = store.phone || "";
                await this.loadPhotos();
                await this.loadUserWhatsApp();
            } catch (err) {
                console.error("[MyStore] Load error:", err);
            }
        },

        async loadPhotos() {
            if (!this.storeId) { this.photos = []; return; }
            try {
                this.photos = await data.loadStorePhotos(sb, this.storeId);
            } catch (err) {
                console.error("[MyStore] Photos error:", err);
                this.photos = [];
            }
        },

        async saveStore() {
            if (!this.storeId) return;
            const { error } = await sb.from("stores").update({
                nombre:      this.nombre,
                descripcion: this.descripcion,
                card_image:  this.cardImagePath,
                enabled:     this.enabled,
                phone:       this.phone
            }).eq("id", this.storeId);
            if (error) { console.error(error); return; }
            this.showToast("Store saved");
        },

        async toggleEnabled() {
            this.enabled = !this.enabled;
            await this.saveStore();
        },

        async uploadCardImage(e) {
            const file = e.target.files && e.target.files[0];
            if (!file) return;
            const path = `card_${this.storeId}_${Date.now()}_${utils.safePath(file.name)}`;
            const { error } = await sb.storage.from(config.BUCKETS.STORES).upload(path, file, { upsert: true });
            if (error) { console.error(error); return; }
            this.cardImagePath = path;
            await this.saveStore();
            e.target.value = "";
        },

        async uploadPhotos(e) {
            const files = e.target.files;
            if (!files || files.length === 0) return;
            for (const file of Array.from(files)) {
                const path = `store_${this.storeId}/${Date.now()}_${utils.safePath(file.name)}`;
                const { error: upErr } = await sb.storage.from(config.BUCKETS.STORES).upload(path, file);
                if (upErr) { console.error(upErr); continue; }
                await sb.from("store_photos").insert({
                    store_id:     this.storeId,
                    storage_path: path,
                    orden:        this.photos.length
                });
            }
            await this.loadPhotos();
            e.target.value = "";
        },

        async deletePhoto(p) {
            if (!confirm("Delete this photo?")) return;
            await sb.storage.from(config.BUCKETS.STORES).remove([p.path]);
            await sb.from("store_photos").delete().eq("id", p.id);
            await this.loadPhotos();
        },

        async loadUserWhatsApp() {
            const { data: row, error } = await sb.from("estudiantes").select("whatsapp").eq("id", this.currentUser.id).single();
            if (!error && row) this.userWhatsApp = row.whatsapp || "";
            else this.userWhatsApp = "";
        },

        onUseProfilePhoneChange() {
            if (this.useProfilePhone) this.phone = this.userWhatsApp;
            else this.phone = "";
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

        async init() {
            const saved = auth.getSession();
            if (!saved) { window.location.href = "index.html"; return; }
            this.currentUser = saved;

            const appRoot = document.getElementById("myStoreApp");
            if (appRoot) appRoot.classList.remove("hidden-app");
            const sk = document.getElementById("skeletonOverlay");
            if (sk) sk.classList.add("hidden");

            try {
                const estudiantes = await data.loadEstudiantes(sb);
                this.estudiantes = estudiantes;

                const me = this.estudiantes.find(e => e.id === this.currentUser.id);
                if (!me || (!me.hasStore && !me.isAdmin)) {
                    window.location.href = "index.html";
                    return;
                }

                await this.loadOrCreateStore();
            } catch (err) {
                console.error("[MyStore] Init error:", err);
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
}).mount("#myStoreApp");