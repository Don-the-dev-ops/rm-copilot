import { otherHoldings } from "@/lib/format";

/** Grey line under a current-account balance: "+ R209k tax-free savings · $28.9k offshore".
 *  Renders nothing when the client has neither. */
export function OtherHoldings({ tfsaZar, offshoreUsd }: { tfsaZar: number; offshoreUsd: number }) {
  const text = otherHoldings(tfsaZar, offshoreUsd);
  if (!text) return null;
  return <span className="num block text-[12.5px] text-[#6b6b72]">{text}</span>;
}
