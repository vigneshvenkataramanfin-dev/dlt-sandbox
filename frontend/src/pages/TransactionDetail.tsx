import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ApiError, getTransaction, listAuditEvents } from "../api/client";
import { accountLabel, useInstitutions } from "../context/InstitutionsContext";
import type { AuditEvent, Transaction } from "../types";
import { formatMinorUnits, formatTimestamp } from "../utils/money";
import StatusBadge from "../components/StatusBadge";

export default function TransactionDetail() {
  const { id } = useParams();
  const { accountsById } = useInstitutions();
  const [transaction, setTransaction] = useState<Transaction | null>(null);
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    Promise.all([getTransaction(Number(id)), listAuditEvents({ transactionId: Number(id), limit: 500 })])
      .then(([txn, auditEvents]) => {
        setTransaction(txn);
        setEvents([...auditEvents].sort((a, b) => a.id - b.id));
        setError(null);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : "Failed to load transaction"))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <p>Loading...</p>;
  if (error) return <p style={{ color: "crimson" }}>{error}</p>;
  if (!transaction) return null;

  const currency = accountsById.get(transaction.sourceAccountId)?.currency ?? "USD";

  return (
    <section>
      <p>
        <Link to="/transactions">← Back to transactions</Link>
      </p>
      <h1>Transaction #{transaction.id}</h1>

      <div style={{ border: "1px solid #d0d7de", borderRadius: 6, padding: 16, marginBottom: 24 }}>
        <p>
          <strong>{accountLabel(accountsById, transaction.sourceAccountId)}</strong> →{" "}
          <strong>{accountLabel(accountsById, transaction.destinationAccountId)}</strong>
        </p>
        <p>Amount: {formatMinorUnits(transaction.amount, currency)}</p>
        <p>
          Status: <StatusBadge status={transaction.status} /> ({transaction.settlementType})
        </p>
        <p>Created: {formatTimestamp(transaction.createdAt)}</p>
        {transaction.settledAt && <p>Settled: {formatTimestamp(transaction.settledAt)}</p>}
        {transaction.settlementBatchId && <p>Settlement batch: #{transaction.settlementBatchId}</p>}
      </div>

      <h2>Audit trail</h2>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ textAlign: "left", borderBottom: "1px solid #d0d7de" }}>
            <th>Timestamp</th>
            <th>Entity</th>
            <th>Action</th>
            <th>Actor</th>
            <th>Account</th>
            <th>Balance before → after</th>
          </tr>
        </thead>
        <tbody>
          {events.map((event) => (
            <tr key={event.id} style={{ borderBottom: "1px solid #eaeef2" }}>
              <td>{formatTimestamp(event.createdAt)}</td>
              <td>{event.entityType}</td>
              <td>{event.action}</td>
              <td>{event.actor}</td>
              <td>{event.accountId ? accountLabel(accountsById, event.accountId) : "—"}</td>
              <td>
                {event.balanceBefore !== null && event.balanceAfter !== null
                  ? `${formatMinorUnits(event.balanceBefore, currency)} → ${formatMinorUnits(event.balanceAfter, currency)}`
                  : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {events.length === 0 && <p>No audit events recorded for this transaction yet.</p>}
    </section>
  );
}
