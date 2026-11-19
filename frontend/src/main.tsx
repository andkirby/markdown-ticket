/* eslint-disable perfectionist/sort-imports -- zodRuntime must stay first: it configures zod before App's imports construct any schema */
import './config/zodRuntime'
import * as React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
