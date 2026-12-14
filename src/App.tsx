import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { StoreProvider } from './state/store';
import { SideNav } from './components/SideNav';
import { Toasts } from './components/ui';
import { Connectors } from './pages/Connectors';
import { ConnectorDetail } from './pages/ConnectorDetail';
import { Discovery } from './pages/Discovery';
import { Assets } from './pages/Assets';
import { Resolve } from './pages/Resolve';
import { Enrich } from './pages/Enrich';
import { Glossary } from './pages/Glossary';
import { WorkQueue } from './pages/WorkQueue';
import { Review } from './pages/Review';
import { GoldenRecords } from './pages/GoldenRecords';
import { GoldenRecordDetail } from './pages/GoldenRecordDetail';

/** Re-mounts a page when its :id changes so local form state starts fresh. */
function Keyed({ render }: { render: (id: string) => ReactNode }) {
  const { id = '' } = useParams();
  return <>{render(id)}</>;
}

const Home = () => <Navigate to="/work-queue" replace />;

function Shell() {
  return (
    <div className="app">
      <SideNav />
      <main className="main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/connectors" element={<Connectors />} />
          <Route path="/connectors/:id" element={<ConnectorDetail />} />
          <Route path="/discovery" element={<Discovery />} />
          <Route path="/assets" element={<Assets />} />
          <Route path="/assets/:id/resolve" element={<Keyed render={(id) => <Resolve key={id} />} />} />
          <Route path="/assets/:id/enrich" element={<Keyed render={(id) => <Enrich key={id} />} />} />
          <Route path="/glossary" element={<Glossary />} />
          <Route path="/work-queue" element={<WorkQueue />} />
          <Route path="/review/:id" element={<Keyed render={(id) => <Review key={id} />} />} />
          <Route path="/golden-records" element={<GoldenRecords />} />
          <Route path="/golden-records/:id" element={<GoldenRecordDetail />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>
      <Toasts />
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <BrowserRouter>
        <Shell />
      </BrowserRouter>
    </StoreProvider>
  );
}
