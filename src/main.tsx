import React from 'react'
import ReactDOM from 'react-dom/client'
import './vibe-design/index.css'
import App from './App'
import { StoreProvider } from './lib/store'
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><StoreProvider><App /></StoreProvider></React.StrictMode>)
