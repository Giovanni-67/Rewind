// Runs inside the fixture. Only fixed action names cross the page boundary.
export function install() {
  let active = false
  let steps = []
  let failure = null
  const targets = new Map()
  for (const id of ['add', 'email', 'submit']) {
    const nodes = document.querySelectorAll('[data-testid="' + id + '"]')
    if (nodes.length !== 1) throw Error('Ambiguous checkout')
    targets.set(nodes[0], id)
  }
  function record(event) {
    if (!active || failure || !event.isTrusted) return
    const el = event.target
    const id = targets.get(el)
    if (!id || el.dataset.testid !== id || el.closest('[data-private]')) return
    if (event.type === 'input') {
      if (id !== 'email' || el.type !== 'email' || steps.at(-1) === id) return
    } else if (el.tagName !== 'BUTTON' || id === 'email') return
    steps.push(id)
    if (steps.length > 20) steps.shift()
  }
  document.addEventListener('click', record, true)
  document.addEventListener('input', record, true)
  window.addEventListener('error', event => {
    if (active && !failure && event.isTrusted) {
      failure = event.error?.code === 'CART_EMPTY' ? 'CART_EMPTY' : 'UNKNOWN'
    }
  })
  window.capture = {
    consent(enabled) {
      active = enabled === true
      steps = []
      failure = null
    },
    snapshot: () => ({ version: 1, steps: [...steps], failure })
  }
}
