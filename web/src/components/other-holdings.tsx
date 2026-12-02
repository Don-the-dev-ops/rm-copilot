import { otherHoldings } from "@/lib/format";

/** Grey lines under a current-account balance, each holding on its own line:
 *  "+ R209k tax-free savings", then "+ $28.9k offshore" below it. Renders nothing when the client has neither. */
export function OtherHoldings({ tfsaZar, offshoreUsd }: { tfsaZar: number; offshoreUsd: number }) {
  const lines = otherHoldings(tfsaZar, offshoreUsd);
  if (!lines.length) return null;
  return (
    <>
      {lines.map((line) => (
        <span key={line} className="block text-[12.5px] text-[#6b6b72] tabular-nums lining-nums">
          {line}
        </span>
      ))}
    </>
  );
}
