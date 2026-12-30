// Keep pointer, keyboard and touch feedback on the same link, also after PJAX.
class FriendDirectory extends HTMLElement {
  connectedCallback() {
    const controller = new AbortController()
    this.controller = controller
    const options = {signal:controller.signal}
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let current, frame, x, y
    const select = peer => {
      if (current === peer) return
      cancelAnimationFrame(frame)
      frame = 0
      current?.classList.remove('current')
      current = peer
      current?.classList.add('current')
    }
    const clear = () => select(null)
    const keyboard = () => select(this.querySelector('.peer:focus-visible'))
    for (const peer of this.querySelectorAll('.peer')) {
      const row = peer.parentElement
      const spot = peer.querySelector('.spot')
      row.addEventListener('pointerenter', e => {
        if (e.pointerType !== 'touch') select(peer)
      }, options)
      row.addEventListener('pointerleave', keyboard, options)
      peer.addEventListener('pointerdown', () => select(peer), options)
      peer.addEventListener('pointercancel', clear, options)
      peer.addEventListener('pointerup', e => {
        if (e.pointerType === 'touch') clear()
      }, options)
      peer.addEventListener('focus', () => {
        if (peer.matches(':focus-visible')) select(peer)
      }, options)
      peer.addEventListener('blur', () => {
        if (peer === current) clear()
      }, options)
      peer.addEventListener('pointermove', e => {
        if (e.pointerType !== 'mouse') return
        select(peer)
        if (!spot || reduced.matches) return
        x = e.offsetX
        y = e.offsetY
        if (frame) return
        frame = requestAnimationFrame(() => {
          frame = 0
          spot.style.transform = `translate3d(${x}px,${y}px,0)`
        })
      }, options)
    }
    window.addEventListener('blur',clear,options)
    this.addEventListener('dismiss',clear,options)
    document.addEventListener('keydown', e => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || e.isComposing ||
          e.target.closest('input, textarea, [contenteditable], dialog')) return
      const search = document.querySelector('#search-button .search')
      if (search) {
        e.preventDefault()
        clear()
        search.click()
      }
    },options)
    options.signal.addEventListener('abort',clear)
  }
  disconnectedCallback() { this.controller.abort() }
}
customElements.define('friend-directory', FriendDirectory)
