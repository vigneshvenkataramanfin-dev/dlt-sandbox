import { useInstitutions } from "../context/InstitutionsContext";
import StatusBadge from "../components/StatusBadge";
import { formatMinorUnits } from "../utils/money";

export default function Dashboard() {
  const { institutions, loading, error, refresh } = useInstitutions();

  return (
    <section>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <h1>Institutions</h1>
        <button type="button" onClick={() => refresh()}>
          Refresh
        </button>
      </div>

      {error && <p style={{ color: "crimson" }}>{error}</p>}
      {loading && <p>Loading...</p>}

      {institutions.map((institution) => (
        <div
          key={institution.id}
          style={{ border: "1px solid #d0d7de", borderRadius: 6, padding: 16, marginBottom: 16 }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <h2 style={{ margin: 0 }}>{institution.name}</h2>
            <code>{institution.routingCode}</code>
          </div>
          <p style={{ color: "#57606a", margin: "4px 0 12px" }}>
            Reserve balance: <strong>{formatMinorUnits(institution.reserveBalance, "USD")}</strong>
          </p>

          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ textAlign: "left", borderBottom: "1px solid #d0d7de" }}>
                <th>Account</th>
                <th>Currency</th>
                <th>Balance</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {institution.accounts.map((account) => (
                <tr key={account.id} style={{ borderBottom: "1px solid #eaeef2" }}>
                  <td>#{account.id}</td>
                  <td>{account.currency}</td>
                  <td>{formatMinorUnits(account.balance, account.currency)}</td>
                  <td>
                    <StatusBadge status={account.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}

      {!loading && institutions.length === 0 && <p>No institutions yet.</p>}
    </section>
  );
}
