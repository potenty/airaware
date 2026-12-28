import { Suspense } from "react";
import { Loading } from "@/components/ui";
import AtlasView from "./AtlasView";

export const metadata = { title: "Geographic atlas — AirAware" };

export default function AtlasPage() {
  return (
    <Suspense fallback={<div className="pt-24 px-6"><Loading label="Loading atlas…" /></div>}>
      <AtlasView />
    </Suspense>
  );
}
