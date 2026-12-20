import { API_URL } from '../api/client'

export const DIFFICULTY_LABELS = {
  BEGINNER: 'Početnik',
  INTERMEDIATE: 'Srednji',
  ADVANCED: 'Napredni',
}

export function locationImageUrl(id) {
  return `${API_URL}/api/locations/${id}/image`
}