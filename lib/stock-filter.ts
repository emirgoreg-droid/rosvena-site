type Row = {name:string; sku:string; stock:number; reserved:number; threshold:number|null}

export function matchesStock(row:Row, query:string, filter:string) {
  const free = row.stock - row.reserved
  const term = query.trim()
  const matches = row.name.toLocaleLowerCase("tr").includes(term.toLocaleLowerCase("tr"))
    || row.sku.includes(term.toUpperCase())
  if (filter === "empty") return matches && free === 0
  if (filter === "low") return matches && free > 0 && row.threshold !== null && free <= row.threshold
  return matches
}
