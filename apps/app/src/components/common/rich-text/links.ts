/** Opens the address of a link in another tab, which can't reach back to this one. */
export function openLink(href: string) {
    if (/^(?:https?|mailto|tel):/i.test(href)) window.open(href, "_blank", "noopener,noreferrer");
}
