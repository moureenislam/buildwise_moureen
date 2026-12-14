import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import AppLayout from './components/AppLayout.jsx'
import AddProductPage from './pages/AddProductPage.jsx'
import CostPage from './pages/CostPage.jsx'
import DesignPage from './pages/DesignPage.jsx'
import EditProductPage from './pages/EditProductPage.jsx'
import EditProjectPage from './pages/EditProjectPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import MarketplacePage from './pages/MarketplacePage.jsx'
import MessagesPage from './pages/MessagesPage.jsx'
import NewProjectPage from './pages/NewProjectPage.jsx'
import NotBuiltPage from './pages/NotBuiltPage.jsx'
import ProductsPage from './pages/ProductsPage.jsx'
import ProjectDetailsPage from './pages/ProjectDetailsPage.jsx'
import ProjectsPage from './pages/ProjectsPage.jsx'
import RegisterPage from './pages/RegisterPage.jsx'
import RequirementsPage from './pages/RequirementsPage.jsx'
import SellerPage from './pages/SellerPage.jsx'
import { StoreProvider } from './store.jsx'
import './index.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <StoreProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route element={<AppLayout role="project_manager" />}>
            <Route path="/projects" element={<ProjectsPage />} />
            <Route path="/projects/new" element={<NewProjectPage />} />
            <Route path="/projects/:id" element={<ProjectDetailsPage />} />
            <Route path="/projects/:id/edit" element={<EditProjectPage />} />
            <Route path="/projects/:id/cost" element={<CostPage />} />
            <Route path="/projects/:id/design" element={<DesignPage />} />
          </Route>
          <Route element={<AppLayout role="seller" />}>
            <Route path="/products" element={<ProductsPage />} />
            <Route path="/products/new" element={<AddProductPage />} />
            <Route path="/products/:id/edit" element={<EditProductPage />} />
            <Route path="/requirements" element={<RequirementsPage />} />
          </Route>
          <Route element={<AppLayout />}>
            <Route path="/marketplace" element={<MarketplacePage />} />
            <Route path="/sellers/:id" element={<SellerPage />} />
            <Route path="/messages" element={<MessagesPage />} />
            <Route path="/messages/:id" element={<MessagesPage />} />
            <Route path="*" element={<NotBuiltPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </StoreProvider>
  </StrictMode>,
)
