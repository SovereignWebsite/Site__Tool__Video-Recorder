/* menu.js: the menu of the tools. It is a <details>, so it opens and closes without this file. Here: Escape and a press elsewhere close it, and the arrow keys go through it. */
const menu = document.querySelector('.vr-menu')
if (menu) {
    const top = menu.querySelector('summary'), links = [...menu.querySelectorAll('nav a')], close = back => { if (menu.open) { menu.open = false; if (back) top.focus() } }
    document.addEventListener('pointerdown', e => { if (!menu.contains(e.target)) close(false) })
    menu.addEventListener('focusout', e => { if (e.relatedTarget && !menu.contains(e.relatedTarget)) close(false) })
    menu.addEventListener('keydown', e => {
        if (e.key === 'Escape') { if (menu.open) { e.preventDefault(); close(true) } return }
        const at = links.indexOf(document.activeElement), to = { ArrowDown: at + 1, ArrowUp: at < 0 ? links.length - 1 : at - 1, Home: 0, End: links.length - 1 }[e.key]
        if (to === undefined || (!menu.open && e.key !== 'ArrowDown')) return
        e.preventDefault(); menu.open = true; links[(to + links.length) % links.length].focus()
    })
}
