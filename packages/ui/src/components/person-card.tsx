import { useEffect } from "react";
import {
    createHoverCardController,
    HoverCard,
    HoverCardArrow,
    HoverCardContent,
} from "@ui-sdk/react/hover-card";
import { Avatar } from "./table";

type Person = { name: string; email: string };

const card = createHoverCardController<Person[]>();

const OPEN_DELAY = 250;
const CLOSE_DELAY = 150;

/**
 * Who someone is, over any `Avatar` the mouse rests on, or everyone in an `AvatarStack`. Mount it once: avatars sit inside links and buttons,
 * where a trigger of their own would be a link in a link, so it watches the whole page instead.
 */
export function PersonCard() {
    useEffect(() => {
        let opening: ReturnType<typeof setTimeout> | undefined;
        let closing: ReturnType<typeof setTimeout> | undefined;
        let over: Element | null = null;

        function stop() {
            clearTimeout(opening);
            clearTimeout(closing);
            closing = undefined;
        }
        function hide() {
            stop();
            over = null;
            card.close();
        }
        function onPointerOver({ target, pointerType }: PointerEvent) {
            if (pointerType === "touch" || !(target instanceof Element)) return;
            if (target.closest("[data-slot=hover-card-content]")) return stop();
            const avatar =
                target.closest<HTMLElement>("[data-group][data-people]") ??
                target.closest<HTMLElement>("[data-people]");
            if (!avatar) {
                clearTimeout(opening);
                over = null;
                closing ??= setTimeout(hide, CLOSE_DELAY);
                return;
            }
            if (avatar === over) return;
            stop();
            over = avatar;
            const payload = JSON.parse(avatar.dataset.people!) as Person[];
            const show = () => void card.open({ payload, anchor: avatar });
            opening = setTimeout(show, card.isOpen() ? 0 : OPEN_DELAY);
        }

        function onScroll({ target }: Event) {
            if (!(target instanceof Element && target.closest("[data-slot=hover-card-content]"))) hide();
        }

        document.addEventListener("pointerover", onPointerOver);
        document.addEventListener("pointerdown", hide);
        document.addEventListener("scroll", onScroll, { capture: true, passive: true });
        document.documentElement.addEventListener("pointerleave", hide);
        return () => {
            stop();
            document.removeEventListener("pointerover", onPointerOver);
            document.removeEventListener("pointerdown", hide);
            document.removeEventListener("scroll", onScroll, { capture: true });
            document.documentElement.removeEventListener("pointerleave", hide);
        };
    }, []);

    return (
        <HoverCard controller={card}>
            <HoverCardContent<Person[]>
                side="top"
                align="end"
                // The corner sits a little past the avatar, so that the arrow clears the rounding.
                alignOffset={-8}
                sideOffset={10}
                arrowPadding={16}
                className="group/card max-w-80 origin-(--transform-origin) overflow-visible rounded-card border border-edge bg-surface shadow-float p-3 font-display text-ink outline-none transition-[opacity,scale] duration-150 ease-settle data-ending-style:scale-96 data-ending-style:opacity-0 data-starting-style:scale-96 data-starting-style:opacity-0 motion-reduce:transition-none"
            >
                {({ payload }) => (
                    <>
                        <HoverCardArrow
                            // A square on its corner, half under the card, whose two outer sides carry the border.
                            className="size-3 data-[side=bottom]:-top-1.75 data-[side=bottom]:rounded-tl-[3px] data-[side=bottom]:border-t data-[side=bottom]:border-l data-[side=top]:-bottom-1.75 data-[side=top]:rounded-br-[3px] data-[side=top]:border-r data-[side=top]:border-b rotate-45 border-edge bg-surface"
                        />
                        <span className="relative flex max-h-80 flex-col gap-2.5 overflow-y-auto">
                            {payload?.map((person) => (
                                <span key={person.email} className="flex items-center gap-3 pe-2">
                                    <Avatar {...person} />
                                    <span className="flex min-w-0 flex-col">
                                        <span className="truncate text-[15px] leading-5 font-semibold">
                                            {person.name}
                                        </span>
                                        <span className="truncate text-sm font-normal text-muted">
                                            {person.email}
                                        </span>
                                    </span>
                                </span>
                            ))}
                        </span>
                    </>
                )}
            </HoverCardContent>
        </HoverCard>
    );
}
