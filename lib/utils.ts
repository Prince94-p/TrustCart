export const shortAddress = (s:string) => s.length > 14 ? `${s.slice(0,7)}...${s.slice(-4)}` : s;
export const money = (n:number) => `${n.toFixed(3)} POL`;
