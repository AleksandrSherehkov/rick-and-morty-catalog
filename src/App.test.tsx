import { render, screen, within } from '@testing-library/react'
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
