import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import type { Character } from './types/character'

const STATUSES = ['Alive', 'Dead', 'unknown'] as const

function makeCharacters(count: number): Character[] {
  return Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    name: `Character ${i + 1}`,
    status: STATUSES[i % STATUSES.length],
    species: i % 2 === 0 ? 'Human' : 'Alien',
    image: `https://example.com/${i + 1}.jpeg`,
  }))
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const fetchMock = vi.fn<typeof fetch>()

const BASE_URL = 'https://rickandmortyapi.com/api/character'

function makeNamedCharacters(names: string[]): Character[] {
  return names.map((name, i) => ({
    id: 100 + i,
    name,
    status: 'Alive',
    species: 'Human',
    image: `https://example.com/${100 + i}.jpeg`,
  }))
}

function requestedUrls(): string[] {
  return fetchMock.mock.calls.map(([input]) => String(input))
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  localStorage.clear()
  document.documentElement.classList.remove('dark')
  document.documentElement.style.colorScheme = ''
})

describe('App', () => {
  it('shows a loading indicator while the request is pending', () => {
    fetchMock.mockReturnValue(new Promise<Response>(() => {}))

    render(<App />)

    expect(screen.getByRole('status')).toHaveTextContent('Завантаження персонажів…')
    expect(fetchMock).toHaveBeenCalledWith(
      'https://rickandmortyapi.com/api/character',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    )
  })

  it('renders 20 character cards with image, name, status and species', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ results: makeCharacters(20) }))

    render(<App />)

    const cards = await screen.findAllByRole('article')
    expect(cards).toHaveLength(20)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    const first = within(cards[0])
    expect(first.getByRole('heading', { name: 'Character 1' })).toBeInTheDocument()
    expect(first.getByRole('img', { name: 'Character 1' })).toHaveAttribute('src', 'https://example.com/1.jpeg')
    expect(first.getByText('Живий')).toBeInTheDocument()
    expect(first.getByText('Людина')).toBeInTheDocument()

    const second = within(cards[1])
    expect(second.getByText('Мертвий')).toBeInTheDocument()
    expect(second.getByText('Іншопланетянин')).toBeInTheDocument()

    expect(within(cards[2]).getByText('Невідомо')).toBeInTheDocument()
  })

  it('shows an error message when the server responds with an error status', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: 'Server error' }, 500))

    render(<App />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Не вдалося завантажити персонажів')
    expect(screen.queryByRole('article')).not.toBeInTheDocument()
  })

  it('shows an error message when the network request fails', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))

    render(<App />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Не вдалося завантажити персонажів')
  })

  it('shows an error message when the response has an unexpected format', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ results: 'oops' }))

    render(<App />)

    expect(await screen.findByRole('alert')).toBeInTheDocument()
  })

  it('retries the request and shows cards after a failure', async () => {
    const user = userEvent.setup()
    fetchMock
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(jsonResponse({ results: makeCharacters(20) }))

    render(<App />)

    await user.click(await screen.findByRole('button', { name: 'Спробувати ще раз' }))

    expect(await screen.findAllByRole('article')).toHaveLength(20)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})

describe('App search', () => {
  const RICKS = makeNamedCharacters(['Rick Sanchez', 'Adjudicator Rick', 'Alien Rick'])

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  function setupUser() {
    return userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  }

  async function advanceDebounce() {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300)
    })
  }

  async function renderWithInitialCards() {
    render(<App />)
    expect(await screen.findAllByRole('article')).toHaveLength(20)
    return screen.getByRole('searchbox', { name: "Пошук за ім'ям" })
  }

  it('renders a labelled search field with a hint about English names', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ results: makeCharacters(20) }))

    const input = await renderWithInitialCards()

    expect(input).toHaveAccessibleDescription("Введіть ім'я персонажа англійською мовою")
    expect(input).toHaveAttribute('placeholder', 'Наприклад, Rick')
  })

  it('searches by name after a 300 ms debounce and shows only matching cards', async () => {
    const user = setupUser()
    let resolveSearch: (response: Response) => void = () => {}
    fetchMock.mockImplementation((input) => {
      if (String(input) === BASE_URL) return Promise.resolve(jsonResponse({ results: makeCharacters(20) }))
      return new Promise<Response>((resolve) => {
        resolveSearch = resolve
      })
    })

    const input = await renderWithInitialCards()
    await user.type(input, 'Rick')

    // Debounce pending: no new request, previous cards stay visible, no loader.
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(screen.getAllByRole('article')).toHaveLength(20)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    await advanceDebounce()

    expect(requestedUrls()).toEqual([BASE_URL, `${BASE_URL}?name=Rick`])
    expect(screen.getByRole('status')).toHaveTextContent('Завантаження персонажів…')
    expect(screen.queryByRole('article')).not.toBeInTheDocument()
    expect(input).toBeEnabled()

    await act(async () => {
      resolveSearch(jsonResponse({ results: RICKS }))
    })

    const cards = await screen.findAllByRole('article')
    expect(cards.map((card) => within(card).getByRole('heading').textContent)).toEqual([
      'Rick Sanchez',
      'Adjudicator Rick',
      'Alien Rick',
    ])
  })

  it('ignores leading and trailing spaces in the query', async () => {
    const user = setupUser()
    fetchMock.mockImplementation((input) =>
      Promise.resolve(jsonResponse({ results: String(input) === BASE_URL ? makeCharacters(20) : RICKS })),
    )

    const input = await renderWithInitialCards()
    await user.type(input, '  Rick  ')
    await advanceDebounce()

    expect(await screen.findAllByRole('article')).toHaveLength(3)
    expect(requestedUrls()).toEqual([BASE_URL, `${BASE_URL}?name=Rick`])
  })

  it('shows a "not found" message instead of an error when the search has no results', async () => {
    const user = setupUser()
    fetchMock.mockImplementation((input) =>
      Promise.resolve(
        String(input) === BASE_URL
          ? jsonResponse({ results: makeCharacters(20) })
          : jsonResponse({ error: 'There is nothing here' }, 404),
      ),
    )

    const input = await renderWithInitialCards()
    await user.type(input, 'qwertyzzz')
    await advanceDebounce()

    expect(await screen.findByText('Персонажів не знайдено')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.queryByRole('article')).not.toBeInTheDocument()
    expect(requestedUrls()).toEqual([BASE_URL, `${BASE_URL}?name=qwertyzzz`])
    expect(screen.getByRole('searchbox', { name: "Пошук за ім'ям" })).toBeEnabled()
  })

  it('shows the initial 20 cards again after the search field is cleared', async () => {
    const user = setupUser()
    fetchMock.mockImplementation((input) =>
      Promise.resolve(jsonResponse({ results: String(input) === BASE_URL ? makeCharacters(20) : RICKS })),
    )

    const input = await renderWithInitialCards()
    await user.type(input, 'Rick')
    await advanceDebounce()
    expect(await screen.findAllByRole('article')).toHaveLength(3)

    await user.clear(input)
    await advanceDebounce()

    await vi.waitFor(() => {
      expect(screen.getAllByRole('article')).toHaveLength(20)
    })
    expect(requestedUrls()).toEqual([BASE_URL, `${BASE_URL}?name=Rick`, BASE_URL])
  })

  it('shows a load error, not a "not found" message, for HTTP 404 without a name filter', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: 'There is nothing here' }, 404))

    render(<App />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Не вдалося завантажити персонажів')
    expect(screen.queryByText('Персонажів не знайдено')).not.toBeInTheDocument()
    expect(screen.getByRole('searchbox', { name: "Пошук за ім'ям" })).toBeEnabled()
  })

  it('keeps the search field available while loading', () => {
    fetchMock.mockReturnValue(new Promise<Response>(() => {}))

    render(<App />)

    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.getByRole('searchbox', { name: "Пошук за ім'ям" })).toBeEnabled()
  })

  it('shows the error message when a search fails and retries the same query', async () => {
    const user = setupUser()
    let searchAttempts = 0
    fetchMock.mockImplementation((input) => {
      if (String(input) === BASE_URL) return Promise.resolve(jsonResponse({ results: makeCharacters(20) }))
      searchAttempts += 1
      return Promise.resolve(
        searchAttempts === 1 ? jsonResponse({ error: 'Server error' }, 500) : jsonResponse({ results: RICKS }),
      )
    })

    const input = await renderWithInitialCards()
    await user.type(input, 'Rick')
    await advanceDebounce()

    expect(await screen.findByRole('alert')).toHaveTextContent('Не вдалося завантажити персонажів')
    expect(screen.queryByText('Персонажів не знайдено')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Спробувати ще раз' }))

    expect(await screen.findAllByRole('article')).toHaveLength(3)
    expect(requestedUrls()).toEqual([BASE_URL, `${BASE_URL}?name=Rick`, `${BASE_URL}?name=Rick`])
  })

  it.each([
    ['an HTML page', () => new Response('<!doctype html><title>Not Found</title>', { status: 404, headers: { 'Content-Type': 'text/html' } })],
    ['JSON with another error message', () => jsonResponse({ error: 'Character not found' }, 404)],
  ])('shows a load error for HTTP 404 with %s during a search', async (_label, makeResponse) => {
    const user = setupUser()
    fetchMock.mockImplementation((input) =>
      Promise.resolve(String(input) === BASE_URL ? jsonResponse({ results: makeCharacters(20) }) : makeResponse()),
    )

    const input = await renderWithInitialCards()
    await user.type(input, 'Rick')
    await advanceDebounce()

    expect(await screen.findByRole('alert')).toHaveTextContent('Не вдалося завантажити персонажів')
    expect(screen.queryByText('Персонажів не знайдено')).not.toBeInTheDocument()
    expect(requestedUrls()).toEqual([BASE_URL, `${BASE_URL}?name=Rick`])
  })

  it('keeps an empty live region mounted and fills it when the search has no results', async () => {
    const user = setupUser()
    fetchMock.mockImplementation((input) =>
      Promise.resolve(
        String(input) === BASE_URL
          ? jsonResponse({ results: makeCharacters(20) })
          : jsonResponse({ error: 'There is nothing here' }, 404),
      ),
    )

    const { container } = render(<App />)
    const liveRegion = container.querySelector('p[aria-live="polite"]')
    expect(liveRegion).toBeInTheDocument()
    expect(liveRegion).toBeEmptyDOMElement()

    expect(await screen.findAllByRole('article')).toHaveLength(20)
    expect(container.querySelector('p[aria-live="polite"]')).toBe(liveRegion)
    expect(liveRegion).toBeEmptyDOMElement()
    expect(liveRegion).not.toHaveAttribute('class')

    await user.type(screen.getByRole('searchbox', { name: "Пошук за ім'ям" }), 'qwertyzzz')
    await advanceDebounce()

    await vi.waitFor(() => {
      expect(liveRegion).toHaveTextContent('Персонажів не знайдено')
    })
    expect(container.querySelector('p[aria-live="polite"]')).toBe(liveRegion)
  })
})


describe('App theme', () => {
  const html = document.documentElement
  const TO_DARK = 'Увімкнути темну тему'
  const TO_LIGHT = 'Увімкнути світлу тему'

  // Errors thrown from event handlers are reported to window, not to the test, so collect them explicitly.
  let windowErrors: unknown[] = []
  function collectWindowError(event: ErrorEvent) {
    windowErrors.push(event.error)
  }

  beforeEach(() => {
    fetchMock.mockImplementation(() => Promise.resolve(jsonResponse({ results: makeCharacters(20) })))
    windowErrors = []
    window.addEventListener('error', collectWindowError)
  })

  afterEach(() => {
    window.removeEventListener('error', collectWindowError)
  })

  function expectLightTheme() {
    expect(html).not.toHaveClass('dark')
    expect(html.style.colorScheme).toBe('light')
    expect(screen.getByRole('button', { name: TO_DARK })).toBeInTheDocument()
  }

  function expectDarkTheme() {
    expect(html).toHaveClass('dark')
    expect(html.style.colorScheme).toBe('dark')
    expect(screen.getByRole('button', { name: TO_LIGHT })).toBeInTheDocument()
  }

  it('uses the light theme by default and does not write to storage', async () => {
    render(<App />)
    expect(await screen.findAllByRole('article')).toHaveLength(20)

    expectLightTheme()
    expect(localStorage.getItem('theme')).toBeNull()
  })

  it('toggles between light and dark themes and saves the choice', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: TO_DARK }))
    expectDarkTheme()
    expect(localStorage.getItem('theme')).toBe('dark')

    await user.click(screen.getByRole('button', { name: TO_LIGHT }))
    expectLightTheme()
    expect(localStorage.getItem('theme')).toBe('light')
  })

  it('toggles the theme with the keyboard', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.tab()
    expect(screen.getByRole('button', { name: TO_DARK })).toHaveFocus()

    await user.keyboard('{Enter}')
    expectDarkTheme()
    expect(screen.getByRole('button', { name: TO_LIGHT })).toHaveFocus()

    await user.keyboard(' ')
    expectLightTheme()
  })

  it.each([
    ['dark', expectDarkTheme],
    ['light', expectLightTheme],
  ])('restores the saved %s theme on load', async (saved, expectTheme) => {
    localStorage.setItem('theme', saved)

    render(<App />)
    expect(await screen.findAllByRole('article')).toHaveLength(20)

    expectTheme()
  })

  it.each(['blue', 'DARK', ''])('falls back to the light theme for the invalid saved value "%s"', async (saved) => {
    const user = userEvent.setup()
    localStorage.setItem('theme', saved)

    render(<App />)
    expect(await screen.findAllByRole('article')).toHaveLength(20)
    expectLightTheme()

    await user.click(screen.getByRole('button', { name: TO_DARK }))
    expectDarkTheme()
    expect(localStorage.getItem('theme')).toBe('dark')
  })

  it('keeps working with the light theme when localStorage is unavailable', async () => {
    const user = userEvent.setup()
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Access denied', 'SecurityError')
    })
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Access denied', 'SecurityError')
    })

    render(<App />)
    expect(await screen.findAllByRole('article')).toHaveLength(20)
    expectLightTheme()

    await user.click(screen.getByRole('button', { name: TO_DARK }))
    expectDarkTheme()
    expect(setItem).toHaveBeenCalledWith('theme', 'dark')
    expect(windowErrors).toEqual([])
  })

  it('keeps working with the light theme when accessing window.localStorage throws', async () => {
    const user = userEvent.setup()
    const getStorage = vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('Access denied', 'SecurityError')
    })

    render(<App />)
    expect(await screen.findAllByRole('article')).toHaveLength(20)
    expectLightTheme()

    await user.click(screen.getByRole('button', { name: TO_DARK }))
    expectDarkTheme()
    await user.click(screen.getByRole('button', { name: TO_LIGHT }))
    expectLightTheme()
    expect(getStorage).toHaveBeenCalled()
    expect(windowErrors).toEqual([])
  })
})

describe('App theme with search', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('keeps the search query and results and sends no requests when the theme changes', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const ricks = makeNamedCharacters(['Rick Sanchez', 'Adjudicator Rick'])
    fetchMock.mockImplementation((input) =>
      Promise.resolve(jsonResponse({ results: String(input) === BASE_URL ? makeCharacters(20) : ricks })),
    )

    render(<App />)
    expect(await screen.findAllByRole('article')).toHaveLength(20)
    const input = screen.getByRole('searchbox', { name: "Пошук за ім'ям" })
    await user.type(input, 'Rick')
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300)
    })
    expect(await screen.findAllByRole('article')).toHaveLength(2)
    const urlsBefore = requestedUrls()

    await user.click(screen.getByRole('button', { name: 'Увімкнути темну тему' }))
    await user.click(screen.getByRole('button', { name: 'Увімкнути світлу тему' }))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300)
    })

    expect(input).toHaveValue('Rick')
    expect(screen.getAllByRole('article').map((card) => within(card).getByRole('heading').textContent)).toEqual([
      'Rick Sanchez',
      'Adjudicator Rick',
    ])
    expect(requestedUrls()).toEqual(urlsBefore)
    expect(urlsBefore).toEqual([BASE_URL, `${BASE_URL}?name=Rick`])
  })
})

describe('App theme during a pending search', () => {
  const RICKS = makeNamedCharacters(['Rick Sanchez', 'Adjudicator Rick', 'Alien Rick'])

  afterEach(() => {
    vi.useRealTimers()
  })

  function cardNames(): (string | null)[] {
    return screen.getAllByRole('article').map((card) => within(card).getByRole('heading').textContent)
  }

  it('does not restart the debounce timer or send extra requests when the theme changes', async () => {
    fetchMock.mockImplementation((input) =>
      Promise.resolve(jsonResponse({ results: String(input) === BASE_URL ? makeCharacters(20) : RICKS })),
    )
    render(<App />)
    expect(await screen.findAllByRole('article')).toHaveLength(20)

    // Fully fake clock (no real-time advancing) so the 300 ms boundary is deterministic.
    // Synchronous fireEvent is used because the async user-event wrapper waits on a timer this clock never runs.
    vi.useFakeTimers()
    fireEvent.change(screen.getByRole('searchbox', { name: "Пошук за ім'ям" }), { target: { value: 'Rick' } })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200)
    })

    fireEvent.click(screen.getByRole('button', { name: 'Увімкнути темну тему' }))
    fireEvent.click(screen.getByRole('button', { name: 'Увімкнути світлу тему' }))

    await act(async () => {
      await vi.advanceTimersByTimeAsync(99)
    })
    expect(requestedUrls()).toEqual([BASE_URL])
    expect(screen.getAllByRole('article')).toHaveLength(20)

    // Exactly 300 ms after the input change: the original timer fires, not one restarted by the toggles.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1)
    })
    expect(requestedUrls()).toEqual([BASE_URL, `${BASE_URL}?name=Rick`])

    vi.useRealTimers()
    await vi.waitFor(() => {
      expect(cardNames()).toEqual(['Rick Sanchez', 'Adjudicator Rick', 'Alien Rick'])
    })
    expect(requestedUrls()).toEqual([BASE_URL, `${BASE_URL}?name=Rick`])
  })

  it('does not abort or repeat an in-flight search request when the theme changes', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    let resolveSearch: (response: Response) => void = () => {}
    let searchSignal: AbortSignal | null | undefined
    fetchMock.mockImplementation((input, init) => {
      if (String(input) === BASE_URL) return Promise.resolve(jsonResponse({ results: makeCharacters(20) }))
      searchSignal = init?.signal
      return new Promise<Response>((resolve) => {
        resolveSearch = resolve
      })
    })

    render(<App />)
    expect(await screen.findAllByRole('article')).toHaveLength(20)
    await user.type(screen.getByRole('searchbox', { name: "Пошук за ім'ям" }), 'Rick')
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300)
    })
    expect(screen.getByRole('status')).toHaveTextContent('Завантаження персонажів…')
    expect(searchSignal).toBeInstanceOf(AbortSignal)

    await user.click(screen.getByRole('button', { name: 'Увімкнути темну тему' }))
    await user.click(screen.getByRole('button', { name: 'Увімкнути світлу тему' }))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300)
    })

    expect(searchSignal?.aborted).toBe(false)
    expect(requestedUrls()).toEqual([BASE_URL, `${BASE_URL}?name=Rick`])
    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.getByRole('searchbox', { name: "Пошук за ім'ям" })).toHaveValue('Rick')

    await act(async () => {
      resolveSearch(jsonResponse({ results: RICKS }))
    })

    await vi.waitFor(() => {
      expect(cardNames()).toEqual(['Rick Sanchez', 'Adjudicator Rick', 'Alien Rick'])
    })
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(searchSignal?.aborted).toBe(false)
    expect(requestedUrls()).toEqual([BASE_URL, `${BASE_URL}?name=Rick`])
  })
})
