/* ============================================================
   Oasis · Sidebar component
   ============================================================ */

window.Oasis = window.Oasis || {};
window.Oasis.components = window.Oasis.components || {};

(function () {
    const ICONS = {
        home: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9 21v-7h6v7"/></svg>`,
        grades: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6l1 4h4v14H4V7h4z"/><path d="M9 12h6M9 16h4"/></svg>`,
        secrets: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="10.5" width="15" height="10" rx="2"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/></svg>`,
        store: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h14l-1.2 12H6.2z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/></svg>`,
        admin: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5 4 7v5c0 5 3.5 8 8 9 4.5-1 8-4 8-9V7z"/><path d="M9 12l2 2 4-4"/></svg>`,
        students: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 21c.7-3.4 3.4-5.5 6.5-5.5s5.8 2.1 6.5 5.5"/><circle cx="17" cy="8" r="3"/><path d="M22 20c-.4-2.3-1.5-4-3.2-5"/></svg>`,
        teachers: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>`,
        courses: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H20v18H5.5A1.5 1.5 0 0 1 4 19.5z"/><path d="M4 17.5A1.5 1.5 0 0 1 5.5 16H20"/></svg>`,
        subjects: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H20v18H5.5A1.5 1.5 0 0 1 4 19.5z"/><path d="M8 7h8M8 11h8M8 15h5"/></svg>`,
        levels: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/><path d="M3 17l9 5 9-5"/></svg>`,
        schedules: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18"/><path d="M8 3v4M16 3v4"/><path d="M9 14h2M13 14h2M9 17h2"/></svg>`,
        profile: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>`,
        mystore: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h14l-1.2 12H6.2z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/><path d="M10 14l2 2 4-4"/></svg>`,
        gallery: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="M21 15l-5-5L5 21"/></svg>`,
        portal: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>`,
    };

    window.Oasis.components.Sidebar = {
        props: {
            sections: { type: Array, default: () => [] },
            mobileOpen: { type: Boolean, default: false },
            brand: { type: String, default: "OASIS" },
            brandLogo: { type: String, default: "logo.png" },
            loading: { type: Boolean, default: false },
            collapsed: { type: Boolean, default: false }
        },
        emits: ["update:mobileOpen", "select", "toggle-collapsed"],
        data() {
            let initial = {};
            try {
                const raw = localStorage.getItem('oasis_sidebar_sections_collapsed');
                if (raw) {
                    initial = JSON.parse(raw) || {};
                } else {
                    initial = { admin: true };
                }
            } catch (e) {
                initial = { admin: true };
            }
            return {
                ICONS,
                collapsedSections: initial
            };
        },
        methods: {
            iconSvg(name) { return ICONS[name] || ""; },
            toggleSection(id) {
                this.collapsedSections[id] = !this.collapsedSections[id];
                try {
                    localStorage.setItem('oasis_sidebar_sections_collapsed', JSON.stringify(this.collapsedSections));
                } catch (e) {}
            },
            isSectionCollapsed(id) { return !!this.collapsedSections[id]; },
            closeMobile() { this.$emit("update:mobileOpen", false); },
            onItemClick(item) {
                this.closeMobile();
                if (!item.href) this.$emit("select", item);
            }
        },
        template: `
            <div class="sidebar-wrapper">
                <aside class="sidebar" :class="{ 'mobile-open': mobileOpen }">
                    <div class="sidebar-brand">
                        <img v-if="brandLogo" :src="brandLogo" alt="" class="sidebar-brand-logo">
                        <span class="sidebar-brand-name">{{ brand }}</span>
                        <button type="button" class="sidebar-close-btn" @click="closeMobile" aria-label="Close menu">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 6l12 12M18 6 6 18"/></svg>
                        </button>
                    </div>

                    <nav class="sidebar-nav">
                        <div v-if="loading" class="sidebar-loading">
                            <div class="sidebar-loading-card" v-for="i in 2" :key="i">
                                <div class="sidebar-loading-head"></div>
                                <div class="sidebar-loading-item"></div>
                                <div class="sidebar-loading-item"></div>
                            </div>
                        </div>
                        <div v-for="section in sections" v-else :key="section.id" class="sidebar-section"
                             :class="{ collapsed: isSectionCollapsed(section.id) }">
                            <button type="button" class="sidebar-section-head" @click="toggleSection(section.id)">
                                <span class="sidebar-section-chevron">
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                                        <path d="m6 9 6 6 6-6"/>
                                    </svg>
                                </span>
                                <span class="sidebar-section-label">{{ section.label }}</span>
                            </button>
                            <div class="sidebar-section-items">
                                <div class="sidebar-section-items-inner">
                                    <component
                                        v-for="item in section.items"
                                        :key="item.id"
                                        :is="item.href ? 'a' : 'button'"
                                        :href="item.href || null"
                                        :type="item.href ? null : 'button'"
                                        class="sidebar-item"
                                        :class="{ active: item.active }"
                                        :title="item.label"
                                        @click="onItemClick(item)">
                                        <span class="sidebar-item-icon" v-html="iconSvg(item.icon)"></span>
                                        <span class="sidebar-item-label">{{ item.label }}</span>
                                    </component>
                                </div>
                            </div>
                        </div>
                    </nav>

                    <div class="sidebar-footer">
                        <div v-if="loading" class="sidebar-loading-btn"></div>
                        <button v-else type="button" class="sidebar-collapse-btn" @click="$emit('toggle-collapsed')" :aria-label="collapsed ? 'Expand sidebar' : 'Collapse sidebar'">
                            <svg v-if="!collapsed" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                                <path d="m15 18-6-6 6-6"/>
                            </svg>
                            <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                                <path d="m9 18 6-6-6-6"/>
                            </svg>
                            <span v-if="!collapsed" class="sidebar-collapse-text">Collapse</span>
                        </button>
                    </div>
                </aside>
            </div>
            <div class="sidebar-mobile-overlay" :class="{ active: mobileOpen }" @click="closeMobile"></div>
        `
    };
})();