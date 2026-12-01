"use client";
import { useTranslation } from "@/features/locale/use-translation";


import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "@/shared/lib/team-navigation";
import { Menu } from "lucide-react";

import { AppHeaderActions } from "@/features/app-shell/components/app-header-actions";
import { AppSidebar } from "@/features/app-shell/components/app-sidebar";
import { WelcomeModal } from "@/features/app-shell/components/welcome-modal";
import { useNavigationMenuStore } from "@/features/navigation-menu/stores/use-navigation-menu-store";
import { AuthModal } from "@/features/auth/components/auth-modal";
import { MobileNavDrawer } from "@/features/app-shell/components/mobile-nav-drawer";
import { ProductTour } from "@/features/onboarding/components/product-tour";
import { hidesSidebar } from "@/features/onboarding/onboarding-steps";
import { navigationTools, type NavigationToolSlug } from "@/shared/constants/navigation-tools";
import { ShareWorkDialog } from "@/features/shared-work/components/share-work-dialog";
import { WatermarkSettingsDialog } from "@/features/watermark/components/watermark-settings-dialog";

export function AppShell({ children }: { children: ReactNode }) {
    const translate = useTranslation();
    const pathname = usePathname();
    const [mobileNavOpen, setMobileNavOpen] = useState(false);
    const floatingActionsRef = useRef<HTMLDivElement>(null);
    const hideSidebar = hidesSidebar(pathname);
    const showFloatingActions = !hideSidebar && pathname !== "/canvas";

    useEffect(() => {
        const refresh = useNavigationMenuStore.getState().refresh;
        void refresh();
        const onVisible = () => {
            if (document.visibilityState !== "hidden") void refresh();
        };
        window.addEventListener("focus", onVisible);
        document.addEventListener("visibilitychange", onVisible);
        return () => {
            window.removeEventListener("focus", onVisible);
            document.removeEventListener("visibilitychange", onVisible);
        };
    }, []);

    useLayoutEffect(() => {
        const element = floatingActionsRef.current;
        if (!element) {
            document.documentElement.style.removeProperty("--studio-floating-actions-width");
            return;
        }
        const applyWidth = () => {
            const width = Math.ceil(element.getBoundingClientRect().width) + 28;
            document.documentElement.style.setProperty("--studio-floating-actions-width", `${width}px`);
        };
        applyWidth();
        const observer = new ResizeObserver(applyWidth);
        observer.observe(element);
        return () => {
            observer.disconnect();
            document.documentElement.style.removeProperty("--studio-floating-actions-width");
        };
    }, [showFloatingActions]);

    const pathSlug = pathname.split("/").filter(Boolean).slice(0, 2).join("/");
    const slug = pathSlug.startsWith("admin/") ? pathSlug : pathname.split("/").filter(Boolean)[0];
    const activeToolSlug = navigationTools.some((tool) => tool.slug === slug) ? (slug as NavigationToolSlug) : undefined;

    return (
        <div className="studio-shell-bg relative flex h-dvh overflow-hidden">
            {/* Sidebar */}
            {!hideSidebar && (
                <>
                    <div className="hidden md:block">
                        <AppSidebar />
                    </div>
                    <button
                        type="button"
                        className="studio-glass fixed left-3 top-3 z-30 inline-flex size-9 items-center justify-center rounded-lg text-[var(--studio-muted)] transition hover:text-[var(--studio-ink)] md:hidden"
                        onClick={() => setMobileNavOpen(true)}
                        aria-label={translate("appShell.openNavigation")}
                    >
                        <Menu className="size-4" />
                    </button>
                    <MobileNavDrawer open={mobileNavOpen} activeToolSlug={activeToolSlug} onClose={() => setMobileNavOpen(false)} />
                </>
            )}

            {showFloatingActions && (
                <AppHeaderActions ref={floatingActionsRef} className="fixed right-3 top-3 z-40 max-w-[calc(100vw-4.5rem)] md:max-w-[calc(100vw-7rem)]" />
            )}

            {/* Main content */}
            <div className="relative z-10 flex min-w-0 flex-1 flex-col">
                <div className={`min-h-0 flex-1 ${hideSidebar ? "overflow-hidden" : "overflow-y-auto"}`}>{children}</div>
            </div>

            <AuthModal />
            <ShareWorkDialog />
            <WatermarkSettingsDialog />
            <WelcomeModal />
            <ProductTour />
        </div>
    );
}
