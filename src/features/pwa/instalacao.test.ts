import { describe, expect, it } from 'vitest'

import { ehIOS } from './instalacao'

describe('ehIOS', () => {
  it('reconhece iPhone e iPad (inclusive o iPad que se diz Mac)', () => {
    expect(ehIOS('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')).toBe(true)
    expect(ehIOS('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe(true)
  })
  it('não confunde Android nem Mac de mesa', () => {
    expect(ehIOS('Mozilla/5.0 (Linux; Android 15; Pixel 9)')).toBe(false)
    expect(ehIOS('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBe(false)
  })
})
