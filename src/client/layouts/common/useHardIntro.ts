import { useCallback, useEffect, useRef, useState } from "react";
import type { UserSettings } from "../../../common/restTypes";
import { isFramed } from "../../context/EmbeddedContext";
import type { User } from "../../context/UserContext";
import { readHardIntroFlag, writeHardIntroFlag, type HardIntroFlag } from "../../hooks/hardIntroFlag";

interface HardIntroInput {
    user: User | null;
    userLoading: boolean;
    settings: UserSettings;
    savingPaused: boolean;
    /** The mode on screen offers the hard mode. Only then does the announcement make sense. */
    offersHardMode: boolean;
    /** The player is in the hard mode already, so there is nothing to announce. */
    isHardMode: boolean;
    /** Stores the "seen" flag in the account of a signed-in player. */
    onSeen: () => void;
}

/**
 * Decides when the hard mode announcement is requested, once per page load.
 * - A first visit to this browser never shows it. The next visit does.
 * - A signed-in player sees it when the account and the browser have not seen it yet. A new account waits for
 *   its token introduction first, so the account does not get two introductions on its first visit.
 * - It never shows in a frame on another site, and it does not show in the hard mode. In the easy mode it waits.
 * - A closed announcement is remembered in the browser, and in the account for a signed-in player.
 *   Either place is enough to keep it closed.
 * The caller shows it only while no other dialog is open.
 */
export function useHardIntro({ user, userLoading, settings, savingPaused, offersHardMode, isHardMode, onSeen }: HardIntroInput) {
    // The state of the browser as this visit found it. The next visit finds the changes of this one.
    const [flagAtLoad] = useState<HardIntroFlag>(readHardIntroFlag);
    const [isRequested, setIsRequested] = useState(false);
    const hasDecidedRef = useRef(false);

    // The account says it was seen: a later visit as a guest in this browser stays quiet too
    useEffect(() => {
        if (settings.hardIntroSeen) {
            writeHardIntroFlag("seen");
        }
    }, [settings.hardIntroSeen]);

    const markSeen = useCallback(() => {
        writeHardIntroFlag("seen");
        if (user && !settings.hardIntroSeen) {
            onSeen();
        }
    }, [user, settings.hardIntroSeen, onSeen]);

    useEffect(() => {
        if (flagAtLoad === "none") {
            writeHardIntroFlag("visited");
        }
    }, [flagAtLoad]);

    useEffect(() => {
        // While paused the settings are unknown, so the decision waits
        if (userLoading || savingPaused || hasDecidedRef.current || isFramed()) {
            return;
        }
        if (isHardMode) {
            // This player already uses the hard mode
            hasDecidedRef.current = true;
            if (flagAtLoad !== "seen" || (user && !settings.hardIntroSeen)) {
                markSeen();
            }
            return;
        }
        if (!offersHardMode) {
            // The announcement stays for the next time that the player is in a mode that offers the hard mode
            return;
        }
        hasDecidedRef.current = true;
        const isSeen = flagAtLoad === "seen" || Boolean(settings.hardIntroSeen);
        const isSecondVisit = user ? Boolean(settings.tokenIntroSeen) : flagAtLoad === "visited";
        if (!isSeen && isSecondVisit) {
            setIsRequested(true);
        }
    }, [userLoading, savingPaused, offersHardMode, isHardMode, flagAtLoad, user, settings.hardIntroSeen, settings.tokenIntroSeen, markSeen]);

    const close = useCallback(() => {
        setIsRequested(false);
        markSeen();
    }, [markSeen]);

    return { isRequested, close };
}
