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

describe('App character details', () => {
  const EPISODE = 'https://rickandmortyapi.com/api/episode'

  // Shaped like real API objects, including fields the app ignores (url, created).
  const RICK = {
    id: 1,
    name: 'Rick Sanchez',
    status: 'Alive',
    species: 'Human',
    type: '',
    gender: 'Male',
    origin: { name: 'Earth (C-137)', url: 'https://rickandmortyapi.com/api/location/1' },
    location: { name: 'Citadel of Ricks', url: 'https://rickandmortyapi.com/api/location/3' },
    image: 'https://rickandmortyapi.com/api/character/avatar/1.jpeg',
    episode: [`${EPISODE}/1`, `${EPISODE}/2`, `${EPISODE}/3`],
    url: 'https://rickandmortyapi.com/api/character/1',
    created: '2017-11-04T18:48:46.250Z',
  }
  const MORTY = {
    ...RICK,
    id: 2,
    name: 'Morty Smith',
    origin: { name: 'unknown', url: '' },
    image: 'https://rickandmortyapi.com/api/character/avatar/2.jpeg',
    episode: [`${EPISODE}/1`, `${EPISODE}/2`],
  }
  const LINCLER = {
    ...RICK,
    id: 7,
    name: 'Abradolf Lincler',
    status: 'unknown',
    type: 'Genetic experiment',
    origin: { name: 'Earth (Replacement Dimension)', url: '' },
    location: { name: 'Testicle Monster Dimension', url: '' },
    image: 'https://rickandmortyapi.com/api/character/avatar/7.jpeg',
  }
  const MYSTERY = {
    ...RICK,
    id: 9,
    name: 'Mystery Being',
    status: 'unknown',
    species: 'unknown',
    type: 'unknown',
    gender: 'unknown',
    origin: { name: 'unknown', url: '' },
    location: { name: 'unknown', url: '' },
    episode: [],
  }

  function respondWith(results: unknown[]) {
    fetchMock.mockImplementation(() => Promise.resolve(jsonResponse({ results })))
  }

  async function renderCatalog(results: unknown[] = [RICK, MORTY, LINCLER]) {
    respondWith(results)
    render(<App />)
    expect(await screen.findAllByRole('article')).toHaveLength(results.length)
  }

  function cardButton(name: string) {
    return within(screen.getByRole('list')).getByRole('button', { name })
  }

  function getDialog(name?: string) {
    return screen.getByRole('dialog', name === undefined ? {} : { name })
  }

  function details(dialog: HTMLElement): Record<string, string | null> {
    return Object.fromEntries(
      within(dialog)
        .getAllByRole('term')
        .map((term) => [term.textContent, term.nextElementSibling?.textContent ?? null]),
    )
  }

  function expectNoEmptyValues(dialog: HTMLElement) {
    expect(dialog.textContent).not.toMatch(/undefined|null/)
    for (const definition of within(dialog).getAllByRole('definition')) {
      expect(definition.textContent?.trim()).not.toBe('')
    }
  }

  // jsdom has no layout: give the dialog a box so pointer positions can be inside (center) or outside (corner) of it.
  const DIALOG_BOX = new DOMRect(100, 100, 400, 500)
  const INSIDE = { clientX: 300, clientY: 350 }
  const OUTSIDE = { clientX: 20, clientY: 20 }

  function layOut(dialog: HTMLElement) {
    vi.spyOn(dialog, 'getBoundingClientRect').mockReturnValue(DIALOG_BOX)
  }

  // A real mouse click on the backdrop: press and release outside the dialog box, both targeting the <dialog>.
  async function clickBackdrop(user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement) {
    layOut(dialog)
    await user.pointer([
      { keys: '[MouseLeft>]', target: dialog, coords: OUTSIDE },
      { keys: '[/MouseLeft]', target: dialog, coords: OUTSIDE },
    ])
  }

  const PRIMARY = { pointerId: 1, isPrimary: true, button: 0 }

  it('opens a dialog with the details of the clicked character', async () => {
    const user = userEvent.setup()
    await renderCatalog()

    const trigger = cardButton('Rick Sanchez')
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog')
    await user.click(trigger)

    const dialog = getDialog('Rick Sanchez')
    expect(within(dialog).getByRole('heading', { name: 'Rick Sanchez' })).toBeInTheDocument()
    expect(within(dialog).getByRole('img', { name: 'Rick Sanchez' })).toHaveAttribute(
      'src',
      'https://rickandmortyapi.com/api/character/avatar/1.jpeg',
    )
    expect(details(dialog)).toEqual({
      Статус: 'Живий',
      Вид: 'Людина',
      Стать: 'Чоловіча',
      'Місце походження': 'Earth (C-137)',
      'Останнє відоме місцеперебування': 'Citadel of Ricks',
      'Кількість епізодів': '3',
    })
    expect(within(dialog).getByRole('button', { name: 'Закрити' })).toBeInTheDocument()
    expectNoEmptyValues(dialog)
  })

  it('shows the subtype in the original language when it is present', async () => {
    const user = userEvent.setup()
    await renderCatalog()

    await user.click(cardButton('Abradolf Lincler'))

    expect(details(getDialog('Abradolf Lincler'))).toMatchObject({
      Статус: 'Невідомо',
      Підвид: 'Genetic experiment',
      'Місце походження': 'Earth (Replacement Dimension)',
      'Останнє відоме місцеперебування': 'Testicle Monster Dimension',
    })
  })

  it('shows known unknown values as «Невідомо» and an empty episode list as 0', async () => {
    const user = userEvent.setup()
    await renderCatalog([MYSTERY])

    await user.click(cardButton('Mystery Being'))

    const dialog = getDialog('Mystery Being')
    expect(details(dialog)).toEqual({
      Статус: 'Невідомо',
      Вид: 'Невідомо',
      Підвид: 'Невідомо',
      Стать: 'Невідомо',
      'Місце походження': 'Невідомо',
      'Останнє відоме місцеперебування': 'Невідомо',
      'Кількість епізодів': '0',
    })
    expectNoEmptyValues(dialog)
  })

  it('closes with the «Закрити» button', async () => {
    const user = userEvent.setup()
    await renderCatalog()
    await user.click(cardButton('Rick Sanchez'))

    await user.click(within(getDialog()).getByRole('button', { name: 'Закрити' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('closes with the Escape key', async () => {
    const user = userEvent.setup()
    await renderCatalog()
    await user.click(cardButton('Rick Sanchez'))
    expect(getDialog()).toBeInTheDocument()

    await user.keyboard('{Escape}')

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('closes on a click outside the dialog content (on the backdrop)', async () => {
    const user = userEvent.setup()
    await renderCatalog()
    await user.click(cardButton('Rick Sanchez'))

    // Clicks on ::backdrop target the <dialog> element itself, whose content fills the whole box.
    await clickBackdrop(user, getDialog())

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('stays open on clicks inside the dialog', async () => {
    const user = userEvent.setup()
    await renderCatalog()
    await user.click(cardButton('Rick Sanchez'))
    const dialog = getDialog('Rick Sanchez')
    const content = dialog.firstElementChild
    expect(content).toBeInstanceOf(HTMLElement)

    await user.click(within(dialog).getByRole('img', { name: 'Rick Sanchez' }))
    await user.click(within(dialog).getByRole('heading', { name: 'Rick Sanchez' }))
    await user.click(within(dialog).getByText('Earth (C-137)'))
    await user.click(within(dialog).getByText('Кількість епізодів'))
    await user.click(content as HTMLElement)

    expect(getDialog('Rick Sanchez')).toBe(dialog)
  })

  it('stays open when a press starts inside and the click lands on the dialog (text selection)', async () => {
    const user = userEvent.setup()
    await renderCatalog()
    await user.click(cardButton('Rick Sanchez'))
    const dialog = getDialog('Rick Sanchez')

    fireEvent.pointerDown(within(dialog).getByText('Earth (C-137)'))
    fireEvent.click(dialog)

    expect(getDialog('Rick Sanchez')).toBe(dialog)
  })

  it.each([
    ['missing', { type: undefined, gender: undefined, origin: undefined, location: undefined, episode: undefined }],
    ['null', { type: null, gender: null, origin: null, location: null, episode: null }],
    ['empty or blank', { type: '', gender: '   ', origin: { name: '' }, location: { name: ' \t ' }, episode: '' }],
    ['invalid', { type: 5, gender: 1, origin: { name: 5 }, location: 'Earth', episode: { length: 3 } }],
  ])('hides rows for %s optional fields without breaking the catalog', async (_label, overrides) => {
    const user = userEvent.setup()
    const broken = { ...RICK, id: 50, name: 'Broken Rick', ...overrides }
    await renderCatalog([broken, MORTY])
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    await user.click(cardButton('Broken Rick'))

    const dialog = getDialog('Broken Rick')
    expect(details(dialog)).toEqual({ Статус: 'Живий', Вид: 'Людина' })
    expect(within(dialog).getByRole('img', { name: 'Broken Rick' })).toBeInTheDocument()
    expectNoEmptyValues(dialog)
  })

  it('hides a blank required value instead of showing an empty row', async () => {
    const user = userEvent.setup()
    await renderCatalog([{ ...RICK, species: '   ' }])

    await user.click(cardButton('Rick Sanchez'))

    const dialog = getDialog('Rick Sanchez')
    expect(details(dialog)).not.toHaveProperty('Вид')
    expectNoEmptyValues(dialog)
  })

  it.each([
    ['an empty array', [], '0'],
    ['an array of episode URLs', [`${EPISODE}/1`, `${EPISODE}/2`], '2'],
  ])('shows the episode count for %s', async (_label, episode, expected) => {
    const user = userEvent.setup()
    await renderCatalog([{ ...RICK, episode }])

    await user.click(cardButton('Rick Sanchez'))

    expect(details(getDialog('Rick Sanchez'))['Кількість епізодів']).toBe(expected)
  })

  it.each([
    ['a missing field', undefined],
    ['null', null],
    ['a string', `${EPISODE}/1`],
    ['an array of numbers', [1, 2]],
    ['an array with an empty string', [`${EPISODE}/1`, '']],
    ['an array with a blank string', [`${EPISODE}/1`, '   ']],
    ['an array with null', [`${EPISODE}/1`, null]],
  ])('hides the episode count for %s', async (_label, episode) => {
    const user = userEvent.setup()
    await renderCatalog([{ ...RICK, episode }])

    await user.click(cardButton('Rick Sanchez'))

    const dialog = getDialog('Rick Sanchez')
    expect(details(dialog)).not.toHaveProperty('Кількість епізодів')
    expect(details(dialog)).toHaveProperty('Стать', 'Чоловіча')
    expectNoEmptyValues(dialog)
  })

  it('shows the current data when another character is opened after closing', async () => {
    const user = userEvent.setup()
    await renderCatalog()

    await user.click(cardButton('Rick Sanchez'))
    expect(details(getDialog('Rick Sanchez'))['Місце походження']).toBe('Earth (C-137)')
    await user.click(within(getDialog()).getByRole('button', { name: 'Закрити' }))

    await user.click(cardButton('Morty Smith'))

    const dialog = getDialog('Morty Smith')
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
    expect(within(dialog).getByRole('img', { name: 'Morty Smith' })).toHaveAttribute(
      'src',
      'https://rickandmortyapi.com/api/character/avatar/2.jpeg',
    )
    expect(details(dialog)).toMatchObject({ 'Місце походження': 'Невідомо', 'Кількість епізодів': '2' })
    expect(within(dialog).queryByText('Rick Sanchez')).not.toBeInTheDocument()
    expect(within(dialog).queryByText('Earth (C-137)')).not.toBeInTheDocument()
  })

  it('does not send API requests when the dialog is opened and closed', async () => {
    const user = userEvent.setup()
    await renderCatalog()
    expect(requestedUrls()).toEqual([BASE_URL])

    await user.click(cardButton('Rick Sanchez'))
    await user.click(within(getDialog()).getByRole('button', { name: 'Закрити' }))
    await user.click(cardButton('Morty Smith'))
    await user.keyboard('{Escape}')
    await user.click(cardButton('Abradolf Lincler'))
    await clickBackdrop(user, getDialog())

    expect(requestedUrls()).toEqual([BASE_URL])
  })

  it('opens from the keyboard with Enter and Space and returns focus to the card after closing', async () => {
    const user = userEvent.setup()
    await renderCatalog()

    await user.tab() // theme toggle
    await user.tab() // search field
    await user.tab()
    const rickButton = cardButton('Rick Sanchez')
    expect(rickButton).toHaveFocus()

    await user.keyboard('{Enter}')
    // jsdom does not run the native dialog focusing steps, so move focus inside the way browsers do on showModal().
    within(getDialog('Rick Sanchez')).getByRole('button', { name: 'Закрити' }).focus()
    await user.keyboard('{Enter}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(rickButton).toHaveFocus()

    await user.tab()
    const mortyButton = cardButton('Morty Smith')
    expect(mortyButton).toHaveFocus()
    await user.keyboard(' ')
    within(getDialog('Morty Smith')).getByRole('button', { name: 'Закрити' }).focus()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(mortyButton).toHaveFocus()
  })

  it('returns focus to the card after closing with a backdrop click', async () => {
    const user = userEvent.setup()
    await renderCatalog()

    await user.click(cardButton('Morty Smith'))
    await clickBackdrop(user, getDialog())

    expect(cardButton('Morty Smith')).toHaveFocus()
  })

  it('keeps the selected theme, the search query and its results', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      fetchMock.mockImplementation((input) =>
        Promise.resolve(jsonResponse({ results: String(input) === BASE_URL ? makeCharacters(20) : [RICK, MORTY] })),
      )
      render(<App />)
      expect(await screen.findAllByRole('article')).toHaveLength(20)

      await user.click(screen.getByRole('button', { name: 'Увімкнути темну тему' }))
      const input = screen.getByRole('searchbox', { name: "Пошук за ім'ям" })
      await user.type(input, 'Rick')
      await act(async () => {
        await vi.advanceTimersByTimeAsync(300)
      })
      expect(await screen.findAllByRole('article')).toHaveLength(2)

      await user.click(cardButton('Rick Sanchez'))
      await user.click(within(getDialog()).getByRole('button', { name: 'Закрити' }))
      await user.click(cardButton('Morty Smith'))
      await user.keyboard('{Escape}')
      await act(async () => {
        await vi.advanceTimersByTimeAsync(300)
      })

      expect(input).toHaveValue('Rick')
      expect(screen.getAllByRole('article').map((card) => within(card).getByRole('heading').textContent)).toEqual([
        'Rick Sanchez',
        'Morty Smith',
      ])
      expect(document.documentElement).toHaveClass('dark')
      expect(localStorage.getItem('theme')).toBe('dark')
      expect(screen.getByRole('button', { name: 'Увімкнути світлу тему' })).toBeInTheDocument()
      expect(requestedUrls()).toEqual([BASE_URL, `${BASE_URL}?name=Rick`])
    } finally {
      vi.useRealTimers()
    }
  })

  it('keeps the catalog, search and theme toggle working after the dialog is closed', async () => {
    const user = userEvent.setup()
    await renderCatalog()
    await user.click(cardButton('Rick Sanchez'))
    await user.keyboard('{Escape}')

    await user.click(screen.getByRole('button', { name: 'Увімкнути темну тему' }))
    expect(document.documentElement).toHaveClass('dark')
    await user.type(screen.getByRole('searchbox', { name: "Пошук за ім'ям" }), 'Morty')
    await vi.waitFor(() => {
      expect(requestedUrls()).toEqual([BASE_URL, `${BASE_URL}?name=Morty`])
    })
    await user.click(await screen.findByRole('button', { name: 'Morty Smith' }))
    expect(getDialog('Morty Smith')).toBeInTheDocument()
  })

  it('stays open when the press starts inside and the release and click are outside', async () => {
    const user = userEvent.setup()
    await renderCatalog()
    await user.click(cardButton('Rick Sanchez'))
    const dialog = getDialog('Rick Sanchez')
    layOut(dialog)

    fireEvent.pointerDown(within(dialog).getByText('Earth (C-137)'), { ...PRIMARY, ...INSIDE })
    fireEvent.pointerUp(dialog, { ...PRIMARY, ...OUTSIDE })
    fireEvent.click(dialog, OUTSIDE)

    expect(getDialog('Rick Sanchez')).toBe(dialog)
  })

  it('stays open when the press starts outside and is released inside', async () => {
    const user = userEvent.setup()
    await renderCatalog()
    await user.click(cardButton('Rick Sanchez'))
    const dialog = getDialog('Rick Sanchez')
    layOut(dialog)

    // Pointer capture (implicit for touch) keeps targeting the <dialog>, so only the position shows the release is inside.
    fireEvent.pointerDown(dialog, { ...PRIMARY, ...OUTSIDE })
    fireEvent.pointerUp(dialog, { ...PRIMARY, ...INSIDE })
    fireEvent.click(dialog, INSIDE)
    expect(getDialog('Rick Sanchez')).toBe(dialog)

    fireEvent.pointerDown(dialog, { ...PRIMARY, ...OUTSIDE })
    fireEvent.pointerUp(within(dialog).getByText('Earth (C-137)'), { ...PRIMARY, ...INSIDE })
    fireEvent.click(dialog, INSIDE)
    expect(getDialog('Rick Sanchez')).toBe(dialog)
  })

  it('stays open after a cancelled press and does not reuse its state for a later click', async () => {
    const user = userEvent.setup()
    await renderCatalog()
    await user.click(cardButton('Rick Sanchez'))
    const dialog = getDialog('Rick Sanchez')
    layOut(dialog)

    fireEvent.pointerDown(dialog, { ...PRIMARY, ...OUTSIDE })
    fireEvent.pointerCancel(dialog, PRIMARY)
    fireEvent.pointerUp(dialog, { ...PRIMARY, ...OUTSIDE })
    fireEvent.click(dialog, OUTSIDE)
    expect(getDialog('Rick Sanchez')).toBe(dialog)

    // A completed backdrop gesture is consumed by its click; a click without a new press does not close the dialog.
    fireEvent.pointerDown(dialog, { ...PRIMARY, ...OUTSIDE })
    fireEvent.pointerUp(dialog, { ...PRIMARY, ...OUTSIDE })
    fireEvent.pointerDown(within(dialog).getByText('Earth (C-137)'), { ...PRIMARY, ...INSIDE })
    fireEvent.click(dialog, OUTSIDE)
    expect(getDialog('Rick Sanchez')).toBe(dialog)

    await clickBackdrop(user, dialog)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  describe('when search results change while the dialog is open', () => {
    beforeEach(() => {
      vi.useFakeTimers({ shouldAdvanceTime: true })
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    // Typing starts the debounce; the card is opened before it fires, so the results are replaced behind the dialog.
    async function openWhileDebouncing(query: string, searchResults: unknown[]) {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      fetchMock.mockImplementation((input) =>
        Promise.resolve(jsonResponse({ results: String(input) === BASE_URL ? [RICK, MORTY, LINCLER] : searchResults })),
      )
      render(<App />)
      expect(await screen.findAllByRole('article')).toHaveLength(3)

      await user.type(screen.getByRole('searchbox', { name: "Пошук за ім'ям" }), query)
      const trigger = cardButton('Rick Sanchez')
      await user.click(trigger)
      expect(getDialog('Rick Sanchez')).toBeInTheDocument()

      await act(async () => {
        await vi.advanceTimersByTimeAsync(300)
      })
      await vi.waitFor(() => {
        expect(screen.getAllByRole('article')).toHaveLength(searchResults.length)
      })
      expect(trigger.isConnected).toBe(false)
      expect(getDialog('Rick Sanchez')).toBeInTheDocument()
      expect(requestedUrls()).toEqual([BASE_URL, `${BASE_URL}?name=${query}`])
      return { user, trigger }
    }

    it('returns focus to the re-rendered card of the same character', async () => {
      const { user, trigger } = await openWhileDebouncing('Rick', [LINCLER, RICK])

      await user.keyboard('{Escape}')

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      const rerendered = cardButton('Rick Sanchez')
      expect(rerendered).not.toBe(trigger)
      expect(rerendered).toHaveFocus()
    })

    it('moves focus to the search field when the character is no longer in the results', async () => {
      const { user } = await openWhileDebouncing('Morty', [MORTY])

      await user.click(within(getDialog()).getByRole('button', { name: 'Закрити' }))

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Rick Sanchez' })).not.toBeInTheDocument()
      const input = screen.getByRole('searchbox', { name: "Пошук за ім'ям" })
      expect(input).toHaveFocus()
      expect(input).toHaveValue('Morty')
    })
  })
})
