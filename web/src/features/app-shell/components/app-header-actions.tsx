"use client";

import type { Ref } from "react";
import { BookOpen, Layers3 } from "lucide-react";

import Link from "@/shared/lib/team-navigation";
import { creditAmount } from "@/shared/lib/credit-amounts";
import { useUserStore } from "@/features/auth/stores/use-user-store";
import { CommunityMenu } from "@/features/community/components/community-menu";
import { ExternalLinkEntry } from "@/features/external-link/components/external-link-entry";
import { CreditSymbol } from "@/features/generation/constants/credits";
import { useTranslation } from "@/features/locale/use-translation";
import { isCanvasOnlyNavigation } from "@/features/navigation-menu/lib/navigation-menu-config";
import { useNavigationMenuStore } from "@/features/navigation-menu/stores/use-navigation-menu-store";
import { useTeamStore } from "@/features/team/stores/use-team-store";

import { GitHubLink } from "./github-link";
import { UserCreditMenu } from "./user-credit-menu";

const shortcutClassName = "studio-glass inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-[var(--studio-muted)] transition hover:bg-[var(--studio-surface-hover)] hover:text-[var(--studio-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-action)]";

export function AppHeaderActions({ className, ref }: { className: string; ref?: Ref<HTMLDivElement> }) {
    const translate = useTranslation();
    const team = useTeamStore((state) => state.team);
    const creditBalance = useUserStore((state) => state.user?.creditBalance ?? null);
    const emphasizePurchase = !creditBalance || creditAmount(creditBalance).lte(0);
    const teamSpaceLabel = team ? translate("appShell.currentTeamSpace", { name: team.name }) : "";
    const showHeaderLinks = useNavigationMenuStore((state) => state.loaded && !isCanvasOnlyNavigation(state.configs));

    return (
        <div ref={ref} className={`flex items-center gap-2 ${className}`}>
            {team ? <span role="status" title={teamSpaceLabel} className="mr-1 min-w-0 max-w-80 truncate text-xs text-[var(--studio-muted)]">{teamSpaceLabel}</span> : null}
            {showHeaderLinks && (
                <div data-tour="header-links" className="flex items-center gap-2">
                    <ExternalLinkEntry />
                    {!team && (
                        <Link
                            href="/credits/purchase"
                            data-emphasis={emphasizePurchase ? "high" : undefined}
                            className="credit-entry-shine inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[var(--studio-primary)] px-3 text-[var(--studio-action-foreground)] transition hover:bg-[var(--studio-primary-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-action)]"
                            aria-label={translate("appShell.purchaseCredits")}
                            title={translate("appShell.purchaseCredits")}
                        >
                            <CreditSymbol className="text-sm" aria-hidden="true" />
                            <span className="hidden text-xs font-medium sm:inline">{translate("appShell.purchaseCredits")}</span>
                        </Link>
                    )}
                    <CommunityMenu className={shortcutClassName} />
                    <Link href="/editions" className={shortcutClassName} aria-label={translate("appShell.compareEditions")} title={translate("appShell.compareEditions")}>
                        <Layers3 className="size-4" aria-hidden="true" />
                    </Link>
                    <Link href={`/docs/${translate.locale}`} className={shortcutClassName} aria-label={translate("appShell.docs")} title={translate("appShell.docs")}>
                        <BookOpen className="size-4" aria-hidden="true" />
                    </Link>
                    <GitHubLink className={shortcutClassName} />
                </div>
            )}
            <UserCreditMenu className="shrink-0" tourAnchor="user-menu" />
        </div>
    );
}
