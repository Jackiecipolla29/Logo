import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { ComparisonPage } from './features/comparison/ComparisonPage'
import { ProposalPage } from './features/proposal/ProposalPage'
import { SavedProposalsPage } from './features/saved/SavedProposalsPage'
import { InterchangePage } from './features/reference/InterchangePage'
import { PriceSheetPage } from './features/reference/PriceSheetPage'
import { MerchantSummary } from './features/summary/MerchantSummary'
import { ProposalProvider } from './state/ProposalContext'

export function App() {
  return (
    <ProposalProvider>
      <Routes>
        <Route path="summary" element={<MerchantSummary />} />
        <Route element={<AppShell />}>
          <Route index element={<ProposalPage />} />
          <Route path="comparison" element={<ComparisonPage />} />
          <Route path="saved" element={<SavedProposalsPage />} />
          <Route path="price-sheet" element={<PriceSheetPage />} />
          <Route path="interchange" element={<InterchangePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </ProposalProvider>
  )
}
