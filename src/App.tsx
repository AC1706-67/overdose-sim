import { BrowserRouter, Route, Routes } from 'react-router'
import { Layout } from './components/Layout'
import { LanguageProvider } from './i18n'
import { Home } from './pages/Home'
import { NotFound } from './pages/NotFound'
import { Report } from './pages/Report'
import { Staff } from './pages/Staff'
import { Trends } from './pages/Trends'

export default function App() {
  return (
    <LanguageProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="report" element={<Report />} />
            <Route path="trends" element={<Trends />} />
            <Route path="staff" element={<Staff />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </LanguageProvider>
  )
}
