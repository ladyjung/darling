// 글꼴 고르기. 저장(darling-save)과 따로 두어 처음부터 다시 해도 남는다.
export const FONTS = [
  { id: 'hahmlet', name: '함렡' },
  { id: 'pretendard', name: '프리텐다드' },
]
const KEY = 'darling-font'

export function loadFont(storage = localStorage) {
  const id = storage.getItem(KEY)
  return FONTS.some((f) => f.id === id) ? id : FONTS[0].id
}

export function applyFont(id, storage = localStorage, root = document.documentElement) {
  storage.setItem(KEY, id)
  root.dataset.font = id
}
