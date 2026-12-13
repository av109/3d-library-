import {existsSync} from 'node:fs'

const hasLocalBook = ['cover.jpeg', 'book.json'].every(file =>
  existsSync('public/nvc/' + file)
)

export default {
  devIndicators: false,
  env: { NEXT_PUBLIC_HAS_NVC: String(hasLocalBook) }
}
