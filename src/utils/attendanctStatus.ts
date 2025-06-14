export function statusInitial(status: string) {
  return (
    {
      present: "P",
      absent: "A",
      leave: "L",
    }[status] || "-"
  );
}
