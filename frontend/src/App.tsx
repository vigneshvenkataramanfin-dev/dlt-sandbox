import { BrowserRouter, Route, Routes } from "react-router-dom";
import Nav from "./components/Nav";
import { InstitutionsProvider } from "./context/InstitutionsContext";
import Dashboard from "./pages/Dashboard";
import SettlementBatch from "./pages/SettlementBatch";
import TransactionDetail from "./pages/TransactionDetail";
import Transactions from "./pages/Transactions";
import Transfer from "./pages/Transfer";
import "./App.css";

function App() {
  return (
    <BrowserRouter>
      <InstitutionsProvider>
        <Nav />
        <main style={{ padding: "0 24px 48px" }}>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/transfer" element={<Transfer />} />
            <Route path="/transactions" element={<Transactions />} />
            <Route path="/transactions/:id" element={<TransactionDetail />} />
            <Route path="/settlement" element={<SettlementBatch />} />
          </Routes>
        </main>
      </InstitutionsProvider>
    </BrowserRouter>
  );
}

export default App;
