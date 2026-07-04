import { useState } from "react";
import type { FormEvent } from "react";
import { ApiError, createTransaction } from "../api/client";
import { useInstitutions } from "../context/InstitutionsContext";
import type { SettlementType, Transaction } from "../types";
import { formatMinorUnits, majorToMinorUnits } from "../utils/money";
import StatusBadge from "../components/StatusBadge";

export default function Transfer() {
  const { institutions, refresh } = useInstitutions();
  const [sourceAccountId, setSourceAccountId] = useState("");
  const [destinationAccountId, setDestinationAccountId] = useState("");
  const [amount, setAmount] = useState("");
  const [settlementType, setSettlementType] = useState<SettlementType>("RTGS");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Transaction | null>(null);

  const accountOptions = institutions.flatMap((institution) =>
    institution.accounts.map((account) => ({
      id: account.id,
      label: `${institution.name} — #${account.id} — ${account.currency} ${formatMinorUnits(account.balance, account.currency)} (${account.status})`,
    })),
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setResult(null);

    if (!sourceAccountId || !destinationAccountId) {
      setError("Choose both a source and destination account.");
      return;
    }
    if (sourceAccountId === destinationAccountId) {
      setError("Source and destination accounts must be different.");
      return;
    }
    const amountMinor = majorToMinorUnits(amount);
    if (!Number.isInteger(amountMinor) || amountMinor <= 0) {
      setError("Enter a valid, positive amount.");
      return;
    }

    setSubmitting(true);
    try {
      const transaction = await createTransaction({
        sourceAccountId: Number(sourceAccountId),
        destinationAccountId: Number(destinationAccountId),
        amount: amountMinor,
        settlementType,
      });
      setResult(transaction);
      setAmount("");
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to submit transfer");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section style={{ maxWidth: 520 }}>
      <h1>Transfer</h1>

      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <label>
          Source account
          <select
            value={sourceAccountId}
            onChange={(e) => setSourceAccountId(e.target.value)}
            style={{ width: "100%", padding: 6 }}
          >
            <option value="">Select an account…</option>
            {accountOptions.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label>
          Destination account
          <select
            value={destinationAccountId}
            onChange={(e) => setDestinationAccountId(e.target.value)}
            style={{ width: "100%", padding: 6 }}
          >
            <option value="">Select an account…</option>
            {accountOptions.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label>
          Amount
          <input
            type="number"
            min="0"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            style={{ width: "100%", padding: 6 }}
          />
        </label>

        <fieldset style={{ border: "1px solid #d0d7de", borderRadius: 6 }}>
          <legend>Settlement type</legend>
          <label style={{ display: "block" }}>
            <input
              type="radio"
              name="settlementType"
              value="RTGS"
              checked={settlementType === "RTGS"}
              onChange={() => setSettlementType("RTGS")}
            />{" "}
            RTGS — settles instantly
          </label>
          <label style={{ display: "block" }}>
            <input
              type="radio"
              name="settlementType"
              value="NET_SETTLEMENT"
              checked={settlementType === "NET_SETTLEMENT"}
              onChange={() => setSettlementType("NET_SETTLEMENT")}
            />{" "}
            Net settlement — queued for the next batch
          </label>
        </fieldset>

        <button type="submit" disabled={submitting}>
          {submitting ? "Submitting…" : "Submit transfer"}
        </button>
      </form>

      {error && <p style={{ color: "crimson" }}>{error}</p>}

      {result && (
        <div style={{ border: "1px solid #d0d7de", borderRadius: 6, padding: 16, marginTop: 16 }}>
          <p>
            Transaction #{result.id} <StatusBadge status={result.status} />
          </p>
          <p style={{ color: "#57606a" }}>
            {result.status === "SETTLED" && "Settled instantly — balances updated."}
            {result.status === "PENDING" &&
              "Queued for net settlement — balances will update once a settlement batch runs."}
            {result.status === "FAILED" && "Failed — balance was insufficient at settlement time."}
          </p>
        </div>
      )}
    </section>
  );
}
