import { act, renderHook, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Character } from '../types/character'
import { useCharacters } from './useCharacters'

function makeCharacter(id: number, name: string): Character {
  return { id, name, status: 'Alive', species: 'Human', image: `https://example.com/${id}.jpeg` }
}

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((res) => {
    resolve = res
  })
  return { promise, resolve }
}

/** Mimics real fetch: rejects with AbortError once the request signal is aborted. */
function pendingUntilAborted(_input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  return new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => {
      reject(new DOMException('The operation was aborted.', 'AbortError'))
    })
  })
}

const fetchMock = vi.fn<typeof fetch>()
let consoleErrorSpy: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('useCharacters request cancellation', () => {
  it('does not log or switch to error state when a request is aborted', async () => {
    const pending = deferred<Response>()
    fetchMock.mockImplementationOnce(pendingUntilAborted).mockReturnValueOnce(pending.promise)

    // StrictMode mounts, cleans up (aborting the first request) and re-runs the effect.
    const { result, unmount } = renderHook(() => useCharacters(), { wrapper: StrictMode })

    expect(fetchMock).toHaveBeenCalledTimes(2)
    const firstSignal = fetchMock.mock.calls[0][1]?.signal
    expect(firstSignal?.aborted).toBe(true)

    await act(async () => {})
    expect(result.current.state).toEqual({ status: 'loading' })

    fetchMock.mockImplementation(pendingUntilAborted)
    unmount()
    await act(async () => {})

    expect(consoleErrorSpy).not.toHaveBeenCalled()
  })

  it('ignores a response that arrives after its request was aborted', async () => {
    const stale = deferred<Response>()
    const fresh = deferred<Response>()
    fetchMock.mockReturnValueOnce(stale.promise).mockReturnValueOnce(fresh.promise)

    const { result } = renderHook(() => useCharacters(), { wrapper: StrictMode })

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock.mock.calls[0][1]?.signal?.aborted).toBe(true)

    fresh.resolve(jsonResponse({ results: [makeCharacter(2, 'Fresh')] }))
    await waitFor(() => {
      expect(result.current.state).toEqual({ status: 'success', characters: [makeCharacter(2, 'Fresh')] })
    })

    await act(async () => {
      stale.resolve(jsonResponse({ results: [makeCharacter(1, 'Stale')] }))
      await stale.promise
    })

    expect(result.current.state).toEqual({ status: 'success', characters: [makeCharacter(2, 'Fresh')] })
    expect(consoleErrorSpy).not.toHaveBeenCalled()
  })
})
