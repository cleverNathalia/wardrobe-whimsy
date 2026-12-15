import { describe, expect, it } from 'vitest'
import { smallPhotoUrl } from './photo'

describe('smallPhotoUrl', () => {
  it('points a Drive photo at its small version', () => {
    expect(smallPhotoUrl('/api/drive/image/abc123')).toBe('/api/drive/image/abc123/small')
  })

  it('leaves an already-small photo alone', () => {
    expect(smallPhotoUrl('/api/drive/image/abc123/small')).toBe('/api/drive/image/abc123/small')
  })

  it.each([
    ['a local preview', 'blob:https://app.example/1234'],
    ['an inline image', 'data:image/png;base64,AAAA'],
    ['a Google Photos link', 'https://lh3.googleusercontent.com/abc=w400'],
    ['a phone file', 'file:///data/user/0/photo.jpg'],
  ])('leaves %s unchanged', (_label, url) => {
    expect(smallPhotoUrl(url)).toBe(url)
  })
})
