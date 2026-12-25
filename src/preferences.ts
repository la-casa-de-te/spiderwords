import { useState } from 'react'

export function usePreference<T>(name: string, fallback: T, valid: (value: unknown) => value is T) {
  const key = 'spiderword-' + name
  const [value, setValue] = useState(() => {
    try {
      const raw = localStorage.getItem(key)
      if (raw === null) return fallback
      const parsed: unknown = JSON.parse(raw)
      return valid(parsed) ? parsed : fallback
    } catch {
      return fallback
    }
  })
  function save(next: T) {
    setValue(next)
    try {
      localStorage.setItem(key, JSON.stringify(next))
      return true
    } catch {
      return false
    }
  }
  return [value, save] as const
}

export const stringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(item => typeof item === 'string')

export const booleanValue = (value: unknown): value is boolean => typeof value === 'boolean'
export type Appearance = 'system' | 'light' | 'dark'
export const appearanceValue = (value: unknown): value is Appearance =>
  value === 'system' || value === 'light' || value === 'dark'

export function legacyAppearance(): Appearance {
  try {
    const saved = localStorage.getItem('spiderword-theme')
    if (appearanceValue(saved)) return saved
  } catch {
    return 'system'
  }
  return 'system'
}
