import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ApiError, listTransactions } from "../api/client";
import { accountLabel, useInstitutions } from "../context/InstitutionsContext";
import type { Transaction, TransactionStatus } from "../types";
import { formatMinorUnits, formatTimestamp } from "../utils/money";
import StatusBadge from "../components/StatusBadge";

export default function Transactions() {
  const { institutions, accountsById } = useInstitutions();
  const [status, setStatus] = useState<TransactionStatus | "">("");
  const [institutionId, setInstitutionId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    listTransactions({
      status: status || undefined,
      institutionId: institutionId ? Number(institutionId) : undefined,
      from: from || undefined,
      to: to || undefined,
    })
      .then((data) => {
        setTransactions(data);
        setError(null);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : "Failed to load transactions"))
      .finally(() => setLoading(false));
  }, [status, institutionId, from, to]);

  return (
    <section>
      <h1>Transactions</h1>

      <div style={{ display: "flex", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
        <label>
          Status{" "}
          <select value={status} onChange={(e) => setStatus(e.target.value as TransactionStatus | "")}>
            <option value="">All</option>
            <option value="PENDING">Pending</option>
            <option value="SETTLED">Settled</option>
            <option value="FAILED">Failed</option>
          </select>
        </label>

        <label>
          Institution{" "}
          <select value={institutionId} onChange={(e) => setInstitutionId(e.target.value)}>
            <option value="">All</option>
            {institutions.map((institution) => (
              <option key={institution.id} value={institution.id}>
                {institution.name}
              </option>
            ))}
          </select>
        </label>

        <label>
          From <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>

        <label>
          To <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>

      {error && <p style={{ color: "crimson" }}>{error}</p>}
      {loading && <p>Loading...</p>}

      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ textAlign: "left", borderBottom: "1px solid #d0d7de" }}>
            <th>ID</th>
            <th>Source</th>
            <th>Destination</th>
            <th>Amount</th>
            <th>Type</th>
            <th>Status</th>
            <th>Created</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {transactions.map((txn) => (
            <tr key={txn.id} style={{ borderBottom: "1px solid #eaeef2" }}>
              <td>#{txn.id}</td>
              <td>{accountLabel(accountsById, txn.sourceAccountId)}</td>
              <td>{accountLabel(accountsById, txn.destinationAccountId)}</td>
              <td>
                {formatMinorUnits(txn.amount, accountsById.get(txn.sourceAccountId)?.currency ?? "USD")}
              </td>
              <td>{txn.settlementType}</td>
              <td>
                <StatusBadge status={txn.status} />
              </td>
              <td>{formatTimestamp(txn.createdAt)}</td>
              <td>
                <Link to={`/transactions/${txn.id}`}>Audit trail →</Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {!loading && transactions.length === 0 && <p>No transactions match these filters.</p>}
    </section>
  );
}
