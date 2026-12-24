import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import { getSettings } from './lib/settings'
import './styles.css'

document.documentElement.dataset.theme = getSettings().theme
createRoot(document.getElementById('root')!).render(<HashRouter><App /></HashRouter>)
