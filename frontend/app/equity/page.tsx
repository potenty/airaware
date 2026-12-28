import { Suspense } from "react";
import { Loading } from "@/components/ui";
import EquityView from "./EquityView";

export const metadata = { title: "Equity & vulnerability — AirAware" };

export default function EquityPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-5 pt-28 sm:px-10"><Loading /></div>}>
      <EquityView />
    </Suspense>
  );
}
