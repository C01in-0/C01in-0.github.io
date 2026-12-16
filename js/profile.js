// The two biographies share a single grid cell. The rest of the page never remounts.
class ColinProfile extends HTMLElement {
  connectedCallback() {
    const button = this.querySelector('.avatars')
    const tech = this.querySelector('.research')
    const daily = this.querySelector('.everyday')
    const show = life => {
      this.dataset.view = life ? 'life' : 'tech'
      button.setAttribute('aria-label', life ? '切换到技术' : '切换到日常')
      tech.inert = life
      daily.inert = !life
    }
    show(new URL(location.href).searchParams.get('view') === 'life')
    button.onclick = () => {
      const life = this.dataset.view !== 'life'
      this.querySelector('.intro').classList.add('changed')
      show(life)
      const url = new URL(location.href)
      if (life) url.searchParams.set('view', 'life')
      else url.searchParams.delete('view')
      const state = history.state && {...history.state,url:url.href}
      history.replaceState(state, '', url)
    }
  }
}
customElements.define('colin-profile', ColinProfile)
