import { Suspense } from "react";
import { Loading } from "@/components/ui";
import CountryView from "./CountryView";

export default function CountryPage({ params }: { params: Promise<{ iso3: string }> }) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-5 pt-28 sm:px-10"><Loading label="Building the regional profile…" /></div>}>
      <CountryView params={params} />
    </Suspense>
  );
}
