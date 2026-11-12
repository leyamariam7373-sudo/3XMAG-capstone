import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { AppProvider } from './context/AppContext'
import { CategoryProvider } from './context/CategoryContext'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <CategoryProvider>
      <AppProvider>
        <App />
      </AppProvider>
    </CategoryProvider>
  </StrictMode>,
)
