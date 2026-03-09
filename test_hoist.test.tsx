import { describe, it, expect, vi } from 'vitest'

const mockData = [{ id: 1, name: 'Test' }]

vi.mock('/tmp/fake_module', () => ({
  getData: vi.fn().mockResolvedValue(mockData),
}))

describe('hoist test', () => {
  it('works', () => {
    expect(true).toBe(true)
  })
})
