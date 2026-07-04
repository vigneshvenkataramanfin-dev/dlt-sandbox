import { NavLink } from "react-router-dom";

const links = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/transfer", label: "Transfer" },
  { to: "/transactions", label: "Transactions" },
  { to: "/settlement", label: "Settlement" },
];

export default function Nav() {
  return (
    <nav
      style={{
        display: "flex",
        gap: 16,
        padding: "12px 24px",
        borderBottom: "1px solid #d0d7de",
        marginBottom: 24,
      }}
    >
      <strong style={{ marginRight: 16 }}>dlt-sandbox</strong>
      {links.map((link) => (
        <NavLink
          key={link.to}
          to={link.to}
          end={link.end}
          style={({ isActive }) => ({
            textDecoration: "none",
            color: isActive ? "#0969da" : "#24292f",
            fontWeight: isActive ? 600 : 400,
          })}
        >
          {link.label}
        </NavLink>
      ))}
    </nav>
  );
}
