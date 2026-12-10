/* ============================================================
   Oasis · Admin · Portal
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
            currentPortalCourse: null
        };
    },
    computed: {
        ...adminHelpers.baseComputed("portal"),
        cursosDisponibles() {
            return this.cursos.filter(c => !c.disabled);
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
                this.currentPortalCourse = sessionStorage.getItem("oasis_portal_course") || null;
            }
        }),

        isCurrent(c) {
            return this.currentPortalCourse === c.id;
        },

        goToCourse(c) {
            sessionStorage.setItem("oasis_portal_course", c.id);
            window.location.href = "../index.html";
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