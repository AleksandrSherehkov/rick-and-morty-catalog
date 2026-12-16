import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(() => {
  cleanup()
})

// jsdom 31 implements <dialog> only as an element with an `open` attribute: no showModal(), close() or Escape handling.
// This minimal stand-in covers what the tests drive. Initial focus, inertness of the page, the top layer and scroll
// locking are native browser behavior and are deliberately not emulated; they are checked in a real browser.
if (typeof HTMLDialogElement.prototype.showModal !== 'function') {
  const modalDialogs = new WeakSet<HTMLDialogElement>()

  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true
    modalDialogs.add(this)
  }

  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    if (!this.open) return
    this.open = false
    modalDialogs.delete(this)
    this.dispatchEvent(new Event('close'))
  }

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return
    const dialog = Array.from(document.querySelectorAll('dialog')).findLast((d) => d.open && modalDialogs.has(d))
    if (!dialog) return
    // As in browsers, the dialog stays open when a `cancel` listener calls preventDefault().
    if (dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) dialog.close()
  })
}
