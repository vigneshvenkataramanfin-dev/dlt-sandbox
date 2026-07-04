const COLORS: Record<string, string> = {
  ACTIVE: "#1a7f37",
  SETTLED: "#1a7f37",
  PENDING: "#9a6700",
  OPEN: "#9a6700",
  SETTLING: "#9a6700",
  FROZEN: "#9a6700",
  FAILED: "#cf222e",
  CLOSED: "#cf222e",
};

export default function StatusBadge({ status }: { status: string }) {
  const color = COLORS[status] ?? "#57606a";
  return (
    <span
      style={{
        display: "inline-block",
        padding: "2px 8px",
        borderRadius: 4,
        fontSize: 12,
        fontWeight: 600,
        color: "#fff",
        backgroundColor: color,
        whiteSpace: "nowrap",
      }}
    >
      {status}
    </span>
  );
}
