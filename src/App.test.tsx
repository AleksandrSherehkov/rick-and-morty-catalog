import { act, render, screen, within } from '@testing-library/react'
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

