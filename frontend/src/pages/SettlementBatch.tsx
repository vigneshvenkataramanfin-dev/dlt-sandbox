import { useEffect, useState } from "react";
import { ApiError, listAuditEvents, listTransactions, runSettlementBatch } from "../api/client";
import { accountLabel, useInstitutions } from "../context/InstitutionsContext";
import type { AuditEvent, BatchRunResult, Transaction } from "../types";
import { formatMinorUnits, formatTimestamp } from "../utils/money";
import StatusBadge from "../components/StatusBadge";

export default function SettlementBatch() {
  const { accountsById, refresh } = useInstitutions();
  const [pending, setPending] = useState<Transaction[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BatchRunResult | null>(null);
  const [balanceEvents, setBalanceEvents] = useState<AuditEvent[]>([]);

  const loadPending = () => {
    listTransactions({ status: "PENDING" })
      .then(setPending)
      .catch(() => {});
  };

  useEffect(() => {
    loadPending();
  }, []);

  const handleRun = async () => {
    setRunning(true);
    setError(null);
    try {
      const batchResult = await runSettlementBatch();
      setResult(batchResult);

      if (batchResult.batch) {
        const events = await listAuditEvents({
          settlementBatchId: batchResult.batch.id,
          limit: 1000,
        });
        setBalanceEvents(events.filter((e) => e.action === "BALANCE_UPDATED"));
      } else {
        setBalanceEvents([]);
      }

      await refresh();
      loadPending();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to run settlement batch");
    } finally {
      setRunning(false);
    }
  };

  return (
    <section>
      <h1>Settlement</h1>

      <div style={{ border: "1px solid #d0d7de", borderRadius: 6, padding: 16, marginBottom: 24 }}>
        <h2 style={{ marginTop: 0 }}>Pending net-settlement queue ({pending.length})</h2>
        {pending.length === 0 ? (
          <p style={{ color: "#57606a" }}>Nothing queued right now.</p>
        ) : (
          <ul>
            {pending.map((txn) => (
              <li key={txn.id}>
                #{txn.id}: {accountLabel(accountsById, txn.sourceAccountId)} →{" "}
                {accountLabel(accountsById, txn.destinationAccountId)} —{" "}
                {formatMinorUnits(txn.amount, accountsById.get(txn.sourceAccountId)?.currency ?? "USD")}
              </li>
            ))}
          </ul>
        )}

        <button type="button" onClick={handleRun} disabled={running}>
          {running ? "Running…" : "Run settlement batch"}
        </button>
      </div>

      {error && <p style={{ color: "crimson" }}>{error}</p>}

      {result && (
        <div style={{ border: "1px solid #d0d7de", borderRadius: 6, padding: 16 }}>
          {result.batch === null ? (
            <p>No pending net-settlement transactions to process.</p>
          ) : (
            <>
              <h2 style={{ marginTop: 0 }}>
                Batch #{result.batch.id} <StatusBadge status={result.batch.status} />
              </h2>
              <p>
                Processed {result.processed} · Settled {result.settled} · Failed {result.failed}
              </p>

              <h3>Transactions</h3>
              <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 16 }}>
                <thead>
                  <tr style={{ textAlign: "left", borderBottom: "1px solid #d0d7de" }}>
                    <th>ID</th>
                    <th>Source</th>
                    <th>Destination</th>
                    <th>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {result.transactions.map((txn) => (
                    <tr key={txn.id} style={{ borderBottom: "1px solid #eaeef2" }}>
                      <td>#{txn.id}</td>
                      <td>{accountLabel(accountsById, txn.sourceAccountId)}</td>
                      <td>{accountLabel(accountsById, txn.destinationAccountId)}</td>
                      <td>
                        {formatMinorUnits(
                          txn.amount,
                          accountsById.get(txn.sourceAccountId)?.currency ?? "USD",
                        )}
                      </td>
                      <td>
                        <StatusBadge status={txn.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <h3>Balance changes</h3>
              {balanceEvents.length === 0 ? (
                <p style={{ color: "#57606a" }}>No balances changed (everything failed).</p>
              ) : (
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr style={{ textAlign: "left", borderBottom: "1px solid #d0d7de" }}>
                      <th>Account</th>
                      <th>Transaction</th>
                      <th>Before</th>
                      <th>After</th>
                      <th>When</th>
                    </tr>
                  </thead>
                  <tbody>
                    {balanceEvents.map((event) => {
                      const currency = event.accountId
                        ? (accountsById.get(event.accountId)?.currency ?? "USD")
                        : "USD";
                      return (
                        <tr key={event.id} style={{ borderBottom: "1px solid #eaeef2" }}>
                          <td>{event.accountId ? accountLabel(accountsById, event.accountId) : "—"}</td>
                          <td>{event.transactionId ? `#${event.transactionId}` : "—"}</td>
                          <td>{event.balanceBefore !== null ? formatMinorUnits(event.balanceBefore, currency) : "—"}</td>
                          <td>{event.balanceAfter !== null ? formatMinorUnits(event.balanceAfter, currency) : "—"}</td>
                          <td>{formatTimestamp(event.createdAt)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
