import { render } from 'preact'
import '@fontsource/ibm-plex-sans/latin-400.css'
import '@fontsource/ibm-plex-sans/latin-600.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import './ui/style.css'
import { App } from './ui/app.tsx'
import { boot } from './ui/state.ts'
const root = document.getElementById('app')!
boot().then(() => { root.textContent = ''; render(<App />, root) }, e => { root.textContent = `Your saved progress could not be opened. ${e.message} Nothing was deleted.` })
