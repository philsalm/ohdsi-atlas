import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom'
import Configure from './pages/Configure'
import Vocabulary from './pages/Vocabulary'
import ConceptSets from './pages/ConceptSets'
import ConceptSetEditor from './pages/ConceptSetEditor'
import Cohorts from './pages/Cohorts'
import CohortBuilder from './pages/CohortBuilder'
import Generate from './pages/Generate'
import Results from './pages/Results'
import './index.css'

export default function App() {
  return (
    <BrowserRouter>
      <div className="app">
        <header className="header">
          <span className="header-title">OHDSI Atlas</span>
          <nav className="nav">
            <NavLink to="/" end className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>Configure</NavLink>
            <NavLink to="/vocabulary" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>Vocabulary</NavLink>
            <NavLink to="/concept-sets" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>Concept Sets</NavLink>
            <NavLink to="/cohorts" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>Cohort Definitions</NavLink>
            <NavLink to="/generate" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>Generate</NavLink>
            <NavLink to="/results" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>Results</NavLink>
          </nav>
        </header>
        <main className="main">
          <Routes>
            <Route path="/" element={<Configure />} />
            <Route path="/vocabulary" element={<Vocabulary />} />
            <Route path="/concept-sets" element={<ConceptSets />} />
            <Route path="/concept-sets/:id" element={<ConceptSetEditor />} />
            <Route path="/cohorts" element={<Cohorts />} />
            <Route path="/cohorts/:id" element={<CohortBuilder />} />
            <Route path="/generate" element={<Generate />} />
            <Route path="/results" element={<Results />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  )
}
