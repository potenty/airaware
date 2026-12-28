import { Suspense } from "react";
import { Loading } from "@/components/ui";
import AllocateView from "./AllocateView";

export const metadata = { title: "Allocation engine — AirAware" };

export default function AllocatePage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-5 pt-28 sm:px-10"><Loading /></div>}>
      <AllocateView />
    </Suspense>
  );
}
